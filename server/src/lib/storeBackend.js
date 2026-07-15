/**
 * [INPUT]: 依赖 process.env.STORE_BACKEND / SUPABASE_*
 * [OUTPUT]: 对外提供 getStoreBackend、isJsonStore、isDualStore、isSupabaseStore、
 *           PHASE1_DB_KEYS、PHASE2_DB_KEYS、SUPABASE_DB_KEYS
 * [POS]: Supabase 写穿后端开关；json=纯本地，dual=JSON+Supabase 双写，supabase=SB 为准
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** Phase 1 迁出 db.json 的业务桶 */
export const PHASE1_DB_KEYS = ['projects', 'folders', 'assets', 'orders', 'creditPrefs'];

/** Phase 2：teams 子系统 + 画布拓扑（sessions 在 cache.sessions，非 db 桶） */
export const PHASE2_DB_KEYS = [
  'teams',
  'teamMembers',
  'teamPackages',
  'memberQuotas',
  'teamTransactions',
  'teamConsumption',
  'teamInvitations',
  'teamOrders',
  'canvasElements',
  'canvasConnections',
];

/** 所有 Supabase 写穿桶（Phase1 db + Phase2 db；sessions 单独键） */
export const SUPABASE_DB_KEYS = [...PHASE1_DB_KEYS, ...PHASE2_DB_KEYS];

export function getStoreBackend() {
  const raw = String(process.env.STORE_BACKEND ?? 'json').trim().toLowerCase();
  if (raw === 'supabase' || raw === 'dual' || raw === 'json') return raw;
  return 'json';
}

export function isJsonStore() {
  return getStoreBackend() === 'json';
}

export function isDualStore() {
  return getStoreBackend() === 'dual';
}

export function isSupabaseStore() {
  const mode = getStoreBackend();
  return mode === 'supabase' || mode === 'dual';
}

export function isSupabasePrimary() {
  return getStoreBackend() === 'supabase';
}
