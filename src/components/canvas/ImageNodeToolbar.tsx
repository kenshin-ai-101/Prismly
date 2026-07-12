/**
 * [INPUT]: 依赖 CanvasNodeActionsContext、constants/canvasTools
 * [OUTPUT]: 对外提供 ImageNodeToolbar 图片节点选中浮层工具栏
 * [POS]: canvas 图片节点工具栏，对齐原站 $U（9 工具 + 替换/下载）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Badge, Button, Tooltip } from 'antd';
import {
  BgColorsOutlined,
  CameraOutlined,
  ColumnWidthOutlined,
  DownloadOutlined,
  FormatPainterOutlined,
  PictureOutlined,
  ScissorOutlined,
  ShopOutlined,
  SkinOutlined,
  SwapOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { IMAGE_TOOLBAR_TOOLS, TOOL_CREDIT_COST } from '@/constants/canvasTools';
import { useCanvasNodeActions } from '@/contexts/CanvasNodeActionsContext';
import type { ImageToolKey, ModalImageToolKey } from '@/types/canvasTools';

const TOOL_ICONS: Record<ImageToolKey, React.ReactNode> = {
  productColor: <BgColorsOutlined />,
  backgroundReplace: <PictureOutlined />,
  ecomMainImage: <ShopOutlined />,
  modelFit: <SkinOutlined />,
  marketingPoster: <FormatPainterOutlined />,
  matting: <ScissorOutlined />,
  optimize: <ThunderboltOutlined />,
  hdUpscale: <ColumnWidthOutlined />,
  imageCrop: <CameraOutlined />,
};

interface ImageNodeToolbarProps {
  nodeId: string;
  imageUrl?: string;
  nodeLabel: string;
  hasImage: boolean;
}

export function ImageNodeToolbar({ nodeId, imageUrl, nodeLabel, hasImage }: ImageNodeToolbarProps) {
  const actions = useCanvasNodeActions();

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

  return (
    <div
      className="canvas-toolbar nodrag nopan"
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {IMAGE_TOOLBAR_TOOLS.map((tool) => {
        const loading = actions?.isToolLoading(nodeId, tool.key) ?? false;
        const cost = TOOL_CREDIT_COST[tool.key];
        const btn = (
          <Button
            key={tool.key}
            type="text"
            className="canvas-toolbar-button"
            icon={TOOL_ICONS[tool.key]}
            loading={loading}
            disabled={!hasImage || loading}
            onClick={() => handleToolClick(tool.key, tool.modal)}
          >
            {tool.label}
            {cost ? <span className="canvas-toolbar-cost">{cost}</span> : null}
          </Button>
        );

        if (tool.key === 'imageCrop' && actions?.isCropFeatureNew) {
          return (
            <Badge key={tool.key} dot offset={[-2, 2]}>
              {btn}
            </Badge>
          );
        }

        return (
          <Tooltip
            key={tool.key}
            title={cost ? `消耗 ${cost} 积分` : undefined}
          >
            {btn}
          </Tooltip>
        );
      })}

      <span className="canvas-toolbar-divider" aria-hidden />

      <Tooltip title="替换">
        <Button
          type="text"
          className="canvas-toolbar-replace-button"
          icon={<SwapOutlined />}
          disabled={!hasImage}
          onClick={() => actions?.swapImage(nodeId)}
        />
      </Tooltip>

      <Tooltip title="下载">
        <Button
          type="text"
          className="canvas-toolbar-download-button"
          icon={<DownloadOutlined />}
          disabled={!hasImage || !imageUrl}
          onClick={() => imageUrl && actions?.downloadNode(imageUrl, nodeLabel)}
        />
      </Tooltip>
    </div>
  );
}
