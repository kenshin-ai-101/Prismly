/**
 * [INPUT]: 依赖 db、uuid
 * [OUTPUT]: 对外提供 ensureCreditLedger、ensureUserCreditLedger、grantSubscriptionCredits、
 *           consumePersonalCredits、listCreditTransactions、listCreditPackages、toCreditPackageCard
 * [POS]: 个人积分账本；列表自愈结果按用户记忆；supabase 写穿见 phase1Sync Phase3c
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';

const TX_CAP = 500;
const PKG_CAP = 50;

/** 已自愈用户：进程内跳过重复 ensure（写路径 grant/consume 会清标记） */
const healedUserIds = new Set();

export function ensureCreditLedger(db) {
  if (!db.creditPackages || typeof db.creditPackages !== 'object') db.creditPackages = {};
  if (!Array.isArray(db.creditTransactions)) db.creditTransactions = [];
  return db;
}

/**
 * 列表前自愈：
 * 1) 已有积分包但缺入账流水 → 补正数流水
 * 2) 有个人余额却无任何积分包 → 结转「账户积分」包+流水
 * 避免「余额有了、积分明细空白」
 */
function needsCreditLedgerHeal(db, userId, personalScore = 0) {
  ensureCreditLedger(db);
  const pkgs = db.creditPackages[userId] ?? [];
  for (const pkg of pkgs) {
    const pkgId = pkg.id;
    if (!pkgId) continue;
    const hasInflow = db.creditTransactions.some(
      (t) => t.user_id === userId && t.package_id === pkgId && (t.amount ?? 0) > 0,
    );
    if (hasInflow) continue;
    const amount = Math.max(
      0,
      Math.floor(Number(pkg.total_credit ?? pkg.remaining_credit ?? 0) || 0),
    );
    if (amount > 0) return true;
  }
  const score = Math.max(0, Math.floor(Number(personalScore) || 0));
  return (db.creditPackages[userId] ?? []).length === 0 && score > 0;
}

export function ensureUserCreditLedger(userId, { personalScore = 0 } = {}) {
  if (!userId) return false;
  if (healedUserIds.has(userId)) return false;

  const db = getDb();
  if (!needsCreditLedgerHeal(db, userId, personalScore)) {
    healedUserIds.add(userId);
    return false;
  }

  const touched = mutateDb((inner) => {
    ensureCreditLedger(inner);
    const pkgs = inner.creditPackages[userId] ?? [];
    let changed = false;

    for (const pkg of pkgs) {
      const pkgId = pkg.id;
      if (!pkgId) continue;
      const hasInflow = inner.creditTransactions.some(
        (t) =>
          t.user_id === userId &&
          t.package_id === pkgId &&
          (t.amount ?? 0) > 0,
      );
      if (hasInflow) continue;
      const amount = Math.max(
        0,
        Math.floor(Number(pkg.total_credit ?? pkg.remaining_credit ?? 0) || 0),
      );
      if (amount <= 0) continue;
      const name = pkg.purchase_name || pkg.source_text || '积分包';
      pushTransaction(inner, {
        id: `ctx-${uuidv4().slice(0, 8)}`,
        user_id: userId,
        scope: 'personal',
        detail: `积分入账 · ${name}`,
        time: pkg.create_time || pkg.effect_start_time || new Date().toISOString(),
        amount,
        package_id: pkgId,
        package_name: name,
        type: 'package_grant',
      });
      changed = true;
    }

    const score = Math.max(0, Math.floor(Number(personalScore) || 0));
    const currentPkgs = inner.creditPackages[userId] ?? [];
    if (currentPkgs.length === 0 && score > 0) {
      grantSubscriptionCredits(inner, userId, {
        packageName: '账户积分',
        credits: score,
        durationDays: 3650,
        orderId: null,
      });
      const latest = inner.creditTransactions.find(
        (t) => t.user_id === userId && t.type === 'subscribe_grant',
      );
      if (latest) {
        latest.detail = '账户余额结转';
        latest.type = 'balance_carry';
      }
      changed = true;
    }

    return changed;
  });

  healedUserIds.add(userId);
  return touched;
}

function invalidateCreditHeal(userId) {
  if (userId) healedUserIds.delete(userId);
}

function pushTransaction(db, row) {
  db.creditTransactions.unshift(row);
  db.creditTransactions = db.creditTransactions.slice(0, TX_CAP);
}

function pushPackage(db, userId, pkg) {
  if (!Array.isArray(db.creditPackages[userId])) db.creditPackages[userId] = [];
  db.creditPackages[userId].unshift(pkg);
  db.creditPackages[userId] = db.creditPackages[userId].slice(0, PKG_CAP);
}

function syncPackageStatus(pkg, now = new Date()) {
  const startAt = pkg.effect_start_time ? new Date(pkg.effect_start_time).getTime() : NaN;
  if (Number.isFinite(startAt) && startAt > now.getTime()) {
    pkg.status = 'pending';
    pkg.status_text = '待生效';
    return;
  }
  const expiredAt = pkg.expired_time ? new Date(pkg.expired_time).getTime() : NaN;
  if (Number.isFinite(expiredAt) && expiredAt <= now.getTime()) {
    pkg.status = 'expired';
    pkg.status_text = '已过期';
    return;
  }
  if ((pkg.remaining_credit ?? 0) <= 0) {
    pkg.status = 'used_up';
    pkg.status_text = '已用完';
    return;
  }
  pkg.status = 'active';
  pkg.status_text = '生效中';
}

function isExpiringSoon(pkg, now = new Date()) {
  if (pkg.status !== 'active') return false;
  const expiredAt = pkg.expired_time ? new Date(pkg.expired_time).getTime() : NaN;
  if (!Number.isFinite(expiredAt)) return false;
  const days = (expiredAt - now.getTime()) / 86_400_000;
  return days >= 0 && days <= 7;
}

function filterPackagesByStatus(list, status, now = new Date()) {
  if (!status || status === 'all') return list;
  if (status === 'available') return list.filter((p) => p.status === 'active');
  if (status === 'expiring_soon') return list.filter((p) => isExpiringSoon(p, now));
  return list.filter((p) => p.status === status);
}

/** 团队分配额度 → $P 积分包卡片同构字段 */
export function toCreditPackageCard(raw) {
  const remaining = Number(
    raw.remaining_credit ?? raw.member_available_quota ?? raw.total_credit ?? raw.total_quota ?? 0,
  );
  const total = Number(raw.total_credit ?? raw.total_quota ?? remaining);
  const now = new Date();
  const pkg = {
    id: raw.id ?? raw.package_id ?? `cpkg-${uuidv4().slice(0, 8)}`,
    user_id: raw.user_id,
    scope: raw.scope ?? (raw.credit_scope === 'team' || raw.credit_scope_name?.includes('团队') ? 'team' : 'personal'),
    credit_scope_name: raw.credit_scope_name ?? (raw.scope === 'team' ? '团队分配' : '个人订阅'),
    purchase_name: raw.purchase_name ?? raw.package_name ?? raw.source_text ?? '积分包',
    source_text: raw.source_text ?? raw.package_name ?? '',
    total_credit: total,
    remaining_credit: remaining,
    status: raw.status,
    status_text: raw.status_text,
    effect_start_time: raw.effect_start_time ?? raw.purchased_at ?? raw.create_time ?? now.toISOString(),
    create_time: raw.create_time ?? raw.purchased_at ?? now.toISOString(),
    expired_time: raw.expired_time ?? raw.effective_end_at ?? null,
    order_id: raw.order_id ?? null,
  };
  syncPackageStatus(pkg, now);
  return pkg;
}

/**
 * 订阅开通/续费：创建个人积分包 + 正数入账流水（须在 mutateDb 内或自行包一层）
 */
export function grantSubscriptionCredits(
  db,
  userId,
  { packageName, credits, durationDays = 30, orderId = null },
) {
  ensureCreditLedger(db);
  const amount = Math.max(0, Math.floor(Number(credits) || 0));
  if (amount <= 0) return null;
  invalidateCreditHeal(userId);

  const now = new Date();
  const expire = new Date(now);
  expire.setDate(expire.getDate() + Math.max(1, Number(durationDays) || 30));

  const pkg = {
    id: `cpkg-${uuidv4().slice(0, 8)}`,
    user_id: userId,
    scope: 'personal',
    credit_scope_name: '个人订阅',
    purchase_name: packageName,
    source_text: '订阅赠送',
    total_credit: amount,
    remaining_credit: amount,
    status: 'active',
    status_text: '生效中',
    effect_start_time: now.toISOString(),
    create_time: now.toISOString(),
    expired_time: expire.toISOString(),
    order_id: orderId,
  };
  pushPackage(db, userId, pkg);

  pushTransaction(db, {
    id: `ctx-${uuidv4().slice(0, 8)}`,
    user_id: userId,
    scope: 'personal',
    detail: `订阅开通 · ${packageName}`,
    time: now.toISOString(),
    amount,
    package_id: pkg.id,
    package_name: packageName,
    type: 'subscribe_grant',
  });

  return pkg;
}

/**
 * 个人额度扣费：从可用积分包 FIFO 减余额，并写负数流水
 */
export function consumePersonalCredits(db, userId, cost, detail = '图片生成') {
  ensureCreditLedger(db);
  invalidateCreditHeal(userId);
  const amount = Math.max(1, Math.floor(Number(cost) || 1));
  const now = new Date();

  const packages = (db.creditPackages[userId] ?? []).slice();
  packages.sort(
    (a, b) =>
      new Date(a.effect_start_time || a.create_time || 0).getTime() -
      new Date(b.effect_start_time || b.create_time || 0).getTime(),
  );

  let left = amount;
  let packageName = '个人积分';
  let packageId = null;

  for (const pkg of packages) {
    syncPackageStatus(pkg, now);
    if (pkg.status !== 'active' || (pkg.remaining_credit ?? 0) <= 0) continue;
    const deduct = Math.min(pkg.remaining_credit, left);
    pkg.remaining_credit -= deduct;
    left -= deduct;
    packageName = pkg.purchase_name || packageName;
    packageId = pkg.id;
    syncPackageStatus(pkg, now);
    if (left <= 0) break;
  }

  pushTransaction(db, {
    id: `ctx-${uuidv4().slice(0, 8)}`,
    user_id: userId,
    scope: 'personal',
    detail: String(detail || '创作消耗'),
    time: now.toISOString(),
    amount: -amount,
    package_id: packageId,
    package_name: packageName,
    type: 'consume',
  });

  return { amount, package_name: packageName };
}

export function listCreditTransactions(
  userId,
  {
    page = 1,
    size = 20,
    search = '',
    scope = 'personal',
    inflow = null,
    orderDir = 'desc',
  } = {},
) {
  ensureCreditLedger(getDb());
  const db = getDb();
  let list = (db.creditTransactions ?? []).filter((r) => r.user_id === userId);
  if (scope && scope !== 'all') {
    list = list.filter((r) => (r.scope || 'personal') === scope);
  }
  if (inflow === true) list = list.filter((r) => (r.amount ?? 0) > 0);
  if (inflow === false) list = list.filter((r) => (r.amount ?? 0) < 0);

  const q = String(search ?? '').trim().toLowerCase();
  if (q) {
    list = list.filter(
      (r) =>
        r.detail?.toLowerCase().includes(q) ||
        r.package_name?.toLowerCase().includes(q),
    );
  }

  const dir = String(orderDir).toLowerCase() === 'asc' ? 1 : -1;
  list = list.slice().sort((a, b) => {
    const ta = new Date(a.time || 0).getTime();
    const tb = new Date(b.time || 0).getTime();
    return (ta - tb) * dir;
  });

  const total = list.length;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(size) || 20));
  const start = (pageNum - 1) * pageSize;
  return {
    list: list.slice(start, start + pageSize),
    total,
    page: pageNum,
    size: pageSize,
  };
}

export function listCreditPackages(
  userId,
  { page = 1, size = 8, scope = 'personal', status = 'all', packages = null } = {},
) {
  ensureCreditLedger(getDb());
  const db = getDb();
  const now = new Date();
  const source =
    packages ??
    (db.creditPackages[userId] ?? []).map((pkg) => {
      const next = { ...pkg };
      syncPackageStatus(next, now);
      return next;
    });

  let list = source.map((pkg) => toCreditPackageCard(pkg));
  if (scope && scope !== 'all' && !packages) {
    list = list.filter((p) => (p.scope || 'personal') === scope);
  }
  list = filterPackagesByStatus(list, status, now);

  const total = list.length;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(size) || 8));
  const start = (pageNum - 1) * pageSize;
  return {
    list: list.slice(start, start + pageSize),
    total,
    page: pageNum,
    size: pageSize,
  };
}

/** 在 mutateDb 外的便捷写入（订阅履约） */
export function grantSubscriptionCreditsAndSave(userId, payload) {
  return mutateDb((db) => grantSubscriptionCredits(db, userId, payload));
}
