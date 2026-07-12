/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供工具栏配置、平台/比例/预设常量
 * [POS]: canvas 图片 AI 工具的静态配置，含营销海报 bre/qb 预设，对齐 bundle GA/qA/JA/QA
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ImageToolKey, ModalImageToolKey } from '@/types/canvasTools';

export const ASPECT_RATIO_OPTIONS = [
  { label: '21:9', value: '21:9' },
  { label: '16:9', value: '16:9' },
  { label: '3:2', value: '3:2' },
  { label: '4:3', value: '4:3' },
  { label: '1:1', value: '1:1' },
  { label: '3:4', value: '3:4' },
  { label: '2:3', value: '2:3' },
  { label: '9:16', value: '9:16' },
  { label: '保持原图', value: 'auto' },
] as const;

/** SOURCE: bundle Gb 电商平台 */
export const ECOMMERCE_PLATFORMS = [
  { label: 'Amazon', value: 'Amazon' },
  { label: 'Temu', value: 'Temu' },
  { label: 'eBay', value: 'eBay' },
  { label: 'TikTok Shop', value: 'TikTok Shop' },
  { label: '淘宝', value: '淘宝' },
  { label: '京东', value: '京东' },
  { label: '拼多多', value: '拼多多' },
  { label: '抖音电商', value: '抖音电商' },
  { label: '小红书', value: '小红书' },
] as const;

/** SOURCE: bundle bre 海报风格模式 */
export const POSTER_STYLE_MODE_OPTIONS = [
  { label: '预设风格', value: 'preset' as const },
  { label: '自定义风格', value: 'custom' as const },
];

/** SOURCE: bundle qb 海报预设 */
export const POSTER_STYLE_PRESETS = [
  '高级极简棚拍',
  '自然生活方式',
  '轻奢质感商业',
  '清新日系',
  '科技未来感',
  '节日促销氛围',
] as const;

export const TASK_MODAL_TITLES: Record<ModalImageToolKey, string> = {
  productColor: 'AI 产品换色',
  backgroundReplace: 'AI 背景替换',
  ecomMainImage: 'AI 电商主图',
  modelFit: 'AI 模特试穿',
  marketingPoster: 'AI 营销海报',
  hdUpscale: '高清放大',
};

/** SOURCE: RECON api-model base_cost + bundle wre 高清档位 */
export const TOOL_CREDIT_COST: Partial<Record<ImageToolKey, number>> = {
  productColor: 8,
  backgroundReplace: 8,
  ecomMainImage: 8,
  modelFit: 15,
  marketingPoster: 10,
  matting: 1,
  optimize: 15,
  hdUpscale: 9,
  imageCrop: 0,
};

export const HD_RESOLUTION_OPTIONS = [
  { label: '2K', value: '2k' as const, cost: 3 },
  { label: '4K', value: '4k' as const, cost: 9 },
  { label: '8K', value: '8k' as const, cost: 27 },
];

/** SOURCE: bundle Mse workbench seed → toolKey */
export const ECOMMERCE_SEED_TO_TOOL: Record<string, ModalImageToolKey> = {
  product: 'ecomMainImage',
  poster: 'marketingPoster',
  bg: 'backgroundReplace',
  cloth: 'modelFit',
  color: 'productColor',
};

export const IMAGE_CROP_FEATURE_KEY = 'skild:image-crop-feature-viewed';

export interface ToolbarToolDef {
  key: ImageToolKey;
  label: string;
  modal?: boolean;
  /** SOURCE: bundle $U collapsed — 收进「更多」Popover */
  collapsed?: boolean;
}

/** SOURCE: bundle $U 工具顺序 */
export const IMAGE_TOOLBAR_TOOLS: ToolbarToolDef[] = [
  { key: 'productColor', label: '产品换色', modal: true },
  { key: 'backgroundReplace', label: '背景替换', modal: true },
  { key: 'ecomMainImage', label: '电商主图', modal: true },
  { key: 'modelFit', label: '模特试穿', modal: true },
  { key: 'marketingPoster', label: '营销海报', modal: true },
  { key: 'matting', label: '抠图' },
  { key: 'optimize', label: 'AI 精修' },
  { key: 'hdUpscale', label: '高清放大', modal: true },
  { key: 'imageCrop', label: '图片裁剪' },
];
