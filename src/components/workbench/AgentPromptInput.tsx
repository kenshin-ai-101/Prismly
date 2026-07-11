/**
 * [INPUT]: 依赖 antd Upload
 * [OUTPUT]: 对外提供 AgentPromptInput、AgentPromptInputHandle（含 fillFromQuickStart）
 * [POS]: workbench 欢迎区核心交互，SOURCE: bundle H1e + Y1e fillFromQuickStart
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { forwardRef, useImperativeHandle, useState } from 'react';
import { Upload } from 'antd';
import { ArrowUpOutlined, PlusOutlined } from '@ant-design/icons';

export interface AgentPromptInputHandle {
  fillFromQuickStart: (payload: { prompt: string; imageUrls: string[] }) => void;
}

interface AgentPromptInputProps {
  onSend: (prompt: string, imageUrls: string[]) => void;
  loading?: boolean;
}

export const AgentPromptInput = forwardRef<AgentPromptInputHandle, AgentPromptInputProps>(
  function AgentPromptInput({ onSend, loading }, ref) {
    const [prompt, setPrompt] = useState('');
    const [images, setImages] = useState<string[]>([]);

    useImperativeHandle(ref, () => ({
      fillFromQuickStart: ({ prompt: nextPrompt, imageUrls }) => {
        setPrompt(nextPrompt);
        setImages(imageUrls);
      },
    }), []);

    const handleSend = () => {
      const text = prompt.trim();
      if (!text && images.length === 0) return;
      onSend(text, images);
      setPrompt('');
      setImages([]);
    };

    return (
      <div className="w-full max-w-3xl mx-auto">
        <div
          className="rounded-[20px] border border-[var(--theme-border-base)] bg-[var(--theme-bg-base)]
          shadow-[0_8px_30px_rgba(0,0,0,0.06)] p-4 min-h-[140px] flex flex-col"
        >
          <div className="flex gap-3 flex-1">
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={(file) => {
                setImages((prev) => [...prev, URL.createObjectURL(file)]);
                return false;
              }}
            >
              <button
                type="button"
                className="w-[72px] h-[72px] shrink-0 rounded-xl border border-dashed border-[var(--theme-border-base)]
                bg-[var(--theme-bg-gray)] flex flex-col items-center justify-center gap-1 text-[var(--theme-text-color-3)] hover:border-[var(--theme-light-green)]"
              >
                {images[0] ? (
                  <img src={images[0]} alt="" className="w-full h-full object-cover rounded-xl" />
                ) : (
                  <>
                    <PlusOutlined className="text-lg" />
                    <span className="text-[10px]">上传参考</span>
                  </>
                )}
              </button>
            </Upload>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="上传参考、输入文字、创意无限可能"
              className="flex-1 resize-none bg-transparent outline-none text-sm text-[var(--theme-text-color)]
              placeholder:text-[var(--theme-text-color-3)] leading-relaxed min-h-[72px]"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
          </div>
          <div className="flex items-center justify-between mt-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-text-color-2)] px-2 py-1 rounded-full bg-[var(--theme-bg-gray)]">
              <img src="/images/logo.svg" alt="" className="w-4 h-4" />
              Agent
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={handleSend}
              className="w-9 h-9 rounded-full bg-[var(--theme-light-green)] text-[#0e1b10] flex items-center justify-center
              hover:opacity-90 disabled:opacity-50 transition-opacity shadow-sm"
              aria-label="发送"
            >
              <ArrowUpOutlined />
            </button>
          </div>
        </div>
      </div>
    );
  },
);
