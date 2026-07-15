/**
 * [INPUT]: 依赖 express、envelope、auth、users、creditLedger、teams、seeds
 * [OUTPUT]: 对外提供 userRouter（/user/info、/credit/packages|/transactions）、subscribeRouter
 * [POS]: server 用户域路由；credit packages 个人账本 + team scope 映射分配包；subscribe 履约写余额+账本
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, revokeAccessToken } from '../lib/auth.js';
import { loadFixture, loadNetworkFixture } from '../lib/seeds.js';
import {
  toUserInfo,
  getUserOrders,
  addUserOrder,
  updateUser,
} from '../lib/users.js';
import {
  ensureUserCreditLedger,
  grantSubscriptionCreditsAndSave,
  listCreditPackages,
  listCreditTransactions,
} from '../lib/creditLedger.js';
import { listMyTeamCreditPackageSources, listMyTeamCreditTransactions, resolveTeamContext } from '../lib/teams.js';

/** 对齐原站 /subscribe/package/client/list 字段，兼容 benefit_groups → features */
function normalizeSubscriptionPackage(raw) {
  if (raw.features?.length) return raw;

  const features = (raw.benefit_groups ?? [])
    .slice()
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .flatMap((group) =>
      (group.items ?? [])
        .filter((item) => item.enabled !== false)
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
        .map((item) => item.label),
    );

  return {
    id: raw.id,
    name: raw.name,
    banner_description: raw.banner_description ?? raw.description ?? '',
    price: raw.price,
    original_price: raw.original_price,
    duration_days: raw.duration_days,
    type: raw.type,
    level: raw.level,
    recommend: raw.recommend ?? 0,
    monthly_credits: raw.score ?? raw.monthly_credits ?? 0,
    features: features.length > 0 ? features : [raw.description].filter(Boolean),
  };
}

function loadSubscriptionPackages() {
  const network = loadNetworkFixture('api-subscribe-package-client-list-0c27ac12ee.json');
  if (network?.data?.length) {
    return network.data.map(normalizeSubscriptionPackage);
  }
  return (loadFixture('subscription-packages.json').packages ?? []).map(normalizeSubscriptionPackage);
}

export const userRouter = Router();

userRouter.get(
  '/user/info',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(toUserInfo(req.user)));
  }),
);

userRouter.put(
  '/user/update',
  authRequired,
  asyncHandler(async (req, res) => {
    const { nickname } = req.body ?? {};
    const user = updateUser(req.user.id, {
      nickname: nickname?.trim() || req.user.nickname,
    });
    res.json(ok(toUserInfo(user)));
  }),
);

userRouter.get(
  '/credit/transactions',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(50, Math.max(1, Number(req.query.size) || 20));
    const search = String(req.query.search ?? req.query.q ?? '').trim();
    const scope = String(req.query.scope ?? 'personal');
    const orderDir = String(req.query.orderDir ?? req.query.order_dir ?? 'desc');
    let inflow = null;
    if (req.query.inflow === 'true' || req.query.inflow === true) inflow = true;
    if (req.query.inflow === 'false' || req.query.inflow === false) inflow = false;

    if (scope === 'team') {
      const ctx = resolveTeamContext(req.user);
      const data = ctx.inTeam
        ? listMyTeamCreditTransactions(req.user.id, ctx.teamId, { page, size, inflow })
        : { list: [], total: 0, page, size };
      let list = data.list;
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(
          (r) => r.detail?.toLowerCase().includes(q) || r.package_name?.toLowerCase().includes(q),
        );
      }
      return res.json(
        ok({ list, data: list, total: search ? list.length : data.total, page: data.page, size: data.size }),
      );
    }

    // 先自愈：包缺流水 / 有余额无包 → 明细可查
    ensureUserCreditLedger(req.user.id, { personalScore: req.user.personalScore ?? 0 });

    const data = listCreditTransactions(req.user.id, {
      page,
      size,
      search,
      scope,
      inflow,
      orderDir,
    });
    res.json(ok({ list: data.list, data: data.list, total: data.total, page: data.page, size: data.size }));
  }),
);

userRouter.get(
  '/credit/packages',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
    const scope = String(req.query.scope ?? 'personal');
    // 原站 available → expired=active；其余走 status=
    const expired = req.query.expired != null ? String(req.query.expired) : '';
    const rawStatus = String(req.query.status ?? '').trim();
    let status = rawStatus || 'all';
    if (expired === 'active' || status === 'true' || status === 'active') status = 'available';
    if (status === 'false') status = 'all';

    let packages = null;
    if (scope === 'team') {
      const ctx = resolveTeamContext(req.user);
      packages = ctx.inTeam
        ? listMyTeamCreditPackageSources(req.user.id, ctx.teamId)
        : [];
    } else {
      ensureUserCreditLedger(req.user.id, { personalScore: req.user.personalScore ?? 0 });
    }

    const data = listCreditPackages(req.user.id, { page, size, scope, status, packages });
    res.json(ok({ list: data.list, data: data.list, total: data.total, page: data.page, size: data.size }));
  }),
);

/** 登出：撤销 sessions.json 中的会话记录 */
userRouter.post(
  '/auth/logout',
  authRequired,
  asyncHandler(async (req, res) => {
    revokeAccessToken(req.token);
    res.json(ok({ ok: true }));
  }),
);

export const subscribeRouter = Router();

subscribeRouter.get(
  '/subscribe/package/client/list',
  asyncHandler(async (_req, res) => {
    res.json(ok(loadSubscriptionPackages()));
  }),
);

subscribeRouter.post(
  '/subscribe/order/place',
  authRequired,
  asyncHandler(async (req, res) => {
    const packageId = String(req.query.packageId ?? req.body?.packageId ?? '');
    const packages = loadSubscriptionPackages();
    const pkg = packages.find((p) => p.id === packageId);
    if (!pkg) return res.json(fail('套餐不存在', 404));
    const orderId = `order-${Date.now()}`;
    res.json(
      ok({
        orderId,
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=martskill-mock-pay-${packageId}`,
        package: pkg,
      }),
    );
  }),
);

subscribeRouter.post(
  '/subscribe/order/complete',
  authRequired,
  asyncHandler(async (req, res) => {
    const packageId = String(req.body?.packageId ?? req.query?.packageId ?? '');
    const packages = loadSubscriptionPackages();
    const pkg = packages.find((p) => p.id === packageId);
    if (!pkg) return res.json(fail('套餐不存在', 404));

    const credits = Number(pkg.monthly_credits ?? 0) || 0;
    const orderId = `order-${Date.now()}`;

    const user = updateUser(req.user.id, {
      level: pkg.level,
      personalScore: (req.user.personalScore ?? 0) + credits,
      memberExpireAt: (() => {
        const expire = new Date();
        expire.setDate(expire.getDate() + (pkg.duration_days ?? 30));
        return expire.toISOString();
      })(),
    });

    addUserOrder(req.user.id, {
      id: orderId,
      packageName: pkg.name,
      price: pkg.price,
      paidAt: new Date().toISOString(),
    });

    // 余额与订单已落盘；账本补积分包 + 入账流水，供「积分记录」查询
    if (credits > 0) {
      grantSubscriptionCreditsAndSave(req.user.id, {
        packageName: pkg.name,
        credits,
        durationDays: pkg.duration_days ?? 30,
        orderId,
      });
    }

    res.json(ok(toUserInfo(user)));
  }),
);

subscribeRouter.get(
  '/subscribe/order/client/list',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(getUserOrders(req.user.id)));
  }),
);
