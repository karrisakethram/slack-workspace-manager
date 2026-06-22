'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  MessageSquare,
  Search,
  BookOpen,
  Calendar,
  Layers,
  BarChart2,
  PenTool,
  Settings,
  LogOut,
  Hash,
  Activity,
  ChevronDown,
  User,
  Compass,
  FileText
} from 'lucide-react';
import { motion } from 'framer-motion';

const NAV_ITEMS = [
  { href: '/chat', label: 'AI Chat', icon: MessageSquare, color: 'text-violet-400' },
  { href: '/search', label: 'Message Search', icon: Search, color: 'text-indigo-400' },
  { href: '/summaries', label: 'Channel Summaries', icon: BookOpen, color: 'text-emerald-400' },
  { href: '/digest', label: 'Daily Digest', icon: FileText, color: 'text-amber-400' },
  { href: '/action-items', label: 'Action Items', icon: Layers, color: 'text-rose-400' },
  { href: '/analytics', label: 'Slack Analytics', icon: BarChart2, color: 'text-cyan-400' },
  { href: '/kb', label: 'Knowledge Base', icon: Compass, color: 'text-teal-400' },
  { href: '/composer', label: 'Message Composer', icon: PenTool, color: 'text-fuchsia-400' },
  { href: '/settings', label: 'System Settings', icon: Settings, color: 'text-slate-400' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [channels, setChannels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setUser({
            email: session.user.email,
            fullName: session.user.user_metadata?.full_name || 'Slack Member',
            avatarUrl: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${session.user.id}`,
            id: session.user.id
          });
        } else {
          const demoUser = localStorage.getItem('demo-user-session');
          if (demoUser) {
            setUser(JSON.parse(demoUser));
          } else {
            router.replace('/auth');
          }
        }
      } catch (err) {
        console.warn('Session query failed, loading demo fallback', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, [router]);

  useEffect(() => {
    const fetchChannels = async () => {
      try {
        // Fetch real channels via direct Slack API fallback
        const listRes = await fetch('/api/summaries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channelId: 'list_only' }),
        }).catch(() => null);

        let slackChannels = [
          { id: 'C0BC5RE0DQC', name: 'new-channel' },
          { id: 'C0BC5RBLUGL', name: 'all-saketh-ram-karri' },
          { id: 'C0BCWEZ7ZCY', name: 'social' }
        ];

        if (listRes && listRes.ok) {
          const data = await listRes.json();
          if (data.success && data.channels && data.channels.length > 0) {
            slackChannels = data.channels;
          }
        }

        setChannels(slackChannels);
      } catch (e) {
        console.error('Failed to list channels in layout:', e);
      }
    };
    fetchChannels();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('demo-user-session');
    router.replace('/auth');
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#090B11]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-[#090B11] text-slate-100 overflow-hidden">
      {/* LEFT SIDEBAR */}
      <aside className="w-64 border-r border-white/5 bg-[#0D0F16] flex flex-col shrink-0">
        {/* Workspace Brand */}
        <div className="h-16 px-4 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-violet-600 flex items-center justify-center font-bold text-sm text-white">S</div>
            <div>
              <span className="font-semibold text-sm block leading-tight text-slate-200">Saketh Ram Karri</span>
              <span className="text-3xs text-emerald-400 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
                Slack Workspace Connected
              </span>
            </div>
          </div>
        </div>

        {/* User profile capsule */}
        <div className="p-3 border-b border-white/5">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5 border border-white/5">
            <img 
              src={user?.avatarUrl || `https://api.dicebear.com/7.x/pixel-art/svg?seed=fallback`} 
              alt="User avatar" 
              className="h-8 w-8 rounded bg-slate-800"
            />
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold text-slate-200 block truncate">{user?.fullName || 'Slack User'}</span>
              <span className="text-3xs text-slate-400 block truncate">{user?.email || 'user@company.com'}</span>
            </div>
          </div>
        </div>

        {/* Modules navigation */}
        <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-1">
          <span className="px-3 text-3xs font-semibold uppercase tracking-wider text-slate-500 block mb-2">Modules</span>
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link 
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-lg transition-all duration-150 cursor-pointer ${
                  isActive 
                    ? 'bg-violet-600/10 text-violet-300 border-l-2 border-violet-500' 
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-violet-400' : item.color}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Active channels list */}
          <div className="pt-6">
            <span className="px-3 text-3xs font-semibold uppercase tracking-wider text-slate-500 block mb-2">Slack Channels</span>
            <div className="space-y-0.5">
              {channels.map((ch) => (
                <Link
                  key={ch.id}
                  href={`/summaries?channelId=${ch.id}`}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-400 hover:bg-white/5 hover:text-slate-200 rounded-lg transition-all"
                >
                  <Hash className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{ch.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </nav>

        {/* Logout bottom area */}
        <div className="p-3 border-t border-white/5">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/5 hover:text-rose-300 rounded-lg transition-all cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Header grid */}
        <header className="h-16 px-6 border-b border-white/5 bg-[#0D0F16]/50 flex items-center justify-between shrink-0">
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">
            {NAV_ITEMS.find(n => pathname.startsWith(n.href))?.label || 'Slack Workspace Manager'}
          </h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-3xs text-emerald-400 font-semibold uppercase tracking-wider">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
              MCP Stdio Client Online
            </div>
          </div>
        </header>

        {/* Module Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#090B11]">
          {children}
        </div>
      </main>
    </div>
  );
}
