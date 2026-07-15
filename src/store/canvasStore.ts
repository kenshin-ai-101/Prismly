/**
 * [INPUT]: 依赖 @/types 的 CanvasNodeData、ChatMessage、ChatSession
 * [OUTPUT]: 对外提供 useCanvasStore（Zustand 画布、会话与消息状态）、markProjectLoaded、NODE_SIZE（空节点 500²）、DEMO 占位 URL
 * [POS]: store 层的画布运行时内存态；拓扑持久化由 useCanvasSync + canvasPersistApi 负责，媒体 URL 在 COS；有媒体时显示尺寸经 nodeDisplaySize.Ra
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData, ChatMessage, ChatSession } from '@/types';
import type { SetStateAction } from 'react';

/** SOURCE: bundle un={IMAGE/VIDEO:500×500, TEXT:500×300}；有媒体时再经 Ra() 短边贴 500 */
export const NODE_SIZE = {
  image: { width: 500, height: 500 },
  video: { width: 500, height: 500 },
  text: { width: 500, height: 300 },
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
  /** 当前画布内存态绑定的项目 id，切换项目时清空节点 */
  loadedProjectId: string | null;
  setNodes: (nodes: Node<CanvasNodeData>[]) => void;
  updateNodes: (updater: SetStateAction<Node<CanvasNodeData>[]>) => void;
  setEdges: (edges: Edge[]) => void;
  updateEdges: (updater: SetStateAction<Edge[]>) => void;
  addMessage: (msg: ChatMessage) => void;
  updateMessage: (id: string, patch: string | Partial<ChatMessage>) => void;
  setMessages: (messages: ChatMessage[]) => void;
  setSessions: (sessions: ChatSession[]) => void;
  replaceAgentState: (payload: {
    sessions: ChatSession[];
    selectedSessionId: string;
    messages: ChatMessage[];
  }) => void;
  addSession: (name: string) => string;
  selectSession: (id: string) => void;
  renameSession: (id: string, name: string) => void;
  resetCanvas: () => void;
  markProjectLoaded: (projectId: string) => void;
}

const emptyCanvasState = {
  nodes: [] as Node<CanvasNodeData>[],
  edges: [] as Edge[],
  messages: [] as ChatMessage[],
  sessions: [] as ChatSession[],
  selectedSessionId: '',
};

export const useCanvasStore = create<CanvasStore>((set, get) => ({
  ...emptyCanvasState,
  loadedProjectId: null,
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
  updateMessage: (id, patch) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id
          ? typeof patch === 'string'
            ? { ...m, content: patch }
            : { ...m, ...patch }
          : m,
      ),
    })),
  setMessages: (messages) => set({ messages }),
  setSessions: (sessions) => set({ sessions }),
  replaceAgentState: ({ sessions, selectedSessionId, messages }) =>
    set({ sessions, selectedSessionId, messages }),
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
    set({ selectedSessionId: id });
  },
  renameSession: (id, name) =>
    set((s) => ({
      sessions: s.sessions.map((sess) => (sess.id === id ? { ...sess, name } : sess)),
    })),
  resetCanvas: () =>
    set({
      ...emptyCanvasState,
      loadedProjectId: null,
    }),
  markProjectLoaded: (projectId) => set({ loadedProjectId: projectId }),
}));

export { DEMO_INPUT, DEMO_OUTPUT };
