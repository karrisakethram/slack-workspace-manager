import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// local storage helper for mock database tables
const mockStorage = {
  get: (key: string) => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  },
  set: (key: string, data: any) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(data));
  }
};

// Create a mock Supabase client that mirrors all auth and database operations
const createMockSupabase = () => {
  console.log('Using Resilient Local Mock Supabase Client.');
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signUp: async ({ email, options }: any) => {
        const user = { 
          id: 'demo-user-id-007', 
          email, 
          user_metadata: { full_name: options?.data?.full_name || 'Demo User' } 
        };
        return { data: { user }, error: null };
      },
      signInWithPassword: async ({ email }: any) => {
        const user = { 
          id: 'demo-user-id-007', 
          email, 
          user_metadata: { full_name: 'Demo User' } 
        };
        return { data: { user }, error: null };
      },
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } })
    },
    from: (table: string) => {
      return {
        select: () => {
          const data = mockStorage.get(table);
          const chain = {
            order: () => ({
              data,
              error: null,
              then: (cb: any) => cb({ data, error: null })
            }),
            limit: () => ({
              data: data.slice(0, 1),
              error: null,
              then: (cb: any) => cb({ data: data.slice(0, 1), error: null })
            }),
            data,
            error: null,
            then: (cb: any) => cb({ data, error: null })
          };
          return chain;
        },
        insert: (item: any) => {
          const items = mockStorage.get(table);
          const newItem = { 
            id: crypto.randomUUID(), 
            created_at: new Date().toISOString(), 
            ...item 
          };
          items.unshift(newItem);
          mockStorage.set(table, items);
          
          const chain = {
            select: () => ({
              single: () => ({ data: newItem, error: null }),
              data: [newItem],
              error: null,
              then: (cb: any) => cb({ data: newItem, error: null })
            }),
            data: [newItem],
            error: null,
            then: (cb: any) => cb({ data: [newItem], error: null })
          };
          return chain;
        },
        update: (changes: any) => {
          return {
            eq: (column: string, value: any) => {
              const items = mockStorage.get(table);
              const updated = items.map((i: any) => i[column] === value ? { ...i, ...changes, updated_at: new Date().toISOString() } : i);
              mockStorage.set(table, updated);
              const singleUpdated = updated.find((i: any) => i[column] === value);
              
              const chain = {
                select: () => ({
                  single: () => ({ data: singleUpdated, error: null }),
                  then: (cb: any) => cb({ data: singleUpdated, error: null })
                }),
                data: [singleUpdated],
                error: null,
                then: (cb: any) => cb({ data: [singleUpdated], error: null })
              };
              return chain;
            }
          };
        },
        delete: () => {
          return {
            eq: (column: string, value: any) => {
              const items = mockStorage.get(table);
              const filtered = items.filter((i: any) => i[column] !== value);
              mockStorage.set(table, filtered);
              return { 
                error: null,
                then: (cb: any) => cb({ error: null })
              };
            }
          };
        }
      };
    }
  } as any;
};

// Check if we should enforce mock mode
const useMock = !supabaseUrl || !supabaseAnonKey || (typeof window !== 'undefined' && localStorage.getItem('demo-user-session') !== null);

let isOffline = false;
let realClient: any = null;
const mockClient = createMockSupabase();

if (!useMock) {
  try {
    // Non-retryable fetch interceptor (returns 400 with a timeout, stopping hangs and AuthRetryableFetchError)
    const nonRetryableFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200); // 1.2s timeout

      try {
        const response = await fetch(input, {
          ...init,
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        
        if (response.status >= 500) {
          console.warn(`Supabase server returned error ${response.status}. Switching to mock client.`);
          isOffline = true;
        }
        return response;
      } catch (err) {
        clearTimeout(timeoutId);
        console.warn('Supabase request failed or timed out. Switching to mock client.', err);
        isOffline = true;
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

    realClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: false, // Disable auto background refresh polling to stop console logs
        detectSessionInUrl: false
      },
      global: {
        fetch: nonRetryableFetch
      }
    });
  } catch (e) {
    console.warn('Failed to construct Supabase client, defaulting to mock.', e);
    isOffline = true;
  }
}

// Export a Proxy that routes to the mock client if offline or configured for mock
export const supabase = new Proxy({} as any, {
  get(target, prop) {
    const activeClient = (useMock || isOffline) ? mockClient : (realClient || mockClient);
    return activeClient[prop];
  }
});

export default supabase;
