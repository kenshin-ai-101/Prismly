/**
 * [INPUT]: 依赖 @xyflow/react 的 BaseEdge/getBezierPath/EdgeLabelRenderer，antd Button、DeleteOutlined
 * [OUTPUT]: 对外提供 CustomEdge、edgeTypes
 * [POS]: canvas 连线渲染，对齐原站 Rte（选中显示「删除」按钮 + custom-edge-delete-button）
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
import { Button } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';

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
        {selected ? (
          <EdgeLabelRenderer>
            <div
              className="custom-edge-button-wrapper"
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'all',
              }}
            >
              {/* SOURCE: Rte — Button size=large + DeleteOutlined(hI) +「删除」 */}
              <Button
                icon={<DeleteOutlined />}
                size="large"
                className="custom-edge-delete-button nodrag nopan"
                onClick={onDelete}
              >
                删除
              </Button>
            </div>
          </EdgeLabelRenderer>
        ) : null}
      </>
    );
  },
);
CustomEdge.displayName = 'CustomEdge';

export const edgeTypes = { customEdge: CustomEdge };
