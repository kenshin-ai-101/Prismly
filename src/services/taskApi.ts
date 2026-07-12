/**
 * [INPUT]: 依赖 httpClient、task 类型
 * [OUTPUT]: 对外提供 taskApi.checkBatch、pollUntilSettled
 * [POS]: services 层任务轮询，对齐原站 M2 POST /task/batch 5s 间隔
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

  async pollUntilSettled(
    ids: string[],
    onTick?: (tasks: CanvasTask[]) => void,
  ): Promise<CanvasTask[]> {
    if (!ids.length) return [];

    for (let i = 0; i < MAX_POLLS; i += 1) {
      const tasks = await this.checkBatch(ids);
      onTick?.(tasks);

      const allDone = tasks.every(
        (t) => t.status === TaskStatus.Success || t.status === TaskStatus.Failed,
      );
      if (allDone) return tasks;

      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }

    return this.checkBatch(ids);
  },
};
