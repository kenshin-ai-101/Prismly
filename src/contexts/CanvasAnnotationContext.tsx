/**
 * [INPUT]: 依赖 react Context、CanvasTool、AnnotationCoordinateClick
 * [OUTPUT]: 对外提供 CanvasAnnotationContext / useCanvasAnnotationContext
 * [POS]: 把标记工具态 / ⌘ 临时标注态与坐标点击回调注入 FlowNodes，避免污染 node.data
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext } from 'react';
import type { CanvasTool } from '@/types';
import type { AnnotationCoordinateClick } from '@/types/annotation';

export interface CanvasAnnotationContextValue {
  selectedTool: CanvasTool;
  /** SOURCE: isModifierKeyPressed — 选择工具下 ⌘/Ctrl 临时进入标注点击 */
  isModifierKeyPressed?: boolean;
  onCoordinateClick?: (payload: AnnotationCoordinateClick) => void;
}

const CanvasAnnotationContext = createContext<CanvasAnnotationContextValue>({
  selectedTool: 'select',
  isModifierKeyPressed: false,
});

export function useCanvasAnnotationContext() {
  return useContext(CanvasAnnotationContext);
}

export const CanvasAnnotationProvider = CanvasAnnotationContext.Provider;
