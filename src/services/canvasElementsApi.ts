/**
 * [INPUT]: 依赖 httpClient、CanvasTaskSubmitResult
 * [OUTPUT]: 对外提供 canvasElementsApi（/canvas/elements/image/*、batchEcomRecolor、generate → taskIds[]）
 * [POS]: services 画布 AI 能力 API，对齐原站 Tre/Xt 提交响应
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';
import type { CanvasTaskSubmitResult } from '@/types/task';

async function submit(path: string, body: Record<string, unknown>): Promise<CanvasTaskSubmitResult> {
  const res = await apiRequest<CanvasTaskSubmitResult>(path, {
    method: 'POST',
    jsonBody: body,
  });
  return {
    taskIds: res.data?.taskIds ?? [],
    tasks: res.data?.tasks,
  };
}

export interface BatchEcomRecolorItem {
  elementId: string;
  images: string[];
  targetColor?: string;
  name?: string;
  outputRatio?: string;
  text?: string;
}

export const canvasElementsApi = {
  ecomRecolor: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/ecom/recolor', body),
  batchEcomRecolor: (items: BatchEcomRecolorItem[]) =>
    submit('/canvas/elements/image/ecom/recolor/batch', { items }),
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
  generateText: (body: Record<string, unknown>) =>
    submit('/canvas/elements/text/generate', body),
  /** SOURCE: 返回 { elements }（image.tasks 内含 type=220），非顶层 taskIds */
  generateAPlus: async (body: Record<string, unknown>) => {
    const res = await apiRequest<{ elements?: unknown[] }>(
      '/canvas/elements/image/ecom/set-generate',
      { method: 'POST', jsonBody: body },
    );
    return res.data ?? { elements: [] };
  },
  reGenerateAPlus: (body: Record<string, unknown>) =>
    submit('/canvas/elements/image/amazon-plus', body),
  /** SOURCE: body={productTitle,images} → data={coreSellingPoints} */
  generateAPlusParams: async (body: { productTitle: string; images: string[] }) => {
    const res = await apiRequest<{ coreSellingPoints?: string; sellingPoints?: string } | string>(
      '/canvas/elements/image/amazon-plus/params',
      { method: 'POST', jsonBody: body },
    );
    return res.data;
  },
};

/** @deprecated 使用 canvasElementsApi */
export const mockCanvasElementsApi = canvasElementsApi;
