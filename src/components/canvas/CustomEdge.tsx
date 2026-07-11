/**
 * [INPUT]: 依赖 @xyflow/react 的 BaseEdge/getBezierPath/EdgeLabelRenderer
 * [OUTPUT]: 对外提供 CustomEdge、edgeTypes
 * [POS]: canvas 连线渲染，对应原站 Rte + custom-edge-delete-button
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo, useCallback } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';
import { CloseOutlined } from '@ant-design/icons';

export const CustomEdge = memo(
  ({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    selected,
  }: EdgeProps) => {
    const { deleteElements } = useReactFlow();
    const [edgePath, labelX, labelY] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });

    const onDelete = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        deleteElements({ edges: [{ id }] });
      },
      [deleteElements, id],
    );

    return (
      <>
        <BaseEdge id={id} path={edgePath} style={{ stroke: '#969696', strokeWidth: 2 }} />
        {selected && (
          <EdgeLabelRenderer>
            <div
              className="custom-edge-button-wrapper nodrag nopan"
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'all',
              }}
            >
              <button
                type="button"
                onClick={onDelete}
                className="custom-edge-delete-button w-5 h-5 rounded-full bg-[var(--theme-red)] text-white flex items-center justify-center border-none cursor-pointer"
              >
                <CloseOutlined className="text-[10px]" />
              </button>
            </div>
          </EdgeLabelRenderer>
        )}
      </>
    );
  },
);
CustomEdge.displayName = 'CustomEdge';

export const edgeTypes = { customEdge: CustomEdge };
