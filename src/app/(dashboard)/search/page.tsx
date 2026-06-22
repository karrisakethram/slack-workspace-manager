'use client';

import { useState } from 'react';
import { 
  Search, 
  Hash, 
  User, 
  Calendar, 
  BrainCircuit, 
  Clock, 
  Link2,
  ChevronRight,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [useAI, setUseAI] = useState(true);
  const [channelId, setChannelId] = useState('');
  const [userId, setUserId] = useState('');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);
    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          channelId: channelId || undefined,
          userId: userId || undefined,
          dateStart: dateStart || undefined,
          dateEnd: dateEnd || undefined,
          useAI
        })
      });

      if (response.ok) {
        const data = await response.json();
        setResults(data.results || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Search Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Semantic Search</h1>
        <p className="text-xs text-slate-400">Search messages across your workspace with AI reasoning or keyword matching.</p>
      </div>

      {/* Search Box & Controls */}
      <div className="glass-panel border border-white/5 rounded-2xl p-5 shadow-xl space-y-4">
        <form onSubmit={handleSearch} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Find discussions about deployment architecture..."
              className="w-full glass-input pl-11 pr-4 py-3 text-xs"
            />
          </div>
          <button
            type="submit"
            className="px-5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs transition-all cursor-pointer flex items-center gap-2 shadow-lg shadow-violet-600/10"
          >
            <span>Search</span>
          </button>
        </form>

        {/* Filters Toggle Grid */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/5">
          <div className="flex items-center gap-6">
            {/* AI Toggle */}
            <button
              onClick={() => setUseAI(!useAI)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-2xs font-medium transition-all cursor-pointer ${
                useAI 
                  ? 'bg-violet-500/10 border-violet-500/30 text-violet-300' 
                  : 'bg-white/2 border-white/5 text-slate-400'
              }`}
            >
              <BrainCircuit className="h-4 w-4" />
              <span>AI Semantic Search: {useAI ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Advanced filter toggles */}
          <div className="flex items-center gap-3">
            {/* Channel filter */}
            <div className="flex items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="bg-slate-900 border border-white/5 text-slate-300 rounded px-2 py-1 text-2xs focus:outline-none"
              >
                <option value="">All Channels</option>
                <option value="C0BC5RE0DQC">#new-channel</option>
                <option value="C0BC5RBLUGL">#all-saketh-ram-karri</option>
                <option value="C0BCWEZ7ZCY">#social</option>
              </select>
            </div>

            {/* Date filter */}
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="bg-slate-900 border border-white/5 text-slate-300 rounded px-2 py-1 text-2xs focus:outline-none w-28"
              />
              <span className="text-slate-500 text-3xs">to</span>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="bg-slate-900 border border-white/5 text-slate-300 rounded px-2 py-1 text-2xs focus:outline-none w-28"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Results Section */}
      <div className="flex-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
            <p className="text-xs text-slate-400 font-medium">Scanning workspace channels...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {searched && results.length === 0 && (
              <div className="text-center py-16 bg-white/2 border border-white/5 rounded-2xl">
                <p className="text-xs text-slate-400">No matching conversations found.</p>
                <p className="text-3xs text-slate-500 mt-1">Try broadening your search term or verifying the Slack bot is invited to channels.</p>
              </div>
            )}

            <AnimatePresence>
              {results.map((res, index) => {
                const dateStr = new Date(res.timestamp).toLocaleString();
                const scorePercentage = Math.round(res.score * 100);
                
                return (
                  <motion.div
                    key={res.id || index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className="glass-card p-5"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-300 uppercase">
                          {res.user.slice(0, 2)}
                        </div>
                        <div>
                          <span className="text-xs font-semibold text-slate-200 block">{res.user}</span>
                          <span className="text-3xs text-slate-400 flex items-center gap-1">
                            <Hash className="h-3 w-3" />
                            <span>#{res.channelName}</span>
                            <span className="h-1 w-1 rounded-full bg-slate-600 inline-block"></span>
                            <Clock className="h-3 w-3" />
                            <span>{dateStr}</span>
                          </span>
                        </div>
                      </div>
                      
                      {/* Score Indicator */}
                      {res.score !== undefined && (
                        <div className={`text-3xs font-semibold px-2 py-0.5 rounded-full ${
                          scorePercentage > 75 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : scorePercentage > 40
                            ? 'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                            : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                        }`}>
                          Relevance: {scorePercentage}%
                        </div>
                      )}
                    </div>
                    
                    {/* Message body */}
                    <div className="p-3 rounded-lg bg-slate-900/60 border border-white/2 text-xs text-slate-300 leading-relaxed font-mono">
                      {res.text}
                    </div>

                    {/* Footer Actions */}
                    {res.threadTs && (
                      <div className="mt-3 flex items-center gap-1.5 text-3xs text-violet-400 hover:text-violet-300 transition cursor-pointer w-max">
                        <Link2 className="h-3.5 w-3.5" />
                        <span>Part of an active discussion thread</span>
                        <ChevronRight className="h-3 w-3" />
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
