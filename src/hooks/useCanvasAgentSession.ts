/**
 * [INPUT]: 依赖 sessionsApi、useCanvasStore
 * [OUTPUT]: 对外提供 useCanvasAgentSession（服务端会话同步 + records 加载）
 * [POS]: canvas Agent 会话编排，对齐原站 Kie/useSession + Gh.list
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { App } from 'antd';
import type { ChatMessage, ChatSession } from '@/types';
import { sessionsApi, type SessionRecord } from '@/services/sessionsApi';
import { useCanvasStore } from '@/store/canvasStore';

function recordToMessage(record: SessionRecord): ChatMessage {
  return {
    id: record.id,
    sender: record.sender,
    content: record.content ?? '',
    toolCalls: record.toolCalls,
    assistantRecordId: record.assistantRecordId ?? record.id,
    tasks: record.tasks,
    messageType: record.type,
    createdAt: new Date(record.createdAt).getTime(),
    // SOURCE: upstream user.data.images[{url}]
    data: record.data,
    annotations: record.annotations,
  };
}

function mapServerSessions(list: ChatSession[]) {
  return list.map((s) => ({ ...s }));
}

export function useCanvasAgentSession(canvasId: string) {
  const { message } = App.useApp();
  const {
    sessions,
    selectedSessionId,
    replaceAgentState,
    selectSession,
    setMessages,
    setSessions,
  } = useCanvasStore();
  const [loadingSessions, setLoadingSessions] = useState(false);
  const bootstrappedRef = useRef(false);

  const loadRecords = useCallback(
    async (sessionId: string) => {
      try {
        const res = await sessionsApi.listRecords(sessionId, 1, 100);
        setMessages(res.data.map(recordToMessage));
      } catch {
        setMessages([]);
      }
    },
    [setMessages],
  );

  const bootstrap = useCallback(async () => {
    if (!canvasId?.trim()) return;
    setLoadingSessions(true);
    try {
      const res = await sessionsApi.listSessions(canvasId, 1, 50);
      let list = mapServerSessions(res.data);
      let selected = list[0]?.id ?? '';

      if (!list.length) {
        const created = await sessionsApi.createSession({
          canvasId,
          name: '未命名会话',
        });
        list = [created];
        selected = created.id;
      }

      replaceAgentState({ sessions: list, selectedSessionId: selected, messages: [] });
      if (selected) await loadRecords(selected);
    } catch {
      message.error('会话加载失败');
    } finally {
      setLoadingSessions(false);
    }
  }, [canvasId, loadRecords, message, replaceAgentState]);

  useEffect(() => {
    bootstrappedRef.current = false;
  }, [canvasId]);

  useEffect(() => {
    if (!canvasId?.trim() || bootstrappedRef.current) return;
    bootstrappedRef.current = true;
    void bootstrap();
  }, [bootstrap, canvasId]);

  const ensureActiveSession = useCallback(async (): Promise<string> => {
    if (selectedSessionId && sessions.some((s) => s.id === selectedSessionId)) {
      return selectedSessionId;
    }
    const created = await sessionsApi.createSession({ canvasId, name: '未命名会话' });
    setSessions([created, ...sessions]);
    selectSession(created.id);
    setMessages([]);
    return created.id;
  }, [canvasId, selectSession, selectedSessionId, sessions, setMessages, setSessions]);

  const handleSelectSession = useCallback(
    async (id: string) => {
      if (id === selectedSessionId) return;
      selectSession(id);
      await loadRecords(id);
    },
    [loadRecords, selectSession, selectedSessionId],
  );

  const handleNewSession = useCallback(async () => {
    try {
      const created = await sessionsApi.createSession({
        canvasId,
        name: `会话 ${sessions.length + 1}`,
      });
      setSessions([created, ...sessions]);
      selectSession(created.id);
      setMessages([]);
      message.success('已创建新会话');
    } catch {
      message.error('创建会话失败');
    }
  }, [canvasId, message, selectSession, sessions, setMessages, setSessions]);

  const handleRenameSession = useCallback(
    async (id: string, name: string) => {
      try {
        await sessionsApi.updateSession({ id, name });
        setSessions(sessions.map((s) => (s.id === id ? { ...s, name } : s)));
      } catch {
        message.error('重命名失败');
      }
    },
    [message, sessions, setSessions],
  );

  const handleDeleteSession = useCallback(
    async (id: string) => {
      try {
        await sessionsApi.deleteSession(id);
        const next = sessions.filter((s) => s.id !== id);
        setSessions(next);
        if (selectedSessionId === id) {
          const fallback = next[0]?.id ?? '';
          selectSession(fallback);
          if (fallback) await loadRecords(fallback);
          else setMessages([]);
        }
        message.success('会话已删除');
      } catch {
        message.error('删除会话失败');
      }
    },
    [loadRecords, message, selectSession, selectedSessionId, sessions, setMessages, setSessions],
  );

  const refreshCurrentRecords = useCallback(async () => {
    if (!selectedSessionId) return;
    await loadRecords(selectedSessionId);
  }, [loadRecords, selectedSessionId]);

  return {
    loadingSessions,
    ensureActiveSession,
    handleSelectSession,
    handleNewSession,
    handleRenameSession,
    handleDeleteSession,
    refreshCurrentRecords,
  };
}
