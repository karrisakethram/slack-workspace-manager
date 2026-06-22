import { NextRequest, NextResponse } from 'next/server';
import { slackClient } from '@/lib/slack-client';
import { supabase } from '@/lib/supabase';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

// In-memory fallback database for local preview/development
let localActionItemsStore: any[] = [];

export async function GET(req: NextRequest) {
  try {
    // 1. Fetch from Supabase
    try {
      const { data, error } = await supabase
        .from('slack_action_items')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        return NextResponse.json({ actionItems: data });
      }
      console.warn('Supabase select failed, falling back to local action items store.');
    } catch (e) {
      console.warn('Supabase disconnected, using local store.');
    }

    // 2. Return local store
    return NextResponse.json({ actionItems: localActionItemsStore });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { action, channelId, item } = await req.json();

    // Custom manually created action item insert
    if (action === 'create' && item) {
      const newItem = {
        id: item.id || crypto.randomUUID(),
        channel_id: item.channel_id || 'manual',
        channel_name: item.channel_name || 'manual',
        message_ts: item.message_ts || '0',
        task: item.task,
        owner: item.owner || 'Unassigned',
        due_date: item.due_date || 'No deadline',
        status: item.status || 'open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      try {
        const { data, error } = await supabase
          .from('slack_action_items')
          .insert(newItem)
          .select()
          .single();

        if (!error && data) {
          return NextResponse.json({ success: true, item: data });
        }
      } catch (e) {
        console.warn('Could not insert in Supabase, using local store.');
      }

      localActionItemsStore.unshift(newItem);
      return NextResponse.json({ success: true, item: newItem });
    }

    // Extract action items from a channel
    if (action === 'extract' && channelId) {
      const channelInfo = await slackClient.getChannelInfo(channelId);
      const messages = await slackClient.getChannelHistory(channelId, 50);
      const channelName = channelInfo ? channelInfo.name : channelId;

      let extractedItems: any[] = [];

      let usersMap: Record<string, string> = {};
      try {
        const usersList = await slackClient.getUsers();
        usersList.forEach((u: any) => {
          usersMap[u.id] = u.real_name || u.name;
        });
      } catch {}

      if (OPENAI_API_KEY && messages.length > 0) {
        try {
          const textFeed = messages.slice(0, 30).map((msg: any) => {
            const user = usersMap[msg.user] || msg.user || 'User';
            return `User: ${user} | Msg: ${msg.text || ''} | TS: ${msg.ts}`;
          }).join('\n');

          const openaiProvider = createOpenAI({ apiKey: OPENAI_API_KEY });
          const prompt = `Analyze these messages and extract action items. Return ONLY a JSON array of objects representing tasks.
Each object must have:
- "task": The specific task details.
- "owner": The assigned person's name (e.g. John, Sarah, or Unassigned).
- "due_date": Extracted due date (e.g. "Tomorrow", "Friday", or "No deadline").
- "message_ts": The TS string of the source message.

Messages:
${textFeed}

JSON Schema:
[{"task": "Update documentation", "owner": "John", "due_date": "Tomorrow", "message_ts": "1782035841.000100"}]`;

          const aiResponse = await generateText({
            model: openaiProvider(OPENAI_MODEL_NAME),
            prompt,
          });

          const text = aiResponse.text.trim();
          const jsonMatch = text.match(/\[[\s\S]*\]/);
          const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

          extractedItems = parsed.map((item: any) => ({
            id: crypto.randomUUID(),
            channel_id: channelId,
            channel_name: channelName,
            message_ts: item.message_ts || '0',
            task: item.task,
            owner: item.owner || 'Unassigned',
            due_date: item.due_date || 'No deadline',
            status: 'open',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));
        } catch (err) {
          console.error('AI extraction failed, using heuristic extraction:', err);
          extractedItems = runHeuristicExtraction(messages, channelId, channelName, usersMap);
        }
      } else {
        extractedItems = runHeuristicExtraction(messages, channelId, channelName, usersMap);
      }

      // Store extracted items
      const savedItems = [];
      for (const item of extractedItems) {
        try {
          const { data, error } = await supabase
            .from('slack_action_items')
            .insert(item)
            .select()
            .single();

          if (!error && data) {
            savedItems.push(data);
          } else {
            savedItems.push(item);
            localActionItemsStore.unshift(item);
          }
        } catch {
          savedItems.push(item);
          localActionItemsStore.unshift(item);
        }
      }

      return NextResponse.json({ success: true, actionItems: savedItems });
    }

    return NextResponse.json({ error: 'Invalid action or parameters' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in /api/action-items POST route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { id, status, task, owner, due_date } = await req.json();

    if (!id) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 });
    }

    // 1. Try to update in Supabase
    try {
      const { data, error } = await supabase
        .from('slack_action_items')
        .update({
          ...(status ? { status } : {}),
          ...(task ? { task } : {}),
          ...(owner ? { owner } : {}),
          ...(due_date ? { due_date } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (!error && data) {
        return NextResponse.json({ success: true, item: data });
      }
    } catch (e) {
      console.warn('Supabase update failed, modifying local store.');
    }

    // 2. Modify local store
    const itemIndex = localActionItemsStore.findIndex(item => item.id === id);
    if (itemIndex !== -1) {
      const updated = {
        ...localActionItemsStore[itemIndex],
        ...(status ? { status } : {}),
        ...(task ? { task } : {}),
        ...(owner ? { owner } : {}),
        ...(due_date ? { due_date } : {}),
        updated_at: new Date().toISOString(),
      };
      localActionItemsStore[itemIndex] = updated;
      return NextResponse.json({ success: true, item: updated });
    }

    return NextResponse.json({ error: 'Action item not found' }, { status: 404 });
  } catch (error: any) {
    console.error('Error in /api/action-items PUT route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { id } = await req.json();

    if (!id) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 });
    }

    // 1. Delete from Supabase
    try {
      const { error } = await supabase
        .from('slack_action_items')
        .delete()
        .eq('id', id);

      if (!error) {
        return NextResponse.json({ success: true });
      }
    } catch (e) {
      console.warn('Supabase delete failed, removing from local store.');
    }

    // 2. Delete from local store
    const itemIndex = localActionItemsStore.findIndex(item => item.id === id);
    if (itemIndex !== -1) {
      localActionItemsStore.splice(itemIndex, 1);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Action item not found' }, { status: 404 });
  } catch (error: any) {
    console.error('Error in /api/action-items DELETE route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

function runHeuristicExtraction(messages: any[], channelId: string, channelName: string, usersMap: Record<string, string>): any[] {
  const list: any[] = [];
  messages.forEach((msg) => {
    const text = msg.text || '';
    const user = usersMap[msg.user] || msg.user || 'Unknown';

    // Simple patterns to identify action items
    if (
      text.toLowerCase().includes('will ') || 
      text.toLowerCase().includes('todo') || 
      text.toLowerCase().includes('task') ||
      text.toLowerCase().includes('need to')
    ) {
      let owner = user;
      // Look for someone mentioned or name in the task
      const mentionMatch = text.match(/@([a-zA-Z0-9_]+)/);
      if (mentionMatch) {
        owner = mentionMatch[1];
      } else if (text.toLowerCase().includes('i will')) {
        owner = user;
      }

      let dueDate = 'No deadline';
      if (text.toLowerCase().includes('tomorrow')) dueDate = 'Tomorrow';
      else if (text.toLowerCase().includes('today')) dueDate = 'Today';
      else if (text.toLowerCase().includes('monday')) dueDate = 'Monday';
      else if (text.toLowerCase().includes('friday')) dueDate = 'Friday';

      list.push({
        id: crypto.randomUUID(),
        channel_id: channelId,
        channel_name: channelName,
        message_ts: msg.ts,
        task: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        owner,
        due_date: dueDate,
        status: 'open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  });

  return list;
}
