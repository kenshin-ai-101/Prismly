/**
 * [INPUT]: 依赖 express、envelope、auth、users、db
 * [OUTPUT]: 对外提供 userRouter（/user/info、/user/update、/team/*）
 * [POS]: server 用户域路由，对齐原站用户资料与积分偏好 API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, revokeAccessToken } from '../lib/auth.js';
import {
  toUserInfo,
  getUserCreditPref,
  setUserCreditPref,
  getUserOrders,
  addUserOrder,
  updateUser,
} from '../lib/users.js';
import { loadFixture } from '../lib/seeds.js';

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
  '/team/my/credit-status',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(
      ok({
        in_team: !!req.user.teamId,
        credit_preference: getUserCreditPref(req.user.id),
      }),
    );
  }),
);

userRouter.put(
  '/team/my/preference',
  authRequired,
  asyncHandler(async (req, res) => {
    const pref = Number(req.body?.credit_preference ?? req.body?.preference);
    if (pref !== 1 && pref !== 2) return res.json(fail('无效的积分偏好', 400));
    setUserCreditPref(req.user.id, pref);
    res.json(ok({ credit_preference: pref }));
  }),
);

userRouter.get(
  '/team/credit/consumption',
  authRequired,
  asyncHandler(async (req, res) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    let records = loadFixture('credit-consumption.json').records ?? [];
    if (search) {
      records = records.filter(
        (r) =>
          r.member_name?.toLowerCase().includes(search) ||
          r.member_account?.toLowerCase().includes(search) ||
          r.consume_type?.toLowerCase().includes(search),
      );
    }
    res.json(ok({ data: records, total: records.length }));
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
    const packages = loadFixture('subscription-packages.json').packages ?? [];
    res.json(ok(packages));
  }),
);

subscribeRouter.post(
  '/subscribe/order/place',
  authRequired,
  asyncHandler(async (req, res) => {
    const packageId = String(req.query.packageId ?? req.body?.packageId ?? '');
    const packages = loadFixture('subscription-packages.json').packages ?? [];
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
    const packages = loadFixture('subscription-packages.json').packages ?? [];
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
