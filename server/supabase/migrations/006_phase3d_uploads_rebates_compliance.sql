-- Phase 3d: pendingUploads（临时态）+ canvasRebates / complianceJobs（正式域）
--
-- 应用：npm run phase3d:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_pending_uploads（prepare→complete 短生命周期；file_id PK）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_pending_uploads (
  id text primary key,
  user_id text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ms_pending_uploads_user_idx
  on public.ms_pending_uploads (user_id);

create index if not exists ms_pending_uploads_created_idx
  on public.ms_pending_uploads (created_at desc);

-- ---------------------------------------------------------------------------
-- ms_canvas_rebates（每用户一行账本：总额/可用/已提现 + records）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_canvas_rebates (
  user_id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- ms_compliance_jobs（素材合规 mock 轮询 job）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_compliance_jobs (
  id text primary key,
  user_id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_compliance_jobs_user_idx
  on public.ms_compliance_jobs (user_id);

-- ---------------------------------------------------------------------------
-- PostgREST schema cache（Dashboard 亦可手动 NOTIFY）
-- ---------------------------------------------------------------------------
-- NOTIFY pgrst, 'reload schema';
