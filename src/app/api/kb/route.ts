import { NextRequest, NextResponse } from 'next/server';
import { slackClient } from '@/lib/slack-client';
import { supabase } from '@/lib/supabase';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

export async function POST(req: NextRequest) {
  try {
    const { question, userId } = await req.json();

    if (!question) {
      return NextResponse.json({ error: 'Question parameter is required' }, { status: 400 });
    }

    // 1. Search Slack history for relevant keywords
    const channels = await slackClient.listChannels();
    const queryWords = question.toLowerCase().split(/\s+/).filter((w: string) => w.length > 3);
    
    let matchingMessages: any[] = [];
    const targetChannels = channels.slice(0, 5);

    let usersMap: Record<string, string> = {};
    try {
      const usersList = await slackClient.getUsers();
      usersList.forEach((u: any) => {
        usersMap[u.id] = u.real_name || u.name;
      });
    } catch {}

    const searchPromises = targetChannels.map(async (ch: any) => {
      try {
        const msgs = await slackClient.getChannelHistory(ch.id, 80);
        msgs.forEach((msg: any) => {
          const text = (msg.text || '').toLowerCase();
          
          // Match relevance: check if any of the query words appear in the text
          const matches = queryWords.filter((word: string) => text.includes(word));
          if (matches.length > 0) {
            matchingMessages.push({
              text: msg.text || '',
              user: usersMap[msg.user] || msg.user || 'Unknown',
              ts: msg.ts,
              channelId: ch.id,
              channelName: ch.name,
              score: matches.length,
            });
          }
        });
      } catch (err) {
        console.warn(`Could not search history in channel ${ch.name} for KB:`, err);
      }
    });

    await Promise.all(searchPromises);

    // Sort by matches score
    matchingMessages.sort((a, b) => b.score - a.score);
    const topMatches = matchingMessages.slice(0, 8);

    if (topMatches.length === 0) {
      return NextResponse.json({
        answer: "I couldn't find any discussions or messages in the Slack workspace that address this question. Please ensure the bot is invited to the channels where this topic was discussed.",
        citations: []
      });
    }

    let answerText = '';
    const citations = topMatches.map(m => ({
      text: m.text,
      user: m.user,
      message_ts: m.ts,
      channel_id: m.channelId,
      channel_name: m.channelName,
    }));

    // 2. Generate answer
    if (OPENAI_API_KEY) {
      try {
        const openaiProvider = createOpenAI({ apiKey: OPENAI_API_KEY });
        const contextStr = topMatches.map((m, idx) => 
          `[Source ${idx + 1}] #${m.channelName} | User: ${m.user} | Message: ${m.text}`
        ).join('\n\n');

        const prompt = `You are a verified company knowledge base assistant. Answer the question: "${question}" based on the following conversation snippets retrieved from our Slack workspace.
Slack Context:
${contextStr}

Instructions:
- Write a professional, definitive, and clear answer.
- Reference your sources clearly using [Source 1], [Source 2], etc.
- If the sources do not contain enough info, synthesize a general response but make sure to call out what is missing.
- Do not make up facts.`;

        const aiResponse = await generateText({
          model: openaiProvider(OPENAI_MODEL_NAME),
          prompt,
        });

        answerText = aiResponse.text.trim();
      } catch (err) {
        console.error('LLM KB answer generation failed, falling back to heuristics:', err);
      }
    }

    if (!answerText) {
      // Heuristics fallback
      answerText = `Based on discussions in **#${topMatches[0].channelName}**, here is what we found:\n\n`;
      topMatches.slice(0, 3).forEach((m, idx) => {
        answerText += `* **${m.user}** discussed: "${m.text}" (in #${m.channelName} at ${new Date(parseFloat(m.ts) * 1000).toLocaleString()})\n`;
      });
      answerText += `\nFor more details, review the direct citations referenced below.`;
    }

    // 3. Save to Supabase
    let savedRecord = null;
    try {
      const { data, error } = await supabase
        .from('slack_kb')
        .insert({
          question,
          answer: answerText,
          citations,
          created_by: userId || null,
        })
        .select()
        .single();

      if (error) {
        console.error('Error saving KB entry to Supabase:', error);
      } else {
        savedRecord = data;
      }
    } catch (dbErr) {
      console.warn('Database error during KB entry save:', dbErr);
    }

    return NextResponse.json({
      success: true,
      question,
      answer: answerText,
      citations,
      savedRecord,
      simulated: !OPENAI_API_KEY,
    });

  } catch (error: any) {
    console.error('Error in /api/kb route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
