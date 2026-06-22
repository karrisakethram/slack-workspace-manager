import { supabase } from '../lib/supabase';

async function test() {
  console.log('Calling supabase.auth.getSession()...');
  
  // Set a timeout to make sure we detect if it hangs
  const timeout = setTimeout(() => {
    console.error('TIMED OUT! getSession() hung and did not resolve.');
    process.exit(1);
  }, 5000);

  try {
    const res = await supabase.auth.getSession();
    clearTimeout(timeout);
    console.log('getSession() completed successfully!');
    console.log('Result:', JSON.stringify(res, null, 2));
  } catch (err) {
    clearTimeout(timeout);
    console.error('getSession() rejected with error:', err);
  }
}

test();
