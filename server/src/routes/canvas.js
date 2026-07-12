/**
 * [INPUT]: 依赖 express、envelope、auth、users、db、seeds
 * [OUTPUT]: 对外提供 canvasRouter（项目 CRUD、模板、快速开始）
 * [POS]: server 画布域路由，对齐原站 /canvas/* 与公开模板 API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, optionalAuth } from '../lib/auth.js';
import { getUserProjects } from '../lib/users.js';
import { mutateDb } from '../lib/db.js';
import { loadFixture, loadTemplateDetail } from '../lib/seeds.js';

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
    const project = {
      id: `proj-${Date.now()}`,
      name,
      description,
      coverUrls: [],
      coverType: 0,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      userId: req.user.id,
    };
    mutateDb((db) => {
      if (!db.projects[req.user.id]) db.projects[req.user.id] = [];
      db.projects[req.user.id].unshift(project);
    });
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
    const detail = loadTemplateDetail(req.params.id);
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

canvasRouter.get(
  '/canvas/elements',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.query.canvasId ?? '');
    res.json(ok({ data: [], canvasId }));
  }),
);
