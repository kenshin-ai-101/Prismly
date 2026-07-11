/**
 * [INPUT]: 依赖 antd Button/Spin、CreateProjectPlusIcon
 * [OUTPUT]: 对外提供 CreateProjectCard（新建项目卡片 CM）
 * [POS]: workbench「+ 新建项目」入口，对齐原站 CM 组件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button, Spin } from 'antd';
import { CreateProjectPlusIcon } from './ProjectIcons';

interface CreateProjectCardProps {
  onClick: () => void;
  loading?: boolean;
}

export function CreateProjectCard({ onClick, loading }: CreateProjectCardProps) {
  return (
    <Button
      type="text"
      disabled={loading}
      onClick={onClick}
      className="w-full h-full flex flex-col place-items-center text-sm
        rounded-[10px] bg-[var(--theme-bg-base)] enabled:cursor-pointer text-[var(--theme-text-base)]"
    >
      {loading ? <Spin className="text-3xl" /> : <CreateProjectPlusIcon />}
      {loading ? '创建中...' : '新建项目'}
    </Button>
  );
}
