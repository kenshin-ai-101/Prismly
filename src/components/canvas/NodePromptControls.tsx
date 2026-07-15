/**
 * [INPUT]: 依赖 @xyflow/react NodeToolbar、useCanvasStore、NodePromptPanel
 * [OUTPUT]: 对外提供 NodePromptControls（节点底部「提示词」按钮 + 完整生成面板）
 * [POS]: canvas 节点提示词交互层，对齐原站 base-node-footer（选中即显，与是否已有媒体无关）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { NodeToolbar, Position, useStore } from '@xyflow/react';
import { Button } from 'antd';
import { useCanvasStore } from '@/store/canvasStore';
import type { NodeGenerateSettings } from '@/types/canvasModels';
import { IconPromptEdit } from '@/components/canvas/CanvasToolbarIcons';
import { NodePromptPanel } from '@/components/canvas/NodePromptPanel';

interface NodePromptControlsProps {
  nodeId: string;
  selected: boolean;
  mediaType: 'image' | 'video' | 'text';
  prompt?: string;
  imageUrl?: string;
  videoUrl?: string;
  genSettings?: NodeGenerateSettings;
  /** 选中且非上传中/失败态时展示；空节点也可见（SOURCE: n&&!w&&!r） */
  showFooter: boolean;
}

export function NodePromptControls({
  nodeId,
  selected,
  mediaType,
  prompt = '',
  imageUrl,
  videoUrl,
  genSettings,
  showFooter,
}: NodePromptControlsProps) {
  const updateNodes = useCanvasStore((s) => s.updateNodes);
  const [promptOpen, setPromptOpen] = useState(false);

  const isMultiSelection = useStore((state) => {
    let count = 0;
    for (const node of state.nodeLookup.values()) {
      if (node.selected) {
        count += 1;
        if (count > 1) return true;
      }
    }
    return false;
  });

  useEffect(() => {
    if (!selected) setPromptOpen(false);
  }, [selected]);

  const patchNode = useCallback(
    (patch: { prompt?: string; genSettings?: NodeGenerateSettings }) => {
      updateNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n,
        ),
      );
    },
    [nodeId, updateNodes],
  );

  const showPromptFooter = showFooter && selected && !promptOpen && !isMultiSelection;
  const showPromptPanel = showFooter && selected && promptOpen && !isMultiSelection;

  return (
    <>
      <div className={`base-node-footer ${showPromptFooter ? 'visible' : ''}`}>
        <Button
          type="text"
          icon={<IconPromptEdit className="footer-btn-icon" />}
          className="base-node-footer-btn nodrag nopan"
          onClick={(e) => {
            e.stopPropagation();
            setPromptOpen(true);
          }}
        >
          <span>提示词</span>
        </Button>
      </div>

      <NodeToolbar isVisible={showPromptPanel} position={Position.Bottom} offset={12}>
        <NodePromptPanel
          nodeId={nodeId}
          mediaType={mediaType}
          prompt={prompt}
          imageUrl={imageUrl}
          videoUrl={videoUrl}
          genSettings={genSettings}
          onPromptChange={(next) => patchNode({ prompt: next })}
          onSettingsChange={(next) => patchNode({ genSettings: next })}
        />
      </NodeToolbar>
    </>
  );
}
