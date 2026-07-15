/**
 * [INPUT]: 依赖 express、envelope、seeds
 * [OUTPUT]: 对外提供 publicRouter（/version、/model、/activities）
 * [POS]: server 公开只读路由，从 RECON 网络抓包 fixture 提供原站公开数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, asyncHandler } from '../lib/envelope.js';
import { loadNetworkFixture } from '../lib/seeds.js';

export const publicRouter = Router();

publicRouter.get(
  '/version',
  asyncHandler(async (_req, res) => {
    const fixture = loadNetworkFixture('api-version-412a5ae285.json');
    res.json(fixture ?? ok({ version: '1.5.6', build: 3 }));
  }),
);

publicRouter.get(
  '/model',
  asyncHandler(async (_req, res) => {
    // LOCAL: gpt-image-* quality.default 已在 fixture 改为 low（降本）
    const fixture = loadNetworkFixture('api-model-6136197ca0.json');
    res.json(fixture ?? ok([]));
  }),
);

publicRouter.get(
  '/activities',
  asyncHandler(async (_req, res) => {
    const fixture = loadNetworkFixture('api-activities-96213f897c.json');
    res.json(fixture ?? ok([]));
  }),
);

publicRouter.get(
  '/activities/stats',
  asyncHandler(async (_req, res) => {
    const fixture = loadNetworkFixture('api-activities-stats-mock.json');
    res.json(fixture ?? ok({ totalPrize: 500000, participantCount: 12840, workCount: 5620 }));
  }),
);

publicRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    res.json(ok({ status: 'ok', ts: new Date().toISOString() }));
  }),
);
