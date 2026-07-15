/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 ImageDetection、CanvasAnnotation、CreateAnnotationInput
 * [POS]: types 层标注契约，对齐原站 zne / canvasAnnotations slice（SOURCE: index-DrnHKJO4.js）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 原站 box_2d = [y1, x1, y2, x2]，归一化到 0–1000 */
export type Box2d = [number, number, number, number];

export interface ImageDetection {
  box_2d: Box2d;
  object_name: string;
}

export interface CanvasAnnotation {
  id: string;
  elementId: string;
  /** 原图像素坐标（非 flow） */
  x: number;
  y: number;
  url: string;
  text: string;
  isLoading: boolean;
  suggestions: string[];
  detections: ImageDetection[];
  selectedSuggestionIndex: number;
  box_2d: Box2d | null;
  /** Agent 气泡展示用序号 */
  number?: number;
}

export interface CreateAnnotationInput {
  elementId: string;
  x: number;
  y: number;
  url: string;
  text?: string;
  isLoading?: boolean;
  suggestions?: string[];
  detections: ImageDetection[];
  box_2d?: Box2d | null;
}

export interface AnnotationCoordinateClick {
  clientX: number;
  clientY: number;
  elementId: string;
}
