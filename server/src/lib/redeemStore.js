/**
 * [INPUT]: 依赖 db、userStore、creditPackages.grantCreditPackageInDb、grantCreditPackage
 * [OUTPUT]: 对外提供 redeemCode、getActivePack
 * [POS]: 兑换码域（POST /redeem、GET /redeem/active-pack），对齐账户页兑换成功弹窗字段
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { mutateDb, getDb } from './db.js';
import { mutateUsers, getUserById } from './userStore.js';
import { grantCreditPackageInDb } from './creditPackages.js';

/** 演示兑换码表 */
const REDEEM_CATALOG = {
  WELCOME100: { level: 0, credits: 100, duration_days: 30, label: '新客体验码' },
  DEMO2026: { level: 100, credits: 550, duration_days: 30, label: 'Basic 体验码' },
  VIP7DAYS: { level: 50, credits: 150, duration_days: 7, label: 'Starter 尝鲜码' },
  PROMO500: { level: 0, credits: 500, duration_days: null, label: '加购积分码' },
};

function ensureRedeem(db, userId) {
  if (!db.redeems) db.redeems = {};
  if (!db.redeems[userId]) {
    db.redeems[userId] = { usedCodes: [], activePack: null };
  }
  return db.redeems[userId];
}

function normalizeCode(code) {
  return String(code ?? '')
    .trim()
    .toUpperCase();
}

export function redeemCode(userId, rawCode) {
  const code = normalizeCode(rawCode);
  if (!code) throw Object.assign(new Error('请输入兑换码'), { code: 400 });

  const catalog = REDEEM_CATALOG[code];
  if (!catalog) throw Object.assign(new Error('兑换码无效或已过期'), { code: 400 });

  return mutateDb((db) => {
    const state = ensureRedeem(db, userId);
    if (state.usedCodes.includes(code)) {
      throw Object.assign(new Error('该兑换码已被使用'), { code: 400 });
    }

    const now = new Date();
    const expire = new Date(now);
    if (catalog.duration_days != null) {
      expire.setDate(expire.getDate() + catalog.duration_days);
    } else {
      expire.setFullYear(expire.getFullYear() + 30);
    }

    const pack = {
      code,
      label: catalog.label,
      level: catalog.level,
      credits: catalog.credits,
      start_at: now.toISOString(),
      expire_at: expire.toISOString(),
    };

    state.usedCodes.push(code);
    state.activePack = pack;
    db.redeems[userId] = state;

    grantCreditPackageInDb(db, userId, {
      purchase_name: catalog.label,
      source_text: `兑换码 ${code}`,
      credits: catalog.credits,
      duration_days: catalog.duration_days,
    });

    mutateUsers((store) => {
      const u = store.users[userId];
      if (!u) return;
      if (catalog.level > 0) {
        u.level = Math.max(u.level ?? 0, catalog.level);
        u.memberExpireAt = expire.toISOString();
      }
      u.personalScore = (u.personalScore ?? 0) + catalog.credits;
    });

    return {
      level: pack.level,
      credits: pack.credits,
      start_at: pack.start_at,
      expire_at: pack.expire_at,
    };
  });
}

export function getActivePack(userId) {
  const db = getDb();
  const state = ensureRedeem(db, userId);
  const pack = state.activePack;
  if (!pack) return null;

  const expireMs = new Date(pack.expire_at).getTime();
  if (Number.isFinite(expireMs) && expireMs <= Date.now()) {
    return null;
  }

  const user = getUserById(userId);
  if (user?.memberExpireAt) {
    const memberMs = new Date(user.memberExpireAt).getTime();
    if (Number.isFinite(memberMs) && memberMs <= Date.now() && (pack.level ?? 0) > 0) {
      return null;
    }
  }

  return {
    level: pack.level,
    credits: pack.credits,
    start_at: pack.start_at,
    expire_at: pack.expire_at,
  };
}
