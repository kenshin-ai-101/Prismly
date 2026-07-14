/**
 * [INPUT]: 依赖 express、envelope、auth、users、db、seeds、templateImport、assetStore
 * [OUTPUT]: 对外提供 canvasRouter（项目 CRUD、绑定文件夹、回收站、返利、模板、batch、elements get/batch、text/A+ 工具）
 * [POS]: server 画布域路由，对齐原站 /canvas/*、E2.get/check、Bs.getBoundFolder、templates CRUD
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, optionalAuth } from '../lib/auth.js';
import { getUserProjects } from '../lib/users.js';
import { getDb, mutateDb } from '../lib/db.js';
import { loadFixture, loadTemplateDetail } from '../lib/seeds.js';
import { cloneTemplateElementsToCanvas } from '../lib/templateImport.js';
import { parseElementsBatchBody, queryElementsBatch, findElementById } from '../lib/elementsBatch.js';
import { formatBatchResponse } from '../lib/batchResult.js';
import { createImageParseTask } from './task.js';
import {
  createBatchEcomRecolorTasks,
  createElementTasks,
  createElementTasksInDb,
  ElementTaskType,
  resolveImageToolTaskType,
} from '../lib/elementTasks.js';
import { parseTemplateGroupBody, snapshotTemplateFromCanvas } from '../lib/templateGroupSnapshot.js';
import { saveUserTemplate, applyUserTemplate, getUserTemplateDetail, listUserTemplates, updateUserTemplateMetadata, deleteUserTemplate } from '../lib/userTemplates.js';
import {
  softDeleteProjects,
  listRecycleBin,
  restoreProjects,
  permanentlyDeleteProjects,
  normalizeRecycleIds,
} from '../lib/canvasRecycle.js';
import { listRebates, getRebateTotal, applyWithdrawal } from '../lib/canvasRebates.js';
import { ensureBoundFolderForCanvas } from '../lib/assetStore.js';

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
  '/canvas/elements/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const parsed = parseElementsBatchBody(req.body);
    if ('error' in parsed) return res.json(fail(parsed.error, 400));

    const { canvasId, ids } = parsed;
    const project = getUserProjects(req.user.id).find((p) => p.id === canvasId);
    if (!project) return res.json(fail('项目不存在', 404));

    const db = getDb();
    ensureCanvasBuckets(db, canvasId);
    const data = queryElementsBatch(db, canvasId, ids);
    res.json(ok(data));
  }),
);

/** GET /canvas/elements/:id — SOURCE: E2.get */
canvasRouter.get(
  '/canvas/elements/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.params.id ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const canvasIds = getUserProjects(req.user.id).map((p) => p.id);
    const db = getDb();
    const el = findElementById(db, canvasIds, elementId);
    if (!el) return res.json(fail('元素不存在', 404));
    res.json(ok(el));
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

      const elResult = { created: [], updated: [], deleted: [] };
      const connResult = { created: [], updated: [], deleted: [] };

      for (const raw of elements?.create ?? []) {
        const tempId = raw.tempId ?? raw.id;
        const id =
          raw.id && !String(raw.id).startsWith('temp_') ? String(raw.id) : `el-${uuidv4().slice(0, 8)}`;
        const record = { ...raw, id, canvasId };
        delete record.tempId;
        elList.push(record);
        elResult.created.push(id);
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

      return formatBatchResponse(elResult, connResult);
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
    res.json(
      ok({
        taskIds: [task.id],
        tasks: [{ id: task.id, type: 202, status: 0 }],
      }),
    );
  }),
);

canvasRouter.get(
  '/canvas/recycle-bin',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 10));
    const result = mutateDb((db) => listRecycleBin(db, req.user.id, { page, size }));
    res.json(ok(result));
  }),
);

canvasRouter.post(
  '/canvas/restore',
  authRequired,
  asyncHandler(async (req, res) => {
    const restored = mutateDb((db) => restoreProjects(db, req.user.id, req.body));
    res.json(ok({ restored, ids: restored }));
  }),
);

canvasRouter.delete(
  '/canvas/permanently',
  authRequired,
  asyncHandler(async (req, res) => {
    const removed = mutateDb((db) => permanentlyDeleteProjects(db, req.user.id, req.body));
    res.json(ok({ deleted: true, ids: removed }));
  }),
);

canvasRouter.get(
  '/canvas/rebates/total',
  authRequired,
  asyncHandler(async (req, res) => {
    const total = mutateDb((db) => getRebateTotal(db, req.user.id));
    res.json(ok(total));
  }),
);

canvasRouter.get(
  '/canvas/rebates',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 10));
    const result = mutateDb((db) => listRebates(db, req.user.id, { page, size }));
    res.json(ok(result));
  }),
);

canvasRouter.post(
  '/canvas/withdrawals/apply',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) => applyWithdrawal(db, req.user.id));
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '提现失败', 400));
    }
  }),
);

canvasRouter.get(
  '/canvas/template/user/tags/public',
  authRequired,
  asyncHandler(async (_req, res) => {
    res.json(ok(loadFixture('template-user-tags-public.json').tags ?? []));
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
        ensureBoundFolderForCanvas(db, userId, project);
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
    const deleted = mutateDb((db) =>
      softDeleteProjects(db, req.user.id, [req.params.id]),
    );
    if (!deleted.length) return res.json(fail('项目不存在', 404));
    res.json(ok({ deleted: true }));
  }),
);

/** 批量软删 — body: id[] 或 { ids } */
canvasRouter.delete(
  '/canvas',
  authRequired,
  asyncHandler(async (req, res) => {
    const ids = normalizeRecycleIds(req.body);
    if (!ids.length) return res.json(fail('缺少 ids', 400));
    const deleted = mutateDb((db) => softDeleteProjects(db, req.user.id, ids));
    res.json(ok({ deleted: true, ids: deleted }));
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

canvasRouter.post(
  '/canvas/templates/import',
  authRequired,
  asyncHandler(async (req, res) => {
    const { canvasId, tmplId, x, y } = req.body ?? {};
    if (!canvasId?.trim()) return res.json(fail('缺少 canvasId', 400));
    if (!tmplId?.trim()) return res.json(fail('缺少 tmplId', 400));

    const project = getUserProjects(req.user.id).find((p) => p.id === String(canvasId));
    if (!project) return res.json(fail('项目不存在', 404));

    const detail = await loadTemplateDetail(String(tmplId));
    if (!detail?.elements?.length) return res.json(fail('模板数据不可用', 404));

    const feeRate = Number(detail.info?.feeRate) || 0;
    const { elements, connections } = cloneTemplateElementsToCanvas(
      detail.elements,
      String(canvasId),
      { x, y },
      { templateSource: String(tmplId), feeRate },
    );

    mutateDb((db) => {
      ensureCanvasBuckets(db, String(canvasId));
      db.canvasElements[String(canvasId)] = elements;
      db.canvasConnections[String(canvasId)] = connections;
    });

    res.json(ok({ elements, connections }));
  }),
);

canvasRouter.post(
  '/canvas/templates/save',
  authRequired,
  asyncHandler(async (req, res) => {
    const parsed = parseTemplateGroupBody(req.body);
    if ('error' in parsed) return res.json(fail(parsed.error, 400));

    const project = getUserProjects(req.user.id).find((p) => p.id === parsed.canvasId);
    if (!project) return res.json(fail('项目不存在', 404));

    try {
      const tmplId = mutateDb((db) => {
        const elements = snapshotTemplateFromCanvas(db, parsed.canvasId, parsed);
        return saveUserTemplate(db, req.user.id, {
          name: req.body?.name,
          description: req.body?.description,
          coverUrls: req.body?.coverUrls,
          userTagIds: req.body?.userTagIds,
        }, elements);
      });
      res.json(ok({ tmplId }));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '模板保存失败', 400));
    }
  }),
);

canvasRouter.post(
  '/canvas/templates/apply',
  authRequired,
  asyncHandler(async (req, res) => {
    const parsed = parseTemplateGroupBody(req.body);
    if ('error' in parsed) return res.json(fail(parsed.error, 400));

    const tmplId = String(req.body?.tmplId ?? '').trim();
    if (!tmplId) return res.json(fail('缺少 tmplId', 400));

    const project = getUserProjects(req.user.id).find((p) => p.id === parsed.canvasId);
    if (!project) return res.json(fail('项目不存在', 404));

    try {
      mutateDb((db) => {
        const elements = snapshotTemplateFromCanvas(db, parsed.canvasId, parsed);
        applyUserTemplate(db, req.user.id, tmplId, elements);
      });
      res.json(ok({ tmplId }));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '模板更新失败', 404));
    }
  }),
);

/** 用户自建模板 CRUD — 对齐原站 templates.list/get/update/delete */
canvasRouter.get(
  '/canvas/templates',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 10));
    const name = String(req.query.name ?? '').trim();
    const result = mutateDb((db) =>
      listUserTemplates(db, req.user.id, { page, size, name }),
    );
    res.json(ok(result));
  }),
);

canvasRouter.put(
  '/canvas/templates',
  authRequired,
  asyncHandler(async (req, res) => {
    const tmplId = String(req.body?.id ?? req.body?.tmplId ?? '').trim();
    if (!tmplId) return res.json(fail('缺少 id', 400));
    try {
      const info = mutateDb((db) =>
        updateUserTemplateMetadata(db, req.user.id, tmplId, {
          name: req.body?.name,
          description: req.body?.description,
          coverUrls: req.body?.coverUrls,
          userTagIds: req.body?.userTagIds,
        }),
      );
      res.json(ok(info));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '更新失败', 404));
    }
  }),
);

canvasRouter.get(
  '/canvas/templates/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const detail = mutateDb((db) => getUserTemplateDetail(db, req.user.id, req.params.id));
    if (!detail) return res.json(fail('模板不存在', 404));
    res.json(ok(detail));
  }),
);

canvasRouter.delete(
  '/canvas/templates/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      mutateDb((db) => deleteUserTemplate(db, req.user.id, req.params.id));
      res.json(ok({ deleted: true }));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '删除失败', 404));
    }
  }),
);

/** 画布 AI 工具 — 对齐原站 Xt：返回 taskIds[] + db.tasks 注册 */
function elementTaskHandler(taskType, options = {}) {
  return asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const sourceUrl =
      (Array.isArray(req.body?.images) ? req.body.images[0] : undefined) ??
      req.body?.url ??
      '';
    const count = options.allowCount ? Number(req.body?.count) : 1;

    const { taskIds, tasks } = createElementTasks(req.user.id, {
      type: taskType,
      elementId,
      count,
      meta: { sourceUrl, width: 1024, height: 1024 },
    });

    res.json(ok({ taskIds, tasks }));
  });
}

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
    elementTaskHandler(resolveImageToolTaskType(task)),
  );
}

canvasRouter.post(
  '/canvas/elements/image/generate',
  authRequired,
  elementTaskHandler(ElementTaskType.ImageGen, { allowCount: true }),
);

canvasRouter.post(
  '/canvas/elements/video/generate',
  authRequired,
  elementTaskHandler(ElementTaskType.VideoGen, { allowCount: true }),
);

canvasRouter.post(
  '/canvas/elements/image/ecom/recolor/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!items.length) return res.json(fail('缺少 items', 400));

    const { taskIds, tasks } = createBatchEcomRecolorTasks(req.user.id, items);
    if (!taskIds.length) return res.json(fail('items 缺少有效 elementId', 400));

    res.json(ok({ taskIds, tasks }));
  }),
);

canvasRouter.post(
  '/canvas/elements/text/generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const { taskIds, tasks } = createElementTasks(req.user.id, {
      type: ElementTaskType.TextGen,
      elementId,
      count: 1,
      meta: {
        prompt: req.body?.prompt ?? req.body?.content ?? '',
        sourceUrl: req.body?.url ?? '',
      },
    });
    res.json(ok({ taskIds, tasks }));
  }),
);

function countAPlusSchemes(body) {
  let n = 0;
  if (body?.includeMainScheme) n += Number(body?.mainSchemeCount) || 0;
  if (body?.includeAdvancedScheme) n += Number(body?.advancedSchemeCount) || 0;
  if (body?.includeMobileAdvancedScheme) n += 1;
  if (body?.includeNormalScheme) n += Number(body?.normalSchemeCount) || 0;
  return Math.max(1, Math.min(8, n || 1));
}

function ensureAPlusElement(db, canvasId, body) {
  ensureCanvasBuckets(db, canvasId);
  let elementId = String(body?.elementId ?? '').trim();
  if (elementId) {
    const hit = db.canvasElements[canvasId].find((el) => el.id === elementId);
    if (hit) return hit;
  }

  elementId = `el-${uuidv4().slice(0, 8)}`;
  const refImages = Array.isArray(body?.referenceImages)
    ? body.referenceImages.filter(Boolean)
    : [];
  const el = {
    id: elementId,
    canvasId,
    type: 'image',
    name: String(body?.productTitle ?? 'A+ 套图').slice(0, 24) || 'A+ 套图',
    x: 160,
    y: 160,
    width: 320,
    height: 400,
    status: 0,
    tmpParams: { ...body, referenceImages: refImages },
    ...(refImages.length ? { data: { images: refImages.map((url) => ({ url })) } } : {}),
  };
  db.canvasElements[canvasId].push(el);
  return el;
}

canvasRouter.post(
  '/canvas/elements/image/ecom/set-generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.body?.canvasId ?? '').trim();
    if (!canvasId) return res.json(fail('缺少 canvasId', 400));

    const project = getUserProjects(req.user.id).find((p) => p.id === canvasId);
    if (!project) return res.json(fail('项目不存在', 404));

    const count = countAPlusSchemes(req.body);
    const payload = mutateDb((db) => {
      const el = ensureAPlusElement(db, canvasId, req.body);
      const tasks = createElementTasksInDb(db, req.user.id, {
        type: ElementTaskType.APlus,
        elementId: el.id,
        count,
        meta: {
          sourceUrl: req.body?.referenceImages?.[0] ?? '',
          aplus: req.body,
        },
      });
      return { ...tasks, elementId: el.id };
    });

    res.json(ok(payload));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/amazon-plus',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const { taskIds, tasks } = createElementTasks(req.user.id, {
      type: ElementTaskType.APlus,
      elementId,
      count: countAPlusSchemes(req.body),
      meta: {
        sourceUrl: req.body?.referenceImages?.[0] ?? req.body?.url ?? '',
        aplus: req.body,
        regenerate: true,
      },
    });
    res.json(ok({ taskIds, tasks }));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/amazon-plus/params',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    const canvasId = String(req.body?.canvasId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const db = getDb();
    const el =
      canvasId && db.canvasElements[canvasId]
        ? db.canvasElements[canvasId].find((item) => item.id === elementId)
        : null;

    const params = el?.tmpParams?.aplus ?? el?.tmpParams ?? {
      referenceImages: el?.data?.images?.map((img) => img.url).filter(Boolean) ?? [],
      productTitle: el?.name ?? '',
      coreSellingPoints: '',
      audienceRegion: '美国',
      language: '英语',
      ratioMain: '1:1',
      resolution: '1K',
      includeMainScheme: true,
      mainSchemeCount: 2,
    };

    res.json(ok(params));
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

/** GET /canvas/:id/folder — SOURCE: Bs.getBoundFolder */
canvasRouter.get(
  '/canvas/:id/folder',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.params.id ?? '').trim();
    const folder = mutateDb((db) => {
      const list = db.projects[req.user.id] ?? [];
      const project = list.find((p) => p.id === canvasId);
      if (!project) return null;
      return ensureBoundFolderForCanvas(db, req.user.id, project);
    });
    if (!folder) return res.json(fail('项目不存在', 404));
    res.json(ok(folder));
  }),
);

function normalizeDeleteIds(items) {
  return (items ?? []).map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean);
}
