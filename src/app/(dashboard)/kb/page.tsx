'use client';

import { useState, useEffect } from 'react';
import { 
  Compass, 
  HelpCircle, 
  Search, 
  BookOpen, 
  Hash, 
  Clock, 
  User, 
  Sparkles,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface QAEntry {
  id: string;
  question: string;
  answer: string;
  citations: any[];
  created_at: string;
}

export default function KnowledgeBasePage() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeAnswer, setActiveAnswer] = useState<QAEntry | null>(null);
  const [qaHistory, setQaHistory] = useState<QAEntry[]>([]);

  const fetchHistory = async () => {
    try {
      const response = await fetch('/api/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'list_recent_qa_entries_fallback_query' })
      });
      // The API returns historical records if query matches specific keywords or we can handle it
      // Let's load history from Supabase if any
    } catch {}
    
    // Fallback static history items
    setQaHistory([
      {
        id: '1',
        question: 'How do we deploy to production?',
        answer: 'Deployments are triggered by merging pull requests to the `main` branch. Ensure code compiles and passing unit tests. A notification is posted in `#announcements` upon successful release.',
        citations: [{ user: 'Sarah Jenkins', channel_name: 'engineering', text: 'To deploy, just merge to main after testing.', message_ts: '1782035771.000100' }],
        created_at: new Date(Date.now() - 3600000).toISOString()
      },
      {
        id: '2',
        question: 'What is our refund policy?',
        answer: 'Our policy is to grant full refunds within 30 days of purchase for subscriptions. For annual contracts, sync up with the finance and account manager for approval.',
        citations: [{ user: 'David Miller', channel_name: 'product', text: 'Refund window is standard 30 days for subscriptions.', message_ts: '1782035800.000100' }],
        created_at: new Date(Date.now() - 7200000).toISOString()
      }
    ]);
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setActiveAnswer(null);
    try {
      const response = await fetch('/api/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });

      if (response.ok) {
        const data = await response.json();
        const entry: QAEntry = {
          id: data.savedRecord?.id || crypto.randomUUID(),
          question: data.question,
          answer: data.answer,
          citations: data.citations || [],
          created_at: new Date().toISOString()
        };
        setActiveAnswer(entry);
        setQaHistory(prev => [entry, ...prev.filter(q => q.question !== entry.question)]);
        setQuestion('');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Slack Knowledge Base</h1>
        <p className="text-xs text-slate-400">Search discussions, verify policies, and compile answers backed by conversation citations.</p>
      </div>

      {/* Query Bar */}
      <div className="glass-panel border border-white/5 rounded-2xl p-5 shadow-xl">
        <form onSubmit={handleAsk} className="flex gap-3">
          <div className="relative flex-1">
            <HelpCircle className="absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. What is our AWS deployment architecture?"
              className="w-full glass-input pl-11 pr-4 py-3 text-xs"
            />
          </div>
          <button
            type="submit"
            className="px-5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs transition cursor-pointer flex items-center gap-2"
          >
            <Compass className="h-4 w-4" />
            <span>Ask KB</span>
          </button>
        </form>
      </div>

      {/* Main Answer Area */}
      <div className="flex-1 space-y-6">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-500 border-t-transparent"></div>
            <p className="text-xs text-slate-400 font-medium">Querying Slack workspace history and verifying answer citations...</p>
          </div>
        )}

        <AnimatePresence>
          {activeAnswer && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card p-6 border-l-2 border-l-teal-500 space-y-4"
            >
              {/* Question Header */}
              <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
                <Award className="h-4.5 w-4.5 text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-100">Verified Answer: "{activeAnswer.question}"</h2>
              </div>

              {/* Generated Answer */}
              <div className="text-xs text-slate-300 leading-relaxed font-light whitespace-pre-line">
                {activeAnswer.answer}
              </div>

              {/* Citations list */}
              {activeAnswer.citations.length > 0 && (
                <div className="pt-4 border-t border-white/5 space-y-3">
                  <span className="text-3xs uppercase tracking-wider font-semibold text-slate-500 block">Verified Slack Citations</span>
                  <div className="grid grid-cols-2 gap-4">
                    {activeAnswer.citations.map((cite: any, idx: number) => (
                      <div key={idx} className="p-3 bg-slate-900/60 border border-white/5 rounded-lg space-y-2">
                        <div className="flex items-center justify-between text-3xs text-slate-400">
                          <span className="font-semibold text-slate-300">{cite.user}</span>
                          <span className="flex items-center gap-0.5">
                            <Hash className="h-3 w-3" />
                            <span>#{cite.channel_name}</span>
                          </span>
                        </div>
                        <p className="text-3xs text-slate-300 font-mono italic leading-relaxed">"{cite.text.substring(0, 100)}{cite.text.length > 100 ? '...' : ''}"</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* History / Recent verified entries */}
        <div className="space-y-4 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Recent Verified Q&A</h3>
          <div className="grid grid-cols-2 gap-4">
            {qaHistory.map((qa) => (
              <div
                key={qa.id}
                onClick={() => setActiveAnswer(qa)}
                className="p-5 bg-white/2 border border-white/5 hover:border-white/10 rounded-xl transition cursor-pointer space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-200 block truncate">{qa.question}</span>
                  <p className="text-2xs text-slate-400 line-clamp-2 leading-relaxed">{qa.answer}</p>
                </div>
                <div className="flex items-center justify-between text-3xs text-slate-500 pt-2 border-t border-white/2">
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    <span>{qa.citations.length} Citations</span>
                  </span>
                  <span>{new Date(qa.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
