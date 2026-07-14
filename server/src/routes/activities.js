/**
 * [INPUT]: 依赖 express、envelope、auth、activityStore
 * [OUTPUT]: 对外提供 activitiesRouter（活动详情、activitie-tasks、share-codes）
 * [POS]: server 活动运营路由，对齐原站 Wn client
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { mutateDb } from '../lib/db.js';
import {
  claimDailyCreditReward,
  createShareCode,
  getActivityDetail,
  getDailyScoreClaims,
  getShareCode,
  initActivitieTasks,
  listActivitieTasks,
  INIT_ALREADY_CODE,
} from '../lib/activityStore.js';

export const activitiesRouter = Router();

activitiesRouter.get(
  '/activities/:id',
  asyncHandler(async (req, res) => {
    try {
      const detail = mutateDb((db) => getActivityDetail(db, req.params.id));
      res.json(ok(detail));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '活动不存在', 404));
    }
  }),
);

activitiesRouter.get(
  '/activitie-tasks',
  authRequired,
  asyncHandler(async (req, res) => {
    const tasks = mutateDb((db) => listActivitieTasks(db, req.user.id));
    res.json(ok(tasks));
  }),
);

activitiesRouter.post(
  '/activitie-tasks/init',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) => initActivitieTasks(db, req.user.id));
      res.json(ok(result));
    } catch (err) {
      const code = err?.code === INIT_ALREADY_CODE ? INIT_ALREADY_CODE : 400;
      res.json(fail(err instanceof Error ? err.message : '初始化失败', code));
    }
  }),
);

activitiesRouter.post(
  '/activitie-tasks/daily-credit-reward',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) => claimDailyCreditReward(db, req.user.id));
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '领取失败', 400));
    }
  }),
);

activitiesRouter.get(
  '/activitie-tasks/daily-score-claims',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = mutateDb((db) => getDailyScoreClaims(db, req.user.id));
    res.json(ok(data));
  }),
);

activitiesRouter.post(
  '/share-codes',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const activitieId = req.body?.activitieId ?? req.body?.activityId;
      const result = mutateDb((db) => createShareCode(db, req.user.id, activitieId));
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '生成失败', 400));
    }
  }),
);

activitiesRouter.get(
  '/share-codes',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const activitieId = req.query.activitieId ?? req.query.activityId;
      const result = mutateDb((db) => getShareCode(db, req.user.id, activitieId));
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '查询失败', 400));
    }
  }),
);
