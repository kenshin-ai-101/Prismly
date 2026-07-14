/**
 * [INPUT]: 依赖 antd Button
 * [OUTPUT]: 对外提供 CanvasGroupToolbar（分组选中时的浮动工具条）
 * [POS]: 对齐原站 cE 分组工具条：保存/更新模板、下载等入口
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';

interface CanvasGroupToolbarProps {
  visible: boolean;
  position: { x: number; y: number };
  onSaveTemplate: () => void;
  onApplyTemplate: () => void;
  onGroupRecolor: () => void;
  busy?: boolean;
}

export function CanvasGroupToolbar({
  visible,
  position,
  onSaveTemplate,
  onApplyTemplate,
  onGroupRecolor,
  busy,
}: CanvasGroupToolbarProps) {
  if (!visible) return null;

  return (
    <div
      className="canvas-group-toolbar nodrag nopan"
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        transform: 'translate(-50%, -120%)',
        zIndex: 30,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Button size="small" loading={busy} onClick={onSaveTemplate}>
        保存模板
      </Button>
      <Button size="small" loading={busy} onClick={onApplyTemplate}>
        更新模板
      </Button>
      <Button size="small" loading={busy} onClick={onGroupRecolor}>
        分组换色
      </Button>
    </div>
  );
}
