/**
 * [INPUT]: 依赖 express、envelope、auth、users、db
 * [OUTPUT]: 对外提供 userRouter（/user/info、/user/update）、subscribeRouter（套餐列表/下单 mock）
 * [POS]: server 用户域路由；subscribe 套餐优先读 RECON network fixture 并对齐 features 字段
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
  asyncHandler(async (_req, res) => {
    res.json(ok({ data: [], total: 0, page: 1, size: 20 }));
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

    const user = updateUser(req.user.id, {
      level: pkg.level,
      personalScore: (req.user.personalScore ?? 0) + (pkg.monthly_credits ?? 0),
      memberExpireAt: (() => {
        const expire = new Date();
        expire.setDate(expire.getDate() + (pkg.duration_days ?? 30));
        return expire.toISOString();
      })(),
    });

    addUserOrder(req.user.id, {
      id: `order-${Date.now()}`,
      packageName: pkg.name,
      price: pkg.price,
      paidAt: new Date().toISOString(),
    });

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
