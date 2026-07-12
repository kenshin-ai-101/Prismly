/**
 * [INPUT]: 依赖 antd Tooltip、CanvasNodeActionsContext、react 键盘/变换状态
 * [OUTPUT]: 对外提供 CanvasMediaPreviewOverlay 画布内媒体预览与变换工具条
 * [POS]: CanvasPage 挂载的全屏预览层（fixed 覆盖工作区含 Agent 会话栏），双击节点后放大媒体并支持变换
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DownloadOutlined,
  RotateLeftOutlined,
  RotateRightOutlined,
  SwapOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import { Tooltip } from 'antd';
import { useCanvasNodeActions } from '@/contexts/CanvasNodeActionsContext';

export interface CanvasMediaPreviewState {
  nodeId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  label: string;
}

interface CanvasMediaPreviewOverlayProps {
  preview: CanvasMediaPreviewState | null;
  onClose: () => void;
}

interface PreviewTransform {
  scale: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

const DEFAULT_TRANSFORM: PreviewTransform = {
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
};

const MIN_SCALE = 0.25;
const MAX_SCALE = 4;

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

export function CanvasMediaPreviewOverlay({ preview, onClose }: CanvasMediaPreviewOverlayProps) {
  const actions = useCanvasNodeActions();
  const [transform, setTransform] = useState<PreviewTransform>(DEFAULT_TRANSFORM);

  useEffect(() => {
    if (preview) setTransform(DEFAULT_TRANSFORM);
  }, [preview?.nodeId, preview?.mediaUrl]);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, onClose]);

  const mediaStyle = useMemo(
    () => ({
      transform: `rotate(${transform.rotation}deg) scaleX(${transform.flipX ? -transform.scale : transform.scale}) scaleY(${transform.flipY ? -transform.scale : transform.scale})`,
    }),
    [transform],
  );

  const handleDownload = useCallback(() => {
    if (!preview) return;
    const ext = preview.mediaType === 'video' ? '.mp4' : '.png';
    const name = preview.label?.trim() || `media-${preview.nodeId}`;
    actions?.downloadNode(preview.mediaUrl, name.includes('.') ? name : `${name}${ext}`);
  }, [actions, preview]);

  if (!preview) return null;

  const toolbarBtn = (title: string, icon: ReactNode, onClick: () => void) => (
    <Tooltip title={title} placement="top">
      <button type="button" className="canvas-media-preview-tool-btn nodrag nopan" onClick={onClick}>
        {icon}
      </button>
    </Tooltip>
  );

  return (
    <div
      className="canvas-media-preview-backdrop nodrag nopan"
      role="dialog"
      aria-modal="true"
      aria-label="媒体预览"
      onClick={onClose}
    >
      <div className="canvas-media-preview-stage" onClick={(e) => e.stopPropagation()}>
        <div className="canvas-media-preview-viewport">
          <div className="canvas-media-preview-transform" style={mediaStyle}>
            {preview.mediaType === 'video' ? (
              <video
                src={preview.mediaUrl}
                className="canvas-media-preview-media"
                controls
                autoPlay
                playsInline
              />
            ) : (
              <img
                src={preview.mediaUrl}
                alt={preview.label}
                className="canvas-media-preview-media"
                draggable={false}
              />
            )}
          </div>
        </div>

        <div className="canvas-media-preview-toolbar canvas-toolbar nodrag nopan">
          {toolbarBtn(
            '上下翻转',
            <SwapOutlined className="canvas-media-preview-flip-v" />,
            () => setTransform((t) => ({ ...t, flipY: !t.flipY })),
          )}
          {toolbarBtn(
            '左右翻转',
            <SwapOutlined />,
            () => setTransform((t) => ({ ...t, flipX: !t.flipX })),
          )}
          {toolbarBtn(
            '顺时针旋转',
            <RotateRightOutlined />,
            () => setTransform((t) => ({ ...t, rotation: t.rotation + 90 })),
          )}
          {toolbarBtn(
            '逆时针旋转',
            <RotateLeftOutlined />,
            () => setTransform((t) => ({ ...t, rotation: t.rotation - 90 })),
          )}
          <span className="canvas-toolbar-divider" aria-hidden />
          {toolbarBtn(
            '放大',
            <ZoomInOutlined />,
            () => setTransform((t) => ({ ...t, scale: clampScale(t.scale * 1.25) })),
          )}
          {toolbarBtn(
            '缩小',
            <ZoomOutOutlined />,
            () => setTransform((t) => ({ ...t, scale: clampScale(t.scale / 1.25) })),
          )}
          <span className="canvas-toolbar-divider" aria-hidden />
          {toolbarBtn('下载', <DownloadOutlined />, handleDownload)}
        </div>
      </div>
    </div>
  );
}
