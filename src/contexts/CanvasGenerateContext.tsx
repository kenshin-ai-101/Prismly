/**
 * [INPUT]: 依赖 react createContext
 * [OUTPUT]: 对外提供 CanvasGenerateContext、useCanvasGenerateContext
 * [POS]: canvas 节点层 AI 生成动作注入，解耦 NodePromptPanel 与 useCanvasGenerate
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext } from 'react';
import type { NodeGenerateSettings } from '@/types/canvasModels';

export interface CanvasGenerateRequest {
  nodeId: string;
  mediaType: 'image' | 'video' | 'text';
  prompt: string;
  model: string;
  count: number;
  params: Record<string, string | number>;
  imageUrl?: string;
  videoUrl?: string;
  genSettings?: NodeGenerateSettings;
}

export interface CanvasGenerateContextValue {
  runGenerate: (request: CanvasGenerateRequest) => Promise<boolean>;
}

export const CanvasGenerateContext = createContext<CanvasGenerateContextValue | null>(null);

export function useCanvasGenerateContext() {
  return useContext(CanvasGenerateContext);
}
