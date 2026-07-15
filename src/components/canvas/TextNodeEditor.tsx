/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 TextNodeEditor（双击开始编辑文本内容）
 * [POS]: 对齐原站 BA MarkdownEditor 交互面；当前以 textarea 承接内容写入 data.prompt
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

interface TextNodeEditorProps {
  content: string;
  placeholder?: string;
  disabled?: boolean;
  onSave: (value: string) => void;
}

/** SOURCE: BA — 双击进入编辑，blur 保存，Escape 取消 */
export function TextNodeEditor({
  content,
  placeholder = '双击开始编辑...',
  disabled = false,
  onSave,
}: TextNodeEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(content);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const skipBlurSave = useRef(false);

  useEffect(() => {
    if (!editing) setDraft(content);
  }, [content, editing]);

  useEffect(() => {
    if (!editing || !areaRef.current) return;
    const el = areaRef.current;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, [editing]);

  const startEdit = (e: MouseEvent) => {
    if (disabled || editing) return;
    e.stopPropagation();
    setDraft(content);
    setEditing(true);
  };

  const commit = () => {
    if (!editing) return;
    setEditing(false);
    onSave(draft);
  };

  const cancel = () => {
    skipBlurSave.current = true;
    setEditing(false);
    setDraft(content);
  };

  const onBlur = () => {
    if (skipBlurSave.current) {
      skipBlurSave.current = false;
      return;
    }
    commit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  };

  const empty = !content.trim();

  return (
    <div
      className={`markdown-editor-wrapper ${editing ? 'editing' : ''}`}
      onDoubleClick={editing ? undefined : startEdit}
    >
      {editing ? (
        <textarea
          ref={areaRef}
          className="text-node-editor-content text-node-markdown editing nodrag nopan"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onClick={(e) => e.stopPropagation()}
          aria-label="文本节点内容编辑"
        />
      ) : (
        <>
          <div className="text-node-editor-content text-node-markdown">
            {content ? <p className="text-node-display-text">{content}</p> : null}
          </div>
          {empty ? <span className="markdown-editor-placeholder">{placeholder}</span> : null}
        </>
      )}
    </div>
  );
}
