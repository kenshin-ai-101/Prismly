/**
 * [INPUT]: 依赖 @xyflow/react useReactFlow、antd Button
 * [OUTPUT]: 对外提供 CanvasSelectionBar 节点选中后的底部操作条
 * [POS]: canvas 选中浮层，对应原站 cE 批量工具条简化版
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { App } from 'antd';
import {
  DownloadOutlined,
  PlayCircleOutlined,
  AppstoreAddOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { useReactFlow } from '@xyflow/react';

interface CanvasSelectionBarProps {
  selectedCount: number;
}

export function CanvasSelectionBar({ selectedCount }: CanvasSelectionBarProps) {
  const { message } = App.useApp();
  const { getNodes, deleteElements } = useReactFlow();

  if (selectedCount === 0) return null;

  const selected = getNodes().filter((n) => n.selected);

  const handleDelete = () => {
    deleteElements({
      nodes: selected.map((n) => ({ id: n.id })),
    });
  };

  return (
    <div className="canvas-selection-bar canvas-ui-base">
      <span className="canvas-selection-count">已选 {selectedCount} 个节点</span>
      <div className="canvas-selection-actions">
        <button type="button" className="canvas-selection-btn" onClick={() => message.info('下载（演示）')}>
          <DownloadOutlined />
          下载
        </button>
        <button type="button" className="canvas-selection-btn" onClick={() => message.info('创建分组（演示）')}>
          <AppstoreAddOutlined />
          分组
        </button>
        <button
          type="button"
          className="canvas-selection-btn"
          onClick={() => message.info('整组执行（演示）')}
        >
          <PlayCircleOutlined />
          运行
        </button>
        <button type="button" className="canvas-selection-btn danger" onClick={handleDelete}>
          <DeleteOutlined />
          删除
        </button>
      </div>
    </div>
  );
}
