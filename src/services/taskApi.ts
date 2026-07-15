/**
 * [INPUT]: 依赖 httpClient、task 类型
 * [OUTPUT]: 对外提供 taskApi.checkBatch、cancel、getTask、pollUntilSettled（可调 interval/maxPolls）
 * [POS]: services 层任务轮询，对齐原站 M2；套图 edits 走更长轮询窗口
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';
import { TaskStatus, type CanvasTask } from '@/types/task';

const POLL_INTERVAL_MS = 1500;
const MAX_POLLS = 20;

export const taskApi = {
  async checkBatch(ids: string[]): Promise<CanvasTask[]> {
    const res = await apiRequest<CanvasTask[]>('/task/batch', {
      method: 'POST',
      jsonBody: { ids },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async cancel(ids: string[]): Promise<CanvasTask[]> {
    if (!ids.length) return [];
    const res = await apiRequest<CanvasTask[]>('/task/cancel', {
      method: 'POST',
      jsonBody: { ids },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getTask(id: string): Promise<CanvasTask | null> {
    const res = await apiRequest<CanvasTask>(`/task/${encodeURIComponent(id)}`);
    return res.data ?? null;
  },

  async pollUntilSettled(
    ids: string[],
    onTick?: (tasks: CanvasTask[]) => void,
    signal?: AbortSignal,
    options?: { intervalMs?: number; maxPolls?: number },
  ): Promise<CanvasTask[]> {
    if (!ids.length) return [];

    const intervalMs = options?.intervalMs ?? POLL_INTERVAL_MS;
    const maxPolls = options?.maxPolls ?? MAX_POLLS;

    for (let i = 0; i < maxPolls; i += 1) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const tasks = await this.checkBatch(ids);
      onTick?.(tasks);

      const allDone = tasks.every(
        (t) =>
          t.status === TaskStatus.Success ||
          t.status === TaskStatus.Failed ||
          t.status === TaskStatus.Cancelled,
      );
      if (allDone) return tasks;

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, intervalMs);
        if (signal) {
          const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          };
          if (signal.aborted) {
            onAbort();
            return;
          }
          signal.addEventListener('abort', onAbort, { once: true });
        }
      });
    }

    return this.checkBatch(ids);
  },
};
