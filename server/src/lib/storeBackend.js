/**
 * [INPUT]: 依赖 process.env.STORE_BACKEND / SUPABASE_*
 * [OUTPUT]: 对外提供 getStoreBackend、isJsonStore、isDualStore、isSupabaseStore、
 *           PHASE1_DB_KEYS、PHASE2_DB_KEYS、PHASE3A_DB_KEYS、PHASE3B_DB_KEYS、PHASE3C_DB_KEYS、PHASE3D_DB_KEYS、PHASE3E_DB_KEYS、
 *           LEGACY_ORPHAN_DB_KEYS、SUPABASE_DB_KEYS
 * [POS]: Supabase 写穿后端开关；json=纯本地，dual=JSON+Supabase 双写，supabase=SB 为准（Phase1–3e）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** Phase 1 迁出 db.json 的业务桶 */
export const PHASE1_DB_KEYS = ['projects', 'folders', 'assets', 'orders', 'creditPrefs'];

/** Phase 2：teams 子系统 + 画布拓扑（登录 sessions 在 cache.sessions，非 db 桶） */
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

/** Phase 3a：共享/模板/回收站/Agent 会话/活动 */
export const PHASE3A_DB_KEYS = [
  'teamAssetShares',
  'userTemplates',
  'canvasRecycle',
  'canvasSessions',
  'canvasSessionRecords',
  'activityParticipations',
];

/** Phase 3b：异步任务（/task/batch 轮询；按 id 增量 flush） */
export const PHASE3B_DB_KEYS = ['tasks'];

/** Phase 3c：个人积分账本（packages + transactions；整桶 flush，受 CAP 约束） */
export const PHASE3C_DB_KEYS = ['creditPackages', 'creditTransactions'];

/** Phase 3d：上传临时态 + 返利账本 + 合规 job */
export const PHASE3D_DB_KEYS = ['pendingUploads', 'canvasRebates', 'complianceJobs'];

/** Phase 3e：灵感广场 public 模板 importCount 运行时增量 */
export const PHASE3E_DB_KEYS = ['templateImportDeltas'];

/**
 * 无代码引用的历史脏键：落盘时整键删除，不迁 Supabase。
 * 勿与 EMPTY_DB / SUPABASE_DB_KEYS 混淆。
 */
export const LEGACY_ORPHAN_DB_KEYS = [
  'creditAddonOrders',
  'phoneBindCodes',
  'redeems',
  'resetTokens',
  'siteMessages',
  'subjectTasks',
  'subjects',
  'subscribeOrders',
  'teamAssets',
];

/** 所有 Supabase 写穿桶（登录 sessions 单独键） */
export const SUPABASE_DB_KEYS = [
  ...PHASE1_DB_KEYS,
  ...PHASE2_DB_KEYS,
  ...PHASE3A_DB_KEYS,
  ...PHASE3B_DB_KEYS,
  ...PHASE3C_DB_KEYS,
  ...PHASE3D_DB_KEYS,
  ...PHASE3E_DB_KEYS,
];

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
