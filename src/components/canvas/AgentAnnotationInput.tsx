/**
 * [INPUT]: 依赖 CanvasAnnotation、AnnotationSuggestionPopup
 * [OUTPUT]: 对外提供 AgentAnnotationInput（contenteditable + annotation-chip）
 * [POS]: Agent 输入框标注芯片层，对齐原站 Yhe 的 [annotation:id] 协议（SOURCE）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState } from 'react';
import type { CanvasAnnotation } from '@/types/annotation';
import {
  AnnotationSuggestionPopup,
  type SuggestionPopupState,
} from '@/components/canvas/AnnotationSuggestionPopup';

const TOKEN_RE = /\[annotation:([^\]]+)\]/g;
const TOKEN_SPLIT_RE = /(\[annotation:[^\]]+\])/g;

interface Props {
  value: string;
  onChange: (value: string) => void;
  annotations: CanvasAnnotation[];
  highlightedAnnotationId: string | null;
  onAnnotationHighlight?: (id: string | null) => void;
  onAnnotationDelete?: (id: string) => void;
  onSwitchSuggestion?: (id: string, index: number) => void;
  onCustomSuggestion?: (id: string, text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  onEnterSend?: () => void;
}

function caretIndex(
  root: HTMLElement,
  target: Node,
  offset: number,
): number {
  let count = 0;
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (node === target) return count + offset;
    if (node.nodeType === Node.TEXT_NODE) {
      count += (node.textContent || '').length;
    } else if ((node as HTMLElement).classList?.contains('annotation-chip')) {
      count += 1;
    }
  }
  return count;
}

function resolveCaret(
  root: HTMLElement,
  index: number,
): { node: Node; offset: number } {
  let count = 0;
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  let node: Node | null;
  let lastText: Text | null = null;
  while ((node = walker.nextNode())) {
    if (node.nodeType === Node.TEXT_NODE) {
      lastText = node as Text;
      const len = (node.textContent || '').length;
      if (count + len >= index) return { node, offset: index - count };
      count += len;
    } else if ((node as HTMLElement).classList?.contains('annotation-chip')) {
      count += 1;
      if (count >= index) {
        const next = node.nextSibling;
        if (next && next.nodeType === Node.TEXT_NODE) {
          return { node: next as Text, offset: 0 };
        }
        return {
          node: root,
          offset: Array.from(root.childNodes).indexOf(node as ChildNode) + 1,
        };
      }
    }
  }
  if (lastText) {
    return { node: lastText, offset: (lastText.textContent || '').length };
  }
  return { node: root, offset: root.childNodes.length };
}

export function AgentAnnotationInput({
  value,
  onChange,
  annotations,
  highlightedAnnotationId,
  onAnnotationHighlight,
  onAnnotationDelete,
  onSwitchSuggestion,
  onCustomSuggestion,
  disabled = false,
  placeholder = '上传参考、输入文字、创意无限可能',
  onEnterSend,
}: Props) {
  const editableRef = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);
  const skipRenderRef = useRef(false);
  const caretRestoreRef = useRef<number | null>(null);
  const prevValueRef = useRef(value);
  const [popup, setPopup] = useState<SuggestionPopupState | null>(null);

  useEffect(() => {
    const root = editableRef.current;
    if (!root || skipRenderRef.current) return;

    const sel = window.getSelection();
    const prev = prevValueRef.current;
    const appended =
      value.length > prev.length &&
      value.startsWith(prev) &&
      / \[annotation:[^\]]+\]$/.test(value.slice(prev.length));
    prevValueRef.current = value;

    let restore: number | null = null;
    if (caretRestoreRef.current !== null) {
      restore = caretRestoreRef.current;
      caretRestoreRef.current = null;
    } else if (!appended && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      restore = caretIndex(root, range.startContainer, range.startOffset);
    }

    root.innerHTML = '';
    value.split(TOKEN_SPLIT_RE).forEach((part) => {
      const m = part.match(/\[annotation:([^\]]+)\]/);
      if (m) {
        const id = m[1]!;
        const ann = annotations.find((a) => a.id === id);
        if (!ann) return;
        const number = annotations.findIndex((a) => a.id === id) + 1;
        const chip = document.createElement('span');
        chip.className = `annotation-chip ${ann.id === highlightedAnnotationId ? 'highlighted' : ''}`;
        chip.contentEditable = 'false';
        chip.dataset.annotationId = ann.id;

        const img = document.createElement('img');
        img.className = 'chip-thumbnail';
        img.src = ann.url || '';
        img.alt = `标注 ${number}`;
        chip.appendChild(img);

        const num = document.createElement('span');
        num.className = 'chip-number';
        num.textContent = String(number);
        chip.appendChild(num);

        const text = document.createElement('span');
        text.className = 'chip-text';
        text.textContent = ann.text;
        chip.appendChild(text);

        const arrow = document.createElement('span');
        arrow.className = 'chip-arrow';
        arrow.innerHTML =
          '<svg width="8" height="8" viewBox="0 0 8 8" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.36001 2.96997L3.53335 5.1433C3.79001 5.39997 4.21001 5.39997 4.46668 5.1433L6.64001 2.96997" stroke="currentColor" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        chip.appendChild(arrow);

        chip.onclick = () => {
          onAnnotationHighlight?.(ann.id);
          if (ann.suggestions?.length) {
            const rect = chip.getBoundingClientRect();
            const inputRect = root.getBoundingClientRect();
            setPopup({
              annotationId: ann.id,
              suggestions: ann.suggestions,
              selectedIndex: ann.selectedSuggestionIndex || 0,
              position: { x: rect.left + rect.width / 2, y: rect.top },
              inputTop: inputRect.top,
              url: ann.url,
            });
          }
        };

        root.appendChild(chip);
        root.appendChild(document.createTextNode('\u200b'));
      } else if (part) {
        root.appendChild(document.createTextNode(part));
      }
    });

    const plain = (root.textContent || '').replace(/\u200b/g, '').trim();
    root.classList.toggle('empty', plain === '');

    if (sel && restore !== null) {
      const { node, offset } = resolveCaret(root, restore);
      const range = document.createRange();
      try {
        range.setStart(node, offset);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } catch {
        /* ignore */
      }
    } else if (sel) {
      const range = document.createRange();
      const last = root.lastChild;
      if (last?.nodeType === Node.TEXT_NODE) {
        range.setStart(last, last.textContent?.length ?? 0);
      } else if (last) {
        range.setStartAfter(last);
      } else {
        range.selectNodeContents(root);
      }
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [value, annotations, highlightedAnnotationId, onAnnotationHighlight]);

  const syncFromDom = () => {
    const root = editableRef.current;
    if (!root) return;
    skipRenderRef.current = true;
    let next = '';
    const present = new Set<string>();
    root.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        next += (child.textContent || '').replace(/\u200b/g, '');
      } else if ((child as HTMLElement).classList?.contains('annotation-chip')) {
        const id = (child as HTMLElement).dataset.annotationId;
        if (id) {
          next += `[annotation:${id}]`;
          present.add(id);
        }
      }
    });
    annotations.forEach((a) => {
      if (!present.has(a.id)) onAnnotationDelete?.(a.id);
    });
    const plain = (root.textContent || '').replace(/\u200b/g, '').trim();
    root.classList.toggle('empty', plain === '');
    onChange(next);
    window.setTimeout(() => {
      skipRenderRef.current = false;
    }, 0);
  };

  return (
    <>
      <div
        ref={editableRef}
        className="text-input-editable drawer-composer-textarea empty"
        contentEditable={!disabled}
        role="textbox"
        aria-label="输入消息"
        aria-multiline="true"
        data-placeholder={placeholder}
        suppressContentEditableWarning
        onInput={syncFromDom}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !composingRef.current) {
            e.preventDefault();
            onEnterSend?.();
            return;
          }
          if (e.key !== 'Backspace' && e.key !== 'Delete') return;
          const sel = window.getSelection();
          if (!sel?.rangeCount || !editableRef.current) return;
          const range = sel.getRangeAt(0);
          let chip: HTMLElement | null = null;
          if (e.key === 'Backspace') {
            const container = range.startContainer;
            const offset = range.startOffset;
            if (container.nodeType === Node.ELEMENT_NODE && offset > 0) {
              const prev = (container as HTMLElement).childNodes[offset - 1] as HTMLElement | undefined;
              if (prev?.classList?.contains('annotation-chip')) chip = prev;
            } else if (container.nodeType === Node.TEXT_NODE && offset === 0) {
              const prev = container.previousSibling as HTMLElement | null;
              if (prev?.classList?.contains('annotation-chip')) chip = prev;
            }
            if (chip?.dataset.annotationId) {
              e.preventDefault();
              const idx = caretIndex(editableRef.current, container, offset);
              caretRestoreRef.current = Math.max(0, idx - 1);
              onAnnotationDelete?.(chip.dataset.annotationId);
            }
          } else {
            const container = range.endContainer;
            const offset = range.endOffset;
            if (container.nodeType === Node.ELEMENT_NODE) {
              const next = (container as HTMLElement).childNodes[offset] as HTMLElement | undefined;
              if (next?.classList?.contains('annotation-chip')) chip = next;
            } else if (
              container.nodeType === Node.TEXT_NODE &&
              offset === (container.textContent || '').length
            ) {
              const next = container.nextSibling as HTMLElement | null;
              if (next?.classList?.contains('annotation-chip')) chip = next;
            }
            if (chip?.dataset.annotationId) {
              e.preventDefault();
              caretRestoreRef.current = caretIndex(
                editableRef.current,
                container,
                offset,
              );
              onAnnotationDelete?.(chip.dataset.annotationId);
            }
          }
        }}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData('text/plain');
          const sel = window.getSelection();
          if (!sel?.rangeCount) return;
          const range = sel.getRangeAt(0);
          range.deleteContents();
          const node = document.createTextNode(text);
          range.insertNode(node);
          range.setStartAfter(node);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          syncFromDom();
        }}
      />
      {popup && (
        <AnnotationSuggestionPopup
          state={popup}
          onSelect={(index) => onSwitchSuggestion?.(popup.annotationId, index)}
          onCustomSelect={(text) => onCustomSuggestion?.(popup.annotationId, text)}
          onClose={() => setPopup(null)}
        />
      )}
    </>
  );
}

export function replaceAnnotationTokens(
  content: string,
  annotations: CanvasAnnotation[] | undefined,
): string {
  if (!annotations?.length) return content;
  return content.replace(TOKEN_RE, (_m, id: string) => {
    const hit = annotations.find((a) => a.id === id);
    return hit ? hit.text : '';
  });
}
