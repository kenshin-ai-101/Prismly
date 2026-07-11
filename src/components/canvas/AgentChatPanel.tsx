/**
 * [INPUT]: 依赖 useCanvasStore、antd Input/Button
 * [OUTPUT]: 对外提供 AgentChatPanel（Agent 对话侧栏）
 * [POS]: canvas 页右侧 Agent 模式面板，对应原站 f1e 流式对话简化版
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { Button, Input } from 'antd';
import { SendOutlined } from '@ant-design/icons';
import { useCanvasStore } from '@/store/canvasStore';

export function AgentChatPanel() {
  const { messages, addMessage, updateMessage } = useCanvasStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    addMessage({ id: `u-${Date.now()}`, sender: 'user', content: text, createdAt: Date.now() });

    setLoading(true);
    const assistantId = `a-${Date.now()}`;
    addMessage({ id: assistantId, sender: 'assistant', content: '正在思考...', createdAt: Date.now() });

    // 模拟流式回复（本地演示，不连接真实 AI）
    await new Promise((r) => setTimeout(r, 800));
    updateMessage(
      assistantId,
      `收到您的需求：「${text}」。\n\n本复刻版为本地演示，已为您在画布上准备好 imageNode 工作流。连接真实后端后可触发 /canvas/sessions/chat/stream 流式生成。`,
    );
    setLoading(false);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--theme-bg-base)] border-l border-[var(--theme-border-base)]">
      <div className="px-4 py-3 border-b border-[var(--theme-border-base)] font-medium text-sm">
        Agent 对话
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-xs text-[var(--theme-text-color-3)] text-center py-8">
            描述创意，Agent 将帮你编排画布节点
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`text-sm rounded-xl px-3 py-2 max-w-[90%] whitespace-pre-wrap ${
              m.sender === 'user'
                ? 'ml-auto bg-[var(--theme-light-green-transparent)] text-[var(--theme-text-color)]'
                : 'bg-[var(--theme-bg-gray)] text-[var(--theme-text-color-2)]'
            }`}
          >
            {m.content}
          </div>
        ))}
      </div>
      <div className="p-3 border-t border-[var(--theme-border-base)] flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入创意指令..."
          onPressEnter={handleSend}
          disabled={loading}
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          loading={loading}
          onClick={handleSend}
          className="!bg-[var(--theme-light-green)] !border-none !text-[#0e1b10]"
        />
      </div>
    </div>
  );
}
