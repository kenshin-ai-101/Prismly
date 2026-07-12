/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 modelApi.listModels
 * [POS]: services 层模型列表 API，对齐原站 /model
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';
import type { CanvasModelRecord } from '@/types/canvasModels';

export const modelApi = {
  listModels: async () => {
    const res = await apiRequest<CanvasModelRecord[]>('/model');
    return res.data ?? [];
  },
};
