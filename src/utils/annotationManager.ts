/**
 * [INPUT]: 依赖 @/types/annotation、annotationCoords
 * [OUTPUT]: 对外提供 annotationManager 单例（create/update/delete/match/clear）
 * [POS]: 标注领域状态机，对齐原站 zne + po（SOURCE: index-DrnHKJO4.js）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type {
  Box2d,
  CanvasAnnotation,
  CreateAnnotationInput,
  ImageDetection,
} from '@/types/annotation';
import { boxArea, normPoint, pointInBox } from '@/utils/annotationCoords';

function genAnnotationId() {
  return `annotation_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

class AnnotationManager {
  annotations: CanvasAnnotation[] = [];
  annotationCounter = 0;
  annotationsById = new Map<string, CanvasAnnotation>();
  imageToAnnotations = new Map<string, string[]>();
  maxAnnotations: number;

  constructor(maxAnnotations = 100) {
    this.maxAnnotations = maxAnnotations;
  }

  createAnnotation(input: CreateAnnotationInput): CanvasAnnotation {
    if (!input.elementId) throw new Error('标注数据不完整：缺少 elementId');
    if (typeof input.x !== 'number' || typeof input.y !== 'number') {
      throw new Error('标注数据不完整：缺少 x 或 y 坐标');
    }
    if (this.annotations.length >= this.maxAnnotations) {
      throw new Error(
        `标注数量已达到上限（${this.maxAnnotations}个）。请发送消息清空输入框后再继续标注。`,
      );
    }

    this.annotationCounter += 1;
    const detections = input.detections ?? [];
    const suggestions =
      input.suggestions ?? detections.map((d) => this.extractObjectName(d));
    const text =
      input.text ?? (suggestions.length > 0 ? suggestions[0]! : 'loading...');
    const isLoading = input.isLoading ?? suggestions.length === 0;
    const box_2d =
      input.box_2d ?? (detections.length > 0 ? detections[0]!.box_2d : null);

    const annotation: CanvasAnnotation = {
      id: genAnnotationId(),
      elementId: input.elementId,
      x: input.x,
      y: input.y,
      url: input.url,
      text,
      isLoading,
      suggestions,
      detections,
      selectedSuggestionIndex: 0,
      box_2d,
    };

    this.annotations.push(annotation);
    this.annotationsById.set(annotation.id, annotation);
    if (!this.imageToAnnotations.has(input.elementId)) {
      this.imageToAnnotations.set(input.elementId, []);
    }
    this.imageToAnnotations.get(input.elementId)!.push(annotation.id);
    return annotation;
  }

  updateAnnotation(
    id: string,
    updates: Partial<
      Pick<
        CanvasAnnotation,
        | 'text'
        | 'x'
        | 'y'
        | 'isLoading'
        | 'suggestions'
        | 'selectedSuggestionIndex'
        | 'box_2d'
        | 'detections'
      >
    >,
  ): CanvasAnnotation {
    const prev = this.annotationsById.get(id);
    if (!prev) throw new Error(`标注不存在: ${id}`);
    const next = { ...prev, ...updates };
    this.annotationsById.set(id, next);
    const idx = this.annotations.findIndex((a) => a.id === id);
    if (idx !== -1) this.annotations[idx] = next;
    return next;
  }

  deleteAnnotation(id: string) {
    const prev = this.annotationsById.get(id);
    if (!prev) throw new Error(`标注不存在: ${id}`);
    const idx = this.annotations.findIndex((a) => a.id === id);
    if (idx !== -1) this.annotations.splice(idx, 1);
    this.annotationsById.delete(id);
    const list = this.imageToAnnotations.get(prev.elementId);
    if (list) {
      const i = list.indexOf(id);
      if (i !== -1) list.splice(i, 1);
      if (list.length === 0) this.imageToAnnotations.delete(prev.elementId);
    }
  }

  deleteAnnotationsByImageId(elementId: string): CanvasAnnotation[] {
    const ids = this.imageToAnnotations.get(elementId) || [];
    const removed: CanvasAnnotation[] = [];
    for (const id of ids) {
      const a = this.annotationsById.get(id);
      if (a) removed.push(a);
    }
    for (const a of removed) {
      const idx = this.annotations.findIndex((x) => x.id === a.id);
      if (idx !== -1) this.annotations.splice(idx, 1);
      this.annotationsById.delete(a.id);
    }
    this.imageToAnnotations.delete(elementId);
    return removed;
  }

  findMatchingDetections(
    x: number,
    y: number,
    detections: ImageDetection[] | undefined,
    originalWidth: number,
    originalHeight: number,
  ): ImageDetection[] {
    if (!detections?.length) return [];
    const p = normPoint(x, y, originalWidth, originalHeight);
    return detections
      .filter((d) => pointInBox(p.x, p.y, d.box_2d))
      .sort((a, b) => boxArea(a.box_2d) - boxArea(b.box_2d));
  }

  extractObjectName(detection: ImageDetection | undefined): string {
    if (!detection?.object_name) return '未识别';
    const m = detection.object_name.match(/^([^(]+)/);
    return m ? m[1]!.trim() : detection.object_name;
  }

  getAnnotation(id: string) {
    return this.annotationsById.get(id) || null;
  }

  getAllAnnotations() {
    return [...this.annotations];
  }

  clear() {
    this.annotations = [];
    this.annotationsById.clear();
    this.imageToAnnotations.clear();
    this.annotationCounter = 0;
  }
}

export const annotationManager = new AnnotationManager();

export const FULL_IMAGE_DETECTION: ImageDetection = {
  box_2d: [0, 0, 1000, 1000] as Box2d,
  object_name: '全图',
};
