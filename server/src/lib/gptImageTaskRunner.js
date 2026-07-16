/**
 * [INPUT]: 依赖 db.mutateDbAndFlush、task.js TaskStatus、
 *          gptImage.generateGptImage/generateGptImageFromRefs/editGptImage/persistGeneratedImage、
 *          geminiImage.generateGeminiImageFromRefs
 * [OUTPUT]: 对外提供 scheduleGptImageTask、scheduleImageGenTask、
 *           shouldUseOpenAiImageGen、shouldUseGeminiImageGen
 * [POS]: server 图片任务异步执行器；Success 后 persist + 索引画布历史 folder（_j）；
 *        openai(gpt-image-*) 与 gemini(nano-banana*) 共用串行队列；无 HTTP res.end，故用 mutateDbAndFlush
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
import {
  formatGeminiImageError,
  generateGeminiImageFromRefs,
  isGeminiConfigured,
  isGeminiImageModel,
} from './geminiImage.js';

const inFlight = new Set();
const waitQueue = [];
let activeCount = 0;
/** edits / 多模态出图较慢且易撞 rate limit，串行更稳 */
const MAX_CONCURRENT = 1;

export function shouldUseOpenAiImageGen(model) {
  return isOpenAiConfigured() && isOpenAiImageModel(model);
}

export function shouldUseGeminiImageGen(model) {
  return isGeminiConfigured() && isGeminiImageModel(model);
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

function resolveProvider(task) {
  const fromMeta = String(task?.externalProvider || task?.meta?.externalProvider || '').trim();
  if (fromMeta === 'gemini' || fromMeta === 'openai') return fromMeta;
  const model = task?.meta?.model ?? '';
  if (shouldUseGeminiImageGen(model)) return 'gemini';
  if (shouldUseOpenAiImageGen(model)) return 'openai';
  return '';
}

/**
 * 异步执行单任务；轮询侧见 task.externalProvider 时不伪造 Success
 * 兼容旧名 scheduleGptImageTask（节点 gpt-image + 套图 gemini 共用入口）
 */
export function scheduleGptImageTask(taskId) {
  return scheduleImageGenTask(taskId);
}

export function scheduleImageGenTask(taskId) {
  const id = String(taskId);
  if (!id || inFlight.has(id)) return;
  inFlight.add(id);

  waitQueue.push(async () => {
    let provider = 'openai';
    try {
      const snap = await mutateDbAndFlush((db) => {
        const task = db.tasks?.[id];
        if (!task) return null;
        return { provider: resolveProvider(task) || 'openai' };
      });
      provider = snap?.provider || 'openai';
      if (provider === 'gemini') {
        await runGeminiImageTask(id);
      } else {
        await runGptImageTask(id);
      }
    } catch (err) {
      const message =
        provider === 'gemini' ? formatGeminiImageError(err) : formatOpenAiImageError(err);
      console.error(`[${provider}-image] task ${id} failed:`, message);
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

async function runGeminiImageTask(taskId) {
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
    task.externalProvider = 'gemini';
    if (!task.meta) task.meta = {};
    task.meta.externalProvider = 'gemini';
    return {
      userId: task.userId,
      elementId: task.elementId,
      canvasId: task.meta?.canvasId ?? '',
      prompt: task.meta.prompt ?? '',
      model: task.meta.model ?? '',
      params: task.meta.params ?? {},
      imageUrls: collectReferenceUrls(task.meta),
    };
  });

  if (!snapshot) return;

  const result = await generateGeminiImageFromRefs({
    prompt: snapshot.prompt,
    model: snapshot.model,
    params: snapshot.params,
    imageUrls: snapshot.imageUrls,
  });

  const url = await persistGeneratedImage({
    userId: snapshot.userId,
    taskId,
    buffer: result.buffer,
    mime: result.mime,
  });

  console.info(
    `[gemini-image] task ${taskId} ok model=${result.model ?? snapshot.model} usage=${JSON.stringify(result.usage ?? null)}`,
  );

  await patchTask(taskId, (task, db) => {
    if (task.status === TaskStatus.Cancelled) return null;
    if (!task.meta) task.meta = {};
    task.meta.url = url;
    task.meta.width = result.width;
    task.meta.height = result.height;
    if (result.usage) task.meta.usage = result.usage;
    if (result.model) task.meta.resolvedModel = result.model;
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
        ...(result.model ? { model: result.model } : {}),
      },
    };
  });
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
