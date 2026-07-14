/**
 * [INPUT]: 依赖 db、userStore、creditPackages.grantCreditPackage
 * [OUTPUT]: 对外提供 listAddonPackages、placeAddonOrder、getAddonOrderStatus、listAddonOrders
 * [POS]: 积分加购域（package list / place / status / order list），对齐 bundle Wd.* + hO snake_case
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { mutateDb } from './db.js';
import { mutateUsers } from './userStore.js';
import { grantCreditPackageInDb } from './creditPackages.js';

const MOCK_PAY_MS = 3000;
/** 0 pending · 1 paid · 2/3 failed */
const ORDER_STATUS = { PENDING: 0, PAID: 1, FAILED: 2, CANCELLED: 3 };

const ADDON_PACKAGES = [
  { id: 'addon-mini', name: '体验包', credits: 300, price_cny: 9.9, sort_order: 10 },
  { id: 'addon-standard', name: '标准包', credits: 1800, price_cny: 29.9, sort_order: 20 },
  { id: 'addon-pro', name: '进阶包', credits: 6000, price_cny: 89.9, sort_order: 30 },
  { id: 'addon-ultra', name: '专业包', credits: 20000, price_cny: 259.9, sort_order: 40 },
];

function ensureOrders(db) {
  if (!Array.isArray(db.creditAddonOrders)) db.creditAddonOrders = [];
  return db.creditAddonOrders;
}

function buildQrUrl(orderId, payment) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=190x190&data=martskill-addon-${payment}-${orderId}`;
}

function findPackage(packageId) {
  return ADDON_PACKAGES.find((p) => p.id === String(packageId)) ?? null;
}

function findOrder(db, orderId) {
  return ensureOrders(db).find((o) => o.id === orderId) ?? null;
}

function fulfillOrder(db, order) {
  if (order.status !== ORDER_STATUS.PENDING) return order;
  if (Date.now() < new Date(order.auto_complete_at).getTime()) return order;

  const pkg = findPackage(order.package_id);
  if (!pkg) {
    order.status = ORDER_STATUS.FAILED;
    order.failed_at = new Date().toISOString();
    return order;
  }

  mutateUsers((store) => {
    const u = store.users[order.user_id];
    if (!u) return;
    u.personalScore = (u.personalScore ?? 0) + pkg.credits;
  });

  grantCreditPackageInDb(db, order.user_id, {
    purchase_name: `积分加购 · ${pkg.name}`,
    source_text: '积分加购',
    credits: pkg.credits,
    duration_days: null,
  });

  order.status = ORDER_STATUS.PAID;
  order.paid_at = new Date().toISOString();
  return order;
}

export function listAddonPackages() {
  return ADDON_PACKAGES.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export function placeAddonOrder(userId, packageId, payment = 'wechat') {
  const pkg = findPackage(packageId);
  if (!pkg) throw Object.assign(new Error('加购套餐不存在'), { code: 404 });

  const pay = String(payment || 'wechat');

  return mutateDb((db) => {
    const now = Date.now();
    const order = {
      id: `aord-${uuidv4().slice(0, 8)}`,
      user_id: userId,
      package_id: pkg.id,
      package_name: pkg.name,
      credits: pkg.credits,
      price_cny: pkg.price_cny,
      payment: pay,
      status: ORDER_STATUS.PENDING,
      created_at: new Date(now).toISOString(),
      auto_complete_at: new Date(now + MOCK_PAY_MS).toISOString(),
    };
    ensureOrders(db).unshift(order);
    db.creditAddonOrders = db.creditAddonOrders.slice(0, 200);

    return {
      order_id: order.id,
      qr_code_url: buildQrUrl(order.id, pay),
      price_cny: pkg.price_cny,
      credits: pkg.credits,
    };
  });
}

export function getAddonOrderStatus(orderId, userId) {
  return mutateDb((db) => {
    const order = findOrder(db, orderId);
    if (!order) throw Object.assign(new Error('订单不存在'), { code: 404 });
    if (order.user_id !== userId) throw Object.assign(new Error('无权查看订单'), { code: 403 });

    fulfillOrder(db, order);
    return {
      order_id: order.id,
      status: order.status,
      credits: order.credits,
      price_cny: order.price_cny,
    };
  });
}

export function listAddonOrders(userId, page = 1, size = 20) {
  const p = Math.max(1, Number(page) || 1);
  const s = Math.max(1, Math.min(50, Number(size) || 20));

  return mutateDb((db) => {
    const all = ensureOrders(db)
      .filter((o) => o.user_id === userId)
      .map((o) => {
        fulfillOrder(db, o);
        return {
          order_id: o.id,
          package_id: o.package_id,
          package_name: o.package_name,
          credits: o.credits,
          price_cny: o.price_cny,
          payment: o.payment,
          status: o.status,
          created_at: o.created_at,
          paid_at: o.paid_at ?? null,
        };
      });

    const total = all.length;
    const start = (p - 1) * s;
    return { list: all.slice(start, start + s), total, page: p, size: s };
  });
}
