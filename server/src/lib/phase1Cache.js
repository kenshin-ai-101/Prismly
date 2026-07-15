/**
 * [INPUT]: 无外部依赖（纯内存）
 * [OUTPUT]: 对外提供 getPhase1Cache、replacePhase1Cache、markPhase1Dirty、consumePhase1Dirty、peekPhase1Dirty
 * [POS]: Supabase 写穿缓存——Phase1/Phase2 桶 + sessions；hydrate 清 dirty，请求末尾 flush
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
};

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
  cache.hydrated = true;
  // 水合后清脏：避免启动拓扑卫生把“刚灌入的 SB 视图”立刻整表 flush
  for (const key of Object.keys(dirty)) dirty[key] = false;
}

export function markPhase1Dirty(keys) {
  for (const key of keys) {
    if (key in dirty) dirty[key] = true;
  }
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
