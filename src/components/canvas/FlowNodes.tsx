/**
 * [INPUT]: 依赖 @xyflow/react、CanvasUploadContext、CanvasNodeActions、CanvasAnnotationContext、ImageNodeToolbar
 * [OUTPUT]: 对外提供 ImageNode、VideoNode、TextNode、GroupNode、nodeTypes
 * [POS]: canvas 节点渲染器；生成中 base-node-loading；失败态 zq；生成中禁用空态 file input
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo, useState, type MouseEvent } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import { Input } from 'antd';
import {
  FileImageOutlined,
  PlayCircleOutlined,
  FontSizeOutlined,
  SwapOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import type { CanvasNodeData } from '@/types';
import { NODE_SIZE } from '@/store/canvasStore';
import { useCanvasUploadContext } from '@/contexts/CanvasUploadContext';
import { useCanvasNodeActions } from '@/contexts/CanvasNodeActionsContext';
import { useCanvasAnnotationContext } from '@/contexts/CanvasAnnotationContext';
import { ImageNodeToolbar } from '@/components/canvas/ImageNodeToolbar';
import { MediaHoverHint } from '@/components/canvas/MediaHoverHint';
import { NodeGenerateFailedOverlay } from '@/components/canvas/NodeGenerateFailedOverlay';
import { NodeMediaReplaceButton } from '@/components/canvas/NodeMediaReplaceButton';
import { NodePromptControls } from '@/components/canvas/NodePromptControls';
import { ELEMENT_STATUS_FAILED, ELEMENT_STATUS_PROCESSING } from '@/types/task';

function NodeTypeIcon({ type }: { type: CanvasNodeData['type'] }) {
  if (type === 'video') return <PlayCircleOutlined className="base-tag-icon" />;
  if (type === 'text') return <FontSizeOutlined className="base-tag-icon" />;
  return <FileImageOutlined className="base-tag-icon" />;
}

function VideoToolbarPanel({ onReplace, onDownload }: { onReplace?: () => void; onDownload?: () => void }) {
  return (
    <div className="canvas-toolbar nodrag nopan">
      <button type="button" className="canvas-toolbar-replace-button" onClick={onReplace}>
        <SwapOutlined /> 替换
      </button>
      <button type="button" className="canvas-toolbar-download-button" onClick={onDownload}>
        <DownloadOutlined /> 下载
      </button>
    </div>
  );
}

function ImageNodeBody({
  id,
  data,
  selected,
}: Pick<NodeProps, 'id' | 'data' | 'selected'>) {
  const upload = useCanvasUploadContext();
  const actions = useCanvasNodeActions();
  const { selectedTool, isModifierKeyPressed, onCoordinateClick } = useCanvasAnnotationContext();
  const d = data as unknown as CanvasNodeData;
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(d.label);
  const w = d.width ?? NODE_SIZE.image.width;
  const h = d.height ?? NODE_SIZE.image.height;
  const hasImage = !!d.imageUrl;
  const isFailed = d.status === ELEMENT_STATUS_FAILED;
  /** 生成中/失败态禁止空态 file input，避免点击误开系统文件选择器 */
  const isMediaBusy =
    !!d.isUploading ||
    !!d.isGenerating ||
    d.status === ELEMENT_STATUS_PROCESSING ||
    isFailed;
  // SOURCE: BN — 标注工具 或 ⌘/Ctrl 按下（选择工具下「图片标注」）
  const annotationMode = selectedTool === 'annotation' || !!isModifierKeyPressed;

  const handleReplace = () => upload?.openImageUpload(id);
  const handlePreview = () => {
    if (!d.imageUrl) return;
    actions?.openMediaPreview?.({
      nodeId: id,
      mediaUrl: d.imageUrl,
      mediaType: 'image',
      label,
    });
  };

  const handleAnnotateClick = (e: MouseEvent) => {
    if (!annotationMode || !hasImage || d.isUploading || !onCoordinateClick) return;
    if (d.status === ELEMENT_STATUS_PROCESSING || d.status === ELEMENT_STATUS_FAILED) return;
    e.stopPropagation();
    onCoordinateClick({
      clientX: e.clientX,
      clientY: e.clientY,
      elementId: id,
    });
  };

  const commitLabel = () => {
    setEditing(false);
    d.label = label.trim() || d.label;
  };

  return (
    <>
      <NodeToolbar isVisible={!!selected && !isFailed} position={Position.Top} offset={12}>
        <ImageNodeToolbar
          nodeId={id}
          imageUrl={d.imageUrl}
          nodeLabel={label}
          hasImage={hasImage}
        />
      </NodeToolbar>

      <div
        className={`base-node ${selected ? 'selected' : ''}`}
        style={{ width: w, height: h }}
      >
        <Handle type="target" position={Position.Left} className="base-node-handle" id="target" />
        <Handle type="source" position={Position.Right} className="base-node-handle" id="source" />

        <div className="base-node-content">
          {d.nodeStatus === 'input' && <div className="base-node-status-tag input">必填</div>}
          {d.nodeStatus === 'output' && <div className="base-node-status-tag output">结果</div>}

          <div className={`base-node-header nodrag nopan ${selected ? 'visible' : ''}`}>
            <div className="base-node-header-left">
              <NodeTypeIcon type="image" />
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
                  className="node-name nodrag"
                  onDoubleClick={() => setEditing(true)}
                >
                  {label}
                </div>
              )}
            </div>
          </div>

          <div
            className={`image-node-content ${annotationMode ? 'annotation-mode' : ''}`}
            onClick={handleAnnotateClick}
          >
            {!hasImage && !isMediaBusy && (
              <label
                className="base-node-empty border-none bg-transparent cursor-pointer w-full h-full nodrag nopan node-empty-upload"
                aria-label="上传图片"
              >
                <input
                  type="file"
                  accept="image/*"
                  className="node-empty-file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) upload?.acceptImageFile(file, id);
                  }}
                />
                <FileImageOutlined className="base-node-empty-icon" />
              </label>
            )}
            {!hasImage && isMediaBusy && !isFailed && (
              <div className="base-node-empty border-none bg-transparent w-full h-full" aria-busy>
                <FileImageOutlined className="base-node-empty-icon" />
              </div>
            )}
            {(hasImage || d.isUploading) && !isFailed && (
              <MediaHoverHint
                visible={hasImage && !isMediaBusy}
                annotationMode={annotationMode}
              >
                <img
                  src={d.imageUrl}
                  alt={label}
                  className={`image-node-img ${isMediaBusy ? 'is-uploading' : ''}`}
                  draggable={false}
                  onDoubleClick={(e) => {
                    if (annotationMode) return;
                    e.stopPropagation();
                    if (!isMediaBusy) handlePreview();
                  }}
                />
              </MediaHoverHint>
            )}
            {d.isUploading && (
              <div className="image-node-upload-overlay nodrag nopan" aria-live="polite">
                <span className="image-node-upload-text">上传中...</span>
                {typeof d.uploadProgress === 'number' && (
                  <span className="image-node-upload-progress">{d.uploadProgress}%</span>
                )}
              </div>
            )}
            {isFailed && (
              <NodeGenerateFailedOverlay
                canRetry={!String(d.error ?? '').includes('合规检测')}
                errorMessage={d.error}
                onCancel={() => actions?.dismissGenerateFailed?.(id)}
                onRetry={() => void actions?.retryGenerateFailed?.(id)}
                retrying={actions?.isRetryingGenerateFailed?.(id)}
              />
            )}
            {selected && hasImage && !isMediaBusy && !annotationMode && (
              <NodeMediaReplaceButton label="替换图片" onClick={handleReplace} />
            )}
          </div>
        </div>

        {/* SOURCE: base-node-loading — 全节点生成中蒙层（对齐原站 V&&D） */}
        {(d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING) && !d.isUploading && !isFailed && (
          <div className="base-node-loading nodrag nopan" aria-live="polite">
            <div className="base-node-loading-text">生成中...</div>
          </div>
        )}

        <NodePromptControls
          nodeId={id}
          selected={!!selected}
          mediaType="image"
          prompt={d.prompt}
          imageUrl={d.imageUrl}
          genSettings={d.genSettings}
          showFooter={hasImage && !d.isUploading && !isFailed}
        />
      </div>
    </>
  );
}

function MediaNode({ id, data, selected, type }: NodeProps & { type: CanvasNodeData['type'] }) {
  if (type === 'image') {
    return <ImageNodeBody id={id} data={data} selected={selected} />;
  }

  const upload = useCanvasUploadContext();
  const actions = useCanvasNodeActions();
  const d = data as unknown as CanvasNodeData;
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(d.label);
  const w = d.width ?? NODE_SIZE[type === 'text' ? 'text' : 'video'].width;
  const h = d.height ?? NODE_SIZE[type === 'text' ? 'text' : 'video'].height;
  const hasVideo = !!d.videoUrl;
  const isMediaBusy =
    !!d.isUploading || !!d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING;

  const handleReplace = () => upload?.openVideoUpload(id);
  const handlePreview = () => {
    if (!d.videoUrl) return;
    actions?.openMediaPreview?.({
      nodeId: id,
      mediaUrl: d.videoUrl,
      mediaType: 'video',
      label,
    });
  };

  const commitLabel = () => {
    setEditing(false);
    d.label = label.trim() || d.label;
  };

  return (
    <>
      {type === 'video' && (
        <NodeToolbar isVisible={!!selected} position={Position.Top} offset={12}>
          <VideoToolbarPanel
            onReplace={handleReplace}
            onDownload={() => d.videoUrl && actions?.downloadNode(d.videoUrl, label)}
          />
        </NodeToolbar>
      )}

      <div className={`base-node ${selected ? 'selected' : ''}`} style={{ width: w, height: h }}>
        <Handle type="target" position={Position.Left} className="base-node-handle" id="target" />
        <Handle type="source" position={Position.Right} className="base-node-handle" id="source" />

        <div className="base-node-content">
          <div className={`base-node-header nodrag nopan ${selected ? 'visible' : ''}`}>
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
                <div aria-label="节点名称" className="node-name nodrag" onDoubleClick={() => setEditing(true)}>
                  {label}
                </div>
              )}
            </div>
          </div>

          <div className={`image-node-content ${type === 'text' ? 'text-node-content' : ''}`}>
            {!hasVideo && !isMediaBusy && type === 'video' && (
              <label
                className="base-node-empty border-none bg-transparent cursor-pointer w-full h-full nodrag nopan node-empty-upload"
                aria-label="上传视频"
              >
                <input
                  type="file"
                  accept="video/*"
                  className="node-empty-file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) upload?.acceptVideoFile(file, id);
                  }}
                />
                <FileImageOutlined className="base-node-empty-icon" />
              </label>
            )}
            {!hasVideo && isMediaBusy && type === 'video' && (
              <div className="base-node-empty border-none bg-transparent w-full h-full" aria-busy>
                <FileImageOutlined className="base-node-empty-icon" />
              </div>
            )}
            {(hasVideo || d.isUploading) && type === 'video' && (
              <MediaHoverHint visible={hasVideo && !isMediaBusy}>
                <video
                  src={d.videoUrl}
                  className={`image-node-img nodrag nopan ${isMediaBusy ? 'is-uploading' : ''}`}
                  controls={!isMediaBusy}
                  muted
                  playsInline
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (!isMediaBusy) handlePreview();
                  }}
                />
              </MediaHoverHint>
            )}
            {d.isUploading && type === 'video' && (
              <div className="image-node-upload-overlay nodrag nopan" aria-live="polite">
                <span className="image-node-upload-text">上传中...</span>
                {typeof d.uploadProgress === 'number' && (
                  <span className="image-node-upload-progress">{d.uploadProgress}%</span>
                )}
              </div>
            )}
            {selected && hasVideo && !d.isUploading && type === 'video' && (
              <NodeMediaReplaceButton label="替换视频" onClick={handleReplace} />
            )}
            {type === 'text' && (
              <div className="text-node-body nodrag nopan">
                <p className="text-node-prompt">{d.prompt || '输入文本提示词'}</p>
              </div>
            )}
          </div>
        </div>

        {(d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING) &&
          !d.isUploading &&
          type === 'video' && (
          <div className="base-node-loading nodrag nopan" aria-live="polite">
            <div className="base-node-loading-text">生成中...</div>
          </div>
        )}

        {type === 'video' && (
          <NodePromptControls
            nodeId={id}
            selected={!!selected}
            mediaType="video"
            prompt={d.prompt}
            videoUrl={d.videoUrl}
            genSettings={d.genSettings}
            showFooter={hasVideo && !d.isUploading}
          />
        )}
      </div>
    </>
  );
}

/** 必须订阅 annotation Context：外层 memo 若无 reader，工具切换不会刷新节点 */
export const ImageNode = memo((props: NodeProps) => {
  useCanvasAnnotationContext();
  return <MediaNode {...props} type="image" />;
});
ImageNode.displayName = 'ImageNode';

export const VideoNode = memo((props: NodeProps) => {
  useCanvasAnnotationContext();
  return <MediaNode {...props} type="video" />;
});
VideoNode.displayName = 'VideoNode';

export const TextNode = memo((props: NodeProps) => <MediaNode {...props} type="text" />);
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
    <div className={`group-node ${selected ? 'selected' : ''}`} style={{ width: w, height: h }}>
      <Handle type="target" position={Position.Left} className="base-node-handle" />
      <Handle type="source" position={Position.Right} className="base-node-handle" />
      <div className="group-node-header nodrag nopan">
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
          <div className="group-node-name nodrag" onDoubleClick={() => setEditing(true)}>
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
