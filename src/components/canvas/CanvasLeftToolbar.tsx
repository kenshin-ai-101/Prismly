/**
 * [INPUT]: 依赖 antd Button/Popover/Tooltip、CanvasToolbarIcons、Library/History/Templates 面板、上传回调
 * [OUTPUT]: 对外提供 CanvasLeftToolbar、useAddCanvasNode
 * [POS]: canvas 左侧工具条 Cie；「+」/素材/模板/历史 Popover 经 classNames.container 去壳（SOURCE: Ed）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState, type Dispatch, type SetStateAction } from 'react';
import { Button, Popover, Tooltip } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData, CanvasTool, LibraryAsset } from '@/types';
import { nodeTypes } from '@/components/canvas/FlowNodes';
import { LibraryAssetsPanel } from '@/components/canvas/LibraryAssetsPanel';
import { HistoryAssetsPanel } from '@/components/canvas/HistoryAssetsPanel';
import { CanvasTemplatesPanel } from '@/components/canvas/CanvasTemplatesPanel';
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
}

interface CanvasLeftToolbarProps {
  selectedTool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  onAddNode: (type: keyof typeof nodeTypes, label: string) => void;
  onAPlusClick?: () => void;
  upload: CanvasUploadApi;
  canvasId?: string;
  /** SOURCE: Cie.canvasFolderId — 画布历史素材文件夹 */
  canvasFolderId?: string;
  canvasFolderLoading?: boolean;
  onApplyHistoryAsset: (asset: LibraryAsset) => void | Promise<void>;
  applyingTemplateId: string | null;
  onApplyTemplate: (tmplId: string) => Promise<boolean>;
}

/** SOURCE: Cie Ed — container 去壳 + ml-3 右偏移；勿只打 root，antd6 白底在 container */
const TOOLBAR_POPOVER_CLASSNAMES = {
  root: 'toolbar-popover',
  container: 'toolbar-popover-container',
} as const;

const TOOLBAR_TOOLTIP_CLASSNAMES = {
  root: 'toolbar-tooltip',
} as const;

const TOOL_ITEMS: { key: CanvasTool; icon: React.ReactNode; label: string }[] = [
  { key: 'select', icon: <IconToolbarSelect className="toolbar-icon" />, label: '选择工具 (V)' },
  { key: 'hand', icon: <IconToolbarHand className="toolbar-icon" />, label: '平移工具 (H)' },
  { key: 'annotation', icon: <IconToolbarAnnotation className="toolbar-icon" />, label: '标记工具 (M)' },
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
}: {
  onAddNode: CanvasLeftToolbarProps['onAddNode'];
  onUpload: () => void;
}) {
  return (
    <div className="add-node-popover canvas-ui-base">
      <MenuSectionTitle>添加文件</MenuSectionTitle>
      <AddNodeMenuItem
        icon={<IconAddNodeUpload className="toolbar-icon" />}
        title="上传"
        onClick={onUpload}
      />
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

export function CanvasLeftToolbar({
  selectedTool,
  onToolChange,
  onAddNode,
  onAPlusClick,
  upload,
  canvasId,
  canvasFolderId,
  canvasFolderLoading,
  onApplyHistoryAsset,
  applyingTemplateId,
  onApplyTemplate,
}: CanvasLeftToolbarProps) {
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

  const handleApplyHistoryAsset = async (asset: LibraryAsset) => {
    await onApplyHistoryAsset(asset);
    closeSidePanels();
  };

  const popoverProps = {
    placement: 'rightTop' as const,
    arrow: false,
    destroyOnHidden: true,
    classNames: TOOLBAR_POPOVER_CLASSNAMES,
  };

  /** 添加节点菜单：文件选择器打开时 hover 弹层会卸载，须保持挂载 */
  const addNodePopoverProps = {
    ...popoverProps,
    destroyOnHidden: false,
  };

  const tooltipProps = {
    placement: 'right' as const,
    arrow: false,
    classNames: TOOLBAR_TOOLTIP_CLASSNAMES,
  };

  return (
    <div className="canvas-left-toolbar">
      <div className="left-toolbar-content canvas-ui-base">
        <div className="toolbar-button-wrapper">
          <Popover
            {...addNodePopoverProps}
            content={<AddNodePopover onAddNode={onAddNode} onUpload={upload.openMixedUpload} />}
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
            classNames={{
              root: 'toolbar-popover toolbar-popover-library',
              container: 'toolbar-popover-container',
            }}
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
            classNames={{
              root: 'toolbar-popover toolbar-popover-templates',
              container: 'toolbar-popover-container',
            }}
            content={
              <CanvasTemplatesPanel
                canvasId={canvasId}
                applyingId={applyingTemplateId}
                onApplyTemplate={onApplyTemplate}
                onApplied={closeSidePanels}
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
            classNames={{
              root: 'toolbar-popover toolbar-popover-history',
              container: 'toolbar-popover-container',
            }}
            content={
              <HistoryAssetsPanel
                canvasFolderId={canvasFolderId}
                folderLoading={canvasFolderLoading}
                onApplyAsset={handleApplyHistoryAsset}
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
