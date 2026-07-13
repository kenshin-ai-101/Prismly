/**
 * [INPUT]: 依赖 canvasTools 类型与 TOOL_CREDIT_COST 常量
 * [OUTPUT]: 对外提供 getToolSubmitCost、getDirectToolCost
 * [POS]: 画布 AI 工具积分计费汇总，供扣费链路统一引用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { HD_RESOLUTION_OPTIONS, TOOL_CREDIT_COST } from '@/constants/canvasTools';
import type { HdUpscalePayload, ImageToolKey, ImageToolSubmitPayload } from '@/types/canvasTools';

export function getDirectToolCost(tool: 'matting' | 'optimize'): number {
  return TOOL_CREDIT_COST[tool] ?? 0;
}

export function getToolSubmitCost(payload: ImageToolSubmitPayload): number {
  if (payload.tool === 'hdUpscale') {
    const resolution = (payload.data as HdUpscalePayload).resolution;
    return HD_RESOLUTION_OPTIONS.find((o) => o.value === resolution)?.cost ?? TOOL_CREDIT_COST.hdUpscale ?? 0;
  }
  return TOOL_CREDIT_COST[payload.tool as ImageToolKey] ?? 0;
}

export function getToolConsumeLabel(payload: ImageToolSubmitPayload): string {
  const map: Partial<Record<ImageToolSubmitPayload['tool'], string>> = {
    productColor: 'AI 产品换色',
    backgroundReplace: 'AI 背景替换',
    ecomMainImage: 'AI 电商主图',
    modelFit: 'AI 模特试穿',
    marketingPoster: 'AI 营销海报',
    hdUpscale: '高清放大',
  };
  return map[payload.tool] ?? '图片生成';
}
