'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Mail, Lock, Shield, ArrowRight, User } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AuthPage() {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });
        if (error) throw error;
        
        // Try creating public profiles entry manually
        if (data.user) {
          await supabase.from('slack_profiles').upsert({
            id: data.user.id,
            full_name: fullName || 'Slack User',
            email: email,
            avatar_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(email)}`,
          });
        }
        
        setErrorMsg('Sign up successful! Please check your email for confirmation, or enter using Demo Mode.');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        
        // Logged in
        if (data.user) {
          await supabase.from('slack_profiles').upsert({
            id: data.user.id,
            full_name: data.user.user_metadata?.full_name || 'Slack User',
            email: email,
          });
        }
        router.push('/chat');
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      setErrorMsg(err.message || 'Authentication failed. Try Demo Mode.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoBypass = () => {
    // Save fake session details in localStorage for simulation
    localStorage.setItem(
      'demo-user-session',
      JSON.stringify({
        id: 'demo-user-id-007',
        email: 'demo@slackworkspace.ai',
        fullName: 'Saketh Developer',
        avatarUrl: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=saketh',
      })
    );
    router.push('/chat');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 bg-[#090B11]">
      {/* Decorative gradient glowing spots */}
      <div className="absolute top-1/4 left-1/4 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/10 blur-[120px]"></div>
      <div className="absolute bottom-1/4 right-1/4 h-96 w-96 translate-x-1/2 translate-y-1/2 rounded-full bg-emerald-500/5 blur-[120px]"></div>

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="z-10 w-full max-w-md"
      >
        {/* Brand header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600/20 border border-violet-500/20 text-violet-400">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Slack Workspace Manager</h1>
          <p className="mt-1.5 text-sm text-slate-400">AI-Powered Slack Workspace Intelligence</p>
        </div>

        {/* Card Panel */}
        <div className="glass-panel border border-white/5 rounded-2xl p-6 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-6">
            {isSignUp ? 'Create a secure workspace account' : 'Sign in to your account'}
          </h2>

          <form onSubmit={handleAuth} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="John Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full glass-input pl-10 pr-4 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full glass-input pl-10 pr-4 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full glass-input pl-10 pr-4 py-2 text-sm"
                />
              </div>
            </div>

            {errorMsg && (
              <div className={`p-3 rounded-lg text-xs leading-relaxed ${errorMsg.includes('successful') ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium py-2 px-4 text-sm transition-all duration-200 shadow-lg shadow-violet-600/20 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                <>
                  <span>{isSignUp ? 'Register Account' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Toggle form type */}
          <div className="mt-4 text-center">
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-xs text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
            >
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </button>
          </div>

          <div className="relative my-6 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/5"></div>
            </div>
            <span className="relative bg-[#161a23] px-3 text-2xs text-slate-500 uppercase tracking-widest">Or Sandbox</span>
          </div>

          {/* Bypass button for quick preview */}
          <button
            onClick={handleDemoBypass}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 py-2 px-4 text-sm transition-all duration-200 cursor-pointer"
          >
            <span>Enter Demo Mode (No Setup Required)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
