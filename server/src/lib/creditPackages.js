/**
 * [INPUT]: 依赖 db、userStore（个人积分余额）
 * [OUTPUT]: 对外提供 listCreditPackages、grantCreditPackage
 * [POS]: 积分卡包域（/credit/packages），对齐 bundle 卡包卡片字段与筛选
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById } from './userStore.js';

const STATUS_TEXT = {
  active: '生效中',
  pending: '待生效',
  expiring_soon: '即将过期',
  used_up: '已用完',
  expired: '已过期',
  returned: '已退回',
};

function ensureUserPackages(db, userId) {
  if (!db.creditPackages) db.creditPackages = {};
  if (!Array.isArray(db.creditPackages[userId])) db.creditPackages[userId] = [];
  return db.creditPackages[userId];
}

function foreverExpire(from = new Date()) {
  const d = new Date(from);
  d.setFullYear(d.getFullYear() + 30);
  return d.toISOString();
}

function deriveStatus(pkg, now = Date.now()) {
  if (pkg.status === 'returned') return 'returned';
  if (pkg.status === 'pending') return 'pending';
  const expiredAt = new Date(pkg.expired_time).getTime();
  if (Number.isFinite(expiredAt) && expiredAt <= now) return 'expired';
  if ((pkg.remaining_credit ?? 0) <= 0) return 'used_up';
  const soon = expiredAt - now;
  if (Number.isFinite(expiredAt) && soon > 0 && soon <= 7 * 24 * 3600 * 1000) {
    return 'expiring_soon';
  }
  return 'active';
}

function refreshPackage(pkg) {
  const status = deriveStatus(pkg);
  return {
    ...pkg,
    status,
    status_text: STATUS_TEXT[status] ?? status,
  };
}

function seedWelcomePackage(userId, list) {
  if (list.length > 0) return list;
  const user = getUserById(userId);
  const score = Math.max(0, user?.personalScore ?? 0);
  if (score <= 0) return list;

  const now = new Date();
  const pkg = {
    id: `cpkg-welcome-${userId.slice(-6)}`,
    purchase_name: '新用户赠送积分',
    source_text: '注册赠送',
    credit_scope: 'personal',
    credit_scope_name: '个人积分',
    remaining_credit: score,
    total_credit: score,
    effect_start_time: now.toISOString(),
    create_time: now.toISOString(),
    expired_time: foreverExpire(now),
    status: 'active',
  };
  list.push(pkg);
  return list;
}

/** 写入已打开的 db（供同事务履约调用，避免嵌套 mutateDb 覆盖） */
export function grantCreditPackageInDb(db, userId, opts) {
  const {
    purchase_name,
    source_text,
    credit_scope = 'personal',
    credit_scope_name = '个人积分',
    credits,
    duration_days = null,
    pending = false,
  } = opts;

  const amount = Math.max(0, Math.floor(Number(credits) || 0));
  if (amount <= 0) return null;

  const list = ensureUserPackages(db, userId);
  const now = new Date();
  const expire =
    duration_days == null
      ? foreverExpire(now)
      : (() => {
          const d = new Date(now);
          d.setDate(d.getDate() + duration_days);
          return d.toISOString();
        })();

  const pkg = {
    id: `cpkg-${uuidv4().slice(0, 8)}`,
    purchase_name: purchase_name || '积分包',
    source_text: source_text || purchase_name || '积分包',
    credit_scope,
    credit_scope_name,
    remaining_credit: amount,
    total_credit: amount,
    effect_start_time: now.toISOString(),
    create_time: now.toISOString(),
    expired_time: expire,
    status: pending ? 'pending' : 'active',
  };
  list.unshift(pkg);
  db.creditPackages[userId] = list.slice(0, 200);
  return refreshPackage(pkg);
}

/** grant 积分包（订阅履约 / 兑换码 / 加购共用） */
export function grantCreditPackage(userId, opts) {
  return mutateDb((db) => grantCreditPackageInDb(db, userId, opts));
}

function matchScope(pkg, scope) {
  if (!scope || scope === 'all') return true;
  if (scope === 'personal') return pkg.credit_scope !== 'team';
  if (scope === 'team') return pkg.credit_scope === 'team';
  return true;
}

function matchFilter(pkg, { expired, status }) {
  const refreshed = refreshPackage(pkg);
  // available 视图：expired=active → 仅可用（active / expiring_soon）
  if (expired === 'active') {
    return refreshed.status === 'active' || refreshed.status === 'expiring_soon';
  }
  if (!status || status === 'all') return true;
  if (status === 'available') {
    return refreshed.status === 'active' || refreshed.status === 'expiring_soon';
  }
  return refreshed.status === status;
}

export function listCreditPackages(userId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.max(1, Math.min(50, Number(query.size) || 8));
  const scope = String(query.scope || 'personal');
  const sortOrder = query.sort_order; // asc | desc | undefined
  const sortBy = query.sort_by; // remaining_credit

  return mutateDb((db) => {
    let list = ensureUserPackages(db, userId);
    list = seedWelcomePackage(userId, list);
    db.creditPackages[userId] = list;

    let filtered = list
      .map(refreshPackage)
      .filter((pkg) => matchScope(pkg, scope) && matchFilter(pkg, query));

    if (sortBy === 'remaining_credit') {
      const dir = sortOrder === 'asc' ? 1 : -1;
      filtered = filtered.slice().sort((a, b) => dir * ((a.remaining_credit ?? 0) - (b.remaining_credit ?? 0)));
    }

    const total = filtered.length;
    const start = (page - 1) * size;
    return {
      list: filtered.slice(start, start + size),
      total,
      page,
      size,
    };
  });
}

/** 只读探测（不 seed） */
export function peekCreditPackages(userId) {
  const db = getDb();
  return ensureUserPackages(db, userId).map(refreshPackage);
}
