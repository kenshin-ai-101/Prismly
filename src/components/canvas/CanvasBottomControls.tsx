/**
 * [INPUT]: 依赖 @xyflow/react useReactFlow、antd Slider/Popover/Tooltip、CanvasShortcutsModal、CanvasToolbarIcons（Pie/Oie/Fie）
 * [OUTPUT]: 对外提供 CanvasBottomControls 右下角视图控件
 * [POS]: canvas 浮层右下角，对应原站 Bie（帮助 + 胶囊控件条：小地图/网格吸附/重置定位 + 缩放滑块 + ose 快捷键）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Popover, Slider, Tooltip } from 'antd';
import {
  CompressOutlined,
  QuestionCircleOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import { useReactFlow, useViewport } from '@xyflow/react';
import { CanvasShortcutsModal } from '@/components/canvas/CanvasShortcutsModal';
import {
  IconViewFit,
  IconViewMinimap,
  IconViewSnap,
} from '@/components/canvas/CanvasToolbarIcons';

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 1;

/** SOURCE: Bie sp — Tooltip 胶囊底 */
const VIEW_CTRL_TOOLTIP_CLASS = {
  container: 'view-ctrl-tooltip',
};

interface CanvasBottomControlsProps {
  showMinimap: boolean;
  onMinimapToggle: () => void;
  snapToGrid: boolean;
  onSnapToggle: () => void;
}

export function CanvasBottomControls({
  showMinimap,
  onMinimapToggle,
  snapToGrid,
  onSnapToggle,
}: CanvasBottomControlsProps) {
  const { message } = App.useApp();
  const { zoomIn, zoomOut, setViewport, fitView } = useReactFlow();
  const { zoom, x, y } = useViewport();
  const [zoomPct, setZoomPct] = useState(100);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    setZoomPct(Math.round(zoom * 100));
  }, [zoom]);

  const setZoomLevel = useCallback(
    (nextZoom: number) => {
      setViewport({ x, y, zoom: nextZoom }, { duration: 0 });
    },
    [setViewport, x, y],
  );

  const handleFitView = useCallback(() => {
    fitView({ duration: 600, padding: 0.2 });
  }, [fitView]);

  const helpMenu = (
    <div className="view-ctrl-help-menu">
      <button
        type="button"
        className="view-ctrl-help-menu-item"
        onClick={() => message.info('新手引导（演示）')}
      >
        <QuestionCircleOutlined className="text-2xl scale-90" />
        <span>新手引导</span>
      </button>
      <button
        type="button"
        className="view-ctrl-help-menu-item"
        onClick={() => setShortcutsOpen(true)}
      >
        <CompressOutlined />
        <span>快捷键</span>
      </button>
    </div>
  );

  return (
    <div className="canvas-view-control-wrapper">
      <CanvasShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <div className="view-ctrl-help-anchor">
        <Popover
          content={helpMenu}
          trigger="hover"
          placement="top"
          arrow={false}
          overlayClassName="view-ctrl-help-popover"
        >
          <button type="button" className="view-ctrl-help-btn canvas-ui-base" aria-label="帮助">
            <QuestionCircleOutlined />
          </button>
        </Popover>
      </div>

      <div className="canvas-view-control canvas-ui-base">
        <Tooltip
          title="小地图"
          placement="top"
          arrow={false}
          classNames={VIEW_CTRL_TOOLTIP_CLASS}
        >
          <button
            type="button"
            className={`view-ctrl-btn${showMinimap ? ' active' : ''}`}
            onClick={onMinimapToggle}
            aria-label="小地图"
          >
            <IconViewMinimap />
          </button>
        </Tooltip>
        <Tooltip
          title="网格吸附"
          placement="top"
          arrow={false}
          classNames={VIEW_CTRL_TOOLTIP_CLASS}
        >
          <button
            type="button"
            className={`view-ctrl-btn${snapToGrid ? ' active' : ''}`}
            onClick={onSnapToggle}
            aria-label="网格吸附"
          >
            <IconViewSnap />
          </button>
        </Tooltip>
        <Tooltip
          title="重置定位"
          placement="top"
          arrow={false}
          classNames={VIEW_CTRL_TOOLTIP_CLASS}
        >
          <button type="button" className="view-ctrl-btn" onClick={handleFitView} aria-label="重置定位">
            <IconViewFit />
          </button>
        </Tooltip>

        <Slider
          className="view-ctrl-slider"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={setZoomLevel}
          tooltip={{ open: false }}
        />

        <button
          type="button"
          className="zoom-button"
          onClick={() => zoomOut({ duration: 200 })}
          disabled={zoom <= MIN_ZOOM}
          aria-label="缩小"
        >
          <ZoomOutOutlined />
        </button>
        <span className="zoom-display">{zoomPct}%</span>
        <button
          type="button"
          className="zoom-button"
          onClick={() => zoomIn({ duration: 200 })}
          disabled={zoom >= MAX_ZOOM}
          aria-label="放大"
        >
          <ZoomInOutlined />
        </button>
      </div>
    </div>
  );
}
