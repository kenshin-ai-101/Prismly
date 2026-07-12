/**
 * [INPUT]: 依赖 react、@xyflow/react Node、antd icons
 * [OUTPUT]: 对外提供 CanvasNodeContextMenu 节点右键浮层菜单
 * [POS]: canvas 节点上下文菜单，对齐原站 Aie 组件（下载/入库/合规/删除）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Node } from '@xyflow/react';
import {
  DeleteOutlined,
  DownloadOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import type { CanvasNodeData } from '@/types';
import { IconToolbarAssets } from '@/components/canvas/CanvasToolbarIcons';

export interface CanvasNodeContextMenuState {
  x: number;
  y: number;
  node: Node<CanvasNodeData>;
}

interface CanvasNodeContextMenuProps {
  state: CanvasNodeContextMenuState | null;
  mediaUrl?: string;
  compliancePassed?: boolean;
  onClose: () => void;
  onDownload?: (url: string, name: string) => void;
  onAddToLibrary?: (node: Node<CanvasNodeData>) => void;
  onComplianceCheck?: (node: Node<CanvasNodeData>) => void;
  onDelete?: (node: Node<CanvasNodeData>) => void;
}

function MenuItem({
  icon,
  title,
  onClick,
  disabled = false,
}: {
  icon: ReactNode;
  title: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="menuitem"
      className={`canvas-node-context-menu-item${disabled ? ' is-disabled' : ''}`}
      onClick={disabled ? undefined : onClick}
    >
      <span className="canvas-node-context-menu-icon">{icon}</span>
      <span className="canvas-node-context-menu-label">{title}</span>
    </div>
  );
}

export function CanvasNodeContextMenu({
  state,
  mediaUrl,
  compliancePassed = false,
  onClose,
  onDownload,
  onAddToLibrary,
  onComplianceCheck,
  onDelete,
}: CanvasNodeContextMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const translateRef = useRef({ flipX: false, flipY: false });

  useLayoutEffect(() => {
    if (!state || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    translateRef.current = {
      flipX: rect.right > vw,
      flipY: rect.bottom > vh,
    };
    if (anchorRef.current) {
      const { flipX, flipY } = translateRef.current;
      anchorRef.current.style.transform = `translate(${flipX ? '-100%' : '0'}, ${flipY ? '-100%' : '0'})`;
    }
  }, [state]);

  useEffect(() => {
    if (!state) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (panelRef.current && target instanceof Node && !panelRef.current.contains(target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handlePointerDown, true);
    return () => document.removeEventListener('mousedown', handlePointerDown, true);
  }, [onClose, state]);

  if (!state) return null;

  const { x, y, node } = state;
  const nodeName = node.data.label || node.id;

  return (
    <div
      ref={anchorRef}
      className="canvas-node-context-menu-anchor"
      style={{ top: y, left: x }}
    >
      <div ref={panelRef} className="node-context-menu-panel canvas-ui-base" role="menu">
        {mediaUrl ? (
          <>
            <MenuItem
              icon={<DownloadOutlined />}
              title="下载"
              onClick={() => {
                onDownload?.(mediaUrl, nodeName);
                onClose();
              }}
            />
            <MenuItem
              icon={<IconToolbarAssets />}
              title="添加到素材库"
              onClick={() => {
                onAddToLibrary?.(node);
                onClose();
              }}
            />
            {!compliancePassed ? (
              <MenuItem
                icon={<SafetyCertificateOutlined />}
                title="素材合规校验"
                onClick={() => {
                  onComplianceCheck?.(node);
                  onClose();
                }}
              />
            ) : null}
          </>
        ) : null}
        <MenuItem
          icon={<DeleteOutlined />}
          title="删除"
          onClick={() => {
            onDelete?.(node);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
