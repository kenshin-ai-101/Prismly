/**
 * [INPUT]: 依赖 canvasModels 类型
 * [OUTPUT]: 对外提供 filterModelsByMedia、buildDefaultParams、listEditableParams、formatParamSummary
 * [POS]: 模型 paramsJson → 面板可选参数与摘要文案
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasModelRecord, ModelParamConfig } from '@/types/canvasModels';

type MediaKind = 'image' | 'video';

const PARAM_KEYS = ['aspectRatio', 'imageSize', 'quality', 'resolution', 'duration', 'audioGeneration'] as const;

export function filterModelsByMedia(models: CanvasModelRecord[], media: MediaKind) {
  const types = media === 'image' ? [5] : [3, 4];
  return models.filter(
    (m) => m.category === 'llm' && m.supportedTypes.some((t) => types.includes(t)),
  );
}

export function buildDefaultParams(model: CanvasModelRecord | null): Record<string, string | number> {
  if (!model?.paramsJson) return {};
  const params: Record<string, string | number> = {};
  for (const key of PARAM_KEYS) {
    const cfg = model.paramsJson[key] as ModelParamConfig | undefined;
    if (cfg?.default !== undefined) params[key] = cfg.default;
  }
  if (model.paramsJson.defaultResolution && !params.resolution) {
    params.resolution = model.paramsJson.defaultResolution;
  }
  return params;
}

export function listEditableParams(model: CanvasModelRecord | null) {
  if (!model?.paramsJson) return [] as Array<{ key: string; config: ModelParamConfig }>;
  return PARAM_KEYS.flatMap((key) => {
    const config = model.paramsJson?.[key] as ModelParamConfig | undefined;
    if (!config?.options?.length && config?.type !== 'number') return [];
    return [{ key, config }];
  });
}

export function resolveParamLabel(config: ModelParamConfig, value: string | number | undefined) {
  if (value === undefined) return '';
  const hit = (config.options ?? []).find((o) => String(o.value) === String(value));
  return hit ? String(hit.label) : String(value);
}

export function formatParamSummary(
  model: CanvasModelRecord | null,
  params: Record<string, string | number>,
  media: MediaKind,
  count: number,
) {
  const parts: string[] = [];
  for (const { key, config } of listEditableParams(model)) {
    const val = params[key];
    if (val === undefined) continue;
    parts.push(resolveParamLabel(config, val));
  }
  if (media === 'image') parts.push(`${count}张`);
  return parts.filter(Boolean).join(' · ');
}
