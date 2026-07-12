/**
 * [INPUT]: 依赖 CanvasNodeActionsContext、constants/canvasTools、ImageNodeToolbarIcons
 * [OUTPUT]: 对外提供 ImageNodeToolbar 图片节点选中浮层工具栏
 * [POS]: canvas 图片节点工具栏，对齐原站 $U（9 工具 + 替换/下载 + 更多溢出）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useMemo, useState } from 'react';
import { Badge, Button, Popover, Tooltip } from 'antd';
import { IMAGE_TOOLBAR_TOOLS, IMAGE_CROP_FEATURE_KEY, TOOL_CREDIT_COST } from '@/constants/canvasTools';
import { useCanvasNodeActions } from '@/contexts/CanvasNodeActionsContext';
import type { ImageToolKey, ModalImageToolKey } from '@/types/canvasTools';
import {
  IconToolBackgroundReplace,
  IconToolEcomMain,
  IconToolHdUpscale,
  IconToolImageCrop,
  IconToolMarketingPoster,
  IconToolMatting,
  IconToolModelFit,
  IconToolOptimize,
  IconToolProductColor,
  IconToolbarDownload,
  IconToolbarMore,
  IconToolbarReplace,
} from '@/components/canvas/ImageNodeToolbarIcons';

const TOOL_ICONS: Record<ImageToolKey, React.ReactNode> = {
  productColor: <IconToolProductColor className="flex text-2xl" />,
  backgroundReplace: <IconToolBackgroundReplace className="flex text-2xl" />,
  ecomMainImage: <IconToolEcomMain className="flex text-2xl" />,
  modelFit: <IconToolModelFit className="flex text-2xl" />,
  marketingPoster: <IconToolMarketingPoster className="flex text-2xl" />,
  matting: <IconToolMatting className="flex text-2xl" />,
  optimize: <IconToolOptimize className="flex text-2xl" />,
  hdUpscale: <IconToolHdUpscale className="flex text-lg" />,
  imageCrop: <IconToolImageCrop className="flex text-base" />,
};

interface ImageNodeToolbarProps {
  nodeId: string;
  imageUrl?: string;
  nodeLabel: string;
  hasImage: boolean;
}

export function ImageNodeToolbar({ nodeId, imageUrl, nodeLabel, hasImage }: ImageNodeToolbarProps) {
  const actions = useCanvasNodeActions();
  const [moreOpen, setMoreOpen] = useState(false);

  const { visibleTools, collapsedTools } = useMemo(() => {
    const visible = IMAGE_TOOLBAR_TOOLS.filter((t) => !t.collapsed);
    const collapsed = IMAGE_TOOLBAR_TOOLS.filter((t) => t.collapsed);
    return { visibleTools: visible, collapsedTools: collapsed };
  }, []);

  const handleToolClick = (key: ImageToolKey, modal?: boolean) => {
    if (!actions || !hasImage || !imageUrl) return;

    if (key === 'imageCrop') {
      actions.markCropFeatureViewed();
      actions.openImageCrop(nodeId, imageUrl, nodeLabel);
      return;
    }

    if (key === 'matting' || key === 'optimize') {
      void actions.runDirectTool(nodeId, imageUrl, key);
      return;
    }

    if (modal) {
      actions.openTaskModal(nodeId, imageUrl, nodeLabel, key as ModalImageToolKey);
    }
  };

  const renderToolButton = (tool: (typeof IMAGE_TOOLBAR_TOOLS)[number], className: string) => {
    const loading = actions?.isToolLoading(nodeId, tool.key) ?? false;
    const cost = TOOL_CREDIT_COST[tool.key];
    const tooltip =
      tool.key === 'matting' && cost
        ? `抠图将消耗 ${cost} 积分`
        : tool.key === 'optimize' && cost
          ? `AI 精修将消耗 ${cost} 积分`
          : cost
            ? `消耗 ${cost} 积分`
            : undefined;

    const btn = (
      <Button
        key={tool.key}
        type="text"
        className={className}
        icon={TOOL_ICONS[tool.key]}
        loading={loading}
        disabled={!hasImage || loading || (tool.key === 'optimize' && loading)}
        onClick={() => {
          if (tool.collapsed) setMoreOpen(false);
          handleToolClick(tool.key, tool.modal);
        }}
      >
        {tool.label}
        {cost ? <span className="canvas-toolbar-cost">{cost}</span> : null}
      </Button>
    );

    const wrapped =
      tool.key === 'imageCrop' && actions?.isCropFeatureNew ? (
        <Badge key={tool.key} dot offset={[-4, 4]}>
          {btn}
        </Badge>
      ) : (
        btn
      );

    return tooltip ? (
      <Tooltip key={tool.key} title={tooltip} placement="top" color="white">
        {wrapped}
      </Tooltip>
    ) : (
      wrapped
    );
  };

  const moreContent = (
    <div className="canvas-toolbar-more-popover">
      {collapsedTools.map((tool) => renderToolButton(tool, 'canvas-toolbar-more-action'))}
    </div>
  );

  const hasMoreBadge = collapsedTools.some(
    (t) => t.key === 'imageCrop' && actions?.isCropFeatureNew && localStorage.getItem(IMAGE_CROP_FEATURE_KEY) !== 'true',
  );

  return (
    <div className="canvas-toolbar nodrag nopan" onDoubleClick={(e) => e.stopPropagation()}>
      {visibleTools.map((tool) => renderToolButton(tool, 'canvas-toolbar-button'))}

      {collapsedTools.length > 0 && (
        <Popover
          content={moreContent}
          open={moreOpen}
          onOpenChange={setMoreOpen}
          placement="bottomLeft"
          arrow={false}
          trigger="click"
          rootClassName="canvas-toolbar-more-popover-root"
        >
          <Badge dot={hasMoreBadge} offset={[-4, 4]}>
            <Button
              type="text"
              icon={<IconToolbarMore className="flex text-base" />}
              className="canvas-toolbar-more-button"
            />
          </Badge>
        </Popover>
      )}

      <span className="line-divider" aria-hidden />

      <Tooltip title="替换" placement="top">
        <Button
          type="text"
          className="canvas-toolbar-replace-button"
          icon={<IconToolbarReplace className="flex text-lg" />}
          disabled={!hasImage}
          onClick={() => actions?.swapImage(nodeId)}
        />
      </Tooltip>

      <Tooltip title="下载" placement="top">
        <Button
          type="text"
          className="canvas-toolbar-download-button"
          icon={<IconToolbarDownload className="flex text-xl" />}
          disabled={!hasImage || !imageUrl}
          onClick={() => imageUrl && actions?.downloadNode(imageUrl, nodeLabel)}
        />
      </Tooltip>
    </div>
  );
}
