/**
 * [INPUT]: 依赖 react、CanvasToolbarIcons（图片/视频/文本图标）
 * [OUTPUT]: 对外提供 ConnectDropAddNodeMenu、AddNodeMenuPanel、AddNodeKind
 * [POS]: canvas 连线松手落空菜单（SOURCE ky）；output→锚点到新节点 / input→新节点到锚点；与工具条共用 AddNodeMenuPanel
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  IconAddNodeImage,
  IconAddNodeText,
  IconAddNodeUpload,
  IconAddNodeVideo,
} from '@/components/canvas/CanvasToolbarIcons';

export type AddNodeKind = 'image' | 'video' | 'text';

export interface ConnectDropMenuState {
  x: number;
  y: number;
  /** 拖出连线的锚点节点 id */
  fromNodeId: string;
  /** 锚点节点 type（视频输出约束用） */
  fromNodeType?: string;
  /**
   * 拖出手柄类型：
   * - source（右侧 output）→ 边：锚点 → 新节点
   * - target（左侧 input）→ 边：新节点 → 锚点
   */
  fromHandleType: 'source' | 'target';
}

interface AddNodeMenuPanelProps {
  showUpload?: boolean;
  allowedNodeTypes?: AddNodeKind[];
  onAddNode: (kind: AddNodeKind) => void;
  onUpload?: () => void;
}

function MenuSectionTitle({ children }: { children: string }) {
  return <div className="add-node-section-title">{children}</div>;
}

function AddNodeMenuItem({
  icon,
  title,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="add-node-menu-item" onClick={onClick}>
      <span className="add-node-menu-icon">{icon}</span>
      <span className="add-node-menu-label">{title}</span>
    </button>
  );
}

/** SOURCE: ky 面板体 — 工具条 Popover / 连线落空菜单共用 */
export function AddNodeMenuPanel({
  showUpload = true,
  allowedNodeTypes,
  onAddNode,
  onUpload,
}: AddNodeMenuPanelProps) {
  const allow = (kind: AddNodeKind) =>
    !allowedNodeTypes || allowedNodeTypes.includes(kind);
  const showNodes = allow('image') || allow('video') || allow('text');

  return (
    <div className="add-node-popover canvas-ui-base">
      {showUpload ? (
        <>
          <MenuSectionTitle>添加文件</MenuSectionTitle>
          <AddNodeMenuItem
            icon={<IconAddNodeUpload className="toolbar-icon" />}
            title="上传"
            onClick={() => onUpload?.()}
          />
        </>
      ) : null}
      {showNodes ? (
        <>
          <MenuSectionTitle>添加节点</MenuSectionTitle>
          {allow('image') ? (
            <AddNodeMenuItem
              icon={<IconAddNodeImage className="toolbar-icon" />}
              title="图片"
              onClick={() => onAddNode('image')}
            />
          ) : null}
          {allow('video') ? (
            <AddNodeMenuItem
              icon={<IconAddNodeVideo className="toolbar-icon" />}
              title="视频"
              onClick={() => onAddNode('video')}
            />
          ) : null}
          {allow('text') ? (
            <AddNodeMenuItem
              icon={<IconAddNodeText className="toolbar-icon" />}
              title="文本"
              onClick={() => onAddNode('text')}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

interface ConnectDropAddNodeMenuProps {
  state: ConnectDropMenuState | null;
  onClose: () => void;
  onAddNode: (kind: AddNodeKind, screenPos: { x: number; y: number }) => void;
}

/**
 * 连线拖至空白处松手：fixed 锚在指针位置弹出「添加节点」。
 * 视口溢出时 translate(-100%) 翻边（对齐原站 ky useLayoutEffect）。
 */
export function ConnectDropAddNodeMenu({
  state,
  onClose,
  onAddNode,
}: ConnectDropAddNodeMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!state || !panelRef.current || !anchorRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const flipX = rect.right > vw;
    const flipY = rect.bottom > vh;
    anchorRef.current.style.transform = `translate(${flipX ? '-100%' : '0'}, ${flipY ? '-100%' : '0'})`;
  }, [state]);

  useEffect(() => {
    if (!state) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (
        panelRef.current &&
        target instanceof Node &&
        !panelRef.current.contains(target)
      ) {
        onClose();
      }
    };
    document.addEventListener('mousedown', onPointerDown, true);
    return () => document.removeEventListener('mousedown', onPointerDown, true);
  }, [onClose, state]);

  if (!state) return null;

  /** 仅视频 output 拖出时限制为「视频」；input 拖出三种均可 */
  const allowedNodeTypes: AddNodeKind[] | undefined =
    state.fromHandleType === 'source' && state.fromNodeType === 'videoNode'
      ? ['video']
      : undefined;

  return (
    <div
      ref={anchorRef}
      className="connect-drop-add-node-anchor"
      style={{ top: state.y, left: state.x }}
    >
      <div ref={panelRef}>
        <AddNodeMenuPanel
          showUpload={false}
          allowedNodeTypes={allowedNodeTypes}
          onAddNode={(kind) => onAddNode(kind, { x: state.x, y: state.y })}
        />
      </div>
    </div>
  );
}
