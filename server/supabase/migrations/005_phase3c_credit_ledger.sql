-- Phase 3c: 个人积分账本 db.creditPackages / creditTransactions → ms_*
-- 体量受 creditLedger PKG_CAP=50 / TX_CAP=500 约束，flush 可整桶 upsert
--
-- 应用：npm run phase3c:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_credit_packages（按 user 分桶的积分包；整包 jsonb）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_credit_packages (
  id text primary key,
  user_id text not null,
  status text not null default 'active',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ms_credit_packages_user_idx
  on public.ms_credit_packages (user_id);

create index if not exists ms_credit_packages_user_status_idx
  on public.ms_credit_packages (user_id, status);

-- ---------------------------------------------------------------------------
-- ms_credit_transactions（全局流水数组；整包 jsonb + 常用列）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_credit_transactions (
  id text primary key,
  user_id text not null,
  amount integer not null default 0,
  type text not null default '',
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ms_credit_transactions_user_created_idx
  on public.ms_credit_transactions (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- PostgREST schema cache（Dashboard 亦可手动 NOTIFY）
-- ---------------------------------------------------------------------------
-- NOTIFY pgrst, 'reload schema';
