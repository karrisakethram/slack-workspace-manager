'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send, 
  Sparkles, 
  HelpCircle, 
  Hash, 
  User, 
  FileText, 
  MessageSquare,
  BookOpen,
  PlusCircle,
  Eye,
  Info
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolCalls?: any[];
}

const QUICK_PROMPTS = [
  "What happened in #new-channel recently?",
  "Find decisions in the conversations.",
  "What are the open action items?",
  "Who has been participating in discussions?"
];

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `### Welcome to Slack Intelligence Chat! :sparkles:\n\nI can read channel history and execute searches across your Slack workspace using our **Model Context Protocol (MCP) Server**.\n\nTry asking me queries like:\n* *What happened in #new-channel recently?*\n* *Find recent key decisions and action items.*\n* *Who is participating in the product discussion?*`,
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeToolRun, setActiveToolRun] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setLoading(true);
    setActiveToolRun('Detecting user intent...');

    try {
      // Simulate tool discovery process
      setTimeout(() => setActiveToolRun('Discovering Slack MCP tools...'), 600);
      setTimeout(() => setActiveToolRun('Invoking slack_list_channels...'), 1200);
      setTimeout(() => setActiveToolRun('Invoking slack_get_channel_history...'), 1800);

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content
          })),
          stream: false // Using full response JSON for structured citations
        })
      });

      if (!response.ok) {
        throw new Error('Chat API route returned error status');
      }

      const data = await response.json();

      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.text || 'No response returned.',
        timestamp: new Date()
      }]);
    } catch (err: any) {
      console.error(err);
      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `### Summary\nFailed to complete AI request.\n\n**Error details**: ${err.message || 'Check database settings and workspace bot invitation status.'}\n\n### Recommendations\n- Make sure the Slack Bot is invited to target channels (\`/invite @guess_it\`).`,
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
      setActiveToolRun('');
    }
  };

  // Convert custom Slack markdown block formatting into simple JSX
  const formatMessageText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Format alert boxes
      if (line.startsWith('> [!NOTE]')) {
        return (
          <div key={idx} className="flex gap-2 p-3 my-2 rounded-lg bg-violet-500/10 border border-violet-500/20 text-xs text-violet-300">
            <Info className="h-4 w-4 shrink-0" />
            <div>
              <span className="font-semibold block mb-0.5">Note</span>
              {lines.slice(idx + 1).filter(l => l.startsWith('>')).map((l, i) => l.replace('>', '').trim()).join(' ')}
            </div>
          </div>
        );
      }
      if (line.startsWith('>')) return null; // handled in Note above

      // Headings
      if (line.startsWith('### ')) {
        return <h3 key={idx} className="text-sm font-semibold tracking-wide text-violet-300 mt-4 mb-2 uppercase border-b border-white/5 pb-1">{line.replace('### ', '')}</h3>;
      }
      if (line.startsWith('## ')) {
        return <h2 key={idx} className="text-base font-bold text-slate-100 mt-5 mb-2.5">{line.replace('## ', '')}</h2>;
      }

      // Lists
      if (line.startsWith('* ') || line.startsWith('- ')) {
        const content = line.substring(2);
        return (
          <ul key={idx} className="list-disc pl-4 text-xs text-slate-300 space-y-1 my-0.5">
            <li>{renderStyledText(content)}</li>
          </ul>
        );
      }

      if (/^\d+\./.test(line)) {
        return (
          <ol key={idx} className="list-decimal pl-4 text-xs text-slate-300 space-y-1 my-0.5">
            <li>{renderStyledText(line.replace(/^\d+\.\s*/, ''))}</li>
          </ol>
        );
      }

      return line.trim() === '' ? <div key={idx} className="h-2"></div> : <p key={idx} className="text-xs text-slate-300 leading-relaxed my-1">{renderStyledText(line)}</p>;
    });
  };

  const renderStyledText = (text: string) => {
    // Replace markdown bold like **text**
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-bold text-slate-200">{part.slice(2, -2)}</strong>;
      }
      // Inline code
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={i} className="bg-white/5 border border-white/10 rounded px-1 text-rose-400 font-mono text-2xs">{part.slice(1, -1)}</code>;
      }
      return part;
    });
  };

  return (
    <div className="h-full flex flex-col relative">
      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto pr-2 space-y-4 pb-20">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-4 p-4 rounded-xl border ${
                msg.role === 'user'
                  ? 'bg-violet-600/5 border-violet-500/10 self-end ml-12'
                  : 'bg-white/2 border-white/5 mr-12'
              }`}
            >
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                msg.role === 'user'
                  ? 'bg-violet-600/20 text-violet-400'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}>
                {msg.role === 'user' ? <User className="h-4.5 w-4.5" /> : <Sparkles className="h-4.5 w-4.5" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-2xs font-semibold text-slate-400">
                    {msg.role === 'user' ? 'You' : 'Slack Intelligence Agent'}
                  </span>
                  <span className="text-3xs text-slate-500">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="space-y-1">
                  {formatMessageText(msg.content)}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-4 p-4 rounded-xl bg-white/2 border border-white/5 mr-12"
          >
            <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"></div>
            </div>
            <div className="flex-1">
              <span className="text-2xs font-semibold text-slate-400">Slack Intelligence Agent</span>
              <div className="mt-2 space-y-2">
                <div className="h-3 w-1/4 rounded bg-white/5 animate-pulse"></div>
                <div className="h-2 w-3/4 rounded bg-white/5 animate-pulse"></div>
                <div className="h-2 w-2/3 rounded bg-white/5 animate-pulse"></div>
              </div>
              
              {/* Active MCP tool executions */}
              {activeToolRun && (
                <div className="mt-4 flex items-center gap-2 text-3xs font-mono text-violet-400 bg-violet-500/5 border border-violet-500/10 px-2.5 py-1.5 rounded-lg w-max animate-pulse">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400"></span>
                  <span>{activeToolRun}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Panel */}
      {messages.length === 1 && !loading && (
        <div className="grid grid-cols-2 gap-3 mb-4 max-w-2xl mx-auto w-full">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSend(prompt)}
              className="p-3 text-left rounded-lg bg-white/5 border border-white/5 hover:bg-white/8 hover:border-white/10 text-xs text-slate-300 transition-all cursor-pointer flex items-center gap-2.5"
            >
              <MessageSquare className="h-3.5 w-3.5 text-violet-400 shrink-0" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <div className="absolute bottom-0 inset-x-0 bg-[#090B11]/90 backdrop-blur-md pt-2 pb-4">
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(inputValue);
          }}
          className="relative max-w-4xl mx-auto flex items-center"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={loading}
            placeholder="Ask Slack AI (e.g. What happened in #new-channel today?)..."
            className="w-full glass-input pl-4 pr-12 py-3.5 text-xs focus:ring-1 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || loading}
            className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-30"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
