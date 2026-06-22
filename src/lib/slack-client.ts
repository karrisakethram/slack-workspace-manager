const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN || '';
const SLACK_API_BASE = 'https://slack.com/api';

async function slackFetch(endpoint: string, options: RequestInit = {}) {
  const headers = {
    'Authorization': `Bearer ${SLACK_BOT_TOKEN}`,
    'Content-Type': options.body instanceof URLSearchParams 
      ? 'application/x-www-form-urlencoded' 
      : 'application/json; charset=utf-8',
    ...options.headers,
  };

  const response = await fetch(`${SLACK_API_BASE}/${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(`Slack API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  if (!data.ok) {
    throw new Error(`Slack API application error: ${data.error}`);
  }

  return data;
}

export const slackClient = {
  /**
   * List all public channels in the workspace
   */
  async listChannels() {
    try {
      const data = await slackFetch('conversations.list?types=public_channel&exclude_archived=true');
      return data.channels || [];
    } catch (error) {
      console.error('Error in slackClient.listChannels:', error);
      throw error;
    }
  },

  /**
   * Fetch details of a specific channel
   */
  async getChannelInfo(channelId: string) {
    try {
      const data = await slackFetch(`conversations.info?channel=${channelId}`);
      return data.channel;
    } catch (error) {
      console.error(`Error in slackClient.getChannelInfo for ${channelId}:`, error);
      throw error;
    }
  },

  /**
   * Fetch messages from a channel history
   */
  async getChannelHistory(channelId: string, limit = 50, latest?: string) {
    try {
      let url = `conversations.history?channel=${channelId}&limit=${limit}`;
      if (latest) {
        url += `&latest=${latest}`;
      }
      const data = await slackFetch(url);
      return data.messages || [];
    } catch (error) {
      console.error(`Error in slackClient.getChannelHistory for ${channelId}:`, error);
      throw error;
    }
  },

  /**
   * Fetch all replies in a message thread
   */
  async getThreadReplies(channelId: string, threadTs: string) {
    try {
      const data = await slackFetch(`conversations.replies?channel=${channelId}&ts=${threadTs}`);
      return data.messages || [];
    } catch (error) {
      console.error(`Error in slackClient.getThreadReplies for ${channelId} thread ${threadTs}:`, error);
      throw error;
    }
  },

  /**
   * Post a message to a channel or thread
   */
  async postMessage(channelId: string, text: string, threadTs?: string) {
    try {
      const body = {
        channel: channelId,
        text,
        ...(threadTs ? { thread_ts: threadTs } : {}),
      };

      const data = await slackFetch('chat.postMessage', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      return data.message;
    } catch (error) {
      console.error(`Error in slackClient.postMessage to ${channelId}:`, error);
      throw error;
    }
  },

  /**
   * List workspace users
   */
  async getUsers() {
    try {
      const data = await slackFetch('users.list');
      return data.members || [];
    } catch (error) {
      console.error('Error in slackClient.getUsers:', error);
      throw error;
    }
  },

  /**
   * Get user profile details
   */
  async getUserProfile(userId: string) {
    try {
      const data = await slackFetch(`users.info?user=${userId}`);
      return data.user;
    } catch (error) {
      console.error(`Error in slackClient.getUserProfile for ${userId}:`, error);
      throw error;
    }
  },

  /**
   * Schedule a message to be posted to a channel at a future time
   */
  async scheduleMessage(channelId: string, text: string, postAtTimestamp: number) {
    try {
      const body = {
        channel: channelId,
        text,
        post_at: Math.floor(postAtTimestamp).toString(),
      };
      const data = await slackFetch('chat.scheduleMessage', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      return data;
    } catch (error) {
      console.error(`Error in slackClient.scheduleMessage to ${channelId}:`, error);
      throw error;
    }
  }
};
