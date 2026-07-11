/**
 * [INPUT]: 依赖 antd Button、@ant-design/icons
 * [OUTPUT]: 对外提供 CreateProjectCard（新建项目卡片）
 * [POS]: workbench 组件库中的「+ 新建项目」入口，复用于最近项目与项目抽屉
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Spin } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

interface CreateProjectCardProps {
  onClick: () => void;
  loading?: boolean;
}

export function CreateProjectCard({ onClick, loading }: CreateProjectCardProps) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="w-full h-full min-h-[120px] aspect-square flex flex-col items-center justify-center gap-2
        rounded-[20px] bg-[var(--theme-bg-base)] border border-dashed border-[var(--theme-border-base)]
        enabled:cursor-pointer text-[var(--theme-text-base)] hover:bg-[var(--theme-bg-gray)] transition-all"
    >
      {loading ? (
        <Spin className="text-3xl" />
      ) : (
        <PlusOutlined className="text-2xl text-[var(--theme-text-color-2)]" />
      )}
      <span className="text-xs text-[var(--theme-text-color-2)]">
        {loading ? '创建中...' : '新建项目'}
      </span>
    </button>
  );
}
