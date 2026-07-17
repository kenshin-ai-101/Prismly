/**
 * [INPUT]: 依赖 db.mutateDbAndFlush、task.js TaskStatus、providerRegistry、
 *          gptImage.generateGptImage/generateGptImageFromRefs/editGptImage/persistGeneratedImage、
 *          geminiImage.generateGeminiImageFromRefs、sessionImFinalize
 * [OUTPUT]: 对外提供 scheduleImageGenTask、scheduleGptImageTask（deprecated 别名）、
 *           shouldUseOpenAiImageGen、shouldUseGeminiImageGen（re-export registry）
 * [POS]: server 图像任务唯一异步执行器（原 gptImageTaskRunner）；provider 只读 registry；
 *        Success/Failed 经 sessionImFinalize 回写 type300
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { mutateDbAndFlush } from './db.js';
import { TaskStatus } from '../routes/task.js';
import { indexGeneratedImageToCanvasHistory } from './assetStore.js';
import { finalizeAgentImTaskInDb } from './sessionImFinalize.js';
import {
  editGptImage,
  formatOpenAiImageError,
  generateGptImage,
  generateGptImageFromRefs,
  persistGeneratedImage,
} from './gptImage.js';
import {
  formatGeminiImageError,
  generateGeminiImageFromRefs,
} from './geminiImage.js';
import {
  resolveImageProvider,
  shouldUseGeminiImageGen,
  shouldUseOpenAiImageGen,
} from './providerRegistry.js';

export { shouldUseGeminiImageGen, shouldUseOpenAiImageGen };

const inFlight = new Set();
const waitQueue = [];
let activeCount = 0;
/** edits / 多模态出图较慢且易撞 rate limit，串行更稳 */
const MAX_CONCURRENT = 1;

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
  return resolveImageProvider(task?.meta?.model ?? '').provider;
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
    let provider = '';
    try {
      const snap = await mutateDbAndFlush((db) => {
        const task = db.tasks?.[id];
        if (!task) return null;
        return { provider: resolveProvider(task), model: task?.meta?.model ?? '' };
      });
      provider = snap?.provider || '';
      if (!provider) {
        throw new Error(
          `无可用图像 Provider（model=${snap?.model || '?'}；需配置 GEMINI_API_KEY 或 OPENAI_API_KEY）`,
        );
      }
      if (provider === 'gemini') {
        await runGeminiImageTask(id);
      } else {
        await runGptImageTask(id);
      }
    } catch (err) {
      const message =
        provider === 'gemini'
          ? formatGeminiImageError(err)
          : provider === 'openai'
            ? formatOpenAiImageError(err)
            : err?.message || String(err);
      console.error(`[${provider || 'image'}-image] task ${id} failed:`, message);
      await patchTask(id, (task, db) => {
        if (task.status === TaskStatus.Cancelled) return null;
        const next = {
          status: TaskStatus.Failed,
          completedAt: new Date().toISOString(),
          error: message,
          result: { error: message },
        };
        Object.assign(task, next);
        finalizeAgentImTaskInDb(db, task, {
          status: TaskStatus.Failed,
          error: message,
        });
        return null;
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
      preamble: task.meta.preamble,
      instructionProfile: task.meta.instructionProfile,
    };
  });

  if (!snapshot) return;

  const result = await generateGeminiImageFromRefs({
    prompt: snapshot.prompt,
    model: snapshot.model,
    params: snapshot.params,
    imageUrls: snapshot.imageUrls,
    preamble:
      snapshot.preamble !== undefined
        ? snapshot.preamble
        : snapshot.instructionProfile === 'image-tool'
          ? ''
          : undefined,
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
    const next = {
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
    Object.assign(task, next);
    finalizeAgentImTaskInDb(db, task, {
      status: TaskStatus.Success,
      url,
      width: result.width,
      height: result.height,
    });
    return null;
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
      preamble: task.meta.preamble,
      instructionProfile: task.meta.instructionProfile,
    };
  });

  if (!snapshot) return;

  const preamble =
    snapshot.preamble !== undefined
      ? snapshot.preamble
      : snapshot.instructionProfile === 'image-tool'
        ? ''
        : undefined;

  let result;
  if (snapshot.mode === 'generate_from_ref') {
    result = await generateGptImageFromRefs({
      prompt: snapshot.prompt,
      model: snapshot.model,
      params: snapshot.params,
      imageUrls: snapshot.imageUrls,
      preamble,
    });
  } else if (snapshot.mode === 'edit') {
    result = await editGptImage({
      prompt: snapshot.prompt,
      model: snapshot.model,
      params: snapshot.params,
      imageUrls: snapshot.imageUrls,
      preamble,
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
    const next = {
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
    Object.assign(task, next);
    finalizeAgentImTaskInDb(db, task, {
      status: TaskStatus.Success,
      url,
      width: result.width,
      height: result.height,
    });
    return null;
  });
}
