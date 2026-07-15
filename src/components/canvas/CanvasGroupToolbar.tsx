/**
 * [INPUT]: 依赖 antd Button、CanvasToolbarIcons / ImageNodeToolbarIcons
 * [OUTPUT]: 对外提供 CanvasGroupToolbar（分组选中浮动工具条）
 * [POS]: 对齐原站 cE GroupToolbar：整组执行 / 解散分组 / 批量换色 / 创建模板 | 下载
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import {
  IconGroupRun,
  IconGroupUngroup,
  IconToolbarTemplates,
} from '@/components/canvas/CanvasToolbarIcons';
import {
  IconToolProductColor,
  IconToolbarDownload,
} from '@/components/canvas/ImageNodeToolbarIcons';

interface CanvasGroupToolbarProps {
  visible: boolean;
  position: { x: number; y: number };
  onRunGroup: () => void;
  onUngroup: () => void;
  onBatchRecolor: () => void;
  onCreateTemplate: () => void;
  onDownload: () => void;
  busy?: boolean;
  groupRunBusy?: boolean;
  downloadBusy?: boolean;
}

export function CanvasGroupToolbar({
  visible,
  position,
  onRunGroup,
  onUngroup,
  onBatchRecolor,
  onCreateTemplate,
  onDownload,
  busy,
  groupRunBusy,
  downloadBusy,
}: CanvasGroupToolbarProps) {
  if (!visible) return null;

  return (
    <div
      className="group-toolbar nodrag nopan"
      style={{
        left: position.x,
        top: position.y,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Button
        type="text"
        className="canvas-toolbar-button"
        loading={groupRunBusy}
        disabled={busy}
        icon={<IconGroupRun className="flex text-2xl" />}
        onClick={onRunGroup}
      >
        整组执行
      </Button>
      <Button
        type="text"
        className="canvas-toolbar-button"
        disabled={busy || groupRunBusy}
        icon={<IconGroupUngroup className="flex text-2xl" />}
        onClick={onUngroup}
      >
        解散分组
      </Button>
      <Button
        type="text"
        className="canvas-toolbar-button"
        loading={busy}
        disabled={groupRunBusy}
        icon={<IconToolProductColor className="flex text-lg" />}
        onClick={onBatchRecolor}
      >
        批量换色
      </Button>
      <Button
        type="text"
        className="canvas-toolbar-button"
        loading={busy}
        disabled={groupRunBusy}
        icon={<IconToolbarTemplates className="flex text-2xl" />}
        onClick={onCreateTemplate}
      >
        创建模板
      </Button>
      <div className="line-divider" aria-hidden />
      <Button
        type="text"
        className="canvas-toolbar-button"
        loading={downloadBusy}
        disabled={busy || groupRunBusy}
        icon={<IconToolbarDownload className="flex text-2xl" />}
        onClick={onDownload}
        aria-label="下载分组"
      />
    </div>
  );
}
