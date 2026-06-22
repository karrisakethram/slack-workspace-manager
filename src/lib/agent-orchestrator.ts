import { generateText, streamText, tool } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { z } from 'zod';
import mcpClient from './mcp-client';
import { slackClient } from './slack-client';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_API_BASE_URL = process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1';
const OPENAI_MODEL_NAME = process.env.OPENAI_MODEL_NAME || 'gpt-4o-mini';

// Setup OpenAI client if API key is provided
let openaiProvider: any = null;
if (OPENAI_API_KEY && OPENAI_API_KEY !== '') {
  openaiProvider = createOpenAI({
    apiKey: OPENAI_API_KEY,
    baseURL: OPENAI_API_BASE_URL,
  });
}

// Define the system instructions
const SYSTEM_PROMPT = `You are a production-grade Slack Intelligence Assistant. Your job is to help the user manage, search, summarize, and understand their Slack workspace conversations.

You can call the Slack tools to:
1. List available channels.
2. Read message history from a channel.
3. Read replies in a specific message thread.
4. Post new messages or replies.

When answering questions about what happened, you MUST follow this structure in your final output:
### Summary
[Provide a clear, cohesive executive summary of the discussion]

### Key Decisions
[List any major decisions that were agreed upon, if any]

### Participants
[List the users involved in the conversation]

### Action Items
[List tasks, owners, and due dates. Example:
- **Task**: Update API docs | **Owner**: @John | **Due**: Tomorrow]

### Recommendations & Next Steps
[List recommendations based on the discussion]

### Sources
[Provide citations of the source messages used for analysis, including sender, channel, and timestamp]

Important notes:
- Always check channel history to search for relevant information.
- Cite specific messages and timestamps for credibility.
- If the user asks you to write or compose a message, draft it for them and ask for confirmation before calling slack_post_message.
- Be concise, direct, and professional.`;

// Map Slack tools for Vercel AI SDK
const agentTools = {
  listChannels: (tool as any)({
    description: 'List all public channels available in the Slack workspace.',
    parameters: z.object({
      limit: z.number().optional().default(100).describe('Limit the number of channels returned'),
    }),
    execute: async ({ limit }: { limit: number }) => {
      console.log('Agent calling listChannels with limit:', limit);
      return await mcpClient.getChannels();
    },
  }),
  
  getChannelHistory: (tool as any)({
    description: 'Fetch the recent message history from a specific Slack channel by its ID.',
    parameters: z.object({
      channelId: z.string().describe('The Slack channel ID (e.g. C0BC5RE0DQC)'),
      limit: z.number().optional().default(50).describe('Max number of messages to fetch'),
    }),
    execute: async ({ channelId, limit }: { channelId: string; limit: number }) => {
      console.log(`Agent calling getChannelHistory for channel ${channelId}...`);
      return await mcpClient.getMessages(channelId, limit);
    },
  }),
  
  getThreadReplies: (tool as any)({
    description: 'Fetch all replies within a specific message thread.',
    parameters: z.object({
      channelId: z.string().describe('The Slack channel ID'),
      threadTs: z.string().describe('The parent message timestamp (e.g. 1782035771.000100)'),
    }),
    execute: async ({ channelId, threadTs }: { channelId: string; threadTs: string }) => {
      console.log(`Agent calling getThreadReplies for thread ${threadTs} in channel ${channelId}...`);
      return await mcpClient.getThread(channelId, threadTs);
    },
  }),

  postMessage: (tool as any)({
    description: 'Post a new message to a Slack channel.',
    parameters: z.object({
      channelId: z.string().describe('The Slack channel ID'),
      text: z.string().describe('The message content to post'),
    }),
    execute: async ({ channelId, text }: { channelId: string; text: string }) => {
      console.log(`Agent calling postMessage to channel ${channelId}...`);
      return await mcpClient.sendMessage(channelId, text);
    },
  }),

  replyToThread: (tool as any)({
    description: 'Reply to a specific message thread in a Slack channel.',
    parameters: z.object({
      channelId: z.string().describe('The Slack channel ID'),
      threadTs: z.string().describe('The parent message timestamp (thread_ts)'),
      text: z.string().describe('The reply content'),
    }),
    execute: async ({ channelId, threadTs, text }: { channelId: string; threadTs: string; text: string }) => {
      console.log(`Agent calling replyToThread for thread ${threadTs} in channel ${channelId}...`);
      return await mcpClient.replyInThread(channelId, threadTs, text);
    },
  }),
};

/**
 * Orchestrator chat interface
 */
export async function chatWithSlack(messages: any[]) {
  // If no API key, execute in Simulated Mode
  if (!openaiProvider) {
    return await runSimulation(messages);
  }

  try {
    const response = await generateText({
      model: openaiProvider(OPENAI_MODEL_NAME),
      system: SYSTEM_PROMPT,
      messages,
      tools: agentTools,
      maxSteps: 5, // Allow multi-step tool calls
    } as any);

    return {
      text: response.text,
      toolCalls: response.toolCalls,
      toolResults: response.toolResults,
    };
  } catch (error) {
    console.error('Error in agent-orchestrator.chatWithSlack:', error);
    return await runSimulation(messages);
  }
}

/**
 * Streaming version of chat with Slack
 */
export async function streamChatWithSlack(messages: any[]) {
  if (!openaiProvider) {
    // If no API key, return mock stream response
    return createSimulatedStream(messages);
  }

  const result = await streamText({
    model: openaiProvider(OPENAI_MODEL_NAME),
    system: SYSTEM_PROMPT,
    messages,
    tools: agentTools,
    maxSteps: 5,
  } as any);

  return result.toTextStreamResponse();
}

/**
 * Local simulation in case LLM keys are missing.
 * Analyzes Slack data directly and generates a structured summary.
 */
async function runSimulation(messages: any[]): Promise<any> {
  const lastMessage = messages[messages.length - 1]?.content || '';
  console.log(`Running local simulation for query: "${lastMessage}"`);

  try {
    // 1. Get channels
    const channels = await slackClient.listChannels();
    
    // 2. Identify target channel from query or default to C0BC5RE0DQC
    let targetChannel = channels.find((c: any) => 
      lastMessage.toLowerCase().includes(c.name.toLowerCase()) || 
      lastMessage.toLowerCase().includes(c.id.toLowerCase())
    );
    
    // Fallback to default channel ID
    const defaultChannelId = process.env.NEXT_PUBLIC_SLACK_DEFAULT_CHANNEL || 'C0BC5RE0DQC';
    if (!targetChannel) {
      targetChannel = channels.find((c: any) => c.id === defaultChannelId) || channels[0];
    }

    if (!targetChannel) {
      return {
        text: `### Summary\nI couldn't find any channels in your workspace. Please make sure the Slack MCP server is running and the bot is added to your workspace.\n\n### Recommendations\n- Verify your Bot OAuth Token.\n- Invite the bot user (@guess_it) to public channels.`,
      };
    }

    // 3. Fetch history
    let messagesHistory: any[] = [];
    try {
      messagesHistory = await slackClient.getChannelHistory(targetChannel.id, 30);
    } catch (err) {
      console.warn(`Could not read history for channel ${targetChannel.name}:`, err);
    }

    if (messagesHistory.length === 0) {
      return {
        text: `### Summary\nSuccessfully connected to channel **#${targetChannel.name}** but found no recent messages (or the bot hasn't been invited to the channel yet).\n\n### Recommendations\n- Run \`/invite @guess_it\` in **#${targetChannel.name}** inside your Slack client.\n- Post a few messages and try again!\n\n### Sources\n- Channel: #${targetChannel.name} (${targetChannel.id})`,
      };
    }

    // 4. Perform direct heuristic parsing of messages
    const participants = new Set<string>();
    const actionItems: string[] = [];
    const decisions: string[] = [];
    const announcements: string[] = [];
    
    // Reverse history to read chronologically
    const chronologicalMessages = [...messagesHistory].reverse();

    for (const msg of chronologicalMessages) {
      if (msg.user) {
        participants.add(msg.user);
      }
      
      const text = msg.text || '';
      
      // Parse Action Items
      if (
        text.toLowerCase().includes('will') || 
        text.toLowerCase().includes('need to') || 
        text.toLowerCase().includes('action item') ||
        text.toLowerCase().includes('todo') ||
        text.toLowerCase().includes('task')
      ) {
        actionItems.push(text);
      }

      // Parse Decisions
      if (
        text.toLowerCase().includes('decided') || 
        text.toLowerCase().includes('agreed') || 
        text.toLowerCase().includes('approved') ||
        text.toLowerCase().includes('okayed')
      ) {
        decisions.push(text);
      }

      // Announcements
      if (
        text.toLowerCase().includes('announcement') ||
        text.toLowerCase().includes('important') ||
        text.toLowerCase().includes('pleased to announce')
      ) {
        announcements.push(text);
      }
    }

    // Resolve participant names if possible
    const resolvedParticipants: string[] = [];
    try {
      const usersList = await slackClient.getUsers();
      participants.forEach((userId) => {
        const user = usersList.find((u: any) => u.id === userId);
        resolvedParticipants.push(user ? `@${user.real_name || user.name}` : userId);
      });
    } catch {
      participants.forEach(id => resolvedParticipants.push(`User ${id}`));
    }

    // 5. Structure simulated output
    let outputText = `> [!NOTE]\n> **Simulated AI Mode Active**: Since \`OPENAI_API_KEY\` is not set, this response is generated by our local heuristic engine analyzing real-time Slack data.\n\n`;
    
    outputText += `### Summary\nAnalyzed the last **${messagesHistory.length} messages** in **#${targetChannel.name}** (ID: \`${targetChannel.id}\`). The conversation focuses on collaboration and updates in the channel.\n\n`;

    outputText += `### Key Decisions\n`;
    if (decisions.length > 0) {
      decisions.slice(0, 5).forEach((dec, index) => {
        outputText += `${index + 1}. "${dec.substring(0, 120)}${dec.length > 120 ? '...' : ''}"\n`;
      });
    } else {
      outputText += `- No explicitly stated decisions detected in the recent messages.\n`;
    }
    outputText += `\n`;

    outputText += `### Participants\n`;
    if (resolvedParticipants.length > 0) {
      outputText += resolvedParticipants.map(p => `- ${p}`).join('\n') + '\n';
    } else {
      outputText += `- No users identified.\n`;
    }
    outputText += `\n`;

    outputText += `### Action Items\n`;
    if (actionItems.length > 0) {
      actionItems.slice(0, 5).forEach((action, index) => {
        outputText += `${index + 1}. **Task**: "${action.substring(0, 100)}${action.length > 100 ? '...' : ''}"\n`;
      });
    } else {
      outputText += `- No clear action items parsed. Example: "John will update the documentation."\n`;
    }
    outputText += `\n`;

    outputText += `### Recommendations & Next Steps\n`;
    outputText += `- **Engage team**: Invite more colleagues to participate in the conversation.\n`;
    outputText += `- **Verify Tasks**: Create Kanban cards for any open items above.\n`;
    outputText += `- **Schedule Digest**: Set up a daily summary report in the Daily Digest module.\n\n`;

    outputText += `### Sources\n`;
    chronologicalMessages.slice(-5).forEach((msg) => {
      const timeStr = new Date(parseFloat(msg.ts) * 1000).toLocaleString();
      outputText += `- **${msg.user || 'Unknown'}** [${timeStr}]: "${msg.text?.substring(0, 80)}${msg.text && msg.text.length > 80 ? '...' : ''}"\n`;
    });

    return {
      text: outputText,
    };
  } catch (error: any) {
    return {
      text: `### Summary\nFailed to compile a simulated workspace summary. \n\n**Error**: ${error.message}\n\n### Recommendations\n- Make sure the Slack Bot OAuth token is configured correctly.\n- Invite the bot user to target channels.`,
    };
  }
}

/**
 * Helper to stream response in simulation mode
 */
function createSimulatedStream(messages: any[]): Response {
  const encoder = new TextEncoder();
  const customStream = new ReadableStream({
    async start(controller) {
      const result = await runSimulation(messages);
      const chunks = result.text.match(/.{1,8}/g) || [result.text];
      
      for (const chunk of chunks) {
        // Vercel AI SDK text stream protocol format: 0:"chunk text\n"
        const formattedChunk = `0:${JSON.stringify(chunk)}\n`;
        controller.enqueue(encoder.encode(formattedChunk));
        await new Promise(resolve => setTimeout(resolve, 15));
      }
      
      controller.close();
    }
  });

  return new Response(customStream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
