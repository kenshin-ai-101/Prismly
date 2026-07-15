/**
 * [INPUT]: 依赖 canvasModels 类型
 * [OUTPUT]: 对外提供 filterModelsByMedia、pickDefaultModelName、rememberCanvasModel、buildDefaultParams、listEditableParams、formatParamSummary
 * [POS]: 模型 paramsJson → 面板可选参数与摘要文案；按 supportedTypes 过滤 LLM 生成模型
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasModelRecord, ModelParamConfig } from '@/types/canvasModels';
import {
  MODEL_TYPE_IMAGE,
  MODEL_TYPE_TEXT,
  MODEL_TYPE_VIDEO,
  MODEL_TYPE_VIDEO_REF,
} from '@/types/canvasModels';

export type MediaKind = 'image' | 'video' | 'text';

const PARAM_KEYS = ['aspectRatio', 'imageSize', 'quality', 'resolution', 'duration', 'audioGeneration'] as const;

/** SOURCE: Mr — TEXT_TO_TEXT=1 / TEXT_TO_VIDEO=3 / IMAGE_TO_VIDEO=4 / TEXT_TO_IMAGE=5 */
const MEDIA_SUPPORTED_TYPES: Record<MediaKind, number[]> = {
  text: [MODEL_TYPE_TEXT],
  image: [MODEL_TYPE_IMAGE],
  video: [MODEL_TYPE_VIDEO, MODEL_TYPE_VIDEO_REF],
};

/** 无本地记忆时的首选模型（对齐原站常见落点） */
const PREFERRED_MODELS: Record<MediaKind, string[]> = {
  text: ['gemini-3-flash-preview'],
  image: ['gpt-image-2', 'nano-banana 2', 'doubao-seedream-5-lite'],
  video: ['doubao-seedance-2-0', 'sora-2', 'kling-3.0'],
};

export function filterModelsByMedia(models: CanvasModelRecord[], media: MediaKind) {
  const types = MEDIA_SUPPORTED_TYPES[media];
  return models.filter(
    (m) =>
      m.category === 'llm' &&
      Array.isArray(m.supportedTypes) &&
      m.supportedTypes.some((t) => types.includes(t)),
  );
}

/** 读取原站同款 localStorage `canvas_model_${media}`，再回退首选列表 / 首项 */
export function pickDefaultModelName(
  models: CanvasModelRecord[],
  media: MediaKind,
  current?: string,
): string {
  if (current && models.some((m) => m.modelName === current)) return current;
  try {
    const raw = localStorage.getItem(`canvas_model_${media}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { model?: string };
      if (parsed?.model && models.some((m) => m.modelName === parsed.model)) {
        return parsed.model;
      }
    }
  } catch {
    /* ignore */
  }
  for (const name of PREFERRED_MODELS[media]) {
    if (models.some((m) => m.modelName === name)) return name;
  }
  return models[0]?.modelName ?? '';
}

export function rememberCanvasModel(media: MediaKind, modelName: string) {
  try {
    localStorage.setItem(`canvas_model_${media}`, JSON.stringify({ model: modelName }));
  } catch {
    /* ignore */
  }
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
