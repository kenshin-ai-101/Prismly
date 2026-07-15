/**
 * [INPUT]: 依赖 fs、path、storeBackend、phase1Sync.applyPhase1Overlay/extractPhase1FromDb
 * [OUTPUT]: 对外提供 getDb、saveDb、mutateDb、DB_PATH、EMPTY_DB 形状
 * [POS]: server 业务 JSON 持久化；Phase1/Phase2 桶在 supabase/dual 模式下与写穿缓存叠加
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isSupabasePrimary, isSupabaseStore, PHASE1_DB_KEYS, PHASE2_DB_KEYS } from './storeBackend.js';
import { applyPhase1Overlay, extractPhase1FromDb } from './phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DB_PATH = path.join(__dirname, '../../data/db.json');

const EMPTY_DB = {
  projects: {},
  assets: {},
  folders: {},
  orders: {},
  creditPrefs: {},
  pendingUploads: {},
  teamAssets: [],
  /** 团队素材共享快照 */
  teamAssetShares: [],
  teams: {},
  teamMembers: {},
  teamPackages: {},
  memberQuotas: {},
  teamTransactions: [],
  teamConsumption: [],
  teamInvitations: [],
  teamOrders: [],
  /** 画布 element 拓扑（媒体 URL 指向 COS） */
  canvasElements: {},
  canvasConnections: {},
  /** 异步任务（ImageParse 等） */
  tasks: {},
  /** 用户自建模板（save/apply） */
  userTemplates: {},
  /** Agent 会话（/canvas/sessions） */
  canvasSessions: {},
  /** Agent 会话消息 records（Gh.list） */
  canvasSessionRecords: {},
  /** 灵感广场 public 模板 importCount 运行时增量 */
  templateImportDeltas: {},
  /** 画布项目回收站（软删快照） */
  canvasRecycle: {},
  /** 画布返利/提现 mock */
  canvasRebates: {},
  /** 活动参与 / 每日积分 / 分享码 */
  activityParticipations: {},
  /** 合规校验 job 队列 */
  complianceJobs: {},
};

function ensureDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function stripLegacyUserFields(db) {
  delete db.users;
  delete db.sessions;
  return db;
}

/** supabase 主存时本地文件只留非 Supabase 桶（tasks/模板等） */
function stripPhase1ForDisk(db) {
  const out = stripLegacyUserFields(structuredClone(db));
  if (!isSupabasePrimary()) return out;
  for (const key of PHASE1_DB_KEYS) {
    if (key === 'projects') out.projects = {};
    else if (key === 'assets') out.assets = {};
    else if (key === 'folders') out.folders = {};
    else if (key === 'orders') out.orders = {};
    else if (key === 'creditPrefs') out.creditPrefs = {};
  }
  for (const key of PHASE2_DB_KEYS) {
    if (key === 'teams' || key === 'teamMembers' || key === 'teamPackages' || key === 'memberQuotas') {
      out[key] = {};
    } else if (
      key === 'teamTransactions' ||
      key === 'teamConsumption' ||
      key === 'teamInvitations' ||
      key === 'teamOrders'
    ) {
      out[key] = [];
    } else if (key === 'canvasElements' || key === 'canvasConnections') {
      out[key] = {};
    }
  }
  return out;
}

export function getDb() {
  ensureDir();
  let db;
  if (!fs.existsSync(DB_PATH)) {
    db = structuredClone(EMPTY_DB);
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  } else {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      db = { ...structuredClone(EMPTY_DB), ...stripLegacyUserFields(parsed) };
      if (Array.isArray(db.userTemplates)) db.userTemplates = {};
    } catch {
      db = structuredClone(EMPTY_DB);
    }
  }

  if (isSupabaseStore()) applyPhase1Overlay(db);
  return db;
}

export function saveDb(db) {
  ensureDir();
  if (isSupabaseStore()) extractPhase1FromDb(db);
  fs.writeFileSync(DB_PATH, JSON.stringify(stripPhase1ForDisk(db), null, 2));
}

export function mutateDb(mutator) {
  const db = getDb();
  const result = mutator(db);
  saveDb(db);
  return result;
}
