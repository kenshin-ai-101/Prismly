/**
 * [INPUT]: 依赖 @/types 的 CanvasNodeData、ChatMessage、ChatSession
 * [OUTPUT]: 对外提供 useCanvasStore（Zustand 画布、会话与消息状态）
 * [POS]: store 层的画布运行时状态，被 Canvas 页与 Agent 抽屉消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData, ChatMessage, ChatSession } from '@/types';
import type { SetStateAction } from 'react';

/** SOURCE: bundle 默认图片节点尺寸 Ra() 量级 */
export const NODE_SIZE = {
  image: { width: 280, height: 360 },
  video: { width: 320, height: 180 },
  text: { width: 300, height: 200 },
  group: { width: 520, height: 420 },
} as const;

const DEMO_INPUT =
  'https://cdn-static.skildart.cn/homepage_showcase/hero.png';
const DEMO_OUTPUT =
  'https://cdn-static.skildart.cn/homepage_showcase/hero1.png';

interface CanvasStore {
  nodes: Node<CanvasNodeData>[];
  edges: Edge[];
  sessions: ChatSession[];
  selectedSessionId: string;
  messages: ChatMessage[];
  setNodes: (nodes: Node<CanvasNodeData>[]) => void;
  updateNodes: (updater: SetStateAction<Node<CanvasNodeData>[]>) => void;
  setEdges: (edges: Edge[]) => void;
  updateEdges: (updater: SetStateAction<Edge[]>) => void;
  addMessage: (msg: ChatMessage) => void;
  updateMessage: (id: string, content: string) => void;
  addSession: (name: string) => string;
  selectSession: (id: string) => void;
  renameSession: (id: string, name: string) => void;
  resetCanvas: () => void;
}

const defaultNodes: Node<CanvasNodeData>[] = [
  {
    id: 'input-1',
    type: 'imageNode',
    position: { x: 180, y: 140 },
    data: {
      type: 'image',
      label: '商品图',
      prompt: '上传商品参考图',
      nodeStatus: 'input',
      imageUrl: DEMO_INPUT,
      width: NODE_SIZE.image.width,
      height: NODE_SIZE.image.height,
    },
  },
  {
    id: 'output-1',
    type: 'imageNode',
    position: { x: 560, y: 140 },
    data: {
      type: 'image',
      label: '生成结果',
      prompt: 'AI 生成输出',
      imageUrl: DEMO_OUTPUT,
      nodeStatus: 'output',
      width: NODE_SIZE.image.width,
      height: NODE_SIZE.image.height,
    },
  },
];

const defaultEdges: Edge[] = [
  { id: 'e1', source: 'input-1', target: 'output-1', type: 'customEdge', animated: true },
];

export const useCanvasStore = create<CanvasStore>((set, get) => ({
  nodes: defaultNodes,
  edges: defaultEdges,
  sessions: [],
  selectedSessionId: '',
  messages: [],
  setNodes: (nodes) => set({ nodes }),
  updateNodes: (updater) =>
    set((s) => ({
      nodes: typeof updater === 'function' ? updater(s.nodes) : updater,
    })),
  setEdges: (edges) => set({ edges }),
  updateEdges: (updater) =>
    set((s) => ({
      edges: typeof updater === 'function' ? updater(s.edges) : updater,
    })),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  updateMessage: (id, content) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, content } : m)),
    })),
  addSession: (name) => {
    const id = `session-${Date.now()}`;
    set((s) => ({
      sessions: [...s.sessions, { id, name, createdAt: Date.now() }],
      selectedSessionId: id,
      messages: [],
    }));
    return id;
  },
  selectSession: (id) => {
    if (id === get().selectedSessionId) return;
    set({ selectedSessionId: id, messages: [] });
  },
  renameSession: (id, name) =>
    set((s) => ({
      sessions: s.sessions.map((sess) => (sess.id === id ? { ...sess, name } : sess)),
    })),
  resetCanvas: () =>
    set({
      nodes: defaultNodes,
      edges: defaultEdges,
      messages: [],
      sessions: [],
      selectedSessionId: '',
    }),
}));

export { DEMO_INPUT, DEMO_OUTPUT };
