/**
 * [INPUT]: 依赖 db.mutateDb、task.js TaskStatus/createTask、providerRegistry.MOCK_VIDEO_URL
 * [OUTPUT]: 对外提供 createElementTasks、createElementTasksInDb、createBatchEcomRecolorTasks、mockResultUrl
 * [POS]: server 画布 AI 任务工厂，对齐原站 it 类型 + db.tasks 注册；externalProvider 时预留空 url 等真实写回
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { mutateDb } from './db.js';
import { TaskStatus } from '../routes/task.js';
import { MOCK_VIDEO_URL } from './providerRegistry.js';

/** 对齐原站 it 任务类型（与 src/utils/elementTasks.ts 一致） */
export const ElementTaskType = {
  ImageGen: 100,
  VideoGen: 101,
  /** 对齐原站 it.TextGen(101) — 本地编号 103 避免与 VideoGen 冲突 */
  TextGen: 103,
  ImageParse: 202,
  /** 对齐原站 it.APlus(208) 埋点/编排枚举 */
  APlus: 208,
  /** SOURCE: upstream set-generate 子任务 type=220 */
  APlusImage: 220,
  EcomRecolor: 210,
  EcomBgSwap: 211,
  EcomMain: 212,
  EcomModelFit: 213,
  EcomMarketingPoster: 214,
  Matting: 215,
  Optimize: 216,
  SuperResolution: 217,
};

const IMAGE_TOOL_TYPE_BY_SLUG = {
  'ecom/recolor': ElementTaskType.EcomRecolor,
  'ecom/bgswap': ElementTaskType.EcomBgSwap,
  'ecom/main': ElementTaskType.EcomMain,
  'ecom/modelfit': ElementTaskType.EcomModelFit,
  'ecom/marketingposter': ElementTaskType.EcomMarketingPoster,
  matting: ElementTaskType.Matting,
  'visual-optimization': ElementTaskType.Optimize,
  'super-resolution': ElementTaskType.SuperResolution,
};

export function resolveImageToolTaskType(slug) {
  return IMAGE_TOOL_TYPE_BY_SLUG[slug] ?? ElementTaskType.Matting;
}

/** mock 成功结果 URL — 工具沿用源图，生成用 picsum / 示例视频 */
export function mockResultUrl(taskType, sourceUrl, taskId) {
  if (taskType === ElementTaskType.VideoGen) {
    return MOCK_VIDEO_URL;
  }
  if (taskType === ElementTaskType.TextGen) {
    return 'AI 生成文案示例：突出产品核心卖点与使用场景。';
  }
  if (
    taskType !== ElementTaskType.ImageGen &&
    taskType !== ElementTaskType.VideoGen &&
    taskType !== ElementTaskType.APlus &&
    taskType !== ElementTaskType.APlusImage &&
    sourceUrl
  ) {
    return sourceUrl;
  }
  return `https://picsum.photos/seed/${encodeURIComponent(taskId)}/1024/1024`;
}

/**
 * 创建 element 关联任务并写入 db.tasks（在已有 db 引用上操作，供 mutateDb 内复用）
 */
export function createElementTasksInDb(db, userId, { type, elementId, count = 1, meta = {} }) {
  const n = Math.max(1, Math.min(4, Number(count) || 1));
  if (!db.tasks) db.tasks = {};
  const store = db.tasks;
  const taskIds = [];
  const tasks = [];
  const sourceUrl = meta.sourceUrl ?? meta.url ?? '';
  const externalProvider = meta.externalProvider || undefined;

  for (let i = 0; i < n; i += 1) {
    const id = `task-${uuidv4().slice(0, 8)}`;
    const placeholderUrl = externalProvider ? '' : mockResultUrl(type, sourceUrl, id);
    store[id] = {
      id,
      userId,
      type,
      status: TaskStatus.InQueue,
      elementId: String(elementId),
      ...(externalProvider ? { externalProvider } : {}),
      meta: {
        ...meta,
        index: i,
        sourceUrl,
        width: meta.width ?? 1024,
        height: meta.height ?? 1024,
        url: placeholderUrl,
      },
      pollCount: 0,
      createdAt: new Date().toISOString(),
    };
    taskIds.push(id);
    tasks.push({
      id,
      type,
      status: TaskStatus.InQueue,
      elementId: String(elementId),
    });
  }

  return { taskIds, tasks };
}

/**
 * 创建 element 关联任务并写入 db.tasks
 * @returns {{ taskIds: string[], tasks: Array<{ id: string, type: number, status: number }> }}
 */
export function createElementTasks(userId, { type, elementId, count = 1, meta = {} }) {
  return mutateDb((db) => createElementTasksInDb(db, userId, { type, elementId, count, meta }));
}

/**
 * POST /canvas/elements/image/ecom/recolor/batch — 对齐原站 Xt.batchEcomRecolor({ items })
 * @param {Array<{ elementId: string, images?: string[], targetColor?: string, name?: string, outputRatio?: string, text?: string }>} items
 */
export function createBatchEcomRecolorTasks(userId, items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    return { taskIds: [], tasks: [] };
  }

  return mutateDb((db) => {
    if (!db.tasks) db.tasks = {};
    const store = db.tasks;
    const taskIds = [];
    const tasks = [];

    for (const item of list) {
      const elementId = String(item?.elementId ?? '').trim();
      if (!elementId) continue;

      const sourceUrl =
        (Array.isArray(item?.images) ? item.images[0] : undefined) ??
        item?.url ??
        '';
      const id = `task-${uuidv4().slice(0, 8)}`;
      const type = ElementTaskType.EcomRecolor;

      store[id] = {
        id,
        userId,
        type,
        status: TaskStatus.InQueue,
        elementId,
        meta: {
          sourceUrl,
          targetColor: item?.targetColor,
          name: item?.name,
          outputRatio: item?.outputRatio,
          text: item?.text,
          width: 1024,
          height: 1024,
          url: mockResultUrl(type, sourceUrl, id),
        },
        pollCount: 0,
        createdAt: new Date().toISOString(),
      };
      taskIds.push(id);
      tasks.push({ id, type, status: TaskStatus.InQueue });
    }

    return { taskIds, tasks };
  });
}
