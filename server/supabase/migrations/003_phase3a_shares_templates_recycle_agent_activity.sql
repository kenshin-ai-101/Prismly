-- Phase 3a: teamAssetShares / userTemplates / canvasRecycle /
--           agent sessions+records / activityParticipations
-- 拓扑硬删 orphan 由应用层 DELETE ms_canvas_topology（见 phase1Sync flush）
--
-- 应用：npm run phase3a:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_team_asset_shares
-- ---------------------------------------------------------------------------
create table if not exists public.ms_team_asset_shares (
  id text primary key,
  team_id text not null,
  asset_id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  unique (team_id, asset_id)
);

create index if not exists ms_team_asset_shares_team_idx on public.ms_team_asset_shares (team_id);
create index if not exists ms_team_asset_shares_asset_idx on public.ms_team_asset_shares (asset_id);

-- ---------------------------------------------------------------------------
-- ms_user_templates（info + elements 整包 jsonb）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_user_templates (
  id text primary key,
  user_id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists ms_user_templates_user_idx on public.ms_user_templates (user_id);

-- ---------------------------------------------------------------------------
-- ms_canvas_recycle（软删项目快照）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_canvas_recycle (
  user_id text not null,
  project_id text not null,
  data jsonb not null,
  deleted_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

create index if not exists ms_canvas_recycle_user_deleted_idx
  on public.ms_canvas_recycle (user_id, deleted_at desc);

-- ---------------------------------------------------------------------------
-- ms_agent_sessions / ms_agent_session_records（勿与登录 ms_sessions 混淆）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_agent_sessions (
  id text primary key,
  user_id text not null,
  canvas_id text not null default '',
  name text not null default '未命名会话',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_agent_sessions_user_canvas_idx
  on public.ms_agent_sessions (user_id, canvas_id, updated_at desc);

create table if not exists public.ms_agent_session_records (
  id text primary key,
  user_id text not null,
  session_id text not null references public.ms_agent_sessions(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ms_agent_session_records_session_idx
  on public.ms_agent_session_records (session_id, created_at);

-- ---------------------------------------------------------------------------
-- ms_activity_participations
-- ---------------------------------------------------------------------------
create table if not exists public.ms_activity_participations (
  user_id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.ms_team_asset_shares enable row level security;
alter table public.ms_user_templates enable row level security;
alter table public.ms_canvas_recycle enable row level security;
alter table public.ms_agent_sessions enable row level security;
alter table public.ms_agent_session_records enable row level security;
alter table public.ms_activity_participations enable row level security;

comment on table public.ms_team_asset_shares is 'MartSkill Phase3a team asset share metadata';
comment on table public.ms_user_templates is 'MartSkill Phase3a user templates (elements jsonb snapshot)';
comment on table public.ms_canvas_recycle is 'MartSkill Phase3a soft-deleted project snapshots';
comment on table public.ms_agent_sessions is 'MartSkill Phase3a Agent chat sessions (not login tokens)';
comment on table public.ms_agent_session_records is 'MartSkill Phase3a Agent session messages';
comment on table public.ms_activity_participations is 'MartSkill Phase3a activity participation / claims';
