import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://svjszwxgupwywfxihhuc.supabase.co';
const supabaseAnonKey = 'sb_publishable_3hRUij9hB1sXSJkZt3aGOw_FY2sNsQl';

const nonRetryableFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  try {
    console.log('Fetching:', input);
    return await fetch(input, init);
  } catch (err) {
    console.warn('Fetch failed, returning 400.');
    return new Response(JSON.stringify({ 
      error: 'invalid_grant', 
      error_description: 'Database offline.' 
    }), {
      status: 400,
      statusText: 'Bad Request',
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

const client = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  },
  global: {
    fetch: nonRetryableFetch
  }
});

async function main() {
  console.log('Calling getSession() on real client...');
  const timeout = setTimeout(() => {
    console.error('HANG DETECTED!');
    process.exit(1);
  }, 5000);
  
  try {
    const res = await client.auth.getSession();
    clearTimeout(timeout);
    console.log('Success! Result:', res);
  } catch (e) {
    clearTimeout(timeout);
    console.error('Failed:', e);
  }
}

main();
