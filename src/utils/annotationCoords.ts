/**
 * [INPUT]: 依赖节点 position / scale / 原图像素尺寸
 * [OUTPUT]: 对外提供 flowToImageCoords、imageToFlowCoords、isInsideImage、normPoint、pointInBox、boxArea
 * [POS]: 标注坐标换算，对齐原站 $q / tX / eX / Bne / Vne / Ub（SOURCE）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Box2d } from '@/types/annotation';

export interface AnnotationNodeGeom {
  position: { x: number; y: number };
  data: {
    scaleX?: number;
    scaleY?: number;
    rotation?: number;
    width?: number;
    height?: number;
    originalWidth?: number;
    originalHeight?: number;
  };
}

/** Flow 坐标 → 原图像素坐标（SOURCE: $q） */
export function flowToImageCoords(
  flowX: number,
  flowY: number,
  node: AnnotationNodeGeom,
): { x: number; y: number } {
  if (!Number.isFinite(flowX) || !Number.isFinite(flowY)) return { x: 0, y: 0 };
  const scaleX = node.data.scaleX || 1;
  const scaleY = node.data.scaleY || 1;
  if (!scaleX || !scaleY || !Number.isFinite(scaleX) || !Number.isFinite(scaleY)) {
    return { x: 0, y: 0 };
  }

  try {
    const px = node.position?.x || 0;
    const py = node.position?.y || 0;
    let localX = flowX - px;
    let localY = flowY - py;
    const rotation = node.data.rotation || 0;
    if (rotation !== 0) {
      const rad = (-rotation * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const w = node.data.width || 0;
      const h = node.data.height || 0;
      const cx = (w * scaleX) / 2;
      const cy = (h * scaleY) / 2;
      const dx = localX - cx;
      const dy = localY - cy;
      localX = dx * cos - dy * sin + cx;
      localY = dx * sin + dy * cos + cy;
    }
    const x = localX / scaleX;
    const y = localY / scaleY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
    return { x: Math.round(x), y: Math.round(y) };
  } catch {
    return { x: 0, y: 0 };
  }
}

/** 原图像素 → Flow 坐标（SOURCE: tX） */
export function imageToFlowCoords(
  imageX: number,
  imageY: number,
  node: AnnotationNodeGeom,
): { x: number; y: number } {
  const scaleX = node.data.scaleX || 1;
  const scaleY = node.data.scaleY || 1;
  let x = imageX * scaleX;
  let y = imageY * scaleY;
  const rotation = node.data.rotation || 0;
  if (rotation !== 0) {
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const w = node.data.width || 0;
    const h = node.data.height || 0;
    const cx = (w * scaleX) / 2;
    const cy = (h * scaleY) / 2;
    const dx = x - cx;
    const dy = y - cy;
    x = dx * cos - dy * sin + cx;
    y = dx * sin + dy * cos + cy;
  }
  return {
    x: x + (node.position?.x || 0),
    y: y + (node.position?.y || 0),
  };
}

/** 点击是否落在原图矩形内（SOURCE: eX） */
export function isInsideImage(x: number, y: number, node: AnnotationNodeGeom): boolean {
  const ow = node.data.originalWidth || node.data.width || 0;
  const oh = node.data.originalHeight || node.data.height || 0;
  return x >= 0 && y >= 0 && x <= ow && y <= oh;
}

/** 像素 → 0–1000 归一化点（SOURCE: Bne） */
export function normPoint(
  x: number,
  y: number,
  originalWidth: number,
  originalHeight: number,
): { x: number; y: number } {
  const w = originalWidth || 1;
  const h = originalHeight || 1;
  return { x: (x / w) * 1000, y: (y / h) * 1000 };
}

/** 点是否在 box_2d [y1,x1,y2,x2] 内（SOURCE: Vne） */
export function pointInBox(nx: number, ny: number, box: Box2d): boolean {
  const [y1, x1, y2, x2] = box;
  return nx >= x1 && nx <= x2 && ny >= y1 && ny <= y2;
}

/** box 面积，用于匹配时取更小区域优先（SOURCE: Ub） */
export function boxArea(box: Box2d): number {
  const [y1, x1, y2, x2] = box;
  return (x2 - x1) * (y2 - y1);
}
