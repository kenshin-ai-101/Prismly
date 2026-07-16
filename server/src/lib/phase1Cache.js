/**
 * [INPUT]: 无外部依赖（纯内存）
 * [OUTPUT]: 对外提供 getPhase1Cache、replacePhase1Cache、markPhase1Dirty、consumePhase1Dirty、
 *           peekPhase1Dirty、markDirtyCanvasIds、consumeDirtyCanvasIds、
 *           markDirtyUserIds、consumeDirtyUserIds、
 *           markDirtySessionTokens、markRemovedSessionTokens、consumeDirtySessionTokens、consumeRemovedSessionTokens、
 *           markDirtyTaskIds、markRemovedTaskIds、consumeDirtyTaskIds、consumeRemovedTaskIds
 * [POS]: Supabase 写穿缓存（Phase1/2/3a–3e）；hydrate 清 dirty；请求末尾按脏键/脏 id 增量 flush
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const cache = {
  users: {},
  sessions: {},
  projects: {},
  folders: {},
  assets: {},
  orders: {},
  creditPrefs: {},
  teams: {},
  teamMembers: {},
  teamPackages: {},
  memberQuotas: {},
  teamTransactions: [],
  teamConsumption: [],
  teamInvitations: [],
  teamOrders: [],
  canvasElements: {},
  canvasConnections: {},
  teamAssetShares: [],
  userTemplates: {},
  canvasRecycle: {},
  canvasSessions: {},
  canvasSessionRecords: {},
  activityParticipations: {},
  tasks: {},
  creditPackages: {},
  creditTransactions: [],
  pendingUploads: {},
  canvasRebates: {},
  complianceJobs: {},
  templateImportDeltas: {},
  hydrated: false,
};

const dirty = {
  users: false,
  sessions: false,
  projects: false,
  folders: false,
  assets: false,
  orders: false,
  creditPrefs: false,
  teams: false,
  teamMembers: false,
  teamPackages: false,
  memberQuotas: false,
  teamTransactions: false,
  teamConsumption: false,
  teamInvitations: false,
  teamOrders: false,
  canvasElements: false,
  canvasConnections: false,
  teamAssetShares: false,
  userTemplates: false,
  canvasRecycle: false,
  canvasSessions: false,
  canvasSessionRecords: false,
  activityParticipations: false,
  tasks: false,
  creditPackages: false,
  creditTransactions: false,
  pendingUploads: false,
  canvasRebates: false,
  complianceJobs: false,
  templateImportDeltas: false,
};

const dirtyCanvasIds = new Set();
const dirtyUserIds = new Set();
const dirtySessionTokens = new Set();
const removedSessionTokens = new Set();
const dirtyTaskIds = new Set();
const removedTaskIds = new Set();

function clearIncrementalDirt() {
  dirtyCanvasIds.clear();
  dirtyUserIds.clear();
  dirtySessionTokens.clear();
  removedSessionTokens.clear();
  dirtyTaskIds.clear();
  removedTaskIds.clear();
}

export function getPhase1Cache() {
  return cache;
}

export function replacePhase1Cache(next) {
  cache.users = next.users ?? {};
  cache.sessions = next.sessions ?? {};
  cache.projects = next.projects ?? {};
  cache.folders = next.folders ?? {};
  cache.assets = next.assets ?? {};
  cache.orders = next.orders ?? {};
  cache.creditPrefs = next.creditPrefs ?? {};
  cache.teams = next.teams ?? {};
  cache.teamMembers = next.teamMembers ?? {};
  cache.teamPackages = next.teamPackages ?? {};
  cache.memberQuotas = next.memberQuotas ?? {};
  cache.teamTransactions = next.teamTransactions ?? [];
  cache.teamConsumption = next.teamConsumption ?? [];
  cache.teamInvitations = next.teamInvitations ?? [];
  cache.teamOrders = next.teamOrders ?? [];
  cache.canvasElements = next.canvasElements ?? {};
  cache.canvasConnections = next.canvasConnections ?? {};
  cache.teamAssetShares = next.teamAssetShares ?? [];
  cache.userTemplates = next.userTemplates ?? {};
  cache.canvasRecycle = next.canvasRecycle ?? {};
  cache.canvasSessions = next.canvasSessions ?? {};
  cache.canvasSessionRecords = next.canvasSessionRecords ?? {};
  cache.activityParticipations = next.activityParticipations ?? {};
  cache.tasks = next.tasks ?? {};
  cache.creditPackages = next.creditPackages ?? {};
  cache.creditTransactions = next.creditTransactions ?? [];
  cache.pendingUploads = next.pendingUploads ?? {};
  cache.canvasRebates = next.canvasRebates ?? {};
  cache.complianceJobs = next.complianceJobs ?? {};
  cache.templateImportDeltas = next.templateImportDeltas ?? {};
  cache.hydrated = true;
  for (const key of Object.keys(dirty)) dirty[key] = false;
  clearIncrementalDirt();
}

export function markPhase1Dirty(keys) {
  for (const key of keys) {
    if (key in dirty) dirty[key] = true;
  }
}

export function markDirtyCanvasIds(ids) {
  for (const id of ids) {
    if (id != null && id !== '') dirtyCanvasIds.add(String(id));
  }
}

export function consumeDirtyCanvasIds() {
  const ids = [...dirtyCanvasIds];
  dirtyCanvasIds.clear();
  return ids;
}

export function markDirtyUserIds(ids) {
  for (const id of ids) {
    if (id != null && id !== '') dirtyUserIds.add(String(id));
  }
}

export function consumeDirtyUserIds() {
  const ids = [...dirtyUserIds];
  dirtyUserIds.clear();
  return ids;
}

export function markDirtySessionTokens(tokens) {
  for (const t of tokens) {
    if (t) dirtySessionTokens.add(String(t));
  }
}

export function markRemovedSessionTokens(tokens) {
  for (const t of tokens) {
    if (t) removedSessionTokens.add(String(t));
  }
}

export function consumeDirtySessionTokens() {
  const tokens = [...dirtySessionTokens];
  dirtySessionTokens.clear();
  return tokens;
}

export function consumeRemovedSessionTokens() {
  const tokens = [...removedSessionTokens];
  removedSessionTokens.clear();
  return tokens;
}

export function markDirtyTaskIds(ids) {
  for (const id of ids) {
    if (id != null && id !== '') dirtyTaskIds.add(String(id));
  }
}

export function markRemovedTaskIds(ids) {
  for (const id of ids) {
    if (id != null && id !== '') removedTaskIds.add(String(id));
  }
}

export function consumeDirtyTaskIds() {
  const ids = [...dirtyTaskIds];
  dirtyTaskIds.clear();
  return ids;
}

export function consumeRemovedTaskIds() {
  const ids = [...removedTaskIds];
  removedTaskIds.clear();
  return ids;
}

export function consumePhase1Dirty() {
  const keys = Object.entries(dirty)
    .filter(([, v]) => v)
    .map(([k]) => k);
  for (const k of keys) dirty[k] = false;
  return keys;
}

export function peekPhase1Dirty() {
  return Object.entries(dirty)
    .filter(([, v]) => v)
    .map(([k]) => k);
}
