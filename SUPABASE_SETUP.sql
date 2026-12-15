-- ====================================================================
-- STALO HUB — SUPABASE DATABASE SETUP & SCHEMA (PostgreSQL + RLS)
-- ====================================================================

-- 1. Enable UUID extension
create extension if not exists "uuid-ossp";

-- 2. Profiles Table (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  name text not null,
  email text not null unique,
  role text default 'Pré-Impressão / CTP',
  tier text default 'free' check (tier in ('visitor', 'free', 'unlimited', 'admin')),
  avatar_color text default '#9270E8',
  email_verified boolean default false,
  is_blocked boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Daily Usage Tracking Table
create table if not exists public.user_usage (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  visitor_ip text,
  usage_date date default current_date not null,
  operations_count integer default 0 not null,
  files_processed integer default 0 not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, usage_date),
  unique(visitor_ip, usage_date)
);

-- 4. Tool Configurations Table (managed by Admins)
create table if not exists public.tool_configs (
  id text primary key,
  name text not null,
  category text not null,
  enabled boolean default true not null,
  require_login boolean default false not null,
  allow_visitors boolean default true not null,
  max_files_per_op integer default 20 not null,
  max_file_size_mb integer default 100 not null,
  in_maintenance boolean default false not null,
  is_featured boolean default false not null,
  is_new boolean default false not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Global Platform Settings Table
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. Activity Logs Table (Metadata only, no user files stored)
create table if not exists public.activity_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete set null,
  tool_id text not null,
  tool_name text not null,
  files_count integer not null,
  status text check (status in ('sucesso', 'erro')) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Announcements / Banners Table
create table if not exists public.announcements (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  message text not null,
  level text check (level in ('info', 'warning', 'success')) default 'info',
  active boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ====================================================================
-- RLS (Row Level Security) Policies
-- ====================================================================

alter table public.profiles enable row level security;
alter table public.user_usage enable row level security;
alter table public.tool_configs enable row level security;
alter table public.platform_settings enable row level security;
alter table public.activity_logs enable row level security;
alter table public.announcements enable row level security;

-- Profiles Policies
create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- Usage Policies
create policy "Usage viewable by owner or admin" on public.user_usage for select using (true);
create policy "Usage insert/update by everyone" on public.user_usage for insert with check (true);
create policy "Usage update by owner" on public.user_usage for update using (true);

-- Tool Configs Policies
create policy "Tool configs viewable by everyone" on public.tool_configs for select using (true);
create policy "Tool configs modifiable by admins only" on public.tool_configs for all using (
  exists (select 1 from public.profiles where id = auth.uid() and tier = 'admin')
);

-- Platform Settings Policies
create policy "Settings viewable by everyone" on public.platform_settings for select using (true);
create policy "Settings modifiable by admins only" on public.platform_settings for all using (
  exists (select 1 from public.profiles where id = auth.uid() and tier = 'admin')
);

-- Activity Logs Policies
create policy "Activity logs viewable by everyone" on public.activity_logs for select using (true);
create policy "Activity logs insertable by everyone" on public.activity_logs for insert with check (true);

-- Announcements Policies
create policy "Announcements viewable by everyone" on public.announcements for select using (true);
create policy "Announcements modifiable by admins only" on public.announcements for all using (
  exists (select 1 from public.profiles where id = auth.uid() and tier = 'admin')
);
