/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 ImageToolKey、TaskModalState、各工具表单 payload 类型
 * [POS]: canvas 图片节点 AI 工具的类型契约层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** SOURCE: bundle $U ImageNodeToolbar 工具 key */
export type ImageToolKey =
  | 'productColor'
  | 'backgroundReplace'
  | 'ecomMainImage'
  | 'modelFit'
  | 'marketingPoster'
  | 'matting'
  | 'optimize'
  | 'hdUpscale'
  | 'imageCrop';

export type ModalImageToolKey = Exclude<
  ImageToolKey,
  'matting' | 'optimize' | 'imageCrop'
>;

export interface TaskModalState {
  open: boolean;
  nodeId: string;
  imageUrl: string;
  nodeLabel: string;
  tools: ModalImageToolKey[];
  activeTool: ModalImageToolKey;
}

export interface ProductColorPayload {
  mode: 'color' | 'text';
  color?: string;
  text?: string;
  ratio: string;
}

export interface BackgroundReplacePayload {
  mode: 'image' | 'text';
  imageUrl?: string;
  text?: string;
  ratio: string;
}

export interface EcomMainPayload {
  platform: string;
}

export interface ModelFitPayload {
  mode: 'image' | 'text';
  imageUrl?: string;
  text?: string;
  ratio: string;
}

export interface MarketingPosterPayload {
  /** preset 取预设名，custom 取 customStyle */
  mode: 'preset' | 'custom';
  posterStyle: string;
  moodKeywords?: string;
  refImageUrl?: string;
  /** 空字符串表示保持原图比例（SOURCE: Lf 默认） */
  ratio: string;
}

export interface HdUpscalePayload {
  resolution: '2k' | '4k' | '8k';
}

export type ImageToolSubmitPayload =
  | { tool: 'productColor'; data: ProductColorPayload }
  | { tool: 'backgroundReplace'; data: BackgroundReplacePayload }
  | { tool: 'ecomMainImage'; data: EcomMainPayload }
  | { tool: 'modelFit'; data: ModelFitPayload }
  | { tool: 'marketingPoster'; data: MarketingPosterPayload }
  | { tool: 'hdUpscale'; data: HdUpscalePayload };

export type CropShape = 'rect' | 'rounded' | 'ellipse';
