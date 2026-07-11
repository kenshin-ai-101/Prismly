/**
 * [INPUT]: 依赖 dayjs 格式化时间
 * [OUTPUT]: 对外提供 ProjectCard（项目缩略卡片）
 * [POS]: workbench 最近项目/项目列表的卡片单元，点击进入 /canvas/:id
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { Input } from 'antd';
import dayjs from 'dayjs';

interface ProjectCardProps {
  id: string;
  title: string;
  coverUrls: string[];
  updateAt: string;
  onClick: () => void;
  onNameChange?: (id: string, name: string) => void;
  compact?: boolean;
}

export function ProjectCard({
  id,
  title,
  coverUrls,
  updateAt,
  onClick,
  onNameChange,
  compact = false,
}: ProjectCardProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(title);
  const cover = coverUrls[0];

  const finishEdit = () => {
    setEditing(false);
    if (name.trim() && name !== title) onNameChange?.(id, name.trim());
    else setName(title);
  };

  return (
    <div
      className={`group cursor-pointer flex flex-col gap-2 ${compact ? 'w-32 shrink-0 sm:w-auto sm:shrink' : ''}`}
      onClick={onClick}
    >
      <div
        className="relative w-full aspect-square rounded-[20px] overflow-hidden bg-[var(--theme-bg-base)]
          shadow-[var(--shadow-ui-base)] border border-[var(--theme-border-base)]"
      >
        {cover ? (
          <img src={cover} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--theme-text-color-3)] text-xs">
            暂无封面
          </div>
        )}
      </div>
      {!compact && (
        <div className="px-2.5 flex flex-col gap-1">
          {editing ? (
            <Input
              size="small"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={finishEdit}
              onPressEnter={finishEdit}
              onClick={(e) => e.stopPropagation()}
              maxLength={50}
              className="text-sm"
              autoFocus
            />
          ) : (
            <span
              className="text-sm truncate text-[var(--theme-text-color)]"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              {title}
            </span>
          )}
          <span className="text-xs text-[var(--theme-text-color-3)]">
            {dayjs(updateAt).format('MM-DD HH:mm')}
          </span>
        </div>
      )}
      {compact && (
        <span className="text-xs truncate text-[var(--theme-text-color)] px-1">{title}</span>
      )}
    </div>
  );
}
