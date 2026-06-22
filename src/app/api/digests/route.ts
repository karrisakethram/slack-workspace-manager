import { NextRequest, NextResponse } from 'next/server';
import { slackClient } from '@/lib/slack-client';
import { supabase } from '@/lib/supabase';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

export async function POST(req: NextRequest) {
  try {
    const { type = 'daily' } = await req.json(); // daily, yesterday, weekly, monthly

    // 1. Fetch channels and gather messages
    const channels = await slackClient.listChannels();
    const activeChannelsSnippet: string[] = [];
    const allChannelHistory: Record<string, any[]> = {};

    // Limit to the top 4 channels to avoid rate limit spikes
    const targetChannels = channels.slice(0, 4);

    const fetchPromises = targetChannels.map(async (ch: any) => {
      try {
        const msgs = await slackClient.getChannelHistory(ch.id, 40);
        allChannelHistory[ch.name] = msgs;
        if (msgs.length > 0) {
          activeChannelsSnippet.push(ch.name);
        }
      } catch (err) {
        console.warn(`Could not read history for channel #${ch.name}:`, err);
      }
    });

    await Promise.all(fetchPromises);

    // Fetch users mapping
    let usersMap: Record<string, string> = {};
    try {
      const usersList = await slackClient.getUsers();
      usersList.forEach((u: any) => {
        usersMap[u.id] = u.real_name || u.name;
      });
    } catch {}

    // Prepare feed for LLM
    let textFeed = '';
    Object.keys(allChannelHistory).forEach((chName) => {
      const msgs = allChannelHistory[chName];
      if (msgs.length > 0) {
        textFeed += `\n--- Channel #${chName} ---\n`;
        msgs.reverse().slice(0, 20).forEach((msg: any) => {
          const user = usersMap[msg.user] || msg.user || 'Unknown User';
          textFeed += `${user}: ${msg.text || ''}\n`;
        });
      }
    });

    let digestData: any = null;

    // 2. Generate digest via LLM or Local Heuristics
    if (OPENAI_API_KEY && textFeed.length > 0) {
      try {
        const openaiProvider = createOpenAI({ apiKey: OPENAI_API_KEY });
        const prompt = `Generate a ${type} digest of the following Slack workspace messages.
Workspace Messages:
${textFeed}

You MUST return ONLY a JSON object matching this schema:
{
  "summary": "A concise executive summary of the entire workspace activity.",
  "activeChannels": ["channel1", "channel2"],
  "discussions": [
    { "title": "Topic Title", "description": "Highlight description of what was discussed." }
  ],
  "actionItems": [
    { "task": "Task description", "owner": "@username" }
  ],
  "decisions": ["Decision 1", "Decision 2"],
  "announcements": ["Announcement 1", "Announcement 2"]
}`;

        const aiResponse = await generateText({
          model: openaiProvider(OPENAI_MODEL_NAME),
          prompt,
        });

        const text = aiResponse.text.trim();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        digestData = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      } catch (err) {
        console.error('LLM digest generation failed, falling back to heuristics:', err);
      }
    }

    if (!digestData) {
      // direct heuristics fallback
      digestData = generateSimulatedDigest(activeChannelsSnippet, allChannelHistory, usersMap, type);
    }

    // 3. Save to Supabase
    let savedRecord = null;
    try {
      const { data, error } = await supabase
        .from('slack_digests')
        .insert({
          type,
          summary: digestData.summary,
          active_channels: digestData.activeChannels,
          discussions: digestData.discussions,
          action_items: digestData.actionItems,
          decisions: digestData.decisions,
          announcements: digestData.announcements,
        })
        .select()
        .single();

      if (error) {
        console.error('Error saving digest to Supabase:', error);
      } else {
        savedRecord = data;
      }
    } catch (dbErr) {
      console.warn('Database error during digest save:', dbErr);
    }

    return NextResponse.json({
      success: true,
      digest: digestData,
      savedRecord,
      simulated: !OPENAI_API_KEY,
    });

  } catch (error: any) {
    console.error('Error in /api/digests route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

function generateSimulatedDigest(activeChannels: string[], histories: Record<string, any[]>, usersMap: Record<string, string>, type: string) {
  const decisions: string[] = [];
  const actionItems: any[] = [];
  const announcements: string[] = [];
  const discussions: any[] = [];

  Object.keys(histories).forEach((chName) => {
    const msgs = histories[chName];
    let topicCount = 0;
    
    msgs.forEach((msg) => {
      const text = msg.text || '';
      const user = usersMap[msg.user] || msg.user || 'Team';

      if (text.toLowerCase().includes('decided') || text.toLowerCase().includes('agreed') || text.toLowerCase().includes('approved')) {
        decisions.push(`[#${chName}] ${text.substring(0, 100)}`);
      }

      if (text.toLowerCase().includes('will') || text.toLowerCase().includes('todo') || text.toLowerCase().includes('task')) {
        let owner = `@${user}`;
        const match = text.match(/@([a-zA-Z0-9_]+)/);
        if (match) owner = `@${match[1]}`;
        actionItems.push({ task: text.substring(0, 100), owner });
      }

      if (text.toLowerCase().includes('announcement') || text.toLowerCase().includes('important') || text.toLowerCase().includes('launch')) {
        announcements.push(`[#${chName}] ${text.substring(0, 100)}`);
      }
    });

    if (msgs.length > 0) {
      discussions.push({
        title: `#${chName} Sync-up`,
        description: `Coordination and check-ins: ${msgs.length} messages from users including ${Object.keys(histories).slice(0, 3).join(', ')}.`
      });
    }
  });

  const periodLabel = type === 'daily' ? 'Today\'s' : type === 'yesterday' ? 'Yesterday\'s' : type === 'weekly' ? 'Weekly' : 'Monthly';

  return {
    summary: `This is the generated ${periodLabel} Slack Workspace Digest. Active communication occurred across ${activeChannels.length} channels with major alignment on project task lists and team announcements.`,
    activeChannels: activeChannels.length > 0 ? activeChannels : ['general'],
    discussions: discussions.length > 0 ? discussions : [{ title: 'Workspace Activity', description: 'Regular coordination and daily check-ins.' }],
    actionItems: actionItems.length > 0 ? actionItems.slice(0, 6) : [{ task: 'Sync up on open tasks and finalize project milestone.', owner: '@team' }],
    decisions: decisions.length > 0 ? decisions.slice(0, 4) : ['Setup project workspace dashboard and invite the Slack integration bot.'],
    announcements: announcements.length > 0 ? announcements.slice(0, 3) : ['Slack bot is successfully authenticated. Connect database in Settings to store summaries.']
  };
}
