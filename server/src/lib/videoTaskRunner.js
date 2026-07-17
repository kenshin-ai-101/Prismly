/**
 * [INPUT]: 依赖 db.mutateDbAndFlush、task.js TaskStatus、providerRegistry.MOCK_VIDEO_*、
 *          sessionImFinalize.finalizeAgentImTaskInDb、elementTasks.ElementTaskType
 * [OUTPUT]: 对外提供 scheduleVideoGenTask
 * [POS]: server 视频任务异步执行器；当前仅 mock-video 契约壳（短延迟后 flower.webm）；
 *        真厂商接入时在此按 externalProvider 分支，禁回 poll 伪造 Success
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { mutateDbAndFlush } from './db.js';
import { TaskStatus } from '../routes/task.js';
import { finalizeAgentImTaskInDb } from './sessionImFinalize.js';
import { MOCK_VIDEO_PROVIDER, MOCK_VIDEO_URL } from './providerRegistry.js';

const inFlight = new Set();
const waitQueue = [];
let activeCount = 0;
const MAX_CONCURRENT = 2;
/** 模拟上游排队，让首轮 poll 仍见 Processing */
const MOCK_LATENCY_MS = 900;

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

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * 异步执行视频任务；轮询侧见 externalProvider 时不伪造 Success
 */
export function scheduleVideoGenTask(taskId) {
  const id = String(taskId);
  if (!id || inFlight.has(id)) return;
  inFlight.add(id);

  waitQueue.push(async () => {
    try {
      const snap = await mutateDbAndFlush((db) => {
        const task = db.tasks?.[id];
        if (!task) return null;
        if (
          task.status === TaskStatus.Cancelled ||
          task.status === TaskStatus.Success ||
          task.status === TaskStatus.Failed
        ) {
          return null;
        }
        const provider =
          String(task.externalProvider || task.meta?.externalProvider || '').trim() ||
          MOCK_VIDEO_PROVIDER;
        task.status = TaskStatus.Processing;
        task.externalProvider = provider;
        if (!task.meta) task.meta = {};
        task.meta.externalProvider = provider;
        return {
          provider,
          model: task.meta?.model ?? '',
          prompt: task.meta?.prompt ?? '',
        };
      });

      if (!snap) return;

      // 真厂商占位：目前仅 mock-video
      if (snap.provider !== MOCK_VIDEO_PROVIDER) {
        throw new Error(`视频 Provider 未实现：${snap.provider}（model=${snap.model || '?'}）`);
      }

      await sleep(MOCK_LATENCY_MS);

      const url = MOCK_VIDEO_URL;
      await patchTask(id, (task, db) => {
        if (task.status === TaskStatus.Cancelled) return null;
        if (!task.meta) task.meta = {};
        task.meta.url = url;
        const next = {
          status: TaskStatus.Success,
          completedAt: new Date().toISOString(),
          result: { url, width: task.meta.width ?? 1024, height: task.meta.height ?? 1024 },
        };
        Object.assign(task, next);
        finalizeAgentImTaskInDb(db, task, {
          status: TaskStatus.Success,
          url,
          width: next.result.width,
          height: next.result.height,
        });
        return null;
      });
    } catch (err) {
      const message = err?.message || String(err);
      console.error(`[video] task ${id} failed:`, message);
      await patchTask(id, (task, db) => {
        if (task.status === TaskStatus.Cancelled) return null;
        Object.assign(task, {
          status: TaskStatus.Failed,
          completedAt: new Date().toISOString(),
          error: message,
          result: { error: message },
        });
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
