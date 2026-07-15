/**
 * [INPUT]: 依赖 react createContext
 * [OUTPUT]: 对外提供 CanvasNodeActionsContext、useCanvasNodeActions
 * [POS]: canvas 节点动作注入层，对齐原站 pu NodeActions Context
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext } from 'react';
import type { ImageToolKey, ModalImageToolKey } from '@/types/canvasTools';

export interface CanvasMediaPreviewPayload {
  nodeId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  label: string;
}

export interface CanvasNodeActionsValue {
  openTaskModal: (nodeId: string, imageUrl: string, nodeLabel: string, tool: ModalImageToolKey) => void;
  openImageCrop: (nodeId: string, imageUrl: string, nodeLabel: string) => void;
  runDirectTool: (nodeId: string, imageUrl: string, tool: 'matting' | 'optimize') => Promise<void>;
  downloadNode: (url: string, name: string) => void;
  swapImage: (nodeId: string) => void;
  openMediaPreview?: (payload: CanvasMediaPreviewPayload) => void;
  /** SOURCE: zq onCancel — 清除 Failed 遮罩 */
  dismissGenerateFailed?: (nodeId: string) => void;
  /** SOURCE: zq onRetry / Kne.handleRetry */
  retryGenerateFailed?: (nodeId: string) => Promise<void>;
  isRetryingGenerateFailed?: (nodeId: string) => boolean;
  isToolLoading: (nodeId: string, tool: ImageToolKey) => boolean;
  isCropFeatureNew: boolean;
  markCropFeatureViewed: () => void;
}

export const CanvasNodeActionsContext = createContext<CanvasNodeActionsValue | null>(null);

export function useCanvasNodeActions() {
  return useContext(CanvasNodeActionsContext);
}
