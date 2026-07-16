-- Phase 3f: 目录类 catalog（模板广场 / 套餐 / 公开活动等）→ ms_catalog_*
-- 与 Phase1–3e 运行时业务桶分离：catalog 为只读热表 + 可写回（上游缓存）
--
-- 应用：npm run phase3f:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ms_catalog_docs：整包文档（list / tags / packages / version / activities…）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_catalog_docs (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- ms_catalog_template_details：灵感广场模板详情（elements 体积大，独立表）
-- ---------------------------------------------------------------------------
create table if not exists public.ms_catalog_template_details (
  template_id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists ms_catalog_template_details_updated_idx
  on public.ms_catalog_template_details (updated_at desc);

-- NOTIFY pgrst, 'reload schema';
