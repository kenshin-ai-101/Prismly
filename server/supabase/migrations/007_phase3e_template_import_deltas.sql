-- Phase 3e: 灵感广场 importCount 运行时增量 db.templateImportDeltas → ms_template_import_deltas
--
-- 应用：npm run phase3e:apply  或 Dashboard SQL Editor 粘贴本文件

create extension if not exists "pgcrypto";

create table if not exists public.ms_template_import_deltas (
  template_id text primary key,
  delta integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists ms_template_import_deltas_updated_idx
  on public.ms_template_import_deltas (updated_at desc);

-- NOTIFY pgrst, 'reload schema';
