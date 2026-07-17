/**
 * [INPUT]: 依赖 useCanvasStore、annotationStore、antd、useAssetUpload、AgentAnnotationInput、MessageLoadingRotating
 * [OUTPUT]: 对外提供 AgentChatDrawer 左侧 AI 对话抽屉（SSE 流式 + tool_calls 重生成 + 标注 chip）
 * [POS]: canvas 页 Agent 面板；生成中挂 Dhe 双行轮换（SOURCE: Dhe/Ehe/Mhe）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { App, Button, Upload } from 'antd';
import {
  AppstoreOutlined,
  ArrowUpOutlined,
  CommentOutlined,
  DownOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useCanvasStore } from '@/store/canvasStore';
import { useAnnotationStore } from '@/store/annotationStore';
import { useAssetUpload } from '@/hooks/useAssetUpload';
import { inferMediaKind } from '@/utils/uploadValidation';
import type { ChatMessage } from '@/types';
import type { CanvasAnnotation } from '@/types/annotation';
import { streamAgentChat } from '@/services/agentChatApi';
import type { useCanvasAgentSession } from '@/hooks/useCanvasAgentSession';
import {
  canExecuteToolCalls,
  canRegenerateMessage,
} from '@/utils/agentRetry';
import {
  AgentAnnotationInput,
  replaceAnnotationTokens,
} from '@/components/canvas/AgentAnnotationInput';
import {
  MessageLoadingRotating,
  MessageLoadingThinking,
} from '@/components/canvas/MessageLoadingRotating';
import { TaskStatus } from '@/types/task';

/** SOURCE: ge 子集 — Dhe 展示条件 */
const TASK_ACTIVE_STATUSES: number[] = [
  TaskStatus.Preparing,
  TaskStatus.InQueue,
  TaskStatus.Initializing,
  TaskStatus.Processing,
];

function isTaskActivelyLoading(tasks?: ChatMessage['tasks']): boolean {
  const status = tasks?.[0]?.status;
  return status !== undefined && TASK_ACTIVE_STATUSES.includes(status);
}

const MIN_DRAWER_WIDTH = 360;
const MAX_DRAWER_WIDTH = 900;
const DEFAULT_DRAWER_WIDTH = 400;
const DRAWER_OCCUPIED_GAP = 10;

interface AgentChatDrawerProps {
  canvasId: string;
  agentSession: ReturnType<typeof useCanvasAgentSession>;
  onExecuteToolCalls?: (message: ChatMessage) => Promise<boolean>;
  onRegenerateRecord?: (message: ChatMessage) => Promise<boolean>;
  fullscreen: boolean;
  /** SOURCE: e1e defaultOpen — 画布工作区默认 false，仅 pill */
  defaultOpen?: boolean;
  /** SOURCE: workbench → canvas state.initialPrompt；入场自动 qe 发送 */
  initialPrompt?: string;
  /** SOURCE: workbench → canvas state.initialImageUrls */
  initialImageUrls?: string[];
  /** 参考图上传 COS 成功后同步落到画布节点 */
  onUploadedToCanvas?: (url: string, kind: 'image' | 'video', fileName: string) => void;
}

function ChatEmptyView() {
  return (
    <div className="chat-empty-view">
      <div className="chat-empty-body">
        <h2 className="chat-empty-title">
          Hello,
          <br />
          和 Agent 聊聊你的想法吧
        </h2>
        <div className="chat-empty-line" />
        <p className="chat-empty-card-text">
          没有好创意？先和Agent聊聊
          <br />
          它可以给你提供灵感哦！
        </p>
      </div>
    </div>
  );
}

/** 轻量 Markdown：**bold** + 空行分段（对齐 type300 成功文案，免引 react-markdown） */
function renderSimpleMarkdown(text: string): ReactNode {
  const paragraphs = text.split(/\n{2,}/);
  return paragraphs.map((para, i) => {
    const lines = para.split('\n');
    return (
      <p key={`p-${i}`} className="message-md-p">
        {lines.map((line, li) => {
          const chunks = line.split(/(\*\*[^*]+\*\*)/g);
          const nodes = chunks.map((chunk, ci) => {
            const bold = chunk.match(/^\*\*(.+)\*\*$/);
            if (bold) return <strong key={`b-${ci}`}>{bold[1]}</strong>;
            return <span key={`t-${ci}`}>{chunk}</span>;
          });
          return (
            <span key={`l-${li}`}>
              {li > 0 ? <br /> : null}
              {nodes}
            </span>
          );
        })}
      </p>
    );
  });
}

/** SOURCE: T() in message bubble — 把 [annotation:id] 渲成参考卡片；assistant 走轻量 md */
function renderMessageContent(
  content: string,
  messageAnnotations?: CanvasAnnotation[],
  asMarkdown = false,
): ReactNode {
  if (!messageAnnotations?.length || !content.includes('[annotation:')) {
    return asMarkdown ? renderSimpleMarkdown(content) : content;
  }
  const parts = content.split(/(\[annotation:[^\]]+\])/g);
  let n = 1;
  return parts.map((part, i) => {
    const m = part.match(/\[annotation:([^\]]+)\]/);
    if (!m) {
      return asMarkdown ? (
        <span key={`t-${i}`}>{renderSimpleMarkdown(part)}</span>
      ) : (
        <span key={`t-${i}`}>{part}</span>
      );
    }
    const ann = messageAnnotations.find((a) => a.id === m[1]);
    if (!ann) return null;
    const number = n++;
    return (
      <span key={`a-${i}`} className="annotation-reference-card">
        <img src={ann.url} alt="" className="chip-thumbnail" />
        <span className="chip-number">{number}</span>
        <span className="chip-text">{ann.text}</span>
      </span>
    );
  });
}

export function AgentChatDrawer({
  canvasId,
  agentSession,
  onExecuteToolCalls,
  onRegenerateRecord,
  fullscreen,
  defaultOpen = false,
  initialPrompt,
  initialImageUrls,
  onUploadedToCanvas,
}: AgentChatDrawerProps) {
  const { message } = App.useApp();
  const { uploadMedia } = useAssetUpload();
  const {
    messages,
    sessions,
    selectedSessionId,
    addMessage,
    updateMessage,
  } = useCanvasStore();
  const annotations = useAnnotationStore((s) => s.annotations);
  const highlightedAnnotationId = useAnnotationStore((s) => s.highlightedId);
  const highlightAnnotation = useAnnotationStore((s) => s.highlightAnnotation);
  const deleteAnnotation = useAnnotationStore((s) => s.deleteAnnotation);
  const updateAnnotation = useAnnotationStore((s) => s.updateAnnotation);

  const {
    loadingSessions,
    ensureActiveSession,
    handleSelectSession,
    handleNewSession,
    refreshCurrentRecords,
  } = agentSession;
  const [open, setOpen] = useState(defaultOpen);
  const [width, setWidth] = useState(DEFAULT_DRAWER_WIDTH);
  const [resizing, setResizing] = useState(false);
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const annotationsRef = useRef(annotations);
  const [executingToolMsgId, setExecutingToolMsgId] = useState<string | null>(null);
  const [regeneratingMsgId, setRegeneratingMsgId] = useState<string | null>(null);
  const [executedToolMsgIds, setExecutedToolMsgIds] = useState<Set<string>>(() => new Set());
  const [sessionPanelOpen, setSessionPanelOpen] = useState(fullscreen);
  const drawerRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  /** SOURCE: e1e _.current — workbench 入场 prompt 只自动发送一次 */
  const initialSentRef = useRef(false);

  const activeSession = sessions.find((s) => s.id === selectedSessionId);
  const sessionTitle = activeSession?.name ?? '未命名会话';

  useEffect(() => {
    const occupied = fullscreen ? 0 : open ? width + DRAWER_OCCUPIED_GAP : 0;
    document.documentElement.style.setProperty('--canvas-drawer-occupied', `${occupied}px`);
    return () => {
      document.documentElement.style.removeProperty('--canvas-drawer-occupied');
    };
  }, [open, width, fullscreen]);

  useEffect(() => {
    const pillEl = pillRef.current;
    const drawerEl = drawerRef.current;
    if (!pillEl || !drawerEl) return;

    const syncPillWidth = () => {
      drawerEl.style.setProperty('--pill-width', `${pillEl.getBoundingClientRect().width}px`);
    };

    syncPillWidth();
    const ro = new ResizeObserver(syncPillWidth);
    ro.observe(pillEl);
    return () => ro.disconnect();
  }, [open, sessionTitle, fullscreen]);

  useEffect(() => {
    if (fullscreen) {
      setOpen(true);
      setSessionPanelOpen(true);
    } else {
      setSessionPanelOpen(false);
    }
  }, [fullscreen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  /** SOURCE: e1e — 标注增减同步写入/剥离输入框 token，并自动展开抽屉 */
  useEffect(() => {
    if (annotations.length) setOpen(true);
    const prev = annotationsRef.current;
    if (annotations.length > prev.length) {
      annotations
        .filter((a) => !prev.find((p) => p.id === a.id))
        .forEach((a) => {
          const token = `[annotation:${a.id}]`;
          setInput((cur) => (cur ? `${cur} ${token}` : token));
        });
    } else if (annotations.length < prev.length) {
      prev
        .filter((p) => !annotations.find((a) => a.id === p.id))
        .forEach((a) => {
          const escaped = `[annotation:${a.id}]`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          setInput((cur) => cur.replace(new RegExp(`\\s*${escaped}\\s*`, 'g'), ' ').trim());
        });
    }
    annotationsRef.current = annotations;
  }, [annotations]);

  const handleSwitchSuggestion = useCallback(
    (id: string, index: number) => {
      const target = annotations.find((a) => a.id === id);
      if (!target?.suggestions?.[index]) return;
      updateAnnotation(id, {
        text: target.suggestions[index],
        selectedSuggestionIndex: index,
        box_2d: target.detections?.[index]?.box_2d ?? null,
      });
    },
    [annotations, updateAnnotation],
  );

  const handleCustomSuggestion = useCallback(
    (id: string, text: string) => {
      updateAnnotation(id, { text });
    },
    [updateAnnotation],
  );

  const handleReferenceUpload = useCallback(
    async (file: File) => {
      const kind = inferMediaKind(file);
      if (kind !== 'image') {
        message.error('参考图仅支持图片格式');
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      setImages((prev) => [...prev, previewUrl]);
      setUploadingImage(true);

      try {
        const uploaded = await uploadMedia(file, { tag: 'image' });
        setImages((prev) =>
          prev.map((url) => (url === previewUrl ? uploaded.ossURL : url)),
        );
        onUploadedToCanvas?.(uploaded.ossURL, 'image', uploaded.fileName);
        if (!uploaded.isLocalFallback) {
          URL.revokeObjectURL(previewUrl);
        } else {
          message.warning('云端上传不可用，已使用本地预览');
        }
      } catch (err) {
        URL.revokeObjectURL(previewUrl);
        setImages((prev) => prev.filter((url) => url !== previewUrl));
        message.error(err instanceof Error ? err.message : '参考图上传失败');
      } finally {
        setUploadingImage(false);
      }
    },
    [message, onUploadedToCanvas, uploadMedia],
  );

  /** SOURCE: e1e qe / f1e d — 统一发送入口（含 workbench 入场自动触发） */
  const sendMessage = useCallback(
    async (
      textRaw: string,
      imageUrls: string[],
      annotationList: CanvasAnnotation[] = [],
    ) => {
      const text = textRaw.trim();
      if (!text && imageUrls.length === 0) return;

      const sessionId = await ensureActiveSession();
      const sentImages = [...imageUrls];
      const sentAnnotations = [...annotationList];
      const promptForModel = replaceAnnotationTokens(text, sentAnnotations);

      // SOURCE: f1e — 发送后逐条 deleteAnnotation
      sentAnnotations.forEach((a) => deleteAnnotation(a.id));
      highlightAnnotation(null);

      addMessage({
        id: `u-${Date.now()}`,
        sender: 'user',
        content: text || '（附带参考图）',
        createdAt: Date.now(),
        annotations: sentAnnotations.length ? sentAnnotations : undefined,
      });

      streamAbortRef.current?.abort();
      setLoading(true);
      const assistantId = `a-${Date.now()}`;
      addMessage({
        id: assistantId,
        sender: 'assistant',
        content: '',
        createdAt: Date.now(),
      });

      let content = '';
      let assistantRecordId = '';
      const toolBuf: Record<number, { id: string; name: string; arguments: string }> = {};

      streamAbortRef.current = streamAgentChat(
        {
          content: promptForModel,
          sessionId,
          canvasId,
          images: sentImages.filter((url) => url.startsWith('http')),
          annotations: sentAnnotations.map((a) => ({
            id: a.id,
            text: a.text,
            elementId: a.elementId,
            url: a.url,
          })),
        },
        {
          onChunk: (raw) => {
            try {
              const parsed = JSON.parse(raw) as {
                assistantRecordId?: string;
                choices?: Array<{
                  delta?: {
                    content?: string;
                    tool_calls?: Array<{
                      index?: number;
                      id?: string;
                      function?: { name?: string; arguments?: string };
                    }>;
                  };
                }>;
              };
              if (parsed.assistantRecordId) assistantRecordId = parsed.assistantRecordId;
              const delta = parsed.choices?.[0]?.delta;
              if (!delta) return;
              if (delta.content) {
                content += delta.content;
                updateMessage(assistantId, { content });
              }
              const chunks = delta.tool_calls;
              if (!chunks?.length) return;
              for (const tc of chunks) {
                const idx = tc.index ?? 0;
                if (!toolBuf[idx]) toolBuf[idx] = { id: tc.id ?? '', name: '', arguments: '' };
                if (tc.function?.name) toolBuf[idx].name += tc.function.name;
                if (tc.function?.arguments) toolBuf[idx].arguments += tc.function.arguments;
              }
            } catch {
              content += raw;
              updateMessage(assistantId, { content });
            }
          },
          onDone: () => {
            const toolCalls = Object.values(toolBuf)
              .filter((t) => t.name)
              .map((t) => ({
                id: t.id,
                function: { name: t.name, arguments: t.arguments },
              }));
            updateMessage(assistantId, {
              ...(content.trim() ? {} : { content: '（无回复内容）' }),
              toolCalls: toolCalls.length ? toolCalls : undefined,
              assistantRecordId: assistantRecordId || assistantId,
            });
            setLoading(false);
            void refreshCurrentRecords();
          },
          onError: (err) => {
            updateMessage(assistantId, {
              content: err.message || '请求处理失败，请稍后重试',
            });
            setLoading(false);
            message.error(err.message || 'Agent 请求失败');
          },
        },
      );
    },
    [
      addMessage,
      canvasId,
      deleteAnnotation,
      ensureActiveSession,
      highlightAnnotation,
      message,
      refreshCurrentRecords,
      updateMessage,
    ],
  );

  const handleSend = async () => {
    const text = input.trim();
    if (!text && images.length === 0) return;
    const sentImages = [...images];
    const sentAnnotations = [...annotations];
    setInput('');
    setImages([]);
    await sendMessage(text, sentImages, sentAnnotations);
  };

  /** SOURCE: e1e — initialPrompt/initialImageUrls 入场自动 qe(w, ut)；等会话 bootstrap 完 */
  useEffect(() => {
    if (loadingSessions) return;
    const hasText = Boolean(initialPrompt?.trim());
    const urls = initialImageUrls ?? [];
    if (!hasText && !urls.length) return;
    if (initialSentRef.current) return;
    initialSentRef.current = true;
    setOpen(true);
    void sendMessage(initialPrompt ?? '', urls);
  }, [loadingSessions, initialPrompt, initialImageUrls, sendMessage]);

  const handleRunToolCalls = async (msg: ChatMessage) => {
    if (!onExecuteToolCalls || !msg.toolCalls?.length) return;
    setExecutingToolMsgId(msg.id);
    try {
      const ok = await onExecuteToolCalls(msg);
      if (ok) {
        setExecutedToolMsgIds((prev) => new Set(prev).add(msg.id));
      }
      void refreshCurrentRecords();
    } finally {
      setExecutingToolMsgId(null);
    }
  };

  const handleRegenerate = async (msg: ChatMessage) => {
    if (!onRegenerateRecord) return;
    setRegeneratingMsgId(msg.id);
    try {
      await onRegenerateRecord(msg);
      void refreshCurrentRecords();
    } finally {
      setRegeneratingMsgId(null);
    }
  };

  const renderMessageActions = (m: ChatMessage) => {
    const busy = executingToolMsgId !== null || regeneratingMsgId !== null;
    const wasExecuted = executedToolMsgIds.has(m.id);
    const showGenerate = canExecuteToolCalls(m) && onExecuteToolCalls && !wasExecuted;
    const showRegenerate =
      onRegenerateRecord && (canRegenerateMessage(m) || (wasExecuted && !!m.toolCalls?.length));

    if (!showGenerate && !showRegenerate) return null;

    return (
      <div className="chat-tool-actions mt-2 flex flex-wrap gap-2">
        {showGenerate && m.toolCalls?.some((tc) => tc.function.name === 'gen_image') ? (
          <Button
            size="small"
            type="primary"
            loading={executingToolMsgId === m.id}
            disabled={busy && executingToolMsgId !== m.id && regeneratingMsgId !== m.id}
            onClick={() => void handleRunToolCalls(m)}
          >
            生成图片
          </Button>
        ) : null}
        {showGenerate && m.toolCalls?.some((tc) => tc.function.name === 'gen_video') ? (
          <Button
            size="small"
            loading={executingToolMsgId === m.id}
            disabled={busy && executingToolMsgId !== m.id && regeneratingMsgId !== m.id}
            onClick={() => void handleRunToolCalls(m)}
          >
            生成视频
          </Button>
        ) : null}
        {showRegenerate ? (
          <Button
            size="small"
            type={showGenerate ? 'default' : 'primary'}
            loading={regeneratingMsgId === m.id}
            disabled={busy && regeneratingMsgId !== m.id && executingToolMsgId !== m.id}
            onClick={() => void handleRegenerate(m)}
          >
            重新生成
          </Button>
        ) : null}
      </div>
    );
  };

  const handleNewSessionClick = () => {
    void handleNewSession();
    if (!fullscreen) setSessionPanelOpen(false);
  };

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setResizing(true);
    const startX = e.clientX;
    const startW = width;

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(MAX_DRAWER_WIDTH, Math.max(MIN_DRAWER_WIDTH, startW + ev.clientX - startX));
      setWidth(next);
    };
    const onUp = () => {
      setResizing(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      document.documentElement.classList.remove('canvas-drawer-resizing');
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ew-resize';
    document.documentElement.classList.add('canvas-drawer-resizing');
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [width]);

  const toggleOpen = () => setOpen((v) => !v);

  const drawerClass = [
    'ai-chat-drawer',
    open ? 'open' : 'closed',
    resizing ? 'resizing' : '',
    fullscreen ? 'fullscreen' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const composer = (
    <div className="drawer-composer">
      <div className="drawer-composer-box">
        <div className="drawer-composer-main">
          <Upload
            accept="image/*"
            showUploadList={false}
            disabled={uploadingImage || loading}
            beforeUpload={(file) => {
              void handleReferenceUpload(file);
              return false;
            }}
          >
            <button type="button" className="drawer-composer-upload" disabled={uploadingImage || loading}>
              {images[0] ? (
                <img src={images[0]} alt="" className="drawer-composer-thumb" />
              ) : (
                <>
                  <PlusOutlined />
                  <span>{uploadingImage ? '上传中' : '参考图'}</span>
                </>
              )}
            </button>
          </Upload>
          <AgentAnnotationInput
            value={input}
            onChange={setInput}
            annotations={annotations}
            highlightedAnnotationId={highlightedAnnotationId}
            onAnnotationHighlight={highlightAnnotation}
            onAnnotationDelete={deleteAnnotation}
            onSwitchSuggestion={handleSwitchSuggestion}
            onCustomSuggestion={handleCustomSuggestion}
            disabled={loading}
            onEnterSend={() => void handleSend()}
          />
        </div>
        <div className="drawer-composer-footer">
          <span className="drawer-composer-badge">
            <img src="/images/logo.svg" alt="" />
            Agent
          </span>
          <button
            type="button"
            className="drawer-composer-send"
            disabled={loading}
            onClick={() => void handleSend()}
            aria-label="发送"
          >
            <ArrowUpOutlined />
          </button>
        </div>
      </div>
    </div>
  );

  const messagesPanel = (
    <>
      <div className="message-list-outer">
        <div
          role="log"
          aria-live="polite"
          aria-label="聊天消息"
          className="message-list"
        >
          {messages.length === 0 ? (
            <ChatEmptyView />
          ) : (
            messages.map((m) => {
              const showTaskLoading =
                isTaskActivelyLoading(m.tasks) ||
                executingToolMsgId === m.id ||
                regeneratingMsgId === m.id;
              const showThinking =
                loading &&
                m.sender === 'assistant' &&
                !m.content.trim() &&
                !m.toolCalls?.length &&
                !showTaskLoading;
              const showSummaryLoading =
                !showTaskLoading &&
                m.messageType === 300 &&
                !m.content.trim();

              return (
                <div
                  key={m.id}
                  className={`chat-bubble ${m.sender === 'user' ? 'is-user' : 'is-assistant'}`}
                >
                  {m.content.trim()
                    ? renderMessageContent(
                        m.content,
                        m.annotations,
                        m.sender === 'assistant' || m.messageType === 300,
                      )
                    : null}
                  {renderMessageActions(m)}
                  {showTaskLoading ? (
                    <div className="message-loading">
                      <MessageLoadingRotating />
                    </div>
                  ) : null}
                  {showThinking ? (
                    <div className="message-loading">
                      <MessageLoadingThinking kind="thinking" />
                    </div>
                  ) : null}
                  {showSummaryLoading ? (
                    <div className="message-loading">
                      <MessageLoadingThinking kind="summary" />
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      {composer}
    </>
  );

  return (
    <aside
      ref={drawerRef}
      role="complementary"
      aria-label="AI 对话助手"
      className={drawerClass}
      style={open && !fullscreen ? { width, '--drawer-width': `${width}px` } as React.CSSProperties : undefined}
    >
      {open && !fullscreen && (
        <div
          className="drawer-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="拖动调整宽度"
          onMouseDown={startResize}
        />
      )}

      {!fullscreen && (
        <>
          <div ref={pillRef} className={`drawer-info-pill ${open ? 'open' : 'closed'}`}>
            {open && (
              <Button
                type="text"
                className="drawer-header-session-btn px-0"
                onClick={() => setSessionPanelOpen((v) => !v)}
              >
                <span className="drawer-header-session-title">{sessionTitle}</span>
                <DownOutlined className="block text-base" />
              </Button>
            )}
            <div className="drawer-info-pill-actions">
              {open && (
                <Button
                  type="text"
                  className="drawer-header-btn"
                  icon={<PlusOutlined className="block" />}
                  onClick={handleNewSessionClick}
                  title="新建会话"
                />
              )}
              <Button
                type="text"
                className={`drawer-toggle px-1 ${open ? 'bg-transparent' : 'gap-2 text-sm'}`}
                onClick={toggleOpen}
              >
                {!open && <span className="drawer-header-session-title">{sessionTitle}</span>}
                <AppstoreOutlined className="flex" />
              </Button>
            </div>
          </div>
          <div className="drawer-header-divider hide-on-closed" />
        </>
      )}

      {open && fullscreen && (
        <div className="drawer-fullscreen-body">
          {!sessionPanelOpen ? (
            <Button
              type="text"
              className="drawer-fs-show-btn"
              onClick={() => setSessionPanelOpen(true)}
              aria-label="展开会话栏"
            >
              <span className="drawer-header-session-title drawer-fs-show-btn-title">{sessionTitle}</span>
              <MenuUnfoldOutlined className="drawer-fs-show-btn-icon" />
            </Button>
          ) : null}
          {sessionPanelOpen && (
            <div className="session-sidebar">
              <div className="session-sidebar-header">
                <span className="session-sidebar-title">开启创作</span>
                <Button
                  type="text"
                  className="session-sidebar-collapse-btn"
                  icon={<MenuFoldOutlined />}
                  aria-label="收起会话栏"
                  onClick={() => setSessionPanelOpen(false)}
                />
              </div>
              <Button
                block
                type="text"
                className="session-sidebar-new-btn"
                icon={<CommentOutlined />}
                onClick={handleNewSessionClick}
              >
                新对话
              </Button>
              <div className="session-sidebar-list">
                {sessions.length === 0 ? (
                  <p className="session-sidebar-empty">暂无会话</p>
                ) : (
                  sessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`session-item w-full text-left px-3 py-2 rounded-xl text-sm border-none cursor-pointer ${
                        s.id === selectedSessionId
                          ? 'bg-[var(--theme-light-green-transparent)] text-[var(--theme-text-base)]'
                          : 'bg-transparent text-[var(--theme-text-color-2)] hover:bg-[var(--theme-bg-gray)]'
                      }`}
                      onClick={() => void handleSelectSession(s.id)}
                    >
                      {s.name}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
          <div className="drawer-fs-chat">{messagesPanel}</div>
        </div>
      )}

      {sessionPanelOpen && !fullscreen && (
        <>
          <div
            className="session-panel-backdrop"
            onClick={() => setSessionPanelOpen(false)}
            aria-hidden
          />
          <div className="session-panel">
            <div className="session-panel-group">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`session-item w-full text-left px-3 py-2 rounded-xl text-sm border-none cursor-pointer ${
                    s.id === selectedSessionId
                      ? 'bg-[var(--theme-light-green-transparent)]'
                      : 'hover:bg-[var(--theme-bg-gray)]'
                  }`}
                  onClick={() => {
                    void handleSelectSession(s.id);
                    setSessionPanelOpen(false);
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className={`drawer-content ${fullscreen ? 'is-fullscreen-hidden' : ''}`}>
        {open && !fullscreen && messagesPanel}
      </div>
    </aside>
  );
}
