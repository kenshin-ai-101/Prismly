/**
 * [INPUT]: 依赖 react createContext
 * [OUTPUT]: 对外提供 CanvasUploadContext、useCanvasUploadContext
 * [POS]: canvas 节点层上传动作注入，解耦 FlowNodes 与 useCanvasUpload hook
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext } from 'react';

export interface CanvasUploadContextValue {
  openImageUpload: (nodeId?: string) => void;
  openVideoUpload: (nodeId?: string) => void;
  acceptImageFile: (file: File, nodeId?: string) => void;
  acceptVideoFile: (file: File, nodeId?: string) => void;
}

export const CanvasUploadContext = createContext<CanvasUploadContextValue | null>(null);

export function useCanvasUploadContext() {
  return useContext(CanvasUploadContext);
}
