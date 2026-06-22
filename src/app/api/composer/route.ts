import { NextRequest, NextResponse } from 'next/server';
import { mcpClient } from '@/lib/mcp-client';
import { slackClient } from '@/lib/slack-client';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

export async function POST(req: NextRequest) {
  try {
    const { action, prompt, channelId, text, threadTs, scheduledTime } = await req.json();

    if (action === 'draft') {
      if (!prompt) {
        return NextResponse.json({ error: 'Prompt is required for drafting' }, { status: 400 });
      }

      let draftText = '';

      if (OPENAI_API_KEY) {
        try {
          const openaiProvider = createOpenAI({ apiKey: OPENAI_API_KEY });
          const aiResponse = await generateText({
            model: openaiProvider(OPENAI_MODEL_NAME),
            prompt: `Draft a professional Slack message based on this description: "${prompt}".
Guidelines:
- Make it highly readable using Slack-style markdown formatting (bolding, bullet points, emoji).
- Match the tone of an engineering/product team (friendly, clear, professional).
- Do not add any conversational introductions (like "Here is your draft:"), just output the message body itself.`,
          });
          draftText = aiResponse.text.trim();
        } catch (err) {
          console.error('LLM drafting failed, using template draft:', err);
        }
      }

      if (!draftText) {
        // Fallback draft generator
        draftText = generateSimulatedDraft(prompt);
      }

      return NextResponse.json({ success: true, draft: draftText });
    }

    if (action === 'send') {
      if (!channelId || !text) {
        return NextResponse.json({ error: 'Channel ID and message text are required' }, { status: 400 });
      }

      // Check if this is a scheduled post
      if (scheduledTime) {
        const postAtMs = new Date(scheduledTime).getTime();
        const nowMs = new Date().getTime();
        
        // Slack requires scheduled posts to be at least 10 seconds in the future
        if (postAtMs < nowMs + 10000) {
          return NextResponse.json({ error: 'Scheduled time must be at least 10 seconds in the future.' }, { status: 400 });
        }

        const postAtUnixSec = postAtMs / 1000;
        const result = await slackClient.scheduleMessage(channelId, text, postAtUnixSec);
        return NextResponse.json({ success: true, scheduled: true, result });
      }

      // Direct post (immediate)
      let result;
      if (threadTs) {
        result = await mcpClient.replyInThread(channelId, threadTs, text);
      } else {
        result = await mcpClient.sendMessage(channelId, text);
      }

      return NextResponse.json({ success: true, scheduled: false, result });
    }

    return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 });

  } catch (error: any) {
    console.error('Error in /api/composer route:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

function generateSimulatedDraft(prompt: string): string {
  const lowercase = prompt.toLowerCase();
  
  if (lowercase.includes('update') || lowercase.includes('status')) {
    return `:mega: *Project Status Update: Sprint Progress*

Hi team, here is a quick status update:
* *Accomplishments*: Core dashboard framework and MCP integration layer have been set up.
* *In Progress*: Building front-end panels and verifying API streaming routes.
* *Next Steps*: Finalize Kanban boards and Recharts analytics dashboard.

Please review the progress and share feedback in this thread! :muscle:`;
  }

  if (lowercase.includes('deploy') || lowercase.includes('release')) {
    return `:rocket: *Production Deployment Notice*

Hello team, we are planning a deploy to *production* shortly:
* *Release Window*: Today at 17:00 UTC
* *Summary*: Deploying the Slack Intelligence Workspace dashboard including AI Q&A and semantic search filters.
* *Impact*: Zero downtime expected.

Please report any anomalies in this channel. Thank you!`;
  }

  if (lowercase.includes('meeting') || lowercase.includes('agenda')) {
    return `:spiral_calendar_pad: *Meeting Agenda: Product Sync*

Hey team, preparing the agenda for our sync meeting:
1. *Milestones*: Review workspace summary generator dashboard.
2. *Technical blockers*: Review bot channel invitation limitations.
3. *Q&A*: Open discussion on adding custom search index.

If you have items to add, drop them below. See you soon!`;
  }

  // Default generic draft
  return `:wave: *Team Notification*

Hello team,

Regarding: "${prompt}"

I wanted to share this update with everyone. Please feel free to add your thoughts and comments below.

Best regards,`;
}
