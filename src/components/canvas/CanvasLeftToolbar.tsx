/**
 * [INPUT]: 依赖 antd Button/Popover/Tooltip、CanvasToolbarIcons、LibraryAssetsPanel、上传回调
 * [OUTPUT]: 对外提供 CanvasLeftToolbar、useAddCanvasNode
 * [POS]: canvas 左侧工具条 Cie，含 hover 添加节点、完整素材库 _3、上传触发
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { App, Button, Popover, Tooltip } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData, CanvasTool, LibraryAsset } from '@/types';
import { nodeTypes } from '@/components/canvas/FlowNodes';
import { mockApi } from '@/services/mockApi';
import { LibraryAssetsPanel } from '@/components/canvas/LibraryAssetsPanel';
import {
  IconAddNodeImage,
  IconAddNodeText,
  IconAddNodeUpload,
  IconAddNodeVideo,
  IconToolbarAPlus,
  IconToolbarAnnotation,
  IconToolbarAssets,
  IconToolbarHand,
  IconToolbarHistory,
  IconToolbarPlus,
  IconToolbarSelect,
  IconToolbarTemplates,
} from '@/components/canvas/CanvasToolbarIcons';
import { NODE_SIZE } from '@/store/canvasStore';

interface CanvasUploadApi {
  openMixedUpload: () => void;
  applyLibraryAsset: (asset: { type: 'image' | 'video'; url: string; name: string }) => void;
  mixedUploadInputId?: string;
}

interface CanvasLeftToolbarProps {
  selectedTool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  onAddNode: (type: keyof typeof nodeTypes, label: string) => void;
  onAPlusClick?: () => void;
  upload: CanvasUploadApi;
}

const TOOLBAR_POPOVER_CLASS = 'toolbar-popover';
const TOOLBAR_TOOLTIP_CLASS = 'toolbar-tooltip';

const TOOL_ITEMS: { key: CanvasTool; icon: React.ReactNode; label: string }[] = [
  { key: 'select', icon: <IconToolbarSelect className="toolbar-icon" />, label: '选择工具' },
  { key: 'hand', icon: <IconToolbarHand className="toolbar-icon" />, label: '平移工具' },
  { key: 'annotation', icon: <IconToolbarAnnotation className="toolbar-icon" />, label: '标记工具' },
];

function MenuSectionTitle({ children }: { children: string }) {
  return <div className="add-node-section-title">{children}</div>;
}

function AddNodeMenuItem({
  icon,
  title,
  onClick,
}: {
  icon: React.ReactNode;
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

function AddNodePopover({
  onAddNode,
  onUpload,
  mixedUploadInputId,
}: {
  onAddNode: CanvasLeftToolbarProps['onAddNode'];
  onUpload: () => void;
  mixedUploadInputId?: string;
}) {
  return (
    <div className="add-node-popover canvas-ui-base">
      <MenuSectionTitle>添加文件</MenuSectionTitle>
      {mixedUploadInputId ? (
        <label htmlFor={mixedUploadInputId} className="add-node-menu-item cursor-pointer">
          <span className="add-node-menu-icon">
            <IconAddNodeUpload className="toolbar-icon" />
          </span>
          <span className="add-node-menu-label">上传</span>
        </label>
      ) : (
        <AddNodeMenuItem icon={<IconAddNodeUpload className="toolbar-icon" />} title="上传" onClick={onUpload} />
      )}
      <MenuSectionTitle>添加节点</MenuSectionTitle>
      <AddNodeMenuItem
        icon={<IconAddNodeImage className="toolbar-icon" />}
        title="图片"
        onClick={() => onAddNode('imageNode', '图片')}
      />
      <AddNodeMenuItem
        icon={<IconAddNodeVideo className="toolbar-icon" />}
        title="视频"
        onClick={() => onAddNode('videoNode', '视频')}
      />
      <AddNodeMenuItem
        icon={<IconAddNodeText className="toolbar-icon" />}
        title="文本"
        onClick={() => onAddNode('textNode', '文本')}
      />
    </div>
  );
}

function TemplatesPanel({ onApply }: { onApply: (name: string) => void }) {
  const [items, setItems] = useState<{ id: string; name: string; cover?: string }[]>([]);

  useEffect(() => {
    mockApi.listTemplates().then((res) =>
      setItems(res.data.slice(0, 4).map((t) => ({ id: t.id, name: t.name, cover: t.coverUrl }))),
    );
  }, []);

  return (
    <div className="toolbar-side-panel">
      <div className="toolbar-side-panel-header">我的模板</div>
      <div className="toolbar-template-list">
        {items.map((t) => (
          <button key={t.id} type="button" className="toolbar-template-item" onClick={() => onApply(t.name)}>
            {t.cover ? <img src={t.cover} alt="" className="toolbar-template-cover" draggable={false} /> : null}
            <span>{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HistoryPanel({ onApply }: { onApply: (label: string) => void }) {
  const items = ['背景换色 · 2 小时前', '商品主图 · 昨天', '模特试穿 · 更早'];
  return (
    <div className="toolbar-side-panel">
      <div className="toolbar-side-panel-header">历史记录</div>
      <div className="toolbar-history-list">
        {items.map((label) => (
          <button key={label} type="button" className="toolbar-history-item" onClick={() => onApply(label)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CanvasLeftToolbar({
  selectedTool,
  onToolChange,
  onAddNode,
  onAPlusClick,
  upload,
}: CanvasLeftToolbarProps) {
  const { message } = App.useApp();
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const closeSidePanels = () => {
    setAssetsOpen(false);
    setTemplatesOpen(false);
    setHistoryOpen(false);
  };

  const handleApplyLibraryAsset = async (asset: LibraryAsset) => {
    upload.applyLibraryAsset(asset);
    closeSidePanels();
  };

  const popoverProps = {
    placement: 'rightTop' as const,
    arrow: false,
    destroyOnHidden: true,
    overlayClassName: TOOLBAR_POPOVER_CLASS,
  };

  const tooltipProps = {
    placement: 'right' as const,
    arrow: false,
    overlayClassName: TOOLBAR_TOOLTIP_CLASS,
  };

  return (
    <div className="canvas-left-toolbar">
      <div className="left-toolbar-content canvas-ui-base">
        <div className="toolbar-button-wrapper">
          <Popover
            {...popoverProps}
            content={
              <AddNodePopover
                onAddNode={onAddNode}
                onUpload={upload.openMixedUpload}
                mixedUploadInputId={upload.mixedUploadInputId}
              />
            }
            trigger="hover"
            mouseEnterDelay={0}
          >
            <Button
              id="toolbar-add-node-btn"
              type="text"
              className="toolbar-button add-button"
              icon={<IconToolbarPlus className="toolbar-icon text-lg" />}
              aria-label="创建节点按钮"
            />
          </Popover>
        </div>

        <div className="hr-line" />

        <div className="toolbar-button-wrapper">
          <Popover
            {...popoverProps}
            overlayClassName={`${TOOLBAR_POPOVER_CLASS} toolbar-popover-library`}
            content={<LibraryAssetsPanel onApply={handleApplyLibraryAsset} />}
            trigger="click"
            open={assetsOpen}
            onOpenChange={(open) => {
              setAssetsOpen(open);
              if (open) {
                setTemplatesOpen(false);
                setHistoryOpen(false);
              }
            }}
          >
            <Tooltip {...tooltipProps} title="我的素材">
              <Button
                type="text"
                className={`toolbar-button ${assetsOpen ? 'active' : ''}`}
                icon={<IconToolbarAssets className="toolbar-icon" />}
              />
            </Tooltip>
          </Popover>
        </div>

        <div className="toolbar-button-wrapper">
          <Popover
            {...popoverProps}
            content={
              <TemplatesPanel
                onApply={(name) => {
                  closeSidePanels();
                  message.success(`已应用模板「${name}」（演示）`);
                }}
              />
            }
            trigger="click"
            open={templatesOpen}
            onOpenChange={(open) => {
              setTemplatesOpen(open);
              if (open) {
                setAssetsOpen(false);
                setHistoryOpen(false);
              }
            }}
          >
            <Tooltip {...tooltipProps} title="我的模板">
              <Button
                type="text"
                className={`toolbar-button ${templatesOpen ? 'active' : ''}`}
                icon={<IconToolbarTemplates className="toolbar-icon" />}
              />
            </Tooltip>
          </Popover>
        </div>

        <div className="toolbar-button-wrapper">
          <Popover
            {...popoverProps}
            content={
              <HistoryPanel
                onApply={(label) => {
                  closeSidePanels();
                  message.success(`已复用历史：${label}（演示）`);
                }}
              />
            }
            trigger="click"
            open={historyOpen}
            onOpenChange={(open) => {
              setHistoryOpen(open);
              if (open) {
                setAssetsOpen(false);
                setTemplatesOpen(false);
              }
            }}
          >
            <Tooltip {...tooltipProps} title="历史记录">
              <Button
                type="text"
                className={`toolbar-button ${historyOpen ? 'active' : ''}`}
                icon={<IconToolbarHistory className="toolbar-icon" />}
              />
            </Tooltip>
          </Popover>
        </div>

        <div className="hr-line" />

        {TOOL_ITEMS.map((tool) => (
          <div key={tool.key} className="toolbar-button-wrapper">
            <Tooltip {...tooltipProps} title={tool.label}>
              <Button
                type="text"
                id={tool.key === 'annotation' ? 'toolbar-annotation-btn' : undefined}
                className={`toolbar-button ${selectedTool === tool.key ? 'active' : ''}`}
                icon={tool.icon}
                onClick={() => onToolChange(tool.key)}
              />
            </Tooltip>
          </div>
        ))}

        {onAPlusClick && (
          <>
            <div className="hr-line" />
            <div className="toolbar-button-wrapper">
              <Tooltip {...tooltipProps} title="套图生成">
                <Button
                  type="text"
                  className="toolbar-button"
                  icon={<IconToolbarAPlus className="toolbar-icon" />}
                  onClick={onAPlusClick}
                />
              </Tooltip>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** 在视口中心附近落点新节点 */
export function useAddCanvasNode(
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>,
  screenToFlowPosition: (pos: { x: number; y: number }) => { x: number; y: number },
) {

  return (type: keyof typeof nodeTypes, label: string) => {
    const position = screenToFlowPosition({
      x: window.innerWidth / 2 - 120,
      y: window.innerHeight / 2 - 80,
    });
    const kind = type.replace('Node', '') as CanvasNodeData['type'];
    const size = NODE_SIZE[kind === 'group' ? 'group' : kind === 'video' ? 'video' : kind === 'text' ? 'text' : 'image'];

    const newNode: Node<CanvasNodeData> = {
      id: `${type}-${Date.now()}`,
      type,
      position,
      data: {
        type: kind,
        label,
        prompt: '',
        width: size.width,
        height: size.height,
      },
    };
    setNodes((nds) => [...nds, newNode]);
  };
}
