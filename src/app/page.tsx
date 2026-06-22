'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const checkUser = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          router.replace('/chat');
        } else {
          // If no session, check if we have a locally saved demo user session
          const localUser = localStorage.getItem('demo-user-session');
          if (localUser) {
            router.replace('/chat');
          } else {
            router.replace('/auth');
          }
        }
      } catch (err) {
        console.warn('Supabase Auth lookup error, defaulting to auth page:', err);
        router.replace('/auth');
      }
    };

    checkUser();
  }, [router]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#090B11]">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
        <p className="text-sm font-medium text-slate-400">Loading Workspace...</p>
      </div>
    </div>
  );
}
