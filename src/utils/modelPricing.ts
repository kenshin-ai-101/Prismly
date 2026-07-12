/**
 * [INPUT]: 依赖 canvasModels 类型
 * [OUTPUT]: 对外提供 calculateModelCost
 * [POS]: 模型积分计费，对齐原站 tier/fixed/per_second 简化版
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasModelRecord } from '@/types/canvasModels';

function tierLookup(
  tiers: Record<string, Record<string, number>> | undefined,
  dimensions: string[],
  params: Record<string, string | number>,
) {
  if (!tiers) return 0;
  if (dimensions.includes('quality') && dimensions.includes('imageSize')) {
    const quality = String(params.quality ?? 'medium');
    const size = String(params.imageSize ?? params.resolution ?? '1K');
    const key = `${quality}_${size}`;
    if (tiers.quality?.[key] != null) return tiers.quality[key];
  }
  const resolution = String(params.imageSize ?? params.resolution ?? '');
  if (resolution && tiers.resolution?.[resolution] != null) return tiers.resolution[resolution];
  if (resolution && tiers.resolution?.[resolution.toUpperCase()] != null) {
    return tiers.resolution[resolution.toUpperCase()];
  }
  return 0;
}

export function calculateModelCost(
  model: CanvasModelRecord | null,
  params: Record<string, string | number>,
  count = 1,
  feeRate = 0,
) {
  if (!model?.paramsJson) return 0;
  const pj = model.paramsJson;
  let unit = 0;

  if (pj.pricing_mode === 'fixed') {
    unit = pj.base_cost ?? 0;
  } else if (pj.pricing_mode === 'tier') {
    unit = tierLookup(pj.cost_tiers, pj.pricing_dimensions ?? ['resolution'], params);
  } else if (pj.pricing_mode === 'per_second' || pj.pricing_mode === 'per_second_rates') {
    const duration = Number(params.duration ?? pj.duration?.default ?? 5);
    const resolution = String(params.resolution ?? pj.defaultResolution ?? '720p');
    const rates = pj.per_second_rates;
    const audio = params.audioGeneration === 'Enabled' ? 'audio' : 'no_audio';
    const bucket = rates?.[audio] ?? rates?.no_audio ?? rates?.no_ref_no_audio;
    const rate = bucket?.[resolution] ?? bucket?.[resolution.toLowerCase()] ?? model.costPerSecond ?? 0;
    unit = Math.ceil(duration * rate);
  }

  return Math.ceil(unit * count * (1 + feeRate));
}
