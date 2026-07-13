/**
 * [INPUT]: 依赖 db、teams、userStore、seeds、uuid
 * [OUTPUT]: 对外提供团队版定价、下单、支付状态与开通/续费履约（SOURCE: Jg/st）
 * [POS]: server 团队订阅域，place 创建团队，renew 延期并补充配额
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, mutateUsers } from './userStore.js';
import { resolveTeamContext, ensureTeamSeed } from './teams.js';
import { syncTeamSubscriptionStatus } from './teamStatus.js';
import { loadFixture } from './seeds.js';

const TEAM_ORDER_ERR = {
  ALREADY_IN_TEAM: 30010,
};

const MOCK_PAY_MS = 3000;
const ORDER_STATUS = { PENDING: 0, PAID: 1, TERMINAL: 2 };

function ensureTeamOrders(db) {
  if (!Array.isArray(db.teamOrders)) db.teamOrders = [];
  return db.teamOrders;
}

export function getTeamPricing() {
  return loadFixture('team-pricing.json');
}

function pickPlan(billingCycle) {
  const pricing = getTeamPricing();
  return billingCycle === 1 ? pricing.annual : pricing.monthly;
}

function calcDurationDays(billingCycle) {
  return billingCycle === 1 ? 365 : 30;
}

function buildQrUrl(orderId, payment) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=190x190&data=martskill-team-${payment}-${orderId}`;
}

function findOrder(db, orderId) {
  return ensureTeamOrders(db).find((o) => o.id === orderId) ?? null;
}

function assertCanPlace(user) {
  const ctx = resolveTeamContext(user);
  if (ctx.inTeam) {
    throw Object.assign(new Error('您已在团队中，请联系团队管理员进行续费'), {
      code: TEAM_ORDER_ERR.ALREADY_IN_TEAM,
    });
  }
}

function assertCanRenew(user) {
  const ctx = resolveTeamContext(user);
  if (!ctx.inTeam || ctx.role !== 1) {
    throw Object.assign(new Error('需要团队管理员权限'), { code: 403 });
  }
  return ctx;
}

function createTeamPackage(order, plan, expireAt, purchasedAt) {
  const credits = order.seats * (plan.credits_per_seat ?? 1000);
  return {
    package_id: `pkg-${uuidv4().slice(0, 8)}`,
    credit_scope: 'team',
    credit_scope_name: '团队订阅',
    package_name: order.billing_cycle === 1 ? '团队版年度积分包' : '团队版月度积分包',
    total_quota: credits,
    team_available_quota: credits,
    member_allocated_quota: 0,
    effective_end_at: expireAt.toISOString(),
    purchased_at: purchasedAt.toISOString(),
    billing_cycle: order.billing_cycle,
    seats: order.seats,
  };
}

function applySubscribeMeta(team, order, expireAt) {
  team.seats = order.seats;
  team.max_members = order.seats;
  team.team_status_view = 'active';
  team.subscribe = {
    billing_cycle: order.billing_cycle,
    seats: order.seats,
    expire_at: expireAt.toISOString(),
  };
}

function resolveRenewExpireAt(packages, billingCycle, now) {
  const durationDays = calcDurationDays(billingCycle);
  const activeEnds = (packages ?? [])
    .filter((pkg) => new Date(pkg.effective_end_at ?? 0).getTime() > now.getTime())
    .map((pkg) => new Date(pkg.effective_end_at).getTime());
  const baseMs = activeEnds.length > 0 ? Math.max(...activeEnds) : now.getTime();
  const start = new Date(Math.max(baseMs, now.getTime()));
  const expire = new Date(start);
  expire.setDate(expire.getDate() + durationDays);
  return expire;
}

function validateRenewSeats(db, teamId, seatCount, pricing) {
  const team = db.teams[teamId];
  const members = db.teamMembers[teamId] ?? [];
  const minSeats = Math.max(pricing.min_seats ?? 3, members.length);
  const maxSeats = pricing.max_seats ?? 9;
  if (!seatCount || seatCount < minSeats || seatCount > maxSeats) {
    const hint =
      members.length > (pricing.min_seats ?? 3)
        ? `席位数不能少于当前成员数（${members.length}）`
        : '席位数无效';
    throw Object.assign(new Error(hint), { code: 400 });
  }
  if (seatCount < members.length) {
    throw Object.assign(new Error(`席位数不能少于当前成员数（${members.length}）`), { code: 400 });
  }
  return team;
}

function createPendingOrder(db, payload) {
  const now = Date.now();
  const order = {
    id: `tord-${uuidv4().slice(0, 8)}`,
    status: ORDER_STATUS.PENDING,
    created_at: new Date(now).toISOString(),
    auto_complete_at: new Date(now + MOCK_PAY_MS).toISOString(),
    ...payload,
  };
  ensureTeamOrders(db).unshift(order);
  db.teamOrders = db.teamOrders.slice(0, 100);
  return order;
}

function fulfillPlaceOrder(db, order) {
  const user = getUserById(order.user_id);
  if (!user) throw Object.assign(new Error('用户不存在'), { code: 404 });

  const plan = pickPlan(order.billing_cycle);
  const teamId = `team-${uuidv4().slice(0, 8)}`;
  const memberId = `tm-${uuidv4().slice(0, 8)}`;
  const now = new Date();
  const expire = new Date(now);
  expire.setDate(expire.getDate() + calcDurationDays(order.billing_cycle));

  const team = {
    id: teamId,
    name: order.team_name?.trim() || `${user.nickname || '用户'}的团队`,
    avatar: '',
    adminUserId: user.id,
    max_members: order.seats,
    seats: order.seats,
    team_status_view: 'active',
    createdAt: now.toISOString(),
  };
  applySubscribeMeta(team, order, expire);
  db.teams[teamId] = team;

  db.teamMembers[teamId] = [
    {
      id: memberId,
      user_id: user.id,
      role: 1,
      real_name: user.nickname || '团队管理员',
      remaining_credit: 0,
      quota_detail_count: 0,
      joinedAt: now.toISOString(),
    },
  ];

  db.teamPackages[teamId] = [createTeamPackage(order, plan, expire, now)];
  db.memberQuotas[memberId] = {};

  mutateUsers((store) => {
    const u = store.users[user.id];
    if (u) {
      u.teamId = teamId;
      u.teamRole = 1;
      u.teamScore = 0;
    }
  });

  order.team_id = teamId;
  order.fulfilled_at = now.toISOString();
  syncTeamSubscriptionStatus(teamId, db);
  return teamId;
}

function fulfillRenewOrder(db, order) {
  const ctx = assertCanRenew(getUserById(order.user_id));
  const teamId = ctx.teamId;
  const plan = pickPlan(order.billing_cycle);
  const now = new Date();

  const team = db.teams[teamId];
  if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });

  validateRenewSeats(db, teamId, order.seats, getTeamPricing());

  const packages = db.teamPackages[teamId] ?? [];
  const expire = resolveRenewExpireAt(packages, order.billing_cycle, now);
  const nextPackage = createTeamPackage(order, plan, expire, now);

  db.teamPackages[teamId] = [nextPackage, ...packages];
  applySubscribeMeta(team, order, expire);

  order.team_id = teamId;
  order.fulfilled_at = now.toISOString();
  syncTeamSubscriptionStatus(teamId, db);
  return teamId;
}

function maybeFulfillOrder(db, order) {
  if (order.status !== ORDER_STATUS.PENDING) return order;
  if (Date.now() < new Date(order.auto_complete_at).getTime()) return order;

  if (order.kind === 'place') fulfillPlaceOrder(db, order);
  else fulfillRenewOrder(db, order);

  order.status = ORDER_STATUS.PAID;
  order.paid_at = new Date().toISOString();
  return order;
}

export function placeTeamOrder(user, { billing_cycle = 0, seats, team_name, payment = 'wechat' }) {
  ensureTeamSeed();
  assertCanPlace(user);

  const pricing = getTeamPricing();
  const seatCount = Math.floor(Number(seats));
  const minSeats = pricing.min_seats ?? 3;
  const maxSeats = pricing.max_seats ?? 9;
  if (!seatCount || seatCount < minSeats || seatCount > maxSeats) {
    throw Object.assign(new Error('席位数无效'), { code: 400 });
  }

  const plan = pickPlan(Number(billing_cycle));
  const totalPrice = seatCount * (plan.price_per_seat ?? 0);

  return mutateDb((db) => {
    const order = createPendingOrder(db, {
      kind: 'place',
      user_id: user.id,
      team_id: null,
      billing_cycle: Number(billing_cycle) === 1 ? 1 : 0,
      seats: seatCount,
      team_name: String(team_name ?? '').trim() || `${user.nickname || '用户'}的团队`,
      payment: String(payment ?? 'wechat'),
      total_price: totalPrice,
    });

    return {
      order_id: order.id,
      payment_url: buildQrUrl(order.id, order.payment),
      qr_code_url: buildQrUrl(order.id, order.payment),
      total_price: totalPrice,
    };
  });
}

export function renewTeamOrder(user, { billing_cycle = 0, seats, payment = 'wechat' }) {
  ensureTeamSeed();
  const ctx = assertCanRenew(user);

  const pricing = getTeamPricing();
  const seatCount = Math.floor(Number(seats));

  const plan = pickPlan(Number(billing_cycle));
  const totalPrice = seatCount * (plan.price_per_seat ?? 0);

  return mutateDb((db) => {
    validateRenewSeats(db, ctx.teamId, seatCount, pricing);

    const order = createPendingOrder(db, {
      kind: 'renew',
      user_id: user.id,
      team_id: ctx.teamId,
      billing_cycle: Number(billing_cycle) === 1 ? 1 : 0,
      seats: seatCount,
      team_name: db.teams[ctx.teamId]?.name ?? '',
      payment: String(payment ?? 'wechat'),
      total_price: totalPrice,
    });

    return {
      order_id: order.id,
      payment_url: buildQrUrl(order.id, order.payment),
      qr_code_url: buildQrUrl(order.id, order.payment),
      total_price: totalPrice,
    };
  });
}

export function getTeamOrderStatus(orderId, userId) {
  ensureTeamSeed();
  return mutateDb((db) => {
    const order = findOrder(db, orderId);
    if (!order) throw Object.assign(new Error('订单不存在'), { code: 404 });
    if (order.user_id !== userId) throw Object.assign(new Error('无权查看订单'), { code: 403 });

    maybeFulfillOrder(db, order);
    return {
      order_id: order.id,
      status: order.status,
      kind: order.kind,
      team_id: order.team_id ?? null,
    };
  });
}
