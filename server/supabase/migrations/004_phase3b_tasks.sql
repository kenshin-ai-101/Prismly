-- Phase 3b: 异步任务 db.tasks → ms_tasks
-- 轮询写放大：应用层按 task id 增量 upsert（见 phase1Sync dirtyTaskIds）
--
-- 应用：npm run phase3b:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_tasks（整包 jsonb + 常用列便于过滤）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_tasks (
  id text primary key,
  user_id text not null,
  type integer not null default 0,
  status integer not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_tasks_user_status_idx
  on public.ms_tasks (user_id, status);

create index if not exists ms_tasks_created_idx
  on public.ms_tasks (created_at desc);

-- ---------------------------------------------------------------------------
-- PostgREST schema cache（Dashboard 亦可手动 NOTIFY）
-- ---------------------------------------------------------------------------
-- NOTIFY pgrst, 'reload schema';
