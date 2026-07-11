/**
 * [INPUT]: 依赖 react、CreateProjectPlusIcon、antd Spin
 * [OUTPUT]: 对外提供 CreateProjectCard（新建项目 CM / 弹窗网格变体）
 * [POS]: workbench 新建入口；recent 对齐 CM 方块按钮，grid 对齐 Nv 卡片结构（弹窗 5 列网格）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Spin } from 'antd';
import { CreateProjectPlusIcon } from './ProjectIcons';

interface CreateProjectCardProps {
  onClick: () => void;
  loading?: boolean;
  /** recent: 最近项目区方块按钮；grid: 资产弹窗内与 Nv 同构卡片 */
  variant?: 'recent' | 'grid';
}

export function CreateProjectCard({ onClick, loading, variant = 'recent' }: CreateProjectCardProps) {
  if (variant === 'grid') {
    return (
      <div
        role="button"
        tabIndex={loading ? -1 : 0}
        aria-disabled={loading}
        onClick={loading ? undefined : onClick}
        onKeyDown={(e) => {
          if (!loading && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        className="rounded-[10px] bg-[var(--theme-border-base)] shrink-0 flex flex-col cursor-pointer transition-all duration-300 text-[var(--theme-text-base)]"
      >
        <div className="group aspect-square rounded-t-[10px] overflow-hidden relative bg-[var(--theme-bg-base)] flex flex-col place-items-center justify-center">
          {loading ? <Spin className="text-3xl" /> : <CreateProjectPlusIcon className="block shrink-0" />}
        </div>
        <div className="flex flex-col text-xs gap-1 p-2.5">
          <span className="text-base truncate flex-1 min-w-0">
            {loading ? '创建中...' : '新建项目'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="create-project-card w-full h-full flex flex-col place-items-center text-sm
        rounded-[10px] bg-[var(--theme-bg-base)] enabled:cursor-pointer text-[var(--theme-text-base)]"
    >
      {loading ? <Spin className="text-3xl" /> : <CreateProjectPlusIcon className="block shrink-0" />}
      {loading ? '创建中...' : '新建项目'}
    </button>
  );
}
