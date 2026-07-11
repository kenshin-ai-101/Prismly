/**
 * [INPUT]: 依赖 @xyflow/react Handle/NodeToolbar、antd Input、NODE_SIZE
 * [OUTPUT]: 对外提供 ImageNode、VideoNode、TextNode、GroupNode、nodeTypes
 * [POS]: canvas 节点渲染器，对应原站 BN/zN/zA/_A + base-node CSS
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo, useState } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import { Input } from 'antd';
import {
  FileImageOutlined,
  PlayCircleOutlined,
  FontSizeOutlined,
  SwapOutlined,
  DownloadOutlined,
  ScissorOutlined,
} from '@ant-design/icons';
import type { CanvasNodeData } from '@/types';
import { NODE_SIZE } from '@/store/canvasStore';

function NodeTypeIcon({ type }: { type: CanvasNodeData['type'] }) {
  if (type === 'video') return <PlayCircleOutlined className="base-tag-icon" />;
  if (type === 'text') return <FontSizeOutlined className="base-tag-icon" />;
  return <FileImageOutlined className="base-tag-icon" />;
}

function NodeToolbarPanel({ type }: { type: CanvasNodeData['type'] }) {
  if (type === 'image') {
    return (
      <div className="canvas-toolbar nodrag nopan">
        <button type="button" className="canvas-toolbar-button">
          <SwapOutlined /> 替换
        </button>
        <button type="button" className="canvas-toolbar-button">
          <ScissorOutlined /> 抠图
        </button>
        <button type="button" className="canvas-toolbar-button">
          <DownloadOutlined /> 下载
        </button>
      </div>
    );
  }
  return (
    <div className="canvas-toolbar nodrag nopan">
      <button type="button" className="canvas-toolbar-button">
        <DownloadOutlined /> 下载
      </button>
    </div>
  );
}

function MediaNode({ data, selected, type }: NodeProps & { type: CanvasNodeData['type'] }) {
  const d = data as unknown as CanvasNodeData;
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(d.label);
  const w = d.width ?? NODE_SIZE[type === 'text' ? 'text' : type === 'video' ? 'video' : 'image'].width;
  const h = d.height ?? NODE_SIZE[type === 'text' ? 'text' : type === 'video' ? 'video' : 'image'].height;
  const hasImage = !!d.imageUrl;
  const hasVideo = !!d.videoUrl;
  const hasMedia = hasImage || hasVideo;

  const commitLabel = () => {
    setEditing(false);
    d.label = label.trim() || d.label;
  };

  return (
    <>
      <NodeToolbar isVisible={!!selected} position={Position.Top} offset={12}>
        <NodeToolbarPanel type={type} />
      </NodeToolbar>

      <div
        className={`base-node nodrag nopan ${selected ? 'selected' : ''}`}
        style={{ width: w, height: h }}
      >
        <Handle type="target" position={Position.Left} className="base-node-handle" id="target" />
        <Handle type="source" position={Position.Right} className="base-node-handle" id="source" />

        <div className="base-node-content">
          {d.nodeStatus === 'input' && (
            <div className="base-node-status-tag input">必填</div>
          )}
          {d.nodeStatus === 'output' && (
            <div className="base-node-status-tag output">结果</div>
          )}

          <div className={`base-node-header ${selected ? 'visible' : ''}`}>
            <div className="base-node-header-left">
              <NodeTypeIcon type={type} />
              {editing ? (
                <Input
                  aria-label="节点名称编辑"
                  className="node-name-input nodrag"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  maxLength={100}
                  onBlur={commitLabel}
                  onPressEnter={commitLabel}
                  autoFocus
                />
              ) : (
                <div
                  aria-label="节点名称"
                  className="node-name"
                  onDoubleClick={() => setEditing(true)}
                >
                  {label}
                </div>
              )}
            </div>
          </div>

          <div className={`image-node-content ${type === 'text' ? 'text-node-content' : ''}`}>
            {!hasMedia && type !== 'text' && (
              <div className="base-node-empty">
                <FileImageOutlined className="base-node-empty-icon" />
              </div>
            )}
            {hasImage && (
              <img
                src={d.imageUrl}
                alt={label}
                className="image-node-img"
                draggable={false}
              />
            )}
            {hasVideo && type === 'video' && (
              <video
                src={d.videoUrl}
                className="image-node-img"
                controls
                muted
                playsInline
              />
            )}
            {type === 'text' && (
              <div className="text-node-body">
                <p className="text-node-prompt">{d.prompt || '输入文本提示词'}</p>
              </div>
            )}
            {selected && hasImage && type === 'image' && (
              <button type="button" className="image-node-replace-btn nodrag">
                <SwapOutlined />
                替换图片
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export const ImageNode = memo((props: NodeProps) => (
  <MediaNode {...props} type="image" />
));
ImageNode.displayName = 'ImageNode';

export const VideoNode = memo((props: NodeProps) => (
  <MediaNode {...props} type="video" />
));
VideoNode.displayName = 'VideoNode';

export const TextNode = memo((props: NodeProps) => (
  <MediaNode {...props} type="text" />
));
TextNode.displayName = 'TextNode';

export const GroupNode = memo(({ data, selected }: NodeProps) => {
  const d = data as unknown as CanvasNodeData;
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(d.label || '分组');
  const w = d.width ?? NODE_SIZE.group.width;
  const h = d.height ?? NODE_SIZE.group.height;

  const commit = () => {
    setEditing(false);
    d.label = label.trim() || '分组';
  };

  return (
    <div
      className={`group-node nodrag nopan ${selected ? 'selected' : ''}`}
      style={{ width: w, height: h }}
    >
      <Handle type="target" position={Position.Left} className="base-node-handle" />
      <Handle type="source" position={Position.Right} className="base-node-handle" />
      <div className="group-node-header">
        {editing ? (
          <Input
            className="group-node-name group-node-name-input nodrag"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={100}
            onBlur={commit}
            onPressEnter={commit}
            autoFocus
          />
        ) : (
          <div className="group-node-name" onDoubleClick={() => setEditing(true)}>
            {label}
          </div>
        )}
      </div>
      <div className="group-node-content" />
    </div>
  );
});
GroupNode.displayName = 'GroupNode';

export const nodeTypes = {
  imageNode: ImageNode,
  videoNode: VideoNode,
  textNode: TextNode,
  groupNode: GroupNode,
};
