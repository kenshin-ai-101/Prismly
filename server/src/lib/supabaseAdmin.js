/**
 * [INPUT]: 依赖 @supabase/supabase-js、env SUPABASE_URL +
 *          SUPABASE_SERVICE_ROLE_KEY（或同义的 SUPABASE_SECRET_KEY）
 * [OUTPUT]: 对外提供 getSupabaseAdmin、isSupabaseConfigured、assertSupabaseConfigured、resolveServiceRoleKey
 * [POS]: server 侧 Supabase service_role 客户端（绕过 RLS）；勿把 key 写入可跟踪文档
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createClient } from '@supabase/supabase-js';

let client = null;

/** Dashboard「secret / service_role」两种命名均认可 */
export function resolveServiceRoleKey() {
  return String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? '',
  ).trim();
}

export function isSupabaseConfigured() {
  const url = String(process.env.SUPABASE_URL ?? '').trim();
  const key = resolveServiceRoleKey();
  return Boolean(url && key && !url.includes('YOUR_') && !key.includes('YOUR_'));
}

export function assertSupabaseConfigured() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'STORE_BACKEND 需要 Supabase：请在 server/.env 配置 SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY（或 SUPABASE_SECRET_KEY）',
    );
  }
}

export function getSupabaseAdmin() {
  if (client) return client;
  assertSupabaseConfigured();
  const url = String(process.env.SUPABASE_URL).trim();
  const key = resolveServiceRoleKey();
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
