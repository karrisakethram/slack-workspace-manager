'use client';

import { useState, useEffect } from 'react';
import { 
  BarChart2, 
  MessageSquare, 
  Users, 
  Hash, 
  Clock, 
  TrendingUp, 
  Zap,
  Activity
} from 'lucide-react';
import { motion } from 'framer-motion';
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#8B5CF6', '#6366F1', '#10B981', '#F59E0B', '#EF4444'];

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const response = await fetch('/api/analytics');
        if (response.ok) {
          const data = await response.json();
          setMetrics(data.metrics);
          setCharts(data.charts);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent"></div>
        <p className="text-xs text-slate-400 font-medium">Aggregating workspace statistics...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white">Slack Analytics Dashboard</h1>
        <p className="text-xs text-slate-400">Analyze participation metrics, channel volumes, thread response times, and daily workspace trends.</p>
      </div>

      {/* Grid of Stat Cards */}
      <div className="grid grid-cols-4 gap-5">
        <StatCard
          title="Total Messages Logged"
          value={metrics?.totalMessages || 0}
          subtitle="All active channels"
          icon={<MessageSquare className="h-4.5 w-4.5 text-violet-400" />}
        />
        <StatCard
          title="Active Users"
          value={metrics?.activeUsersCount || 0}
          subtitle="Contributing members"
          icon={<Users className="h-4.5 w-4.5 text-indigo-400" />}
        />
        <StatCard
          title="Avg Response Time"
          value={`${metrics?.avgResponseTimeMinutes || 12}m`}
          subtitle="Consecutive user replies"
          icon={<Clock className="h-4.5 w-4.5 text-emerald-400" />}
        />
        <StatCard
          title="Thread Engagement"
          value={`${metrics?.threadEngagementRatio || 25}%`}
          subtitle="Of total messages"
          icon={<Activity className="h-4.5 w-4.5 text-amber-400" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-2 gap-6">
        {/* Messages per day Area Chart */}
        <div className="glass-card p-5 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-300">Message Volume Trend</h3>
            <span className="text-3xs text-slate-500">Total count of posted messages per day</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.messagesPerDay}>
                <defs>
                  <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis stroke="#475569" fontSize={9} tickLine={false} />
                <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} labelStyle={{ fontSize: '10px', color: '#94A3B8' }} itemStyle={{ fontSize: '10px', color: '#F8FAFC' }} />
                <Area type="monotone" dataKey="count" stroke="#8B5CF6" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Active Users Bar Chart */}
        <div className="glass-card p-5 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-300">Top Workspace Contributors</h3>
            <span className="text-3xs text-slate-500">Most active members by message counts</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.activeUsers} layout="vertical">
                <XAxis type="number" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis dataKey="name" type="category" stroke="#475569" fontSize={9} tickLine={false} width={80} />
                <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} itemStyle={{ fontSize: '10px', color: '#F8FAFC' }} />
                <Bar dataKey="messages" fill="#6366F1" radius={[0, 4, 4, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channel Active Share Pie Chart */}
        <div className="glass-card p-5 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-300">Channel Message Share</h3>
            <span className="text-3xs text-slate-500">Comparison of activity share across channels</span>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts?.activeChannels}
                  dataKey="messages"
                  nameKey="channel"
                  cx="50%"
                  cy="50%"
                  outerRadius={75}
                  label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                  labelLine={false}
                >
                  {charts?.activeChannels.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} itemStyle={{ fontSize: '10px', color: '#F8FAFC' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hourly distribution Heatmap representation */}
        <div className="glass-card p-5 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-300">Hourly Workspace Activity</h3>
            <span className="text-3xs text-slate-500">Total messages posted by hour of the day</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.hourlyActivity}>
                <XAxis dataKey="hour" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis stroke="#475569" fontSize={9} tickLine={false} />
                <Tooltip contentStyle={{ background: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} itemStyle={{ fontSize: '10px', color: '#F8FAFC' }} />
                <Bar dataKey="messages" fill="#10B981" radius={[4, 4, 0, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

interface StatProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
}

function StatCard({ title, value, subtitle, icon }: StatProps) {
  return (
    <div className="glass-card p-5 flex items-center justify-between border-l-2 border-l-violet-500">
      <div className="space-y-1.5">
        <span className="text-3xs uppercase tracking-wider font-semibold text-slate-500 block">{title}</span>
        <span className="text-xl font-extrabold text-white block leading-none">{value}</span>
        <span className="text-3xs text-slate-400 block">{subtitle}</span>
      </div>
      <div className="p-3 rounded-lg bg-white/3 border border-white/5 shrink-0">
        {icon}
      </div>
    </div>
  );
}
