'use client';

import { useState } from 'react';
import { 
  PenTool, 
  Sparkles, 
  Send, 
  Calendar, 
  Hash, 
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Clock
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function ComposerPage() {
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState('');
  const [channelId, setChannelId] = useState('C0BC5RE0DQC');
  const [threadTs, setThreadTs] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusType, setStatusType] = useState<'success' | 'error' | ''>('');

  const handleDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setDrafting(true);
    setStatusMsg('');
    setStatusType('');
    try {
      const response = await fetch('/api/composer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'draft',
          prompt
        })
      });

      if (response.ok) {
        const data = await response.json();
        setDraft(data.draft);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDrafting(false);
    }
  };

  const handleSend = async () => {
    if (!draft.trim()) return;

    setSending(true);
    setStatusMsg('');
    setStatusType('');
    
    // Calculate scheduled time if set
    let finalScheduled = undefined;
    if (scheduledDate && scheduledTime) {
      finalScheduled = `${scheduledDate}T${scheduledTime}:00`;
    }

    try {
      const response = await fetch('/api/composer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          channelId,
          text: draft,
          threadTs: threadTs || undefined,
          scheduledTime: finalScheduled
        })
      });

      const data = await response.json();

      if (response.ok) {
        setStatusType('success');
        if (data.scheduled) {
          setStatusMsg(`Message scheduled successfully for ${new Date(finalScheduled!).toLocaleString()}!`);
        } else {
          setStatusMsg('Message posted successfully to Slack!');
        }
        setPrompt('');
        setDraft('');
        setThreadTs('');
        setScheduledDate('');
        setScheduledTime('');
      } else {
        throw new Error(data.error || 'Failed to dispatch message');
      }
    } catch (err: any) {
      console.error(err);
      setStatusType('error');
      setStatusMsg(err.message || 'Verification Error: Check target channel credentials and bot access.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">AI-Assisted Message Composer</h1>
        <p className="text-xs text-slate-400">Draft rich updates with AI, schedule future messages, or post directly to channel threads.</p>
      </div>

      {/* Grid: 2 columns */}
      <div className="flex-1 grid grid-cols-2 gap-6 items-start">
        {/* Left Col: Prompt & Target Settings */}
        <div className="space-y-6">
          {/* AI Drafting Form */}
          <div className="glass-card p-5 space-y-4">
            <h3 className="text-xs font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span>AI Writing Assistant</span>
            </h3>
            <form onSubmit={handleDraft} className="space-y-4">
              <div>
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Instructions</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Write a sprint release update highlighting core database integrations, MCP test handshakes, and schedule for deployment..."
                  rows={4}
                  className="w-full glass-input px-3 py-2 text-xs resize-none"
                />
              </div>
              <button
                type="submit"
                disabled={drafting || !prompt.trim()}
                className="w-full py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition cursor-pointer flex items-center justify-center gap-2"
              >
                {drafting ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                ) : (
                  <>
                    <PenTool className="h-3.5 w-3.5" />
                    <span>Generate Draft Post</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Dispatch Destination Options */}
          <div className="glass-card p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center gap-1.5">
              <Hash className="h-4 w-4" />
              <span>Target Parameters</span>
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Slack Channel</label>
                <select
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="w-full bg-slate-900 border border-white/5 text-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none"
                >
                  <option value="C0BC5RE0DQC">#new-channel</option>
                  <option value="C0BC5RBLUGL">#all-saketh-ram-karri</option>
                  <option value="C0BCWEZ7ZCY">#social</option>
                </select>
              </div>

              <div>
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Thread TS (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 1782035771.000100"
                  value={threadTs}
                  onChange={(e) => setThreadTs(e.target.value)}
                  className="w-full glass-input px-3 py-2 text-xs"
                />
              </div>

              <div className="col-span-2 grid grid-cols-2 gap-4 border-t border-white/5 pt-3 mt-1">
                <div>
                  <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" />
                    <span>Schedule Date</span>
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full glass-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    <span>Schedule Time</span>
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full glass-input px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Editor & Review */}
        <div className="glass-card p-5 space-y-4 h-full flex flex-col justify-between min-h-[420px]">
          <div className="space-y-4 flex-1 flex flex-col">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest border-b border-white/5 pb-2">
              Draft Post Editor
            </h3>
            
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Edit your drafted message or type one from scratch..."
              className="flex-1 w-full glass-input px-3 py-2 text-xs resize-none font-mono focus:ring-0 leading-relaxed border-none focus:outline-none"
            />
          </div>

          <div className="space-y-4 border-t border-white/5 pt-4">
            {/* Status alerts */}
            {statusMsg && (
              <div className={`p-3 rounded-lg text-xs flex gap-2 items-start leading-relaxed ${
                statusType === 'success' 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
              }`}>
                {statusType === 'success' ? <CheckCircle2 className="h-4.5 w-4.5 shrink-0" /> : <AlertTriangle className="h-4.5 w-4.5 shrink-0" />}
                <span>{statusMsg}</span>
              </div>
            )}

            <button
              onClick={handleSend}
              disabled={sending || !draft.trim()}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10"
            >
              {sending ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>{scheduledDate && scheduledTime ? 'Schedule Post to Slack' : 'Post Message to Slack'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
