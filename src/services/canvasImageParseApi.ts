/**
 * [INPUT]: 依赖 httpClient、task 类型
 * [OUTPUT]: 对外提供 canvasImageParseApi.parseImage
 * [POS]: services 层图片解析，对齐原站 Xt POST /canvas/elements/image/parse
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';
import type { ImageParseResponse } from '@/types/task';

export const canvasImageParseApi = {
  async parseImage(elementId: string, url: string) {
    const res = await apiRequest<ImageParseResponse>('/canvas/elements/image/parse', {
      method: 'POST',
      jsonBody: { elementId, url },
    });
    return res.data;
  },
};
