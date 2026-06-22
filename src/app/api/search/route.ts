import { NextRequest, NextResponse } from 'next/server';
import { slackClient } from '@/lib/slack-client';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

export async function POST(req: NextRequest) {
  try {
    const { query, channelId, userId, dateStart, dateEnd, useAI = true } = await req.json();

    if (!query) {
      return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
    }

    // 1. Gather messages from Slack
    let channelsToSearch = [];
    if (channelId) {
      channelsToSearch.push({ id: channelId, name: 'selected' });
    } else {
      channelsToSearch = await slackClient.listChannels();
    }

    let allMessages: any[] = [];
    
    // Fetch history across channels in parallel (limit to 5 channels to prevent rate limits)
    const fetchPromises = channelsToSearch.slice(0, 5).map(async (ch: any) => {
      try {
        const msgs = await slackClient.getChannelHistory(ch.id, 50);
        return msgs.map((m: any) => ({
          ...m,
          channelId: ch.id,
          channelName: ch.name === 'selected' ? ch.id : ch.name,
        }));
      } catch (err) {
        console.warn(`Could not read history for channel ${ch.id} during search:`, err);
        return [];
      }
    });

    const resultsArray = await Promise.all(fetchPromises);
    allMessages = resultsArray.flat();

    // Fetch users for resolving IDs to display names
    let usersMap: Record<string, string> = {};
    try {
      const usersList = await slackClient.getUsers();
      usersList.forEach((u: any) => {
        usersMap[u.id] = u.real_name || u.name;
      });
    } catch (e) {
      console.warn('Could not load users for search resolution:', e);
    }

    // Map messages with resolved user names
    let processedMessages = allMessages.map((msg) => ({
      id: `${msg.channelId}-${msg.ts}`,
      text: msg.text || '',
      user: usersMap[msg.user] || msg.user || 'Unknown User',
      userId: msg.user,
      channelId: msg.channelId,
      channelName: msg.channelName,
      timestamp: parseFloat(msg.ts) * 1000,
      threadTs: msg.thread_ts,
    }));

    // 2. Apply basic metadata filters
    if (userId) {
      processedMessages = processedMessages.filter(m => m.userId === userId);
    }
    if (dateStart) {
      const startMs = new Date(dateStart).getTime();
      processedMessages = processedMessages.filter(m => m.timestamp >= startMs);
    }
    if (dateEnd) {
      const endMs = new Date(dateEnd).getTime();
      processedMessages = processedMessages.filter(m => m.timestamp <= endMs);
    }

    // 3. AI Semantic Rank or Keyword Match
    let searchResults = [];

    if (useAI && OPENAI_API_KEY) {
      // AI-powered semantic ranking
      try {
        const openaiProvider = createOpenAI({ apiKey: OPENAI_API_KEY });
        const messagesSnippet = processedMessages.slice(0, 30).map((m, idx) => 
          `[ID: ${idx}] Channel: #${m.channelName} | User: ${m.user} | Message: ${m.text}`
        ).join('\n');

        const prompt = `You are a search assistant. Rank the following messages in order of relevance to the query: "${query}".
Messages:
${messagesSnippet}

Return ONLY a JSON array of objects with the message ID (the index) and a relevance score between 0 and 1, sorted by score descending. Format: [{"id": 0, "score": 0.95}, ...]`;

        const aiResponse = await generateText({
          model: openaiProvider(OPENAI_MODEL_NAME),
          prompt,
        });

        // Parse AI response safely
        const text = aiResponse.text.trim();
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const rankings = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

        searchResults = rankings
          .map((rank: any) => {
            const msg = processedMessages[rank.id];
            return msg ? { ...msg, score: rank.score } : null;
          })
          .filter((m: any) => m !== null && m.score > 0.3);
      } catch (err) {
        console.error('AI ranking failed, falling back to keyword search:', err);
        searchResults = performKeywordSearch(processedMessages, query);
      }
    } else {
      // Keyword matching search
      searchResults = performKeywordSearch(processedMessages, query);
    }

    return NextResponse.json({ results: searchResults });
  } catch (error: any) {
    console.error('Error in /api/search route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

function performKeywordSearch(messages: any[], query: string) {
  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  if (queryWords.length === 0) {
    // Return all if query is empty or too short
    return messages.map(m => ({ ...m, score: 1.0 })).slice(0, 20);
  }

  return messages
    .map((msg) => {
      const text = msg.text.toLowerCase();
      const user = msg.user.toLowerCase();
      let matchCount = 0;

      queryWords.forEach((word) => {
        if (text.includes(word)) matchCount += 2;
        if (user.includes(word)) matchCount += 1;
      });

      const maxPossible = queryWords.length * 2;
      const score = maxPossible > 0 ? matchCount / maxPossible : 0;

      return {
        ...msg,
        score,
      };
    })
    .filter(m => m.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30);
}
