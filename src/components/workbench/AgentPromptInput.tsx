/**
 * [INPUT]: 依赖 antd Input/Button、ReferenceImageUpload
 * [OUTPUT]: 对外提供 AgentPromptInput、AgentPromptInputHandle（含 fillFromQuickStart）
 * [POS]: workbench 欢迎区核心交互，SOURCE: bundle H1e + vM 参考图上传
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Button, Input } from 'antd';
import {
  ReferenceImageUpload,
  type ReferenceImageUploadHandle,
} from '@/components/workbench/ReferenceImageUpload';
import { PromptSendIcon } from '@/components/workbench/WorkbenchSidebarIcons';

const { TextArea } = Input;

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
    const uploadRef = useRef<ReferenceImageUploadHandle>(null);

    useImperativeHandle(
      ref,
      () => ({
        fillFromQuickStart: ({ prompt: nextPrompt, imageUrls }) => {
          setPrompt(nextPrompt);
          uploadRef.current?.setRemoteUrls(imageUrls);
        },
      }),
      [],
    );

    const handleSend = () => {
      const text = prompt.trim();
      if (!text && images.length === 0) return;
      onSend(text, images);
      setPrompt('');
      uploadRef.current?.clear();
    };

    const canSend = prompt.trim().length > 0 || images.length > 0;

    return (
      <div
        className="flex flex-col p-4 bg-white rounded-[20px] min-h-36 max-w-5xl w-full gap-2"
        style={{ boxShadow: '0 2px 8px #00000026' }}
      >
        <div className="flex-1 min-h-[72px] flex">
          <div className="w-18 shrink-0">
            <ReferenceImageUpload
              ref={uploadRef}
              disabled={loading}
              onChange={setImages}
            />
          </div>
          <TextArea
            variant="borderless"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="上传参考、输入文字、创意无限可能"
            disabled={loading}
            className="w-full h-full min-h-[92px] resize-none text-base text-[var(--theme-text-color)] placeholder:text-[var(--theme-text-color-3)]"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.items)
                .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
                .map((item) => item.getAsFile())
                .filter(Boolean) as File[];
              if (files.length > 0) {
                e.preventDefault();
                uploadRef.current?.addFiles(files);
              }
            }}
          />
        </div>
        <div className="flex items-end">
          <Button
            type="link"
            icon={<img src="/images/logo.svg" alt="" width={16} height={16} className="block" />}
            className="gap-1.5 text-sm text-[var(--theme-text-color)] h-fit pointer-events-none px-0"
          >
            Agent
          </Button>
          <Button
            type="text"
            shape="circle"
            loading={loading}
            disabled={loading || !canSend}
            onClick={handleSend}
            icon={!loading ? <PromptSendIcon className="text-base block" /> : undefined}
            className="ml-auto size-9 bg-black text-white hover:!text-white disabled:!text-[#9CA6AD] disabled:!bg-[#F1F1F1] border-none shadow-none"
            aria-label="发送"
          />
        </div>
      </div>
    );
  },
);
