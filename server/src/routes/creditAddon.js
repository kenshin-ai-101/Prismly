/**
 * [INPUT]: 依赖 express、envelope、auth、creditAddon
 * [OUTPUT]: 对外提供 creditAddonRouter（package list / place / status / order list）
 * [POS]: server 积分加购路由，对齐 bundle Wd.* snake_case 履约字段
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import {
  listAddonPackages,
  placeAddonOrder,
  getAddonOrderStatus,
  listAddonOrders,
} from '../lib/creditAddon.js';

export const creditAddonRouter = Router();

creditAddonRouter.get(
  '/credit-addon/package/client/list',
  authRequired,
  asyncHandler(async (_req, res) => {
    res.json(ok(listAddonPackages()));
  }),
);

creditAddonRouter.post(
  '/credit-addon/order/place',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const packageId = String(req.query.packageId ?? req.body?.packageId ?? '');
      const payment = String(req.query.payment ?? req.body?.payment ?? 'wechat');
      const data = placeAddonOrder(req.user.id, packageId, payment);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

creditAddonRouter.get(
  '/credit-addon/order/status',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const orderId = String(req.query.orderId ?? '');
      if (!orderId) return res.json(fail('缺少 orderId', 400));
      const data = getAddonOrderStatus(orderId, req.user.id);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

creditAddonRouter.get(
  '/credit-addon/order/client/list',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const size = Number(req.query.size) || 20;
    res.json(ok(listAddonOrders(req.user.id, page, size)));
  }),
);
