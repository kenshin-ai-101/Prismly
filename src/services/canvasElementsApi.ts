/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 canvasElementsApi（/canvas/elements/image/*）
 * [POS]: services 画布 AI 能力 API，经本地 server mock 对齐原站 Tre/Xt
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';

export interface CanvasTaskResult {
  success: boolean;
  taskId?: string;
  message: string;
  endpoint?: string;
  body?: Record<string, unknown>;
}

async function submit(path: string, body: Record<string, unknown>) {
  const res = await apiRequest<CanvasTaskResult>(path, {
    method: 'POST',
    jsonBody: body,
  });
  return { ...res.data, endpoint: path, body };
}

export const canvasElementsApi = {
  ecomRecolor: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/recolor', body),
  ecomBgSwap: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/bgswap', body),
  ecomMain: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/main', body),
  ecomModelFit: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/modelfit', body),
  ecomMarketingPoster: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/marketingposter', body),
  matting: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/matting', body),
  optimize: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/visual-optimization', body),
  superResolution: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/super-resolution', body),
  generateImage: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/generate', body),
  generateVideo: (body: Record<string, unknown>) =>
    submit('/canvas/elements/video/generate', body),
};

/** @deprecated 使用 canvasElementsApi */
export const mockCanvasElementsApi = canvasElementsApi;
