import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createClient } from '@supabase/supabase-js';

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN || '';
const SLACK_TEAM_ID = process.env.SLACK_TEAM_ID || '';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

async function testDatabase() {
  console.log('Testing Supabase Connection...');
  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  try {
    const { data, error } = await supabase.from('slack_profiles').select('*').limit(1);
    if (error) {
      console.log('Supabase check completed (table not created yet, which is expected before migration):', error.message);
    } else {
      console.log('Supabase connection successful! Profiles count:', data?.length);
    }
  } catch (err: any) {
    console.error('Supabase connection failed:', err.message);
  }
}

async function testMcp() {
  console.log('\nTesting Slack MCP Server Handshake...');
  const isWindows = process.platform === 'win32';
  const command = isWindows ? 'npx.cmd' : 'npx';
  
  const transport = new StdioClientTransport({
    command,
    args: ['-y', '@modelcontextprotocol/server-slack'],
    env: {
      ...process.env,
      SLACK_BOT_TOKEN,
      SLACK_TEAM_ID,
    },
  });

  const client = new Client(
    { name: 'mcp-verification-client', version: '1.0.0' },
    { capabilities: {} }
  );

  try {
    await client.connect(transport);
    console.log('MCP Handshake Success!');
    
    console.log('Calling slack_list_channels...');
    const result = await client.callTool({
      name: 'slack_list_channels',
      arguments: {},
    });
    
    console.log('Tool response received successfully!');
    console.log('Raw response text:', (result as any).content[0].text);
    
    // Parse and inspect structure
    const parsed = JSON.parse((result as any).content[0].text);
    const channels = Array.isArray(parsed) ? parsed : (parsed.channels || []);
    console.log(`Found ${channels.length} channels:`, channels.map((c: any) => c.name));
    
  } catch (err: any) {
    console.error('MCP check failed:', err);
  } finally {
    try {
      transport.close();
    } catch {}
    console.log('MCP Check finished.');
  }
}

async function main() {
  await testDatabase();
  await testMcp();
}

main();
