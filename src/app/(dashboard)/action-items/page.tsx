'use client';

import { useState, useEffect } from 'react';
import { 
  Layers, 
  Plus, 
  Trash2, 
  CheckSquare, 
  ArrowRight, 
  User, 
  Calendar, 
  Sparkles,
  Hash,
  AlertCircle,
  Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ActionItem {
  id: string;
  channel_id: string;
  channel_name: string;
  task: string;
  owner: string;
  due_date: string;
  status: 'open' | 'in_progress' | 'completed';
}

export default function ActionItemsPage() {
  const [items, setItems] = useState<ActionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractChannel, setExtractChannel] = useState('C0BC5RE0DQC');
  
  // Form State for manual creation
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newDueDate, setNewDueDate] = useState('');

  const fetchItems = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/action-items');
      if (response.ok) {
        const data = await response.json();
        setItems(data.actionItems || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    try {
      const response = await fetch('/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          item: {
            task: newTask,
            owner: newOwner || 'Unassigned',
            due_date: newDueDate || 'No deadline',
            status: 'open'
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        setItems(prev => [data.item, ...prev]);
        setNewTask('');
        setNewOwner('');
        setNewDueDate('');
        setShowAddForm(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusChange = async (id: string, newStatus: 'open' | 'in_progress' | 'completed') => {
    try {
      const response = await fetch('/api/action-items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus })
      });

      if (response.ok) {
        const data = await response.json();
        setItems(prev => prev.map(item => item.id === id ? data.item : item));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch('/api/action-items', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      if (response.ok) {
        setItems(prev => prev.filter(item => item.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleExtract = async () => {
    setExtracting(true);
    try {
      const response = await fetch('/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'extract',
          channelId: extractChannel
        })
      });

      if (response.ok) {
        const data = await response.json();
        // Append newly extracted items
        setItems(prev => {
          const ids = new Set(prev.map(i => i.id));
          const filteredNew = (data.actionItems || []).filter((i: any) => !ids.has(i.id));
          return [...filteredNew, ...prev];
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setExtracting(false);
    }
  };

  const getColumnItems = (status: 'open' | 'in_progress' | 'completed') => {
    return items.filter(item => item.status === status);
  };

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Header Panel */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Action Items Kanban</h1>
          <p className="text-xs text-slate-400">Track and manage tasks extracted from Slack channel discussions.</p>
        </div>

        <div className="flex gap-3">
          {/* Quick manual add */}
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-slate-300 font-semibold cursor-pointer transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {/* Auto Extraction Controls */}
      <div className="glass-panel border border-white/5 rounded-2xl p-5 shadow-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Sparkles className="h-4.5 w-4.5 text-rose-400" />
          <span className="text-xs font-semibold text-slate-300">Extract Tasks from Channel:</span>
          <select
            value={extractChannel}
            onChange={(e) => setExtractChannel(e.target.value)}
            className="bg-slate-900 border border-white/5 text-slate-300 rounded-lg px-2.5 py-1.5 text-2xs focus:outline-none"
          >
            <option value="C0BC5RE0DQC">#new-channel</option>
            <option value="C0BC5RBLUGL">#all-saketh-ram-karri</option>
            <option value="C0BCWEZ7ZCY">#social</option>
          </select>
        </div>

        <button
          onClick={handleExtract}
          disabled={extracting}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs transition cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{extracting ? 'Extracting Tasks...' : 'AI Auto-Extract Tasks'}</span>
        </button>
      </div>

      {/* Form Overlay for manual add */}
      {showAddForm && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel border border-white/5 rounded-2xl p-5 shadow-2xl max-w-xl"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest">Create Manual Action Item</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Task Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John will update the API authentication docs tomorrow."
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  className="w-full glass-input px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Owner</label>
                <input
                  type="text"
                  placeholder="e.g. @John"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  className="w-full glass-input px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-3xs uppercase tracking-wider text-slate-400 mb-1.5">Deadline</label>
                <input
                  type="text"
                  placeholder="e.g. Tomorrow or Friday"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full glass-input px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-300 font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs bg-violet-600 hover:bg-violet-500 text-white rounded-lg font-medium cursor-pointer"
              >
                Save Task
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Kanban Grid */}
      <div className="flex-1 grid grid-cols-3 gap-6 h-[calc(100vh-270px)] overflow-hidden">
        {/* OPEN COLUMN */}
        <KanbanColumn
          title="Open"
          items={getColumnItems('open')}
          accentColor="border-t-slate-400"
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          nextStatus="in_progress"
          nextIcon={<Play className="h-3 w-3" />}
          nextLabel="Start"
        />

        {/* IN PROGRESS COLUMN */}
        <KanbanColumn
          title="In Progress"
          items={getColumnItems('in_progress')}
          accentColor="border-t-violet-500"
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          nextStatus="completed"
          nextIcon={<CheckSquare className="h-3 w-3" />}
          nextLabel="Complete"
          prevStatus="open"
        />

        {/* COMPLETED COLUMN */}
        <KanbanColumn
          title="Completed"
          items={getColumnItems('completed')}
          accentColor="border-t-emerald-500"
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          prevStatus="in_progress"
        />
      </div>
    </div>
  );
}

interface ColumnProps {
  title: string;
  items: ActionItem[];
  accentColor: string;
  onStatusChange: (id: string, status: any) => void;
  onDelete: (id: string) => void;
  nextStatus?: 'open' | 'in_progress' | 'completed';
  nextIcon?: React.ReactNode;
  nextLabel?: string;
  prevStatus?: 'open' | 'in_progress' | 'completed';
}

function KanbanColumn({ 
  title, 
  items, 
  accentColor, 
  onStatusChange, 
  onDelete, 
  nextStatus, 
  nextIcon, 
  nextLabel,
  prevStatus 
}: ColumnProps) {
  return (
    <div className={`flex flex-col h-full bg-[#0D0F16]/40 border border-white/5 border-t-2 ${accentColor} rounded-xl overflow-hidden`}>
      <div className="px-4 py-3 bg-[#0D0F16]/60 border-b border-white/5 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">{title}</span>
        <span className="text-3xs font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">{items.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="p-4 bg-slate-900/60 border border-white/5 rounded-lg space-y-3 relative group"
            >
              {/* Task description */}
              <p className="text-xs text-slate-200 font-light leading-relaxed">{item.task}</p>

              {/* Task metadata */}
              <div className="flex flex-wrap gap-2 items-center justify-between text-3xs text-slate-400 pt-1 border-t border-white/2">
                <div className="flex items-center gap-1">
                  <User className="h-3 w-3 text-slate-500" />
                  <span className="font-semibold text-slate-300">{item.owner}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-slate-500" />
                  <span>{item.due_date}</span>
                </div>
              </div>

              {/* Channel badge */}
              {item.channel_name && item.channel_name !== 'manual' && (
                <div className="flex items-center gap-1 text-3xs text-slate-500 font-medium">
                  <Hash className="h-3 w-3" />
                  <span>{item.channel_name}</span>
                </div>
              )}

              {/* Card actions */}
              <div className="flex items-center justify-between pt-1 mt-2">
                {/* Delete button */}
                <button
                  onClick={() => onDelete(item.id)}
                  className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/5 transition cursor-pointer"
                  title="Delete Task"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>

                {/* Move buttons */}
                <div className="flex gap-1">
                  {prevStatus && (
                    <button
                      onClick={() => onStatusChange(item.id, prevStatus)}
                      className="px-2 py-0.5 rounded bg-white/5 border border-white/5 hover:bg-white/10 text-3xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  {nextStatus && nextLabel && (
                    <button
                      onClick={() => onStatusChange(item.id, nextStatus)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-violet-600 hover:bg-violet-500 text-3xs text-white font-medium transition cursor-pointer"
                    >
                      <span>{nextLabel}</span>
                      {nextIcon}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 border border-dashed border-white/5 rounded-lg opacity-40">
            <AlertCircle className="h-5 w-5 text-slate-600 mb-1.5" />
            <span className="text-3xs font-medium text-slate-500 uppercase tracking-widest">Column Empty</span>
          </div>
        )}
      </div>
    </div>
  );
}
