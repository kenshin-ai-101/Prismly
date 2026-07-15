-- Phase 1: MartSkill 核心业务表（ms_* 前缀，避免与同项目既有 public.users/pets 等碰撞）
-- 媒体二进制仍在腾讯 COS；本库只存元数据与业务关系。
--
-- 应用方式（本机 outbound 5432 若超时）：
--   Supabase Dashboard → SQL Editor → 粘贴本文件全部执行
-- 或本机 DIRECT_URL 可达时：
--   npm run phase1:apply

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_users（承接 data/users.json）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_users (
  id text primary key,
  account_key text not null,
  phone text not null default '',
  email text not null default '',
  username text not null default '',
  nickname text not null default '',
  password_hash text not null default '',
  avatar text not null default '',
  level int not null default 0,
  personal_score int not null default 0,
  team_score int not null default 0,
  expiring_score_7_days int not null default 0,
  team_id text,
  team_role int,
  member_expire_at timestamptz,
  default_folder_id text not null default '',
  agreement_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ms_users_account_key_uidx on public.ms_users (account_key);
create index if not exists ms_users_phone_idx on public.ms_users (phone) where phone <> '';
create index if not exists ms_users_email_idx on public.ms_users (email) where email <> '';

-- ---------------------------------------------------------------------------
-- ms_folders
-- ---------------------------------------------------------------------------
create table if not exists public.ms_folders (
  id text primary key,
  user_id text not null references public.ms_users(id) on delete cascade,
  name text not null,
  parent_id text not null default '',
  canvas_id text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_folders_user_id_idx on public.ms_folders (user_id);
create index if not exists ms_folders_canvas_id_idx on public.ms_folders (canvas_id) where canvas_id <> '';

-- ---------------------------------------------------------------------------
-- ms_projects（画布元信息；拓扑仍在本地 db.json）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_projects (
  id text primary key,
  user_id text not null references public.ms_users(id) on delete cascade,
  name text not null default '未命名',
  description text not null default '',
  cover_urls jsonb not null default '[]'::jsonb,
  cover_type int not null default 0,
  folder_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_projects_user_id_idx on public.ms_projects (user_id);
create index if not exists ms_projects_user_updated_idx on public.ms_projects (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- ms_assets（仅元数据 + oss_url → COS）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_assets (
  id text primary key,
  user_id text not null references public.ms_users(id) on delete cascade,
  folder_id text,
  file_name text not null,
  oss_url text not null,
  file_size bigint not null default 0,
  file_ext text not null default '',
  mime_type text not null default 'application/octet-stream',
  tag text not null default 'unknown',
  type text not null default 'image',
  is_team_shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_assets_user_id_idx on public.ms_assets (user_id);
create index if not exists ms_assets_folder_id_idx on public.ms_assets (folder_id);
create index if not exists ms_assets_user_updated_idx on public.ms_assets (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- ms_orders（个人订阅订单；条数 cap 由应用层保持）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_orders (
  id text primary key,
  user_id text not null references public.ms_users(id) on delete cascade,
  package_name text not null default '',
  price numeric not null default 0,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists ms_orders_user_paid_idx on public.ms_orders (user_id, paid_at desc);

-- ---------------------------------------------------------------------------
-- ms_credit_prefs：1=个人 2=团队
-- ---------------------------------------------------------------------------
create table if not exists public.ms_credit_prefs (
  user_id text primary key references public.ms_users(id) on delete cascade,
  pref int not null default 1 check (pref in (1, 2)),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS：Express 使用 service_role 绕过；仍默认开启防误暴露 anon
-- ---------------------------------------------------------------------------
alter table public.ms_users enable row level security;
alter table public.ms_folders enable row level security;
alter table public.ms_projects enable row level security;
alter table public.ms_assets enable row level security;
alter table public.ms_orders enable row level security;
alter table public.ms_credit_prefs enable row level security;

comment on table public.ms_users is 'MartSkill Phase1 users (from users.json)';
comment on table public.ms_projects is 'MartSkill Phase1 canvas project meta; topology stays in server/data/db.json';
comment on table public.ms_assets is 'MartSkill Phase1 asset metadata; bytes on Tencent COS via oss_url';
