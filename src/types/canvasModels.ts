/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 CanvasModelRecord、ModelParamConfig、NodeGenerateSettings
 * [POS]: 画布生成模型与节点生成参数的契约，对齐 /api/model paramsJson
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export interface ModelParamOption {
  label: string;
  value: string | number;
  level?: number;
}

export interface ModelParamConfig {
  label?: string;
  type?: 'select' | 'number';
  default?: string | number;
  options?: ModelParamOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface ModelParamsJson {
  pricing_mode?: 'fixed' | 'tier' | 'per_second' | 'per_second_rates';
  base_cost?: number;
  cost_tiers?: Record<string, Record<string, number>>;
  pricing_dimensions?: string[];
  aspectRatio?: ModelParamConfig;
  imageSize?: ModelParamConfig;
  quality?: ModelParamConfig;
  resolution?: ModelParamConfig;
  duration?: ModelParamConfig;
  audioGeneration?: ModelParamConfig;
  defaultResolution?: string;
  per_second_rates?: Record<string, Record<string, number>>;
  [key: string]: unknown;
}

/** SOURCE: /api/model 列表项 */
export interface CanvasModelRecord {
  id: string;
  modelId: number;
  displayName: string;
  description?: string;
  supportedTypes: number[];
  category?: string;
  paramsJson?: ModelParamsJson;
  modelName: string;
  level?: number;
  costPerSecond?: number;
}

export interface NodeGenerateSettings {
  model?: string;
  params?: Record<string, string | number>;
  count?: number;
}

/** SOURCE: supportedTypes — 1 文本 / 5 图片 / 3·4 视频 */
export const MODEL_TYPE_TEXT = 1;
export const MODEL_TYPE_IMAGE = 5;
export const MODEL_TYPE_VIDEO = 3;
export const MODEL_TYPE_VIDEO_REF = 4;

export const IMAGE_GENERATION_COUNTS = [1, 2, 4] as const;
