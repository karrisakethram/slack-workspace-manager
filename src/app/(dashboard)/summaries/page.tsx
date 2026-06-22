'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  BookOpen, 
  Hash, 
  Zap, 
  CheckCircle2, 
  AlertTriangle, 
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Save,
  MessageSquare
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function SummariesPage() {
  const searchParams = useSearchParams();
  const queryChannelId = searchParams.get('channelId') || '';

  const [channelId, setChannelId] = useState('C0BC5RE0DQC');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (queryChannelId) {
      setChannelId(queryChannelId);
      handleGenerate(queryChannelId);
    }
  }, [queryChannelId]);

  const handleGenerate = async (targetId = channelId) => {
    if (!targetId) return;
    setLoading(true);
    setErrorMsg('');
    setSummary(null);

    try {
      const response = await fetch('/api/summaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: targetId
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate summary');
      }

      setSummary(data.summary);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Verification Error: Check database schemas or Slack Bot permissions.');
    } finally {
      setLoading(false);
    }
  };

  const getSentimentBadge = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-2xs font-semibold">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Positive Sentiment</span>
          </div>
        );
      case 'negative':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-2xs font-semibold">
            <TrendingDown className="h-3.5 w-3.5" />
            <span>Negative / Blocked</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-500/10 border border-slate-500/20 text-slate-400 text-2xs font-semibold">
            <Minus className="h-3.5 w-3.5" />
            <span>Neutral / Steady</span>
          </div>
        );
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Channel Intelligence Summaries</h1>
        <p className="text-xs text-slate-400">Generate executive briefs, extract decisions, tasks, and sentiment indicators.</p>
      </div>

      {/* Channel selector panel */}
      <div className="glass-panel border border-white/5 rounded-2xl p-5 shadow-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Hash className="h-4.5 w-4.5 text-violet-400" />
          <span className="text-xs font-semibold text-slate-300">Select Channel:</span>
          <select
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
            className="bg-slate-900 border border-white/5 text-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-500"
          >
            <option value="C0BC5RE0DQC">#new-channel</option>
            <option value="C0BC5RBLUGL">#all-saketh-ram-karri</option>
            <option value="C0BCWEZ7ZCY">#social</option>
          </select>
        </div>

        <button
          onClick={() => handleGenerate()}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs transition cursor-pointer disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5" />
          <span>{loading ? 'Analyzing...' : 'Generate Executive Summary'}</span>
        </button>
      </div>

      {/* Main summary view */}
      <div className="flex-1">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
            <p className="text-xs text-slate-400 font-medium">Running Natural Language Processing on channel logs...</p>
          </div>
        )}

        {errorMsg && (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 leading-relaxed max-w-xl mx-auto">
            <h4 className="font-bold mb-1.5 flex items-center gap-2"><AlertTriangle className="h-4.5 w-4.5" /> Summary Generation Failed</h4>
            <p className="mb-3">{errorMsg}</p>
            <span className="text-3xs text-rose-400/80 block border-t border-rose-500/10 pt-2 font-mono">
              Recommendation: Run the SQL setup script in your Supabase SQL editor to create target tables.
            </span>
          </div>
        )}

        {!loading && !summary && !errorMsg && (
          <div className="text-center py-20 bg-white/2 border border-white/5 rounded-2xl">
            <BookOpen className="h-10 w-10 text-slate-600 mx-auto mb-3" />
            <p className="text-xs text-slate-400 font-medium">No active brief compiled.</p>
            <p className="text-3xs text-slate-500 mt-1">Select a channel above and click "Generate Executive Summary" to fetch history.</p>
          </div>
        )}

        {summary && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-3 gap-6"
          >
            {/* Left Col (2 cols wide): Main Summary & Topics */}
            <div className="col-span-2 space-y-6">
              {/* Executive summary brief */}
              <div className="glass-card p-6 space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h3 className="text-sm font-semibold text-slate-200">Executive Summary</h3>
                  {getSentimentBadge(summary.sentiment)}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-light">{summary.executiveSummary}</p>
              </div>

              {/* Topics list */}
              <div className="glass-card p-6 space-y-4">
                <h3 className="text-sm font-semibold text-slate-200 border-b border-white/5 pb-2">Topics Discussed</h3>
                <div className="space-y-4">
                  {summary.topics.map((topic: any, idx: number) => (
                    <div key={idx} className="flex gap-3 items-start p-3.5 rounded-lg bg-white/2 border border-white/5">
                      <div className="h-6 w-6 rounded bg-violet-600/10 flex items-center justify-center font-bold text-3xs text-violet-400 border border-violet-500/10 shrink-0">
                        {idx + 1}
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-200 block mb-0.5">{topic.category}</span>
                        <span className="text-2xs text-slate-400 leading-relaxed block">{topic.description}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Col: Decisions, Action Items, Risks */}
            <div className="col-span-1 space-y-6">
              {/* Decisions */}
              <div className="glass-panel border border-white/5 rounded-2xl p-5 space-y-3 shadow-lg">
                <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Decisions Made</span>
                </h3>
                <ul className="space-y-2">
                  {summary.decisions.map((dec: string, idx: number) => (
                    <li key={idx} className="text-2xs text-slate-300 bg-white/2 p-2.5 rounded-lg border border-white/5">
                      {dec}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action items */}
              <div className="glass-panel border border-white/5 rounded-2xl p-5 space-y-3 shadow-lg">
                <h3 className="text-xs font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Save className="h-4 w-4" />
                  <span>Action Items</span>
                </h3>
                <ul className="space-y-2">
                  {summary.actionItems.map((item: any, idx: number) => (
                    <li key={idx} className="text-2xs text-slate-300 bg-white/2 p-2.5 rounded-lg border border-white/5 space-y-1">
                      <span className="font-medium text-slate-200 block">{item.task}</span>
                      <div className="flex items-center justify-between text-3xs text-slate-400">
                        <span>Owner: <strong className="text-violet-300 font-semibold">{item.owner}</strong></span>
                        {item.deadline && <span>Due: {item.deadline}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Risks & Blockers */}
              <div className="glass-panel border border-white/5 rounded-2xl p-5 space-y-3 shadow-lg">
                <h3 className="text-xs font-bold text-rose-400 uppercase tracking-widest flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Risks & Blockers</span>
                </h3>
                <ul className="space-y-2">
                  {summary.risks.map((risk: string, idx: number) => (
                    <li key={idx} className="text-2xs text-slate-300 bg-white/2 p-2.5 rounded-lg border border-white/5 flex gap-2">
                      <span className="text-rose-400 font-bold shrink-0">•</span>
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
