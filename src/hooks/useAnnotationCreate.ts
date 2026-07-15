/**
 * [INPUT]: 依赖 annotationStore、ensureImageDetections、annotationCoords、页面注入的 screenToFlowPosition
 * [OUTPUT]: 对外提供 useAnnotationCreate（handleAnnotationCreate 等）
 * [POS]: 对齐原站 YA：屏幕点击 → 像素命中 detections → 创建标注
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { App } from 'antd';
import type { CanvasNodeData } from '@/types';
import type { AnnotationCoordinateClick } from '@/types/annotation';
import { useAnnotationStore } from '@/store/annotationStore';
import { useCanvasStore } from '@/store/canvasStore';
import { annotationManager } from '@/utils/annotationManager';
import { flowToImageCoords, isInsideImage } from '@/utils/annotationCoords';
import {
  ensureNodeImageDetections,
  resolveAbsoluteGeom,
} from '@/utils/ensureImageDetections';
import { ELEMENT_STATUS_FAILED, ELEMENT_STATUS_PROCESSING } from '@/types/task';

export function useAnnotationCreate(
  screenToFlowPosition: (pos: { x: number; y: number }) => { x: number; y: number },
) {
  const { message } = App.useApp();
  const annotations = useAnnotationStore((s) => s.annotations);
  const highlightedId = useAnnotationStore((s) => s.highlightedId);
  const createAnnotation = useAnnotationStore((s) => s.createAnnotation);
  const updateAnnotation = useAnnotationStore((s) => s.updateAnnotation);
  const deleteAnnotation = useAnnotationStore((s) => s.deleteAnnotation);
  const highlightAnnotation = useAnnotationStore((s) => s.highlightAnnotation);
  const deleteAnnotationsByImageId = useAnnotationStore((s) => s.deleteAnnotationsByImageId);
  const updateNodes = useCanvasStore((s) => s.updateNodes);

  const handleAnnotationCreate = useCallback(
    async ({ clientX, clientY, elementId }: AnnotationCoordinateClick) => {
      try {
        const nodes = useCanvasStore.getState().nodes;
        const node = nodes.find((n) => n.id === elementId) as Node<CanvasNodeData> | undefined;
        if (!node || node.type !== 'imageNode') {
          message.error('未找到图片对象');
          return;
        }

        if (node.data.status === ELEMENT_STATUS_PROCESSING) {
          window.alert('图片正在检测中，请稍候...');
          return;
        }
        if (node.data.status === ELEMENT_STATUS_FAILED) {
          window.alert('图片检测失败，请点击重试按钮重新检测');
          return;
        }

        const ensured = ensureNodeImageDetections(node);
        if (ensured.patch) {
          updateNodes((nds) =>
            nds.map((n) =>
              n.id === elementId
                ? { ...n, data: { ...n.data, ...ensured.patch } }
                : n,
            ),
          );
        }

        if (!ensured.imageUrl || !ensured.detections.length) {
          window.alert('无法添加标注');
          return;
        }

        const byId = new Map(nodes.map((n) => [n.id, n] as const));
        const absolute = resolveAbsoluteGeom(
          ensured.patch
            ? { ...node, data: { ...node.data, ...ensured.patch } }
            : node,
          byId,
        );

        const flowPos = screenToFlowPosition({ x: clientX, y: clientY });
        const imagePos = flowToImageCoords(flowPos.x, flowPos.y, absolute);
        if (!isInsideImage(imagePos.x, imagePos.y, absolute)) return;

        const x = Math.round(imagePos.x);
        const y = Math.round(imagePos.y);
        const ow = absolute.data.originalWidth || 0;
        const oh = absolute.data.originalHeight || 0;
        const matched = annotationManager.findMatchingDetections(
          x,
          y,
          ensured.detections,
          ow,
          oh,
        );

        if (!matched.length) {
          window.alert('无法添加标注');
          return;
        }

        const suggestions = matched.map((d) => annotationManager.extractObjectName(d));
        const created = createAnnotation({
          elementId,
          x,
          y,
          url: ensured.imageUrl,
          text: suggestions[0],
          isLoading: false,
          suggestions,
          detections: matched,
          box_2d: matched[0]!.box_2d,
        });
        if (!created) {
          window.alert('创建标注失败，请重试');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('标注数量已达到上限')) window.alert(msg);
        else window.alert('创建标注失败，请重试');
      }
    },
    [createAnnotation, message, screenToFlowPosition, updateNodes],
  );

  const handleAnnotationDelete = useCallback(
    (id: string) => {
      deleteAnnotation(id);
      if (highlightedId === id) highlightAnnotation(null);
    },
    [deleteAnnotation, highlightAnnotation, highlightedId],
  );

  const handleSwitchSuggestion = useCallback(
    (id: string, index: number) => {
      const target = annotations.find((a) => a.id === id);
      if (!target?.suggestions?.[index]) return;
      const box =
        target.detections?.[index]?.box_2d ?? null;
      updateAnnotation(id, {
        text: target.suggestions[index],
        selectedSuggestionIndex: index,
        box_2d: box,
      });
    },
    [annotations, updateAnnotation],
  );

  const handleCustomSuggestion = useCallback(
    (id: string, text: string) => {
      updateAnnotation(id, { text });
    },
    [updateAnnotation],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          (el as HTMLElement).isContentEditable)
      ) {
        return;
      }
      if (!highlightedId) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleAnnotationDelete(highlightedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAnnotationDelete, highlightedId]);

  return {
    handleAnnotationCreate,
    handleAnnotationDelete,
    handleImageDelete: deleteAnnotationsByImageId,
    handleSwitchSuggestion,
    handleCustomSuggestion,
  };
}
