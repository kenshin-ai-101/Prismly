/**
 * [INPUT]: 依赖 @xyflow/react Handle、IconToolbarPlus（SOURCE Ha）
 * [OUTPUT]: 对外提供 NodeConnectHandles（左右 input/output 连线「+」手柄）
 * [POS]: canvas 节点连线入口，对齐原站 BaseNode G6 + base-node-handle.left/.icon
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Handle, Position } from '@xyflow/react';
import { IconToolbarPlus } from '@/components/canvas/CanvasToolbarIcons';

export interface NodeConnectHandlesProps {
  /** 对齐原站 showInHandles，默认 true */
  showIn?: boolean;
  /** 对齐原站 showOutHandles，默认 true */
  showOut?: boolean;
  /** 对齐原站 isConnectable:!y（如模板标记态禁用） */
  isConnectable?: boolean;
}

/**
 * 左右「+」手柄：悬停/选中节点时显现，拖拽至另一节点完成连线。
 * handle id 固定为 input/output，与原站一致。
 */
export function NodeConnectHandles({
  showIn = true,
  showOut = true,
  isConnectable = true,
}: NodeConnectHandlesProps) {
  return (
    <>
      {showIn ? (
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          className="base-node-handle left"
          isConnectable={isConnectable}
        >
          <div className="inner">
            <div className="icon">
              <IconToolbarPlus />
            </div>
          </div>
        </Handle>
      ) : null}
      {showOut ? (
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          className="base-node-handle"
          data-onboarding-anchor="node-output"
          isConnectable={isConnectable}
        >
          <div className="inner">
            <div className="icon">
              <IconToolbarPlus />
            </div>
          </div>
        </Handle>
      ) : null}
    </>
  );
}
