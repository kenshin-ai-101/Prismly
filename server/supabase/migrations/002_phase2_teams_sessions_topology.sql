-- Phase 2: MartSkill teams 子系统、登录会话、画布拓扑
-- 媒体二进制仍在腾讯 COS；本库只存 JSON 文档与拓扑数组。
--
-- 应用方式（本机 outbound 5432 若超时）：
--   Supabase Dashboard → SQL Editor → 粘贴本文件全部执行
-- 或本机 DIRECT_URL 可达时：
--   npm run phase2:apply  （若后续添加 apply 脚本）

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_sessions（承接 data/sessions.json）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_sessions (
  access_token text primary key,
  user_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists ms_sessions_user_id_idx on public.ms_sessions (user_id);

-- ---------------------------------------------------------------------------
-- ms_teams（团队主文档，整行 jsonb）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_teams (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- ms_team_members / ms_team_packages（按 team_id 一行 jsonb 数组）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_team_members (
  team_id text primary key,
  members jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.ms_team_packages (
  team_id text primary key,
  packages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- ms_member_quotas（按 member_id 一行 jsonb 对象）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_member_quotas (
  member_id text primary key,
  quotas jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 团队流水/消耗/邀请/订单（按 id 一行 jsonb 文档）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_team_transactions (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.ms_team_consumption (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.ms_team_invitations (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.ms_team_orders (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists ms_team_transactions_team_idx
  on public.ms_team_transactions ((data->>'team_id'));

create index if not exists ms_team_consumption_team_idx
  on public.ms_team_consumption ((data->>'team_id'));

create index if not exists ms_team_invitations_team_idx
  on public.ms_team_invitations ((data->>'team_id'));

create index if not exists ms_team_orders_team_idx
  on public.ms_team_orders ((data->>'team_id'));

-- ---------------------------------------------------------------------------
-- ms_canvas_topology（elements + connections 按 canvas_id 一行）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_canvas_topology (
  canvas_id text primary key,
  elements jsonb not null default '[]'::jsonb,
  connections jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS：Express 使用 service_role 绕过；仍默认开启防误暴露 anon
-- ---------------------------------------------------------------------------
alter table public.ms_sessions enable row level security;
alter table public.ms_teams enable row level security;
alter table public.ms_team_members enable row level security;
alter table public.ms_team_packages enable row level security;
alter table public.ms_member_quotas enable row level security;
alter table public.ms_team_transactions enable row level security;
alter table public.ms_team_consumption enable row level security;
alter table public.ms_team_invitations enable row level security;
alter table public.ms_team_orders enable row level security;
alter table public.ms_canvas_topology enable row level security;

comment on table public.ms_sessions is 'MartSkill Phase2 login sessions (from sessions.json)';
comment on table public.ms_teams is 'MartSkill Phase2 team documents';
comment on table public.ms_canvas_topology is 'MartSkill Phase2 canvas elements+connections topology';
