/**
 * [INPUT]: 依赖 react useCallback/useEffect/useRef/useState
 * [OUTPUT]: 对外提供 useCanvasToolShortcuts（isSpacePressed / isModifierKeyPressed + V/H/M）
 * [POS]: canvas 键盘交互层，对齐原站 Ene；Space 临时平移、⌘/Ctrl 临时标注、V/H/M 切工具
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/** SOURCE: ep — 焦点在可编辑控件时不抢快捷键 */
function isTypingTarget(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return el.getAttribute('contenteditable') === 'true';
}

/** SOURCE: rg */
function isMetaOrControlKey(key: string): boolean {
  return key === 'Meta' || key === 'Control';
}

interface UseCanvasToolShortcutsOptions {
  onSelectTool?: () => void;
  onHandTool?: () => void;
  onAnnotationTool?: () => void;
  /** Agent 全屏 / 媒体预览等场景关闭快捷键 */
  enabled?: boolean;
}

/**
 * SOURCE: bundle Ene —
 * - Space down/up → isSpacePressed（非输入区）
 * - V/H/M → select/hand/annotation
 * - Meta/Control → isModifierKeyPressed（mousemove 同步，防失焦残留）
 * - blur/focus/visibilitychange → 清零修饰态
 */
export function useCanvasToolShortcuts({
  onSelectTool,
  onHandTool,
  onAnnotationTool,
  enabled = true,
}: UseCanvasToolShortcutsOptions = {}) {
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isModifierKeyPressed, setIsModifierKeyPressed] = useState(false);

  const spaceRef = useRef(false);
  const modifierRef = useRef(false);
  const callbacksRef = useRef({ onSelectTool, onHandTool, onAnnotationTool });
  callbacksRef.current = { onSelectTool, onHandTool, onAnnotationTool };

  const setSpace = useCallback((pressed: boolean) => {
    if (spaceRef.current === pressed) return;
    spaceRef.current = pressed;
    setIsSpacePressed(pressed);
  }, []);

  const setModifier = useCallback((pressed: boolean) => {
    if (modifierRef.current === pressed) return;
    modifierRef.current = pressed;
    setIsModifierKeyPressed(pressed);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setSpace(false);
      setModifier(false);
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // SOURCE: rg / Sne
      if (isMetaOrControlKey(event.key)) {
        setModifier(true);
      } else if (
        event.metaKey &&
        event.shiftKey &&
        !isMetaOrControlKey(event.key) &&
        event.key !== 'Shift'
      ) {
        setModifier(false);
      }

      if (event.key === ' ' && !spaceRef.current && !isTypingTarget()) {
        setSpace(true);
        event.preventDefault();
        return;
      }

      if (event.ctrlKey || event.metaKey || isTypingTarget()) return;

      const key = event.key.toLowerCase();
      const { onSelectTool: select, onHandTool: hand, onAnnotationTool: annotate } =
        callbacksRef.current;
      if (key === 'v') {
        select?.();
        event.preventDefault();
      } else if (key === 'h') {
        hand?.();
        event.preventDefault();
      } else if (key === 'm') {
        annotate?.();
        event.preventDefault();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (isMetaOrControlKey(event.key)) {
        setModifier(false);
      }
      if (event.key === ' ' && spaceRef.current) {
        setSpace(false);
      }
    };

    // SOURCE: Ene mousemove — 用当前 event 的 meta/ctrl 纠偏
    const onMouseMove = (event: MouseEvent) => {
      setModifier(event.metaKey || event.ctrlKey);
    };

    const clear = () => {
      setSpace(false);
      setModifier(false);
    };
    const onVisibility = () => {
      if (document.hidden) clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('blur', clear);
    window.addEventListener('focus', clear);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('blur', clear);
      window.removeEventListener('focus', clear);
      document.removeEventListener('visibilitychange', onVisibility);
      clear();
    };
  }, [enabled, setSpace, setModifier]);

  return { isSpacePressed, isModifierKeyPressed };
}
