/**
 * [INPUT]: 依赖 @xyflow Node、CanvasNodeData、TemplateApiElement、annotationManager FULL_IMAGE
 * [OUTPUT]: 对外提供 ensureNodeImageDetections、getNodeAnnotationGeom
 * [POS]: 保证图片节点具备可标注 detections（至少「全图」），对齐原站 nf 注入逻辑
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { ImageDetection } from '@/types/annotation';
import type { TemplateApiElement } from '@/utils/templateFlow';
import { FULL_IMAGE_DETECTION } from '@/utils/annotationManager';
import type { AnnotationNodeGeom } from '@/utils/annotationCoords';

function asDetections(raw: unknown): ImageDetection[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (d): d is ImageDetection =>
      !!d &&
      typeof d === 'object' &&
      Array.isArray((d as ImageDetection).box_2d) &&
      (d as ImageDetection).box_2d.length === 4,
  );
}

/** 读取/补齐 detections；若写回 store 则返回下一版节点 data 补丁 */
export function ensureNodeImageDetections(node: Node<CanvasNodeData>): {
  detections: ImageDetection[];
  imageUrl: string;
  patch?: Partial<CanvasNodeData>;
  geom: AnnotationNodeGeom;
} {
  const api = (node.data.apiElement ?? {}) as TemplateApiElement;
  const imageUrl =
    node.data.imageUrl || api.data?.images?.[0]?.url || '';
  const prevImages = api.data?.images ?? (imageUrl ? [{ url: imageUrl }] : []);
  const first = { ...(prevImages[0] ?? { url: imageUrl }) };
  let detections = asDetections(first.data);
  let patched = false;

  if (!detections.some((d) => d.object_name?.trim() === '全图')) {
    detections = [...detections, { ...FULL_IMAGE_DETECTION }];
    patched = true;
  }

  const originalWidth =
    api.originalWidth || node.data.width || NODE_FALLBACK_SIZE;
  const originalHeight =
    api.originalHeight || node.data.height || NODE_FALLBACK_SIZE;
  const scaleX =
    api.scaleX ??
    (originalWidth && node.data.width ? node.data.width / originalWidth : 1);
  const scaleY =
    api.scaleY ??
    (originalHeight && node.data.height ? node.data.height / originalHeight : 1);

  const geom: AnnotationNodeGeom = {
    position: { ...node.position },
    data: {
      scaleX: scaleX || 1,
      scaleY: scaleY || 1,
      rotation: api.rotation || 0,
      width: node.data.width ?? api.width,
      height: node.data.height ?? api.height,
      originalWidth,
      originalHeight,
    },
  };

  if (!patched && Array.isArray(first.data)) {
    return { detections, imageUrl, geom };
  }

  const nextImages = [
    { ...first, url: first.url || imageUrl, data: detections },
    ...prevImages.slice(1),
  ];
  const nextApi: TemplateApiElement = {
    ...api,
    id: api.id || node.id,
    type: 'image',
    originalWidth,
    originalHeight,
    scaleX: scaleX || 1,
    scaleY: scaleY || 1,
    width: node.data.width ?? api.width,
    height: node.data.height ?? api.height,
    data: { ...(api.data ?? {}), images: nextImages },
  };

  return {
    detections,
    imageUrl,
    geom,
    patch: { apiElement: nextApi as unknown as Record<string, unknown> },
  };
}

const NODE_FALLBACK_SIZE = 1024;

export function resolveAbsoluteGeom(
  node: Node<CanvasNodeData>,
  nodesById: Map<string, Node<CanvasNodeData>>,
): AnnotationNodeGeom {
  const base = ensureNodeImageDetections(node).geom;
  if (!node.parentId) return base;
  const parent = nodesById.get(node.parentId);
  if (!parent) return base;
  return {
    ...base,
    position: {
      x: base.position.x + parent.position.x,
      y: base.position.y + parent.position.y,
    },
  };
}
