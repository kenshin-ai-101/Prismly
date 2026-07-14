/**
 * [INPUT]: 依赖 fs、path
 * [OUTPUT]: 对外提供 getDb、saveDb、mutateDb
 * [POS]: server 业务 JSON 持久化（项目/素材/文件夹等），用户数据见 userStore.js
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/db.json');

const EMPTY_DB = {
  projects: {},
  assets: {},
  folders: {},
  orders: {},
  /** 个人订阅 pending/paid 订单（轮询 status 履约） */
  subscribeOrders: [],
  /** 用户积分卡包 userId → packages[] */
  creditPackages: {},
  /** 兑换码使用记录 userId → { usedCodes, activePack } */
  redeems: {},
  /** 积分加购订单 */
  creditAddonOrders: [],
  /** 忘记密码 resetToken */
  resetTokens: {},
  /** 绑定手机验证码 */
  phoneBindCodes: {},
  /** 站内信 */
  siteMessages: {},
  /** 主体（Subjects）资产与创建任务 */
  subjects: {},
  subjectTasks: {},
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

export function getDb() {
  ensureDir();
  if (!fs.existsSync(DB_PATH)) {
    const db = structuredClone(EMPTY_DB);
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    return db;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...structuredClone(EMPTY_DB), ...stripLegacyUserFields(parsed) };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

export function saveDb(db) {
  ensureDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(stripLegacyUserFields(db), null, 2));
}

export function mutateDb(mutator) {
  const db = getDb();
  const result = mutator(db);
  saveDb(db);
  return result;
}
