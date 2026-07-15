/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 AnnotationSuggestionPopup（标记对象建议列表 + 自定义）
 * [POS]: Agent 输入 chip 下拉，对齐原站 Vhe suggestion-selector（SOURCE）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState } from 'react';

export interface SuggestionPopupState {
  annotationId: string;
  suggestions: string[];
  selectedIndex: number;
  position: { x: number; y: number };
  inputTop: number;
  url: string;
}

interface Props {
  state: SuggestionPopupState;
  onSelect: (index: number) => void;
  onCustomSelect: (text: string) => void;
  onClose: () => void;
}

export function AnnotationSuggestionPopup({
  state,
  onSelect,
  onCustomSelect,
  onClose,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(state.position);
  const [custom, setCustom] = useState('');

  useEffect(() => {
    if (!rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    let x = state.position.x;
    let y = state.position.y;
    const half = rect.width / 2;
    if (x - half < 16) x = half + 16;
    else if (x + half > vw - 16) x = vw - half - 16;
    y = state.inputTop;
    if (y - rect.height < 16) y = rect.height + 16;
    setPos({ x, y });
  }, [state.position, state.inputTop]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onClose();
    };
    const t = window.setTimeout(() => document.addEventListener('mousedown', onDown), 100);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      className="suggestion-selector"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      role="listbox"
    >
      <div className="suggestion-selector-header">
        <span className="suggestion-selector-title">标记对象</span>
      </div>
      <div className="suggestion-selector-list">
        {state.suggestions.map((text, index) => (
          <div
            key={`${text}-${index}`}
            className={`suggestion-item ${index === state.selectedIndex ? 'selected' : ''}`}
            onClick={() => {
              onSelect(index);
              onClose();
            }}
            role="option"
            aria-selected={index === state.selectedIndex}
          >
            <img src={state.url} alt={text} className="suggestion-thumbnail" />
            <span className="suggestion-text">{text}</span>
            {index === state.selectedIndex && (
              <span className="suggestion-checkmark">✓</span>
            )}
          </div>
        ))}
      </div>
      <div className="suggestion-selector-footer">
        <input
          type="text"
          className="suggestion-custom-input"
          placeholder="自定义"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.stopPropagation();
              const t = custom.trim();
              if (t) {
                onCustomSelect(t);
                onClose();
              }
            }
          }}
        />
      </div>
    </div>
  );
}
