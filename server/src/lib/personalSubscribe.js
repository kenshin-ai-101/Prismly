/**
 * [INPUT]: 依赖 db、userStore、users.getUserOrders
 * [OUTPUT]: 对外提供 placePersonalSubscribeOrder、getPersonalSubscribeOrderStatus、
 *           completePersonalSubscribeOrder、getPurchaseStatus
 * [POS]: 个人订阅域 mock（place → 3s 轮询 status 履约），对齐 bundle ms.* 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, mutateUsers } from './userStore.js';
import { getUserOrders } from './users.js';
import { grantCreditPackageInDb } from './creditPackages.js';

const MOCK_PAY_MS = 3000;
const ORDER_STATUS = { PENDING: 0, PAID: 1, CANCELLED: 2 };

function ensureOrders(db) {
  if (!Array.isArray(db.subscribeOrders)) db.subscribeOrders = [];
  return db.subscribeOrders;
}

function ensureLegacyOrders(db, userId) {
  if (!db.orders) db.orders = {};
  if (!Array.isArray(db.orders[userId])) db.orders[userId] = [];
  return db.orders[userId];
}

function buildQrUrl(orderId, payment) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=martskill-sub-${payment}-${orderId}`;
}

function findOrder(db, orderId) {
  return ensureOrders(db).find((o) => o.id === orderId) ?? null;
}

/** 限购套餐：Starter 尝鲜包（仅可购一次） */
export function isLimitedPackage(pkg) {
  if (!pkg) return false;
  const name = String(pkg.name ?? '');
  return name.includes('Starter') || name.includes('尝鲜') || Number(pkg.duration_days) === 7;
}

function applyMembershipInDb(db, userId, pkg, orderId) {
  const expire = new Date();
  expire.setDate(expire.getDate() + (pkg.duration_days ?? 30));

  mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) return;
    u.level = Math.max(u.level ?? 0, pkg.level ?? 0);
    u.personalScore = (u.personalScore ?? 0) + (pkg.monthly_credits ?? 0);
    u.memberExpireAt = expire.toISOString();
  });

  const legacy = ensureLegacyOrders(db, userId);
  legacy.unshift({
    id: orderId,
    packageId: pkg.id,
    packageName: pkg.name,
    price: pkg.price,
    paidAt: new Date().toISOString(),
  });
  db.orders[userId] = legacy.slice(0, 20);

  grantCreditPackageInDb(db, userId, {
    purchase_name: pkg.name,
    source_text: '订阅套餐',
    credits: pkg.monthly_credits ?? 0,
    duration_days: pkg.duration_days ?? 30,
  });

  return expire.toISOString();
}

function fulfillOrder(db, order, resolvePackage) {
  if (order.status !== ORDER_STATUS.PENDING) return order;
  if (Date.now() < new Date(order.auto_complete_at).getTime()) return order;

  const pkg = resolvePackage(order.package_id);
  if (!pkg) {
    order.status = ORDER_STATUS.CANCELLED;
    order.cancelled_at = new Date().toISOString();
    return order;
  }

  applyMembershipInDb(db, order.user_id, pkg, order.id);
  order.status = ORDER_STATUS.PAID;
  order.paid_at = new Date().toISOString();
  return order;
}

export function placePersonalSubscribeOrder(user, packageId, payment = 'wechat', quantity = 1, resolvePackage) {
  const pkg = resolvePackage(packageId);
  if (!pkg) throw Object.assign(new Error('套餐不存在'), { code: 404 });

  if (isLimitedPackage(pkg)) {
    const purchased = getPurchaseStatus(user.id, () => [pkg]).items.some(
      (item) => item.packageId === pkg.id && item.purchased,
    );
    if (purchased) {
      throw Object.assign(new Error('该限购套餐已购买'), { code: 400 });
    }
  }

  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const pay = String(payment || 'wechat');

  return mutateDb((db) => {
    const now = Date.now();
    const order = {
      id: `sord-${uuidv4().slice(0, 8)}`,
      user_id: user.id,
      package_id: pkg.id,
      payment: pay,
      quantity: qty,
      status: ORDER_STATUS.PENDING,
      created_at: new Date(now).toISOString(),
      auto_complete_at: new Date(now + MOCK_PAY_MS).toISOString(),
    };
    ensureOrders(db).unshift(order);
    db.subscribeOrders = db.subscribeOrders.slice(0, 100);

    return {
      orderId: order.id,
      qrCodeUrl: buildQrUrl(order.id, pay),
      package: pkg,
    };
  });
}

export function getPersonalSubscribeOrderStatus(orderId, userId, resolvePackage) {
  return mutateDb((db) => {
    const order = findOrder(db, orderId);
    if (!order) throw Object.assign(new Error('订单不存在'), { code: 404 });
    if (order.user_id !== userId) throw Object.assign(new Error('无权查看订单'), { code: 403 });

    fulfillOrder(db, order, resolvePackage);
    return {
      orderId: order.id,
      status: order.status,
      packageId: order.package_id,
    };
  });
}

/** 兼容旧 complete 端点：立即履约（不依赖轮询） */
export function completePersonalSubscribeOrder(user, packageId, resolvePackage) {
  const pkg = resolvePackage(packageId);
  if (!pkg) throw Object.assign(new Error('套餐不存在'), { code: 404 });

  const orderId = `sord-${uuidv4().slice(0, 8)}`;

  mutateDb((db) => {
    applyMembershipInDb(db, user.id, pkg, orderId);
    ensureOrders(db).unshift({
      id: orderId,
      user_id: user.id,
      package_id: pkg.id,
      payment: 'manual',
      quantity: 1,
      status: ORDER_STATUS.PAID,
      created_at: new Date().toISOString(),
      paid_at: new Date().toISOString(),
      auto_complete_at: new Date().toISOString(),
    });
    db.subscribeOrders = db.subscribeOrders.slice(0, 100);
  });

  return getUserById(user.id);
}

export function getPurchaseStatus(userId, listPackages) {
  const packages = listPackages().filter(isLimitedPackage);
  const db = getDb();
  const paidIds = new Set(
    ensureOrders(db)
      .filter((o) => o.user_id === userId && o.status === ORDER_STATUS.PAID)
      .map((o) => String(o.package_id)),
  );
  for (const o of getUserOrders(userId)) {
    if (o.packageId) paidIds.add(String(o.packageId));
  }

  return {
    items: packages.map((pkg) => ({
      packageId: pkg.id,
      purchased: paidIds.has(String(pkg.id)),
    })),
  };
}
