-- Slack Workspace Manager Initial Database Schema

-- Drop existing tables if they exist (clean setup)
drop table if exists public.slack_kb cascade;
drop table if exists public.slack_action_items cascade;
drop table if exists public.slack_digests cascade;
drop table if exists public.slack_channel_summaries cascade;
drop table if exists public.slack_profiles cascade;

-- 1. Create Profiles Table (linked to Supabase auth.users)
create table public.slack_profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  email text not null,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Create Channel Summaries Table
create table public.slack_channel_summaries (
  id uuid default gen_random_uuid() primary key,
  channel_id text not null,
  channel_name text not null,
  summary_date date default current_date not null,
  executive_summary text not null,
  topics jsonb not null, -- Array of {category: string, description: string}
  decisions jsonb not null, -- Array of strings
  action_items jsonb not null, -- Array of {task: string, owner: string, deadline?: string}
  risks jsonb not null, -- Array of strings
  sentiment text check (sentiment in ('positive', 'neutral', 'negative')) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_by uuid references public.slack_profiles(id) on delete set null
);

-- 3. Create Daily/Weekly Digests Table
create table public.slack_digests (
  id uuid default gen_random_uuid() primary key,
  type text check (type in ('daily', 'yesterday', 'weekly', 'monthly')) not null,
  digest_date date default current_date not null,
  summary text not null,
  active_channels jsonb not null, -- Array of strings
  discussions jsonb not null, -- Array of highlights
  action_items jsonb not null, -- Array of action items
  decisions jsonb not null, -- Array of decisions
  announcements jsonb not null, -- Array of announcements
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Create Action Items Kanban Table
create table public.slack_action_items (
  id uuid default gen_random_uuid() primary key,
  channel_id text not null,
  channel_name text not null,
  message_ts text not null,
  task text not null,
  owner text, -- Name or Slack user ID
  due_date text,
  status text check (status in ('open', 'in_progress', 'completed')) default 'open' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Create Knowledge Base Table
create table public.slack_kb (
  id uuid default gen_random_uuid() primary key,
  question text not null,
  answer text not null,
  citations jsonb not null, -- Array of {message_ts: string, channel_name: string, text: string, user: string}
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_by uuid references public.slack_profiles(id) on delete set null
);

-- 6. Create Indexes for Performance
create index idx_slack_summaries_channel on public.slack_channel_summaries(channel_id);
create index idx_slack_summaries_date on public.slack_channel_summaries(summary_date);
create index idx_slack_action_items_channel on public.slack_action_items(channel_id);
create index idx_slack_action_items_status on public.slack_action_items(status);
create index idx_slack_kb_question on public.slack_kb(question);

-- 7. Enable Row Level Security (RLS)
alter table public.slack_profiles enable row level security;
alter table public.slack_channel_summaries enable row level security;
alter table public.slack_digests enable row level security;
alter table public.slack_action_items enable row level security;
alter table public.slack_kb enable row level security;

-- 8. Define RLS Policies

-- Profiles: Anyone authenticated can view, only own profile can be modified
create policy "Allow public profiles select" on public.slack_profiles
  for select using (true);

create policy "Allow owner profile insert" on public.slack_profiles
  for insert with check (auth.uid() = id);

create policy "Allow owner profile update" on public.slack_profiles
  for update using (auth.uid() = id);

-- Channel Summaries: Authenticated users can select and insert
create policy "Allow auth channel summaries select" on public.slack_channel_summaries
  for select using (auth.role() = 'authenticated');

create policy "Allow auth channel summaries insert" on public.slack_channel_summaries
  for insert with check (auth.role() = 'authenticated');

create policy "Allow auth channel summaries delete" on public.slack_channel_summaries
  for delete using (auth.role() = 'authenticated');

-- Digests: Authenticated users can select and insert
create policy "Allow auth digests select" on public.slack_digests
  for select using (auth.role() = 'authenticated');

create policy "Allow auth digests insert" on public.slack_digests
  for insert with check (auth.role() = 'authenticated');

-- Action Items: Authenticated users can CRUD
create policy "Allow auth action items select" on public.slack_action_items
  for select using (auth.role() = 'authenticated');

create policy "Allow auth action items insert" on public.slack_action_items
  for insert with check (auth.role() = 'authenticated');

create policy "Allow auth action items update" on public.slack_action_items
  for update using (auth.role() = 'authenticated');

create policy "Allow auth action items delete" on public.slack_action_items
  for delete using (auth.role() = 'authenticated');

-- Knowledge Base: Authenticated users can select and insert
create policy "Allow auth kb select" on public.slack_kb
  for select using (auth.role() = 'authenticated');

create policy "Allow auth kb insert" on public.slack_kb
  for insert with check (auth.role() = 'authenticated');
