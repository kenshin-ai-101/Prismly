/**
 * [INPUT]: 依赖 useRotatingLoadingText、generationLoadingCopy 的 Ehe/Mhe、TIP_SLIDE_MS
 * [OUTPUT]: 对外提供 MessageLoadingRotating（Dhe）、MessageLoadingThinking
 * [POS]: Agent 气泡生成等待 UI；双行轮换对齐原站 Dhe/pv；思考态对齐非 task 分支文案
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useLayoutEffect, useRef, useState } from 'react';
import {
  AGENT_SUMMARY_TEXT,
  AGENT_THINKING_TEXT,
  GENERATION_KNOWLEDGE_TIPS,
  GENERATION_PROCESS_TIPS,
  TIP_SLIDE_MS,
} from '@/constants/generationLoadingCopy';
import { useRotatingLoadingText } from '@/hooks/useRotatingLoadingText';

/** SOURCE: bundle pv — 单槽上滑轮换 */
function RotatingSlot({
  list,
  className,
}: {
  list: readonly string[];
  className: string;
}) {
  const { current, incoming, sliding } = useRotatingLoadingText(list);
  const currentEl = useRef<HTMLSpanElement>(null);
  const incomingEl = useRef<HTMLSpanElement>(null);
  const [currentH, setCurrentH] = useState(0);
  const [incomingH, setIncomingH] = useState(0);

  useLayoutEffect(() => {
    if (currentEl.current) setCurrentH(currentEl.current.offsetHeight);
    setIncomingH(incomingEl.current ? incomingEl.current.offsetHeight : 0);
  }, [current, incoming]);

  const height = (sliding && incoming && incomingH) || currentH;

  return (
    <span className="message-loading-slot" style={height ? { height } : undefined}>
      <span
        className="message-loading-stack"
        style={{
          transform: sliding ? `translateY(-${currentH}px)` : 'translateY(0)',
          transition: sliding ? `transform ${TIP_SLIDE_MS}ms ease` : 'none',
        }}
      >
        <span className="message-loading-stack__line">
          <span ref={currentEl} className={className}>
            {current}
          </span>
        </span>
        <span className="message-loading-stack__line">
          <span ref={incomingEl} className={className}>
            {incoming ?? ''}
          </span>
        </span>
      </span>
    </span>
  );
}

/** SOURCE: bundle Dhe — 主行伪进度 + 副行小知识 */
export function MessageLoadingRotating() {
  return (
    <div className="message-loading-rotating" aria-live="polite">
      <div className="message-loading-line">
        <span className="loading-spinner" aria-hidden />
        <RotatingSlot list={GENERATION_PROCESS_TIPS} className="message-loading-text" />
      </div>
      <div className="message-loading-slot--tip">
        <RotatingSlot list={GENERATION_KNOWLEDGE_TIPS} className="message-loading-tip" />
      </div>
    </div>
  );
}

/** SOURCE: 非 task 进行中的思考/摘要占位 */
export function MessageLoadingThinking({ kind = 'thinking' }: { kind?: 'thinking' | 'summary' }) {
  return (
    <div className="message-loading-line" aria-live="polite">
      <span className="loading-spinner" aria-hidden />
      <span className="message-loading-text">
        {kind === 'summary' ? AGENT_SUMMARY_TEXT : AGENT_THINKING_TEXT}
      </span>
    </div>
  );
}
