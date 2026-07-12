/**
 * [INPUT]: 依赖 antd SwapOutlined
 * [OUTPUT]: 对外提供 NodeMediaReplaceButton 节点左上角替换入口
 * [POS]: 图片/视频节点选中态替换按钮，对齐原站 image-node-replace-btn 定位
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { SwapOutlined } from '@ant-design/icons';

interface NodeMediaReplaceButtonProps {
  label: string;
  onClick: () => void;
}

export function NodeMediaReplaceButton({ label, onClick }: NodeMediaReplaceButtonProps) {
  return (
    <button
      type="button"
      className="image-node-replace-btn nodrag nopan"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <SwapOutlined />
      {label}
    </button>
  );
}
