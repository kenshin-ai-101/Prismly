/**
 * [INPUT]: 依赖 express、envelope、auth、users、db、seeds
 * [OUTPUT]: 对外提供 canvasRouter（项目 CRUD、模板、batch、image/parse）
 * [POS]: server 画布域路由，对齐原站 /canvas/* 与公开模板 API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, optionalAuth } from '../lib/auth.js';
import { getUserProjects } from '../lib/users.js';
import { getDb, mutateDb } from '../lib/db.js';
import { loadFixture, loadTemplateDetail } from '../lib/seeds.js';
import { createImageParseTask } from './task.js';

export const canvasRouter = Router();

function sortProjects(list) {
  return [...list].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

canvasRouter.get(
  '/canvas',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? req.query.pageSize ?? 20));
    const name = String(req.query.name ?? '').trim().toLowerCase();
    let list = sortProjects(getUserProjects(req.user.id));
    if (name) list = list.filter((p) => p.name.toLowerCase().includes(name));
    const start = (page - 1) * size;
    res.json(ok({ data: list.slice(start, start + size), total: list.length, page, size }));
  }),
);

function ensureCanvasBuckets(db, canvasId) {
  if (!db.canvasElements[canvasId]) db.canvasElements[canvasId] = [];
  if (!db.canvasConnections[canvasId]) db.canvasConnections[canvasId] = [];
}

canvasRouter.get(
  '/canvas/elements',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.query.canvasId ?? '');
    const db = getDb();
    ensureCanvasBuckets(db, canvasId);
    res.json(ok(db.canvasElements[canvasId] ?? []));
  }),
);

canvasRouter.get(
  '/canvas/connections',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.query.canvasId ?? '');
    const db = getDb();
    ensureCanvasBuckets(db, canvasId);
    res.json(ok(db.canvasConnections[canvasId] ?? []));
  }),
);

canvasRouter.post(
  '/canvas/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const { canvasId, elements, connections } = req.body ?? {};
    if (!canvasId) return res.json(fail('缺少 canvasId', 400));

    const result = mutateDb((db) => {
      ensureCanvasBuckets(db, canvasId);
      const elList = db.canvasElements[canvasId];
      const connList = db.canvasConnections[canvasId];

      const elResult = { created: [], updated: [], deleted: [], createdItems: [] };
      const connResult = { created: [], updated: [], deleted: [], createdItems: [] };

      for (const raw of elements?.create ?? []) {
        const tempId = raw.tempId ?? raw.id;
        const id =
          raw.id && !String(raw.id).startsWith('temp_') ? String(raw.id) : `el-${uuidv4().slice(0, 8)}`;
        const record = { ...raw, id, canvasId };
        delete record.tempId;
        elList.push(record);
        elResult.created.push(id);
        elResult.createdItems.push({ ...record, tempId });
      }

      for (const raw of elements?.update ?? []) {
        const idx = elList.findIndex((item) => item.id === raw.id);
        if (idx >= 0) {
          elList[idx] = { ...elList[idx], ...raw, id: raw.id, canvasId };
          elResult.updated.push(raw.id);
        }
      }

      for (const id of normalizeDeleteIds(elements?.delete)) {
        const idx = db.canvasElements[canvasId].findIndex((item) => item.id === id);
        if (idx >= 0) {
          db.canvasElements[canvasId].splice(idx, 1);
          elResult.deleted.push(id);
        }
      }

      for (const raw of connections?.create ?? []) {
        const id = raw.id ?? `conn-${uuidv4().slice(0, 8)}`;
        const record = { ...raw, id, canvasId };
        connList.push(record);
        connResult.created.push(id);
        connResult.createdItems.push(record);
      }

      for (const raw of connections?.update ?? []) {
        const idx = connList.findIndex((item) => item.id === raw.id);
        if (idx >= 0) {
          connList[idx] = { ...connList[idx], ...raw, id: raw.id, canvasId };
          connResult.updated.push(raw.id);
        }
      }

      for (const id of normalizeDeleteIds(connections?.delete)) {
        const idx = db.canvasConnections[canvasId].findIndex((item) => item.id === id);
        if (idx >= 0) {
          db.canvasConnections[canvasId].splice(idx, 1);
          connResult.deleted.push(id);
        }
      }

      return { elements: elResult, connections: connResult };
    });

    res.json(ok(result));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/parse',
  authRequired,
  asyncHandler(async (req, res) => {
    const { elementId, url } = req.body ?? {};
    if (!elementId?.trim()) return res.json(fail('缺少 elementId', 400));
    if (!url?.trim()) return res.json(fail('缺少 url', 400));

    const task = createImageParseTask(req.user.id, {
      elementId: String(elementId),
      url: String(url),
    });
    res.json(ok({ taskIds: [task.id] }));
  }),
);

canvasRouter.get(
  '/canvas/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const project = getUserProjects(req.user.id).find((p) => p.id === req.params.id);
    if (!project) return res.json(fail('项目不存在', 404));
    res.json(ok(project));
  }),
);

canvasRouter.post(
  '/canvas',
  authRequired,
  asyncHandler(async (req, res) => {
    const { name = '未命名', description = '' } = req.body ?? {};
    const userId = req.user?.id;
    if (!userId) return res.status(401).json(fail('未登录或登录已过期', 100104));

    const project = {
      id: `proj-${Date.now()}`,
      name,
      description,
      coverUrls: [],
      coverType: 0,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      userId,
    };

    try {
      mutateDb((db) => {
        const list = db.projects[userId];
        if (!Array.isArray(list)) db.projects[userId] = [];
        db.projects[userId].unshift(project);
      });
    } catch (err) {
      console.error('[canvas] create project failed', err);
      return res.status(500).json(fail('保存项目失败，请检查 server/data 目录权限', 500));
    }

    res.json(ok(project));
  }),
);

canvasRouter.put(
  '/canvas',
  authRequired,
  asyncHandler(async (req, res) => {
    const { id, name, description } = req.body ?? {};
    if (!id) return res.json(fail('缺少项目 ID', 400));
    const updated = mutateDb((db) => {
      const list = db.projects[req.user.id] ?? [];
      const idx = list.findIndex((p) => p.id === id);
      if (idx < 0) return null;
      if (name !== undefined) list[idx].name = name;
      if (description !== undefined) list[idx].description = description;
      list[idx].updatedAt = new Date().toISOString();
      return list[idx];
    });
    if (!updated) return res.json(fail('项目不存在', 404));
    res.json(ok(updated));
  }),
);

canvasRouter.delete(
  '/canvas/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    mutateDb((db) => {
      db.projects[req.user.id] = (db.projects[req.user.id] ?? []).filter(
        (p) => p.id !== req.params.id,
      );
    });
    res.json(ok({ deleted: true }));
  }),
);

canvasRouter.get(
  '/canvas/quick-start/public',
  asyncHandler(async (_req, res) => {
    res.json(ok(loadFixture('quick-start-public.json').data ?? []));
  }),
);

canvasRouter.get(
  '/canvas/template/tags/public',
  asyncHandler(async (_req, res) => {
    res.json(ok(loadFixture('template-tags-public.json').tags ?? []));
  }),
);

canvasRouter.get(
  '/canvas/templates/public',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 20));
    const tagId = String(req.query.tagId ?? '');
    const name = String(req.query.name ?? '').trim().toLowerCase();
    let list = [...(loadFixture('templates-public.json').templates ?? [])];
    if (tagId) list = list.filter((t) => (t.categoryTagIds ?? []).includes(tagId));
    if (name) list = list.filter((t) => t.name.toLowerCase().includes(name));
    const start = (page - 1) * size;
    res.json(ok({ data: list.slice(start, start + size), total: list.length, page, size }));
  }),
);

canvasRouter.get(
  '/canvas/templates/public/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const detail = await loadTemplateDetail(req.params.id);
    if (!detail) return res.json(fail('模板不存在', 404));
    res.json(ok(detail));
  }),
);

/** 画布 AI 工具 mock — 对齐原站 /canvas/elements/image/* */
const ELEMENT_TASKS = [
  'ecom/recolor',
  'ecom/bgswap',
  'ecom/main',
  'ecom/modelfit',
  'ecom/marketingposter',
  'matting',
  'visual-optimization',
  'super-resolution',
];

for (const task of ELEMENT_TASKS) {
  canvasRouter.post(
    `/canvas/elements/image/${task}`,
    authRequired,
    asyncHandler(async (req, res) => {
      await new Promise((r) => setTimeout(r, 600));
      res.json(
        ok({
          success: true,
          taskId: `task-${Date.now()}`,
          message: `${task} 已启动`,
          endpoint: `/canvas/elements/image/${task}`,
          body: req.body,
        }),
      );
    }),
  );
}

for (const task of ['generate']) {
  canvasRouter.post(
    `/canvas/elements/image/${task}`,
    authRequired,
    asyncHandler(async (req, res) => {
      await new Promise((r) => setTimeout(r, 800));
      res.json(
        ok({
          success: true,
          taskId: `img-gen-${Date.now()}`,
          message: '图片生成任务已提交',
          endpoint: `/canvas/elements/image/${task}`,
          body: req.body,
        }),
      );
    }),
  );
  canvasRouter.post(
    `/canvas/elements/video/${task}`,
    authRequired,
    asyncHandler(async (req, res) => {
      await new Promise((r) => setTimeout(r, 800));
      res.json(
        ok({
          success: true,
          taskId: `vid-gen-${Date.now()}`,
          message: '视频生成任务已提交',
          endpoint: `/canvas/elements/video/${task}`,
          body: req.body,
        }),
      );
    }),
  );
}

function normalizeDeleteIds(items) {
  return (items ?? []).map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean);
}
