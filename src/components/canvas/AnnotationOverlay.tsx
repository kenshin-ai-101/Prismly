/**
 * [INPUT]: 依赖 @xyflow useViewport/useReactFlow、annotationStore、annotationCoords、ensureImageDetections
 * [OUTPUT]: 对外提供 AnnotationOverlay（编号气泡针 1,2,3）
 * [POS]: 画布标注层，对齐原站 aE AnnotationOverlay（SOURCE）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo, useCallback, useMemo } from 'react';
import { useReactFlow, useViewport, type Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { useAnnotationStore } from '@/store/annotationStore';
import { useCanvasStore } from '@/store/canvasStore';
import { imageToFlowCoords } from '@/utils/annotationCoords';
import { resolveAbsoluteGeom } from '@/utils/ensureImageDetections';

function AnnotationPinSvg() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 17 17"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: 'drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.2))' }}
    >
      <path
        d="M8.00293 0.5C10.7597 0.501839 13.574 2.10641 14.3184 5.35254C15.182 9.11838 12.8003 12.2459 10.8486 14.0957C9.91746 14.9782 8.9894 15.5 7.99414 15.5C6.99854 15.5 6.07179 14.9777 5.14355 14.0947C3.19906 12.245 0.818165 9.11098 1.68164 5.3457V5.34473C2.42986 2.09875 5.24616 0.49817 8.00293 0.5Z"
        fill="var(--theme-brand)"
        stroke="white"
        strokeWidth="1"
      />
    </svg>
  );
}

export const AnnotationOverlay = memo(function AnnotationOverlay() {
  const annotations = useAnnotationStore((s) => s.annotations);
  const highlightedId = useAnnotationStore((s) => s.highlightedId);
  const highlightAnnotation = useAnnotationStore((s) => s.highlightAnnotation);
  const nodes = useCanvasStore((s) => s.nodes);
  const updateNodes = useCanvasStore((s) => s.updateNodes);
  const viewport = useViewport();
  const { flowToScreenPosition } = useReactFlow();

  const nodesById = useMemo(() => {
    const map = new Map<string, Node<CanvasNodeData>>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const items = useMemo(() => {
    return annotations
      .map((ann) => {
        const node = nodesById.get(ann.elementId);
        if (!node) return null;
        const geom = resolveAbsoluteGeom(node, nodesById);
        const flow = imageToFlowCoords(ann.x, ann.y, geom);
        const screen = flowToScreenPosition({ x: flow.x, y: flow.y });
        return {
          annotation: ann,
          screenX: screen.x,
          screenY: screen.y,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    // viewport 变化时重算屏幕坐标
  }, [annotations, nodesById, flowToScreenPosition, viewport.x, viewport.y, viewport.zoom]);

  const onSelect = useCallback(
    (id: string) => {
      updateNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
      highlightAnnotation(id);
    },
    [highlightAnnotation, updateNodes],
  );

  if (!items.length) return null;

  return (
    <div className="annotation-overlay" aria-hidden>
      {items.map(({ annotation, screenX, screenY }) => {
        const highlighted = annotation.id === highlightedId;
        const number = annotations.findIndex((a) => a.id === annotation.id) + 1;
        return (
          <div
            key={annotation.id}
            className={`annotation-marker ${highlighted ? 'highlighted' : ''}`}
            style={{
              position: 'fixed',
              left: `${screenX}px`,
              top: `${screenY}px`,
              transform: 'translate(-50%, -100%) scale(1.8)',
              transformOrigin: 'bottom center',
              zIndex: 60,
              cursor: 'pointer',
              opacity: highlighted ? 1 : 0.5,
            }}
            onClick={() => onSelect(annotation.id)}
          >
            <AnnotationPinSvg />
            <div className="annotation-number">{number}</div>
          </div>
        );
      })}
    </div>
  );
});
