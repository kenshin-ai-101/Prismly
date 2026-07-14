/**
 * [INPUT]: 依赖 express、envelope、auth、redeemStore
 * [OUTPUT]: 对外提供 redeemRouter（POST /redeem、GET /redeem/active-pack）
 * [POS]: server 兑换码路由，对齐 bundle kP.redeem / getActivePack
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { redeemCode, getActivePack } from '../lib/redeemStore.js';

export const redeemRouter = Router();

redeemRouter.post(
  '/redeem',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = redeemCode(req.user.id, req.body?.code);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

redeemRouter.get(
  '/redeem/active-pack',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(ok(getActivePack(req.user.id)));
  }),
);
