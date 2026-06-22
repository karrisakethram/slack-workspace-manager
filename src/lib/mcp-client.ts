import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { slackClient } from './slack-client';

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN || '';
const SLACK_TEAM_ID = process.env.SLACK_TEAM_ID || '';

// TypeScript declaration for global client caching in Next.js hot-reloading
declare global {
  var mcpClientManager: McpClientManager | undefined;
}

class McpClientManager {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private isConnecting = false;

  constructor() {
    console.log('McpClientManager initialized');
  }

  async connect(): Promise<Client> {
    if (this.client) {
      return this.client;
    }

    if (this.isConnecting) {
      // Wait for existing connection attempt
      while (this.isConnecting) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (this.client) return this.client;
    }

    this.isConnecting = true;
    try {
      console.log('Spawning Slack MCP Server...');

      // On Windows, commands like 'npx' must be run through a shell or as 'npx.cmd'
      const isWindows = process.platform === 'win32';
      const command = isWindows ? 'npx.cmd' : 'npx';
      
      this.transport = new StdioClientTransport({
        command,
        args: ['-y', '@modelcontextprotocol/server-slack'],
        env: {
          ...process.env,
          SLACK_BOT_TOKEN,
          SLACK_TEAM_ID,
        },
      });

      const client = new Client(
        { name: 'slack-workspace-manager-client', version: '1.0.0' },
        { capabilities: {} }
      );

      await client.connect(this.transport);
      this.client = client;
      console.log('Successfully connected to Slack MCP Server!');
      return this.client;
    } catch (error) {
      console.error('Failed to connect to Slack MCP Server:', error);
      this.cleanup();
      throw error;
    } finally {
      this.isConnecting = false;
    }
  }

  private cleanup() {
    try {
      if (this.transport) {
        this.transport.close();
      }
    } catch (e) {
      console.error('Error closing transport:', e);
    }
    this.client = null;
    this.transport = null;
  }

  /**
   * Helper to execute a tool, falling back to direct Slack REST API if MCP is down
   */
  async callTool(name: string, args: any): Promise<any> {
    try {
      const client = await this.connect();
      const response = await client.callTool({
        name,
        arguments: args,
      });
      return response;
    } catch (error) {
      console.error(`MCP execution failed for tool '${name}'. Falling back to Direct Slack API. Error:`, error);
      return this.executeFallback(name, args);
    }
  }

  /**
   * Execute fallback REST operations
   */
  private async executeFallback(toolName: string, args: any): Promise<any> {
    const textResult = (obj: any) => ({
      content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }],
    });

    switch (toolName) {
      case 'slack_list_channels':
        const channels = await slackClient.listChannels();
        return textResult(channels);
      
      case 'slack_get_channel_history':
        const history = await slackClient.getChannelHistory(args.channelId, args.limit || 50);
        return textResult(history);

      case 'slack_get_thread_replies':
        const replies = await slackClient.getThreadReplies(args.channelId, args.threadTs);
        return textResult(replies);

      case 'slack_post_message':
        const message = await slackClient.postMessage(args.channelId, args.text);
        return textResult(message);

      case 'slack_reply_to_thread':
        const threadMsg = await slackClient.postMessage(args.channelId, args.text, args.threadTs);
        return textResult(threadMsg);

      case 'slack_get_users':
        const users = await slackClient.getUsers();
        return textResult(users);

      case 'slack_get_user_profile':
        const profile = await slackClient.getUserProfile(args.userId);
        return textResult(profile);

      default:
        throw new Error(`No direct fallback implemented for tool: ${toolName}`);
    }
  }

  // Wrapper helpers
  async getChannels() {
    const res = await this.callTool('slack_list_channels', {});
    const parsed = JSON.parse(res.content[0].text);
    return Array.isArray(parsed) ? parsed : (parsed.channels || []);
  }

  async getMessages(channelId: string, limit = 50) {
    const res = await this.callTool('slack_get_channel_history', { channelId, limit });
    const parsed = JSON.parse(res.content[0].text);
    return Array.isArray(parsed) ? parsed : (parsed.messages || []);
  }

  async getThread(channelId: string, threadTs: string) {
    const res = await this.callTool('slack_get_thread_replies', { channelId, threadTs });
    const parsed = JSON.parse(res.content[0].text);
    return Array.isArray(parsed) ? parsed : (parsed.messages || []);
  }

  async sendMessage(channelId: string, text: string) {
    const res = await this.callTool('slack_post_message', { channelId, text });
    const parsed = JSON.parse(res.content[0].text);
    return parsed.message || parsed;
  }

  async replyInThread(channelId: string, threadTs: string, text: string) {
    const res = await this.callTool('slack_reply_to_thread', { channelId, threadTs, text });
    const parsed = JSON.parse(res.content[0].text);
    return parsed.message || parsed;
  }

  async getUsers() {
    try {
      const res = await this.callTool('slack_get_users', {});
      const parsed = JSON.parse(res.content[0].text);
      return Array.isArray(parsed) ? parsed : (parsed.members || []);
    } catch {
      return await slackClient.getUsers();
    }
  }

  async getUserProfile(userId: string) {
    const res = await this.callTool('slack_get_user_profile', { userId });
    const parsed = JSON.parse(res.content[0].text);
    return parsed.user || parsed;
  }
}

// Export singleton
if (!global.mcpClientManager) {
  global.mcpClientManager = new McpClientManager();
}

export const mcpClient = global.mcpClientManager;
export default mcpClient;
