/**
 * [INPUT]: 依赖 express、envelope、auth、users、db、seeds、templateImport、projectCover、
 *          providerRegistry、imageTaskRunner、videoTaskRunner、aplusGenerate、imageToolGenerate
 * [OUTPUT]: 对外提供 canvasRouter（项目 CRUD、bound folder、回收站、返利、模板 import/save/apply、batch、elements/batch、text/A+、amazon-plus 重试、image/video/generate、套图 set-generate、九工具）
 * [POS]: server 画布域路由；image/video generate 与 Agent IM 同经 registry + *TaskRunner
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired, optionalAuth } from '../lib/auth.js';
import { ensureUserProject, getUserProjects } from '../lib/users.js';
import { getDb, mutateDb, saveDb } from '../lib/db.js';
import { loadFixture, loadTemplateDetail } from '../lib/seeds.js';
import { cloneTemplateElementsToCanvas } from '../lib/templateImport.js';
import { parseElementsBatchBody, queryElementsBatch } from '../lib/elementsBatch.js';
import { formatBatchResponse } from '../lib/batchResult.js';
import {
  listVisibleElements,
  listVisibleConnections,
  upsertElement,
  upsertConnection,
  deleteElementsByIds,
  deleteConnectionsByIds,
  dedupeCanvasTopology,
} from '../lib/canvasTopology.js';
import { createImageParseTask } from './task.js';
import {
  createElementTasks,
  createElementTasksInDb,
  ElementTaskType,
} from '../lib/elementTasks.js';
import {
  createAndScheduleBatchRecolorTasks,
  createAndScheduleImageToolTasks,
} from '../lib/imageToolGenerate.js';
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
import { ensureCanvasBoundFolder } from '../lib/assetStore.js';
import {
  APLUS_DEFAULT_MODEL,
  buildAPlusElementsFromSchemes,
  extractAPlusSellingPoints,
  resolveAPlusImageProvider,
} from '../lib/aplusGenerate.js';
import { mapImageGenOptions } from '../lib/gptImage.js';
import { resolveImageProvider, resolveVideoProvider } from '../lib/providerRegistry.js';
import { scheduleImageGenTask } from '../lib/imageTaskRunner.js';
import { scheduleVideoGenTask } from '../lib/videoTaskRunner.js';
import { enrichProjectsWithCovers, syncProjectCoverFromCanvas } from '../lib/projectCover.js';

export const canvasRouter = Router();

/** 禁止被 /canvas/:id 吞掉的一阶子路径（跨 router 或未先注册时的护栏） */
const CANVAS_PATH_RESERVED = new Set([
  'sessions',
  'elements',
  'connections',
  'templates',
  'template',
  'batch',
  'recycle-bin',
  'restore',
  'permanently',
  'rebates',
  'withdrawals',
  'quick-start',
]);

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

    // 列表热路径：从画布拓扑回填缺失封面，避免「有项目无缩略图」
    const pageSlice = list.slice((page - 1) * size, (page - 1) * size + size);
    const db = getDb();
    const { list: covered, dirty } = enrichProjectsWithCovers(db, pageSlice);
    if (dirty) saveDb(db);

    res.json(ok({ data: covered, total: list.length, page, size }));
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
    // 去重 + 过滤软删：同 id 叠写时只回最后一条，避免刷新「复活」假象
    res.json(ok(listVisibleElements(db, canvasId)));
  }),
);

canvasRouter.get(
  '/canvas/connections',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.query.canvasId ?? '');
    const db = getDb();
    ensureCanvasBuckets(db, canvasId);
    res.json(ok(listVisibleConnections(db, canvasId)));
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

canvasRouter.post(
  '/canvas/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const { canvasId, elements, connections } = req.body ?? {};
    if (!canvasId) return res.json(fail('缺少 canvasId', 400));

    const result = mutateDb((db) => {
      ensureCanvasBuckets(db, canvasId);
      // 先压扁历史叠写，再跑 CRUD，保证 update/delete 命中唯一行
      dedupeCanvasTopology(db, canvasId);
      const elList = db.canvasElements[canvasId];
      const connList = db.canvasConnections[canvasId];

      const elResult = { created: [], updated: [], deleted: [] };
      const connResult = { created: [], updated: [], deleted: [] };
      // tempId → 真实 id：createGroup / 分组克隆时子节点 parentId 指向 temp_group_*
      const tempIdMap = Object.create(null);

      for (const raw of elements?.create ?? []) {
        const tempKey =
          raw.tempId != null
            ? String(raw.tempId)
            : String(raw.id ?? '').startsWith('temp_')
              ? String(raw.id)
              : null;
        const id =
          raw.id && !String(raw.id).startsWith('temp_') ? String(raw.id) : `el-${uuidv4().slice(0, 8)}`;
        if (tempKey) tempIdMap[tempKey] = id;
        let parentId = raw.parentId;
        if (parentId != null && tempIdMap[String(parentId)]) {
          parentId = tempIdMap[String(parentId)];
        }
        const record = { ...raw, id, canvasId, parentId };
        delete record.tempId;
        // 幂等 upsert：同 id 覆盖，禁 push 叠尸（套图 set-generate 后再 sync create 的根因）
        upsertElement(elList, record);
        elResult.created.push(id);
      }

      for (const raw of elements?.update ?? []) {
        const idx = elList.findIndex((item) => String(item?.id) === String(raw.id));
        if (idx >= 0) {
          let parentId = raw.parentId;
          if (parentId != null && tempIdMap[String(parentId)]) {
            parentId = tempIdMap[String(parentId)];
          }
          elList[idx] = {
            ...elList[idx],
            ...raw,
            ...(parentId !== undefined ? { parentId } : {}),
            id: raw.id,
            canvasId,
          };
          elResult.updated.push(raw.id);
        }
      }

      const deletedElIds = deleteElementsByIds(elList, normalizeDeleteIds(elements?.delete));
      elResult.deleted.push(...deletedElIds);

      for (const raw of connections?.create ?? []) {
        const id = raw.id ?? `conn-${uuidv4().slice(0, 8)}`;
        const record = { ...raw, id, canvasId };
        upsertConnection(connList, record);
        connResult.created.push(id);
      }

      for (const raw of connections?.update ?? []) {
        const idx = connList.findIndex((item) => String(item?.id) === String(raw.id));
        if (idx >= 0) {
          connList[idx] = { ...connList[idx], ...raw, id: raw.id, canvasId };
          connResult.updated.push(raw.id);
        }
      }

      const deletedConnIds = deleteConnectionsByIds(
        connList,
        normalizeDeleteIds(connections?.delete),
      );
      connResult.deleted.push(...deletedConnIds);

      // batch 落库后回写项目封面（创建/更新/删除媒体都会走到这里）
      const project = ensureUserProject(db, req.user.id, canvasId);
      syncProjectCoverFromCanvas(db, project);
      project.updatedAt = new Date().toISOString();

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
  asyncHandler(async (req, res, next) => {
    if (CANVAS_PATH_RESERVED.has(String(req.params.id))) return next('route');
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
    // tagId=all / 空 = 不按分类过滤（前端 listTemplates 默认 all 且不传参；防御误传）
    if (tagId && tagId !== 'all') {
      list = list.filter((t) => (t.categoryTagIds ?? []).includes(tagId));
    }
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
    const type =
      req.query.type !== undefined && req.query.type !== ''
        ? Number(req.query.type)
        : undefined;
    // SOURCE: wn.list statuses — 支持 statuses[] 或逗号分隔
    let statuses;
    if (Array.isArray(req.query.statuses)) {
      statuses = req.query.statuses.map(Number);
    } else if (typeof req.query.statuses === 'string' && req.query.statuses.trim()) {
      statuses = req.query.statuses.split(',').map((s) => Number(s.trim()));
    }
    const result = mutateDb((db) =>
      listUserTemplates(db, req.user.id, { page, size, name, type, statuses }),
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
          status: req.body?.status,
          type: req.body?.type,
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

/** 画布 AI 工具 — 对齐原站 Xt：返回 taskIds[] + db.tasks；有 GEMINI/OPENAI 时真实出图 */
function imageToolTaskHandler(slug) {
  return asyncHandler(async (req, res) => {
    try {
      const { taskIds, tasks } = createAndScheduleImageToolTasks(req.user.id, slug, req.body ?? {});
      res.json(ok({ taskIds, tasks }));
    } catch (err) {
      const code = err?.statusCode === 400 ? 400 : 500;
      res.json(fail(err instanceof Error ? err.message : '任务创建失败', code));
    }
  });
}

/** 视频生成仍走 mock element 任务（无真实视频通道） */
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

const IMAGE_TOOL_SLUGS = [
  'ecom/recolor',
  'ecom/bgswap',
  'ecom/main',
  'ecom/modelfit',
  'ecom/marketingposter',
  'matting',
  'visual-optimization',
  'super-resolution',
];

for (const slug of IMAGE_TOOL_SLUGS) {
  canvasRouter.post(
    `/canvas/elements/image/${slug}`,
    authRequired,
    imageToolTaskHandler(slug),
  );
}

canvasRouter.post(
  '/canvas/elements/image/generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const prompt = String(req.body?.prompt ?? '').trim();
    const requestedModel = String(req.body?.model ?? '').trim();
    const params =
      req.body?.params && typeof req.body.params === 'object' && !Array.isArray(req.body.params)
        ? req.body.params
        : {};
    const sourceUrl =
      (Array.isArray(req.body?.images) ? req.body.images[0] : undefined) ??
      req.body?.url ??
      '';
    const count = Number(req.body?.count) || 1;
    // 与 Agent IM 同门禁：按 modelName 路由；缺省 gpt-image-2（节点历史默认）
    const { provider, useExternal, model } = resolveImageProvider(requestedModel, {
      fallbackModel: 'gpt-image-2',
    });
    const mapped = mapImageGenOptions(params);
    const refImages = Array.isArray(req.body?.images)
      ? req.body.images.map((u) => String(u ?? '').trim()).filter(Boolean)
      : sourceUrl
        ? [String(sourceUrl)]
        : [];

    const { taskIds, tasks } = createElementTasks(req.user.id, {
      type: ElementTaskType.ImageGen,
      elementId,
      count,
      meta: {
        prompt,
        model,
        params,
        sourceUrl: refImages[0] ?? sourceUrl,
        images: refImages,
        width: mapped.width,
        height: mapped.height,
        mode: refImages.length ? 'generate_from_ref' : 'generations',
        ...(useExternal && provider ? { externalProvider: provider } : {}),
      },
    });

    if (useExternal) {
      for (const id of taskIds) scheduleImageGenTask(id);
    }

    res.json(ok({ taskIds, tasks }));
  }),
);

canvasRouter.post(
  '/canvas/elements/video/generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const prompt = String(req.body?.prompt ?? '').trim();
    const requestedModel = String(req.body?.model ?? '').trim();
    const params =
      req.body?.params && typeof req.body.params === 'object' && !Array.isArray(req.body.params)
        ? req.body.params
        : {};
    const count = Number(req.body?.count) || 1;
    const duration = Number(req.body?.duration ?? params?.duration) || 5;
    const images = Array.isArray(req.body?.images)
      ? req.body.images.map((u) => String(u ?? '').trim()).filter(Boolean)
      : [];
    const sourceUrl =
      images[0] ||
      (Array.isArray(req.body?.videos) ? req.body.videos[0] : undefined) ||
      req.body?.url ||
      '';
    const canvasId = String(req.body?.canvasId ?? '').trim();
    const { provider, useExternal, model } = resolveVideoProvider(requestedModel);

    const { taskIds, tasks } = createElementTasks(req.user.id, {
      type: ElementTaskType.VideoGen,
      elementId,
      count,
      meta: {
        prompt,
        model,
        params,
        duration,
        sourceUrl,
        images,
        ...(canvasId ? { canvasId } : {}),
        ...(useExternal && provider ? { externalProvider: provider } : {}),
      },
    });

    if (useExternal) {
      for (const id of taskIds) scheduleVideoGenTask(id);
    }

    res.json(ok({ taskIds, tasks }));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/ecom/recolor/batch',
  authRequired,
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!items.length) return res.json(fail('缺少 items', 400));

    const { taskIds, tasks } = createAndScheduleBatchRecolorTasks(req.user.id, items);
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

canvasRouter.post(
  '/canvas/elements/image/ecom/set-generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const canvasId = String(req.body?.canvasId ?? '').trim();
    if (!canvasId) return res.json(fail('缺少 canvasId', 400));

    const schemes = Array.isArray(req.body?.schemes) ? req.body.schemes : [];
    if (!schemes.length) return res.json(fail('缺少 schemes', 400));

    const productImages = Array.isArray(req.body?.productImages)
      ? req.body.productImages.filter(Boolean)
      : [];
    if (!productImages.length) return res.json(fail('缺少 productImages', 400));

    const payload = mutateDb((db) => {
      // 演示画布 / 孤儿拓扑：物化或认领项目后再写 elements
      ensureUserProject(db, req.user.id, canvasId, { name: '套图生成' });
      return buildAPlusElementsFromSchemes({
        db,
        userId: req.user.id,
        canvasId,
        body: req.body,
      });
    });

    // 套图出图：优先 Gemini Nano Banana；显式 gpt-image* 时仍走 OpenAI
    if (payload.useExternal && Array.isArray(payload.taskIds)) {
      for (const id of payload.taskIds) scheduleImageGenTask(id);
    }

    // SOURCE: upstream data = { elements }（tasks 挂在 image.tasks，非顶层 taskIds）
    res.json(ok({ elements: payload.elements }));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/amazon-plus',
  authRequired,
  asyncHandler(async (req, res) => {
    // SOURCE: pn.reGenerateAPlus — 单图重试；复用历史 task.meta.prompt（客户端常为 preparing）
    const elementId = String(req.body?.elementId ?? '').trim();
    if (!elementId) return res.json(fail('缺少 elementId', 400));

    const bodyImages = Array.isArray(req.body?.productImages)
      ? req.body.productImages.filter(Boolean)
      : Array.isArray(req.body?.images)
        ? req.body.images.filter(Boolean)
        : [];

    const model =
      String(req.body?.model ?? '').trim() || APLUS_DEFAULT_MODEL;
    const { provider, useExternal, model: resolvedModel } = resolveAPlusImageProvider(model);

    const { taskIds, tasks } = mutateDb((db) => {
      const prev = Object.values(db.tasks ?? {}).find(
        (t) =>
          t &&
          String(t.elementId) === elementId &&
          (t.type === ElementTaskType.APlusImage || t.type === ElementTaskType.APlus),
      );
      const prevMeta = prev?.meta && typeof prev.meta === 'object' ? prev.meta : {};
      const productImages =
        bodyImages.length > 0
          ? bodyImages
          : Array.isArray(prevMeta.productImages)
            ? prevMeta.productImages.filter(Boolean)
            : Array.isArray(prevMeta.images)
              ? prevMeta.images.filter(Boolean)
              : [];
      const sourceUrl =
        productImages[0] ??
        req.body?.url ??
        prevMeta.sourceUrl ??
        '';
      const prompt =
        (typeof prevMeta.prompt === 'string' && prevMeta.prompt.trim() && prevMeta.prompt !== 'preparing'
          ? prevMeta.prompt
          : '') ||
        (typeof req.body?.prompt === 'string' &&
        req.body.prompt.trim() &&
        req.body.prompt !== 'preparing'
          ? req.body.prompt
          : '') ||
        '';
      const params =
        (req.body?.metadata && typeof req.body.metadata === 'object' && !Array.isArray(req.body.metadata)
          ? req.body.metadata
          : null) ||
        (req.body?.params && typeof req.body.params === 'object' && !Array.isArray(req.body.params)
          ? req.body.params
          : null) ||
        prevMeta.params ||
        {};

      return createElementTasksInDb(db, req.user.id, {
        type: ElementTaskType.APlusImage,
        elementId,
        count: 1,
        meta: {
          ...prevMeta,
          sourceUrl,
          productImages,
          images: productImages,
          prompt,
          model: resolvedModel || prevMeta.model || APLUS_DEFAULT_MODEL,
          params,
          mode: 'generate_from_ref',
          regenerate: true,
          canvasId:
            prevMeta.canvasId ||
            String(req.body?.canvasId ?? '').trim() ||
            undefined,
          aplus: req.body?.aplus ?? prevMeta.aplus ?? req.body,
          ...(provider ? { externalProvider: provider } : {}),
        },
      });
    });

    if (useExternal) {
      for (const id of taskIds) scheduleImageGenTask(id);
    }

    res.json(ok({ taskIds, tasks }));
  }),
);

canvasRouter.post(
  '/canvas/elements/image/amazon-plus/params',
  authRequired,
  asyncHandler(async (req, res) => {
    // SOURCE: upstream body={productTitle,images} → data={coreSellingPoints}；prompt 仅服务端（前端不传）
    const productTitle = String(req.body?.productTitle ?? '').trim();
    const images = Array.isArray(req.body?.images) ? req.body.images.filter(Boolean) : [];
    if (!productTitle) return res.json(fail('缺少 productTitle', 400));
    if (!images.length) return res.json(fail('请先上传至少一张产品图', 400));

    try {
      const coreSellingPoints = await extractAPlusSellingPoints({ productTitle, images });
      res.json(ok({ coreSellingPoints }));
    } catch (err) {
      res.json(fail(err?.message || '卖点提取失败', 500));
    }
  }),
);

/** SOURCE: Bs.getBoundFolder — 画布历史记录绑定文件夹 */
canvasRouter.get(
  '/canvas/:id/folder',
  authRequired,
  asyncHandler(async (req, res, next) => {
    if (CANVAS_PATH_RESERVED.has(String(req.params.id))) return next('route');
    try {
      const folder = mutateDb((db) =>
        ensureCanvasBoundFolder(db, req.user.id, req.params.id),
      );
      res.json(ok(folder));
    } catch (err) {
      const code = Number(err?.code) || 400;
      res.json(fail(err.message || '获取画布素材文件夹失败', code));
    }
  }),
);

canvasRouter.get(
  '/canvas/:id',
  authRequired,
  asyncHandler(async (req, res, next) => {
    if (CANVAS_PATH_RESERVED.has(String(req.params.id))) return next('route');
    const project = mutateDb((db) => ensureUserProject(db, req.user.id, req.params.id));
    res.json(ok(project));
  }),
);

function normalizeDeleteIds(items) {
  return (items ?? []).map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean);
}
