/**
 * [INPUT]: 依赖 task 类型 TaskStatus、CanvasTask、ElementTaskRef
 * [OUTPUT]: 对外提供 element.tasks 构建/合并、ElementTaskType 常量
 * [POS]: 生成闭环任务写回纯函数层，对齐原站 Iu/py；无 flow 编解码依赖
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasTask, ElementTaskRef } from '@/types/task';
import { TaskStatus } from '@/types/task';

/** 原站 it 任务类型（与 server task.js 一致） */
export const ElementTaskType = {
  ImageGen: 100,
  VideoGen: 101,
  TextGen: 103,
  ImageParse: 202,
  APlus: 208,
  /** SOURCE: upstream set-generate 子任务 type */
  APlusImage: 220,
  EcomRecolor: 210,
  EcomBgSwap: 211,
  EcomMain: 212,
  EcomModelFit: 213,
  EcomMarketingPoster: 214,
  Matting: 215,
  Optimize: 216,
  SuperResolution: 217,
} as const;

export interface TaskSubmitPayload {
  taskIds?: string[];
  tasks?: ElementTaskRef[];
}

/** 从 submit 响应或 taskIds 构建 InQueue 任务列表 */
export function buildTasksInQueue(
  submit: TaskSubmitPayload,
  fallbackType?: number,
): ElementTaskRef[] {
  if (submit.tasks?.length) {
    return submit.tasks.map((t) => ({
      id: t.id,
      type: t.type,
      status: t.status ?? TaskStatus.InQueue,
    }));
  }
  const type = fallbackType ?? ElementTaskType.ImageGen;
  return (submit.taskIds ?? []).map((id) => ({
    id,
    type,
    status: TaskStatus.InQueue,
  }));
}

/** SOURCE: py — 将 M2 轮询结果合并回 element.tasks */
export function mergeTasksFromPoll(
  current: ElementTaskRef[],
  polled: CanvasTask[],
): ElementTaskRef[] {
  if (!current.length) {
    return polled.map((t) => ({
      id: t.id,
      type: t.type ?? ElementTaskType.ImageGen,
      status: t.status,
    }));
  }
  const byId = new Map(polled.map((t) => [t.id, t]));
  return current.map((ref) => {
    const live = ref.id ? byId.get(ref.id) : undefined;
    if (!live) return ref;
    return {
      ...ref,
      type: live.type ?? ref.type,
      status: live.status,
    };
  });
}

export function markTasksFailed(tasks: ElementTaskRef[]): ElementTaskRef[] {
  return tasks.map((t) => ({ ...t, status: TaskStatus.Failed }));
}

export function hasActiveElementTasks(tasks?: ElementTaskRef[]): boolean {
  return (
    tasks?.some(
      (t) =>
        t.status === TaskStatus.InQueue ||
        t.status === TaskStatus.Processing,
    ) ?? false
  );
}
