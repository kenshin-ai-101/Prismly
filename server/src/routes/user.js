/**
 * [INPUT]: 依赖 express、multer、envelope、auth、users、seeds、personalSubscribe、creditPackages、accountAuth、siteMessages
 * [OUTPUT]: 对外提供 userRouter（账户/绑定/站内信/积分）、subscribeRouter
 * [POS]: server 用户与个人订阅域路由；对齐 bundle An.* / ms.*
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, revokeAccessToken } from '../lib/auth.js';
import { loadFixture, loadNetworkFixture } from '../lib/seeds.js';
import { toUserInfo, getUserOrders, updateUser } from '../lib/users.js';
import {
  placePersonalSubscribeOrder,
  getPersonalSubscribeOrderStatus,
  completePersonalSubscribeOrder,
  getPurchaseStatus,
} from '../lib/personalSubscribe.js';
import { listCreditPackages } from '../lib/creditPackages.js';
import {
  sendPhoneBindCode,
  bindPhone,
  bindWechat,
  acceptAgreement,
  completeOnboarding,
  setUserAvatar,
} from '../lib/accountAuth.js';
import { listSiteMessages, getUnreadCount } from '../lib/siteMessages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../../uploads');
const upload = multer({ dest: UPLOADS_DIR });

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

function resolvePackage(packageId) {
  return loadSubscriptionPackages().find((p) => p.id === String(packageId)) ?? null;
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

userRouter.get(
  '/credit/packages',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(listCreditPackages(req.user.id, req.query ?? {})));
  }),
);

userRouter.post(
  '/user/agreements/accept',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(acceptAgreement(req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

userRouter.post(
  '/user/onboarding/complete',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(completeOnboarding(req.user.id)));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

userRouter.post(
  '/user/phone/send-code',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(sendPhoneBindCode(req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

userRouter.post(
  '/user/phone/bind',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const user = bindPhone(req.user.id, req.body ?? {});
      res.json(ok(toUserInfo(user)));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

userRouter.post(
  '/user/wechat/bind',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(bindWechat(req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

userRouter.post(
  '/user/avatar',
  authRequired,
  upload.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.json(fail('请上传头像文件', 400));
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const userDir = path.join(UPLOADS_DIR, req.user.id);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
    const ext = path.extname(req.file.originalname) || '.png';
    const name = `avatar-${uuidv4().slice(0, 8)}${ext}`;
    const target = path.join(userDir, name);
    fs.renameSync(req.file.path, target);
    const port = process.env.PORT ?? 3001;
    const url = `http://127.0.0.1:${port}/uploads/${req.user.id}/${name}`;
    const user = setUserAvatar(req.user.id, url);
    res.json(ok(toUserInfo(user)));
  }),
);

userRouter.get(
  '/user/site-messages',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size ?? req.query.pageSize) || 10;
    res.json(ok(listSiteMessages(req.user.id, page, pageSize)));
  }),
);

userRouter.get(
  '/user/site-messages/unread-count',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(getUnreadCount(req.user.id)));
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

subscribeRouter.get(
  '/subscribe/package/purchase-status',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(getPurchaseStatus(req.user.id, loadSubscriptionPackages)));
  }),
);

subscribeRouter.post(
  '/subscribe/order/place',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const packageId = String(req.query.packageId ?? req.body?.packageId ?? '');
      const payment = String(req.query.payment ?? req.body?.payment ?? 'wechat');
      const quantity = Number(req.query.quantity ?? req.body?.quantity ?? 1);
      const data = placePersonalSubscribeOrder(req.user, packageId, payment, quantity, resolvePackage);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

subscribeRouter.get(
  '/subscribe/order/status',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const orderId = String(req.query.orderId ?? '');
      if (!orderId) return res.json(fail('缺少 orderId', 400));
      const data = getPersonalSubscribeOrderStatus(orderId, req.user.id, resolvePackage);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

subscribeRouter.post(
  '/subscribe/order/complete',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const packageId = String(req.body?.packageId ?? req.query?.packageId ?? '');
      const user = completePersonalSubscribeOrder(req.user, packageId, resolvePackage);
      res.json(ok(toUserInfo(user)));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

subscribeRouter.get(
  '/subscribe/order/client/list',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(getUserOrders(req.user.id)));
  }),
);
