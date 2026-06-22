'use client';

import { useState } from 'react';
import { 
  FileText, 
  Printer, 
  Hash, 
  CheckSquare, 
  Bookmark, 
  Calendar, 
  Megaphone,
  Briefcase
} from 'lucide-react';
import { motion } from 'framer-motion';

type DigestType = 'daily' | 'yesterday' | 'weekly' | 'monthly';

export default function DigestPage() {
  const [digestType, setDigestType] = useState<DigestType>('daily');
  const [loading, setLoading] = useState(false);
  const [digest, setDigest] = useState<any>(null);

  const handleGenerate = async (type: DigestType = digestType) => {
    setLoading(true);
    setDigest(null);
    try {
      const response = await fetch('/api/digests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type })
      });

      if (response.ok) {
        const data = await response.json();
        setDigest(data.digest);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="h-full flex flex-col space-y-6 print:p-8 print:bg-white print:text-black">
      {/* Header (hidden in print) */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Daily & Periodic Digests</h1>
          <p className="text-xs text-slate-400">Consolidated overview of workspace announcements, active threads, and tasks.</p>
        </div>
        
        {digest && (
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Export as PDF</span>
          </button>
        )}
      </div>

      {/* Selector controls (hidden in print) */}
      <div className="glass-panel border border-white/5 rounded-2xl p-5 shadow-xl flex items-center justify-between gap-4 print:hidden">
        <div className="flex bg-slate-900 border border-white/5 p-1 rounded-lg">
          {(['daily', 'yesterday', 'weekly', 'monthly'] as DigestType[]).map((type) => (
            <button
              key={type}
              onClick={() => {
                setDigestType(type);
                handleGenerate(type);
              }}
              className={`px-4 py-1.5 rounded-md text-2xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                digestType === type
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {type === 'daily' ? 'Today' : type}
            </button>
          ))}
        </div>

        <button
          onClick={() => handleGenerate()}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs transition cursor-pointer disabled:opacity-50"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{loading ? 'Compiling Digest...' : 'Compile Digest'}</span>
        </button>
      </div>

      {/* Print-optimised Digest Document */}
      <div className="flex-1">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 print:hidden">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
            <p className="text-xs text-slate-400 font-medium">Scanning workspace messages and generating report layout...</p>
          </div>
        )}

        {!loading && !digest && (
          <div className="text-center py-20 bg-white/2 border border-white/5 rounded-2xl print:hidden">
            <FileText className="h-10 w-10 text-slate-600 mx-auto mb-3" />
            <p className="text-xs text-slate-400 font-medium">No active digest generated.</p>
            <p className="text-3xs text-slate-500 mt-1">Select a period and click "Compile Digest" to begin aggregating Slack statistics.</p>
          </div>
        )}

        {digest && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-900/40 border border-white/5 rounded-2xl p-8 space-y-8 shadow-2xl print:border-none print:shadow-none print:bg-transparent print:p-0"
          >
            {/* Digest Document Header */}
            <div className="border-b border-white/10 pb-6 flex items-start justify-between print:border-black/20">
              <div>
                <span className="text-3xs uppercase tracking-widest text-violet-400 font-bold block mb-1.5 print:text-violet-600">
                  Workspace Brief
                </span>
                <h2 className="text-xl font-extrabold text-slate-100 print:text-black">
                  {digestType === 'daily' ? 'Today\'s' : digestType === 'yesterday' ? 'Yesterday\'s' : digestType === 'weekly' ? 'Weekly' : 'Monthly'} Slack Digest
                </h2>
                <span className="text-3xs text-slate-400 flex items-center gap-1 mt-1 print:text-slate-600">
                  <Calendar className="h-3 w-3" />
                  <span>Report Generated: {new Date().toLocaleDateString()}</span>
                </span>
              </div>
              
              <div className="text-right">
                <span className="text-2xs text-slate-300 font-bold block print:text-black">Saketh Ram Karri</span>
                <span className="text-3xs text-slate-500 block">Workspace ID: T0BBYQB8ECV</span>
              </div>
            </div>

            {/* Overview Summary */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 print:text-slate-700">Executive Summary</h3>
              <p className="text-xs text-slate-300 leading-relaxed font-light print:text-slate-800">{digest.summary}</p>
            </div>

            {/* Horizontal Partition */}
            <div className="grid grid-cols-2 gap-8 print:block print:space-y-6">
              {/* Left Column: Active Channels & Highlight Discussions */}
              <div className="space-y-6">
                {/* Active Channels */}
                <div className="space-y-2">
                  <h4 className="text-2xs font-extrabold text-violet-400 uppercase tracking-wider flex items-center gap-1.5 print:text-violet-600">
                    <Hash className="h-3.5 w-3.5" />
                    <span>Most Active Channels</span>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {digest.activeChannels.map((chName: string) => (
                      <span key={chName} className="px-2.5 py-1 rounded bg-white/5 border border-white/5 text-2xs text-slate-300 print:bg-slate-100 print:border-slate-300 print:text-black">
                        #{chName}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Highlight Discussions */}
                <div className="space-y-3">
                  <h4 className="text-2xs font-extrabold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 print:text-indigo-600">
                    <Briefcase className="h-3.5 w-3.5" />
                    <span>Important Discussions</span>
                  </h4>
                  <div className="space-y-3">
                    {digest.discussions.map((disc: any, idx: number) => (
                      <div key={idx} className="p-3 bg-white/2 border border-white/5 rounded-lg space-y-1 print:bg-slate-50 print:border-slate-300">
                        <span className="text-xs font-semibold text-slate-200 block print:text-black">{disc.title}</span>
                        <span className="text-2xs text-slate-400 leading-relaxed block print:text-slate-700">{disc.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Decisions, Action Items & Announcements */}
              <div className="space-y-6">
                {/* Decisions */}
                <div className="space-y-2">
                  <h4 className="text-2xs font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 print:text-emerald-600">
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Decisions Made</span>
                  </h4>
                  <ul className="list-disc pl-4 text-xs text-slate-300 space-y-1.5 print:text-black">
                    {digest.decisions.map((dec: string, idx: number) => (
                      <li key={idx}>{dec}</li>
                    ))}
                  </ul>
                </div>

                {/* Open Action Items */}
                <div className="space-y-2">
                  <h4 className="text-2xs font-extrabold text-rose-400 uppercase tracking-wider flex items-center gap-1.5 print:text-rose-600">
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span>Open Action Items</span>
                  </h4>
                  <div className="space-y-1.5">
                    {digest.actionItems.map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center text-xs text-slate-300 border-b border-white/5 pb-1 print:border-black/10 print:text-black">
                        <span className="truncate pr-4">{item.task}</span>
                        <span className="text-3xs bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full shrink-0 print:bg-rose-100 print:text-rose-700 print:border-rose-300">
                          {item.owner}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Announcements */}
                {digest.announcements.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-2xs font-extrabold text-amber-400 uppercase tracking-wider flex items-center gap-1.5 print:text-amber-600">
                      <Megaphone className="h-3.5 w-3.5" />
                      <span>Announcements</span>
                    </h4>
                    <ul className="list-disc pl-4 text-xs text-slate-300 space-y-1 print:text-black">
                      {digest.announcements.map((ann: string, idx: number) => (
                        <li key={idx}>{ann}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Document Footer */}
            <div className="pt-8 border-t border-white/5 text-center text-3xs text-slate-500 print:border-black/10 print:text-slate-600">
              <span>This report was generated automatically based on active Slack history data. Strictly confidential and for internal company use only.</span>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
