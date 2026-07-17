/**
 * [INPUT]: 依赖 @xyflow/react、CanvasUploadContext、CanvasNodeActions、nodeLoadingText、ImageNodeToolbar、NodeConnectHandles、TextNodeEditor、CanvasToolbarIcons
 * [OUTPUT]: 对外提供 ImageNode、VideoNode、TextNode、GroupNode、nodeTypes
 * [POS]: canvas 节点渲染器；生成遮罩文案按 task type/status（SOURCE BN/cX）；含 loading-scan
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo, useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { NodeToolbar, Position, useStore, type NodeProps } from '@xyflow/react';
import { Input } from 'antd';
import { SwapOutlined, DownloadOutlined } from '@ant-design/icons';
import type { CanvasNodeData } from '@/types';
import { NODE_SIZE, useCanvasStore } from '@/store/canvasStore';
import { useCanvasUploadContext } from '@/contexts/CanvasUploadContext';
import { useCanvasNodeActions } from '@/contexts/CanvasNodeActionsContext';
import { useCanvasAnnotationContext } from '@/contexts/CanvasAnnotationContext';
import { ImageNodeToolbar } from '@/components/canvas/ImageNodeToolbar';
import { MediaHoverHint } from '@/components/canvas/MediaHoverHint';
import { NodeConnectHandles } from '@/components/canvas/NodeConnectHandles';
import { NodeGenerateFailedOverlay } from '@/components/canvas/NodeGenerateFailedOverlay';
import { NodeMediaReplaceButton } from '@/components/canvas/NodeMediaReplaceButton';
import { NodePromptControls } from '@/components/canvas/NodePromptControls';
import { TextNodeEditor } from '@/components/canvas/TextNodeEditor';
import {
  IconNodeEmptyImage,
  IconNodeEmptyVideo,
  IconNodeTagImage,
  IconNodeTagText,
  IconNodeTagVideo,
} from '@/components/canvas/CanvasToolbarIcons';
import {
  ELEMENT_STATUS_CANCELLED,
  ELEMENT_STATUS_FAILED,
  ELEMENT_STATUS_PROCESSING,
  ELEMENT_STATUS_SUCCESS,
} from '@/types/task';
import {
  resolveImageNodeLoadingText,
  resolveVideoNodeLoadingText,
} from '@/utils/nodeLoadingText';

/** 多选时隐藏顶栏（SOURCE: ax !r） */
function useIsMultiSelection() {
  return useStore((state) => {
    let count = 0;
    for (const node of state.nodeLookup.values()) {
      if (node.selected) {
        count += 1;
        if (count > 1) return true;
      }
    }
    return false;
  });
}

/**
 * 图片顶栏：有媒体即可（「添加文件」上传后立刻可操作；空「添加节点」不出条）
 * 视频顶栏：对齐 ax T&&n&&c，仅 Success|Cancelled（上传视频 status≠Success，不弹替换/下载）
 */
function useShowImageTopToolbar(
  selected: boolean,
  hasImage: boolean,
  failed: boolean,
  dragging: boolean,
) {
  const isMultiSelection = useIsMultiSelection();
  return !!selected && hasImage && !failed && !dragging && !isMultiSelection;
}

function useShowVideoTopToolbar(
  selected: boolean,
  hasVideo: boolean,
  status: number | undefined,
  dragging: boolean,
) {
  const isMultiSelection = useIsMultiSelection();
  const settled =
    status === ELEMENT_STATUS_SUCCESS || status === ELEMENT_STATUS_CANCELLED;
  return !!selected && hasVideo && settled && !dragging && !isMultiSelection;
}

function patchNodeData(id: string, patch: Partial<CanvasNodeData>) {
  useCanvasStore.getState().updateNodes((nds) =>
    nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
  );
}

function NodeTypeIcon({ type }: { type: CanvasNodeData['type'] }) {
  if (type === 'video') return <IconNodeTagVideo className="base-tag-icon" />;
  if (type === 'text') return <IconNodeTagText className="base-tag-icon" />;
  return <IconNodeTagImage className="base-tag-icon" />;
}

function NodeNameHeader({
  type,
  selected,
  label,
  onLabelChange,
}: {
  type: CanvasNodeData['type'];
  selected: boolean;
  label: string;
  onLabelChange: (next: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label);

  useEffect(() => {
    if (!editing) setDraft(label);
  }, [label, editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim() || label;
    setDraft(next);
    if (next !== label) onLabelChange(next);
  };

  return (
    <div className={`base-node-header nodrag nopan ${selected ? 'visible' : ''}`}>
      <div className="base-node-header-left">
        <NodeTypeIcon type={type} />
        {editing ? (
          <Input
            aria-label="节点名称编辑"
            className="node-name-input nodrag"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={100}
            onBlur={commit}
            onPressEnter={commit}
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
  );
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

function EmptySlot({ icon }: { icon: ReactNode }) {
  return <div className="base-node-empty">{icon}</div>;
}

function ImageNodeBody({
  id,
  data,
  selected,
  dragging,
}: Pick<NodeProps, 'id' | 'data' | 'selected' | 'dragging'>) {
  const upload = useCanvasUploadContext();
  const actions = useCanvasNodeActions();
  const { selectedTool, isModifierKeyPressed, onCoordinateClick } = useCanvasAnnotationContext();
  const d = data as unknown as CanvasNodeData;
  const label = d.label || '图片';
  const w = d.width ?? NODE_SIZE.image.width;
  const h = d.height ?? NODE_SIZE.image.height;
  const hasImage = !!d.imageUrl;
  const isFailed = d.status === ELEMENT_STATUS_FAILED;
  const isMediaBusy =
    !!d.isUploading ||
    !!d.isGenerating ||
    d.status === ELEMENT_STATUS_PROCESSING ||
    isFailed;
  const annotationMode = selectedTool === 'annotation' || !!isModifierKeyPressed;
  const showTopToolbar = useShowImageTopToolbar(
    !!selected,
    hasImage,
    isFailed,
    !!dragging,
  );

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

  return (
    <>
      <NodeToolbar isVisible={showTopToolbar} position={Position.Top} offset={12}>
        <ImageNodeToolbar
          nodeId={id}
          imageUrl={d.imageUrl}
          nodeLabel={label}
          hasImage={hasImage}
        />
      </NodeToolbar>

      <div className={`base-node ${selected ? 'selected' : ''}`} style={{ width: w, height: h }}>
        <NodeConnectHandles />

        <div className="base-node-content">
          {d.nodeStatus === 'input' && <div className="base-node-status-tag input">必填</div>}
          {d.nodeStatus === 'output' && <div className="base-node-status-tag output">结果</div>}

          <NodeNameHeader
            type="image"
            selected={!!selected}
            label={label}
            onLabelChange={(next) => patchNodeData(id, { label: next })}
          />

          <div
            className={`image-node-content ${annotationMode ? 'annotation-mode' : ''}`}
            onClick={handleAnnotateClick}
          >
            {!hasImage && !isFailed && !d.isUploading && (
              <EmptySlot icon={<IconNodeEmptyImage className="base-node-empty-icon" />} />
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

        {(d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING) && !d.isUploading && !isFailed && (
          <div className="base-node-loading nodrag nopan" aria-live="polite">
            <div className="loading-scan" aria-hidden />
            <div className="base-node-loading-text">{resolveImageNodeLoadingText(d)}</div>
          </div>
        )}

        <NodePromptControls
          nodeId={id}
          selected={!!selected}
          mediaType="image"
          prompt={d.prompt}
          imageUrl={d.imageUrl}
          genSettings={d.genSettings}
          showFooter={!d.isUploading && !isFailed}
        />
      </div>
    </>
  );
}

function VideoNodeBody({
  id,
  data,
  selected,
  dragging,
}: Pick<NodeProps, 'id' | 'data' | 'selected' | 'dragging'>) {
  const upload = useCanvasUploadContext();
  const actions = useCanvasNodeActions();
  const d = data as unknown as CanvasNodeData;
  const label = d.label || '视频';
  const w = d.width ?? NODE_SIZE.video.width;
  const h = d.height ?? NODE_SIZE.video.height;
  const hasVideo = !!d.videoUrl;
  const isMediaBusy =
    !!d.isUploading || !!d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING;
  const showTopToolbar = useShowVideoTopToolbar(
    !!selected,
    hasVideo,
    d.status,
    !!dragging,
  );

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

  return (
    <>
      <NodeToolbar isVisible={showTopToolbar} position={Position.Top} offset={12}>
        <VideoToolbarPanel
          onReplace={handleReplace}
          onDownload={() => d.videoUrl && actions?.downloadNode(d.videoUrl, label)}
        />
      </NodeToolbar>

      <div
        className={`base-node video-node-wrapper ${selected ? 'selected' : ''}`}
        style={{ width: w, height: h }}
      >
        <NodeConnectHandles />

        <div className="base-node-content">
          <NodeNameHeader
            type="video"
            selected={!!selected}
            label={label}
            onLabelChange={(next) => patchNodeData(id, { label: next })}
          />

          <div className="image-node-content video-node-content">
            <div className="video-node-background" />
            {!hasVideo && !d.isUploading && (
              <EmptySlot icon={<IconNodeEmptyVideo className="base-node-empty-icon" />} />
            )}
            {(hasVideo || d.isUploading) && (
              <MediaHoverHint visible={hasVideo && !isMediaBusy}>
                <video
                  src={d.videoUrl}
                  className={`image-node-img video-node-video nodrag nopan ${isMediaBusy ? 'is-uploading' : ''}`}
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
            {d.isUploading && (
              <div className="image-node-upload-overlay nodrag nopan" aria-live="polite">
                <span className="image-node-upload-text">上传中...</span>
                {typeof d.uploadProgress === 'number' && (
                  <span className="image-node-upload-progress">{d.uploadProgress}%</span>
                )}
              </div>
            )}
            {selected && hasVideo && !d.isUploading && (
              <NodeMediaReplaceButton label="替换视频" onClick={handleReplace} />
            )}
          </div>
        </div>

        {(d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING) && !d.isUploading && (
          <div className="base-node-loading nodrag nopan" aria-live="polite">
            <div className="loading-scan" aria-hidden />
            <div className="base-node-loading-text">{resolveVideoNodeLoadingText(d)}</div>
          </div>
        )}

        <NodePromptControls
          nodeId={id}
          selected={!!selected}
          mediaType="video"
          prompt={d.prompt}
          videoUrl={d.videoUrl}
          genSettings={d.genSettings}
          showFooter={!d.isUploading}
        />
      </div>
    </>
  );
}

function TextNodeBody({
  id,
  data,
  selected,
}: Pick<NodeProps, 'id' | 'data' | 'selected'>) {
  const d = data as unknown as CanvasNodeData;
  const label = d.label || '文本';
  const w = d.width ?? NODE_SIZE.text.width;
  const h = d.height ?? NODE_SIZE.text.height;
  const isBusy = !!d.isGenerating || d.status === ELEMENT_STATUS_PROCESSING;

  return (
    <div className={`base-node ${selected ? 'selected' : ''}`} style={{ width: w, height: h }}>
      <NodeConnectHandles />

      <div className="base-node-content">
        <NodeNameHeader
          type="text"
          selected={!!selected}
          label={label}
          onLabelChange={(next) => patchNodeData(id, { label: next })}
        />

        <div className={`text-node-content ${selected ? 'nowheel' : ''}`}>
          <div className="text-node-background" />
          <div className="text-node-display">
            <TextNodeEditor
              content={d.prompt ?? ''}
              disabled={isBusy}
              placeholder={isBusy ? '' : '双击开始编辑...'}
              onSave={(value) => {
                const next = value.trim();
                if (next !== (d.prompt ?? '').trim()) {
                  patchNodeData(id, { prompt: next });
                }
              }}
            />
          </div>
        </div>
      </div>

      {isBusy && (
        <div className="base-node-loading nodrag nopan" aria-live="polite">
          <div className="loading-scan" aria-hidden />
          <div className="base-node-loading-text">任务进行中...</div>
        </div>
      )}

      <NodePromptControls
        nodeId={id}
        selected={!!selected}
        mediaType="text"
        prompt={d.prompt}
        genSettings={d.genSettings}
        showFooter={!isBusy}
      />
    </div>
  );
}

/** 必须订阅 annotation Context：外层 memo 若无 reader，工具切换不会刷新节点 */
export const ImageNode = memo((props: NodeProps) => {
  useCanvasAnnotationContext();
  return (
    <ImageNodeBody
      id={props.id}
      data={props.data}
      selected={props.selected}
      dragging={props.dragging}
    />
  );
});
ImageNode.displayName = 'ImageNode';

export const VideoNode = memo((props: NodeProps) => {
  useCanvasAnnotationContext();
  return (
    <VideoNodeBody
      id={props.id}
      data={props.data}
      selected={props.selected}
      dragging={props.dragging}
    />
  );
});
VideoNode.displayName = 'VideoNode';

export const TextNode = memo((props: NodeProps) => (
  <TextNodeBody id={props.id} data={props.data} selected={props.selected} />
));
TextNode.displayName = 'TextNode';

export const GroupNode = memo(({ id, data, selected }: NodeProps) => {
  const d = data as unknown as CanvasNodeData;
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(d.label || '分组');
  const w = d.width ?? NODE_SIZE.group.width;
  const h = d.height ?? NODE_SIZE.group.height;

  useEffect(() => {
    if (!editing) setLabel(d.label || '分组');
  }, [d.label, editing]);

  const commit = () => {
    setEditing(false);
    const next = label.trim() || '分组';
    setLabel(next);
    if (next !== (d.label || '分组')) patchNodeData(id, { label: next });
  };

  return (
    <div className={`group-node ${selected ? 'selected' : ''}`} style={{ width: w, height: h }}>
      <NodeConnectHandles />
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
