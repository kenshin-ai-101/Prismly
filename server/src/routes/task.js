/**
 * [INPUT]: 依赖 express、envelope、auth、db、assetStore.indexGeneratedImageToCanvasHistory
 * [OUTPUT]: 对外提供 taskRouter（POST /task/batch、POST /task/cancel、GET /task/:id）
 * [POS]: server 异步任务轮询；tasks 经 Phase3b 写穿 ms_tasks；GET 只读；Success 索引历史；externalProvider 由 runner 写终态
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { getDb, mutateDb } from '../lib/db.js';
import { indexGeneratedImageToCanvasHistory } from '../lib/assetStore.js';
import { finalizeAgentImTaskInDb } from '../lib/sessionImFinalize.js';

export const taskRouter = Router();

/** 对齐原站 ge 枚举 */
export const TaskStatus = {
  Preparing: -1,
  InQueue: 0,
  Initializing: 1,
  Processing: 2,
  Success: 3,
  Failed: 4,
  Timeout: 5,
  Cancelled: 6,
  Pending: 99,
};

function ensureTasks(db) {
  if (!db.tasks) db.tasks = {};
  return db.tasks;
}

function indexTaskResultToHistory(db, task) {
  const url = task?.result?.url || task?.meta?.url;
  if (!url) return;
  const type = Number(task.type);
  // 图片生成 / 套图 / 出新图的工具；视频另议
  const IMAGE_TYPES = new Set([100, 208, 220, 210, 211, 212, 213, 214, 215, 216, 217]);
  if (!IMAGE_TYPES.has(type)) return;
  indexGeneratedImageToCanvasHistory(db, task.userId, {
    canvasId: task.meta?.canvasId,
    elementId: task.elementId,
    url,
    fileName: `generated-${task.id}.png`,
    mimeType: 'image/png',
    tag: type === 220 || type === 208 ? 'product' : 'other',
  });
}

function advanceTaskStatus(db, task) {
  const polls = (task.pollCount ?? 0) + 1;
  task.pollCount = polls;
  if (
    task.status === TaskStatus.Success ||
    task.status === TaskStatus.Failed ||
    task.status === TaskStatus.Cancelled
  ) {
    return task;
  }

  // 真实外部生成：只暴露当前状态，禁止轮询伪造 Success
  if (task.externalProvider || task.meta?.externalProvider) {
    return task;
  }

  if (polls === 1) {
    task.status = TaskStatus.Processing;
  } else {
    task.status = TaskStatus.Success;
    task.completedAt = new Date().toISOString();
    task.result = {
      width: task.meta?.width ?? 1024,
      height: task.meta?.height ?? 1024,
      url: task.meta?.url ?? '',
    };
    indexTaskResultToHistory(db, task);
    // mock 终态同样回写 Agent type300（无 externalProvider 时）
    finalizeAgentImTaskInDb(db, task, {
      status: TaskStatus.Success,
      url: task.result.url,
      width: task.result.width,
      height: task.result.height,
    });
  }
  return task;
}

taskRouter.post(
  '/task/cancel',
  authRequired,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(Boolean) : [];
    if (!ids.length) return res.json(fail('缺少任务 ids', 400));

    const tasks = mutateDb((db) => {
      const store = ensureTasks(db);
      return ids
        .map((id) => {
          const task = store[id];
          if (!task || task.userId !== req.user.id) return null;
          if (
            task.status === TaskStatus.Success ||
            task.status === TaskStatus.Failed ||
            task.status === TaskStatus.Cancelled
          ) {
            return task;
          }
          task.status = TaskStatus.Cancelled;
          task.completedAt = new Date().toISOString();
          return task;
        })
        .filter(Boolean);
    });

    res.json(ok(tasks));
  }),
);

taskRouter.post(
  '/task/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(Boolean) : [];
    if (!ids.length) return res.json(fail('缺少任务 ids', 400));

    const tasks = mutateDb((db) => {
      const store = ensureTasks(db);
      return ids.map((id) => {
        const task = store[id];
        if (!task || task.userId !== req.user.id) return null;
        return advanceTaskStatus(db, task);
      }).filter(Boolean);
    });

    res.json(ok(tasks));
  }),
);

taskRouter.get(
  '/task/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    // 只读：禁 mutateDb，避免无谓 extract/flush
    const task = ensureTasks(getDb())[req.params.id];
    if (!task || task.userId !== req.user.id) {
      return res.json(fail('任务不存在', 404));
    }
    res.json(ok(task));
  }),
);

/** 通用任务创建 — 供 parse / generate / image tools 复用 */
export function createTask(userId, { type, elementId, meta = {} }) {
  const id = `task-${uuidv4().slice(0, 8)}`;
  return mutateDb((db) => {
    const store = ensureTasks(db);
    store[id] = {
      id,
      userId,
      type,
      status: TaskStatus.InQueue,
      elementId,
      meta,
      pollCount: 0,
      createdAt: new Date().toISOString(),
    };
    return store[id];
  });
}

/** 供 parse 路由创建 ImageParse 任务 */
export function createImageParseTask(userId, { elementId, url }) {
  const task = createTask(userId, {
    type: 202,
    elementId,
    meta: { url, sourceUrl: url, width: 1024, height: 1024 },
  });
  return task;
}
