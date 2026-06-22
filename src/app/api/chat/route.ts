import { NextRequest, NextResponse } from 'next/server';
import { streamChatWithSlack, chatWithSlack } from '@/lib/agent-orchestrator';

export async function POST(req: NextRequest) {
  try {
    const { messages, stream = true } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Messages array is required' }, { status: 400 });
    }

    if (stream) {
      // Returns a stream response
      const streamResponse = await streamChatWithSlack(messages);
      return streamResponse;
    } else {
      const responseText = await chatWithSlack(messages);
      return NextResponse.json(responseText);
    }
  } catch (error: any) {
    console.error('Error in /api/chat route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
