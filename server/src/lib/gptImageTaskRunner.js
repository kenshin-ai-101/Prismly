/**
 * [INPUT]: 依赖 db.mutateDbAndFlush、task.js TaskStatus、gptImage.generateGptImage/generateGptImageFromRefs/editGptImage/persistGeneratedImage
 * [OUTPUT]: 对外提供 scheduleGptImageTask、shouldUseOpenAiImageGen
 * [POS]: server 图片任务异步执行器；Success 后 persist + 索引画布历史 folder（_j）；
 *        无 HTTP res.end，故用 mutateDbAndFlush 强制写穿 assets/folders
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { mutateDbAndFlush } from './db.js';
import { TaskStatus } from '../routes/task.js';
import { indexGeneratedImageToCanvasHistory } from './assetStore.js';
import {
  editGptImage,
  formatOpenAiImageError,
  generateGptImage,
  generateGptImageFromRefs,
  isOpenAiConfigured,
  isOpenAiImageModel,
  persistGeneratedImage,
} from './gptImage.js';

const inFlight = new Set();
const waitQueue = [];
let activeCount = 0;
/** edits 较慢且易撞 rate limit，串行更稳 */
const MAX_CONCURRENT = 1;

export function shouldUseOpenAiImageGen(model) {
  return isOpenAiConfigured() && isOpenAiImageModel(model);
}

async function patchTask(taskId, patch) {
  await mutateDbAndFlush((db) => {
    if (!db.tasks?.[taskId]) return;
    const task = db.tasks[taskId];
    if (task.status === TaskStatus.Cancelled) return;
    Object.assign(task, patch(task, db) || {});
  });
}

function pumpQueue() {
  while (activeCount < MAX_CONCURRENT && waitQueue.length) {
    const job = waitQueue.shift();
    if (!job) break;
    activeCount += 1;
    Promise.resolve()
      .then(job)
      .finally(() => {
        activeCount -= 1;
        pumpQueue();
      });
  }
}

/**
 * 异步执行单任务；轮询侧见 task.externalProvider 时不伪造 Success
 */
export function scheduleGptImageTask(taskId) {
  const id = String(taskId);
  if (!id || inFlight.has(id)) return;
  inFlight.add(id);

  waitQueue.push(async () => {
    try {
      await runGptImageTask(id);
    } catch (err) {
      const message = formatOpenAiImageError(err);
      console.error(`[gpt-image] task ${id} failed:`, message);
      await patchTask(id, (task) => {
        if (task.status === TaskStatus.Cancelled) return null;
        return {
          status: TaskStatus.Failed,
          completedAt: new Date().toISOString(),
          error: message,
          result: { error: message },
        };
      });
    } finally {
      inFlight.delete(id);
    }
  });
  pumpQueue();
}

function collectReferenceUrls(meta = {}) {
  const list = [];
  if (Array.isArray(meta.productImages)) list.push(...meta.productImages);
  if (Array.isArray(meta.images)) list.push(...meta.images);
  if (meta.sourceUrl) list.push(meta.sourceUrl);
  return [...new Set(list.map((u) => String(u ?? '').trim()).filter(Boolean))];
}

async function runGptImageTask(taskId) {
  const snapshot = await mutateDbAndFlush((db) => {
    const task = db.tasks?.[taskId];
    if (!task) return null;
    if (
      task.status === TaskStatus.Cancelled ||
      task.status === TaskStatus.Success ||
      task.status === TaskStatus.Failed
    ) {
      return null;
    }
    task.status = TaskStatus.Processing;
    task.externalProvider = 'openai';
    if (!task.meta) task.meta = {};
    task.meta.externalProvider = 'openai';
    const refs = collectReferenceUrls(task.meta);
    let mode = 'generate';
    if (task.meta.mode === 'generate_from_ref') mode = 'generate_from_ref';
    else if (task.meta.mode === 'edit' || refs.length) mode = 'edit';
    return {
      userId: task.userId,
      elementId: task.elementId,
      canvasId: task.meta?.canvasId ?? '',
      prompt: task.meta.prompt ?? '',
      model: task.meta.model ?? '',
      params: task.meta.params ?? {},
      imageUrls: refs,
      mode,
    };
  });

  if (!snapshot) return;

  let result;
  if (snapshot.mode === 'generate_from_ref') {
    result = await generateGptImageFromRefs({
      prompt: snapshot.prompt,
      model: snapshot.model,
      params: snapshot.params,
      imageUrls: snapshot.imageUrls,
    });
  } else if (snapshot.mode === 'edit') {
    result = await editGptImage({
      prompt: snapshot.prompt,
      model: snapshot.model,
      params: snapshot.params,
      imageUrls: snapshot.imageUrls,
    });
  } else {
    result = await generateGptImage({
      prompt: snapshot.prompt,
      model: snapshot.model,
      params: snapshot.params,
    });
  }

  const url = await persistGeneratedImage({
    userId: snapshot.userId,
    taskId,
    buffer: result.buffer,
    mime: result.mime,
  });

  if (result.usage || result.estUSD != null) {
    console.info(
      `[gpt-image] task ${taskId} ok mode=${snapshot.mode} estUSD=${result.estUSD ?? '?'} usage=${JSON.stringify(result.usage ?? null)}`,
    );
  }

  await patchTask(taskId, (task, db) => {
    if (task.status === TaskStatus.Cancelled) return null;
    if (!task.meta) task.meta = {};
    task.meta.url = url;
    task.meta.width = result.width;
    task.meta.height = result.height;
    if (result.usage) task.meta.usage = result.usage;
    if (result.estUSD != null) task.meta.estUSD = result.estUSD;
    // 套图/生成结果同步进画布历史 folder，供 _j 列出
    indexGeneratedImageToCanvasHistory(db, snapshot.userId, {
      canvasId: snapshot.canvasId || task.meta.canvasId,
      elementId: snapshot.elementId || task.elementId,
      url,
      fileName: `generated-${taskId}.png`,
      mimeType: result.mime || 'image/png',
      fileSize: result.buffer?.length ?? 0,
      tag: 'product',
    });
    return {
      status: TaskStatus.Success,
      completedAt: new Date().toISOString(),
      result: {
        url,
        width: result.width,
        height: result.height,
        ...(result.usage ? { usage: result.usage } : {}),
        ...(result.estUSD != null ? { estUSD: result.estUSD } : {}),
      },
    };
  });
}
