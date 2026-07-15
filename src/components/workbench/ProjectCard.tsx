/**
 * [INPUT]: 依赖 dayjs、@/utils/mediaUrl、ProjectIcons
 * [OUTPUT]: 对外提供 ProjectCard（最近项目 N1e / 抽屉 Nv 双变体）
 * [POS]: workbench 项目卡片单元，点击进入 /canvas/:id；recent 对齐 N1e，drawer 对齐 Nv
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState } from 'react';
import { Button, Input, type InputRef } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getShowcaseFallback, thumbCoverUrl, videoPosterUrl } from '@/utils/mediaUrl';
import { ProjectEmptyIcon, ProjectPlayIcon } from './ProjectIcons';

interface ProjectCardProps {
  id: string;
  title: string;
  coverUrls: string[];
  coverType?: number;
  updateAt: string;
  onClick: () => void;
  onNameChange?: (id: string, name: string) => void;
  onDelete?: (id: string) => void;
  variant?: 'recent' | 'drawer';
}

export function ProjectCard({
  id,
  title,
  coverUrls,
  coverType = 0,
  updateAt,
  onClick,
  onNameChange,
  onDelete,
  variant = 'recent',
}: ProjectCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const inputRef = useRef<InputRef>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(title);
  const [coverBroken, setCoverBroken] = useState(false);
  const cover = coverUrls[0];
  const isRecent = variant === 'recent';

  const dateLabel = updateAt
    ? isRecent
      ? dayjs(updateAt).format('YYYY-MM-DD HH:mm')
      : `更新于${dayjs(updateAt).format('YYYY-MM-DD')}`
    : '-';

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  useEffect(() => {
    setName(title);
  }, [title]);

  useEffect(() => {
    setCoverBroken(false);
  }, [cover, coverType]);

  const finishEdit = () => {
    setEditing(false);
    const next = name.trim();
    if (next && next !== title) onNameChange?.(id, next);
    else setName(title);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') finishEdit();
    if (e.key === 'Escape') {
      setEditing(false);
      setName(title);
    }
  };

  const playVideo = () => {
    void videoRef.current?.play();
  };

  const pauseVideo = () => {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
  };

  const showMedia = Boolean(cover) && (coverType === 1 || coverType === 2);
  const imgSrc = coverBroken ? getShowcaseFallback(id) : thumbCoverUrl(cover);

  const coverNode =
    coverType === 2 && showMedia && !coverBroken ? (
      <>
        <video
          ref={videoRef}
          src={cover}
          poster={videoPosterUrl(cover)}
          muted
          loop
          playsInline
          className={`w-full h-full object-cover ${isRecent ? 'rounded-[20px] bg-[var(--theme-bg-base)]' : ''}`}
          onError={() => setCoverBroken(true)}
        />
        <ProjectPlayIcon className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white size-1/5 opacity-80 group-hover:opacity-0 transition-opacity duration-200" />
      </>
    ) : coverType === 1 && showMedia ? (
      <img
        src={imgSrc}
        alt={title}
        className={`w-full h-full object-cover ${isRecent ? 'rounded-[20px] bg-[var(--theme-bg-base)]' : ''}`}
        onError={() => {
          if (!coverBroken) setCoverBroken(true);
        }}
      />
    ) : coverType === 2 && coverBroken ? (
      <img
        src={getShowcaseFallback(id)}
        alt={title}
        className={`w-full h-full object-cover ${isRecent ? 'rounded-[20px] bg-[var(--theme-bg-base)]' : ''}`}
      />
    ) : isRecent ? (
      <div className="size-full p-3 border border-[var(--theme-border-base)] rounded-[20px] bg-[var(--theme-bg-base)] sm:p-5">
        <div className="size-full flex items-center justify-center bg-[var(--theme-bg-gray)] rounded-[10px]">
          <ProjectEmptyIcon className="text-[30px] text-[var(--theme-text-color-3)]" />
        </div>
      </div>
    ) : (
      <div className="size-full p-3">
        <div className="grid place-items-center bg-[var(--theme-bg-ui)] h-full rounded-[10px]">
          <ProjectEmptyIcon className="text-[30px] text-[var(--theme-text-color-3)]" />
        </div>
      </div>
    );

  const titleBlock = editing ? (
    <Input
      ref={inputRef}
      variant="borderless"
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={finishEdit}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      className={
        isRecent
          ? 'flex-1 px-2.5 py-0 text-current text-xs sm:text-base rounded-sm'
          : 'flex-1 p-0 text-base rounded-none'
      }
      maxLength={50}
    />
  ) : (
    <span
      className={`truncate flex-1 min-w-0 rounded-[3px] cursor-text ${
        isRecent ? 'px-2.5' : 'text-base'
      }`}
      onClick={(e) => {
        e.stopPropagation();
        setName(title);
        setEditing(true);
      }}
    >
      {title}
    </span>
  );

  if (isRecent) {
    return (
      <div className="shrink-0 group flex flex-col transition-all duration-300">
        <div
          className="aspect-square overflow-hidden relative cursor-pointer text-[var(--theme-text-color)] group"
          onClick={onClick}
          onMouseEnter={coverType === 2 ? playVideo : undefined}
          onMouseLeave={coverType === 2 ? pauseVideo : undefined}
        >
          {coverNode}
        </div>
        <div className="flex flex-col py-2 mt-auto text-xs sm:text-base">
          <div className="flex items-center justify-between">{titleBlock}</div>
          <div className="flex items-center justify-between px-2.5 text-[var(--theme-text-color-3)]">
            <span className="truncate">{dateLabel}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-[10px] bg-[var(--theme-border-base)] shrink-0 flex flex-col cursor-pointer transition-all duration-300 text-[var(--theme-text-base)]"
      onClick={onClick}
    >
      <div
        className="group aspect-square rounded-t-[10px] overflow-hidden relative"
        onMouseEnter={coverType === 2 ? playVideo : undefined}
        onMouseLeave={coverType === 2 ? pauseVideo : undefined}
      >
        {coverNode}
        {onDelete && (
          <Button
            type="text"
            className="absolute bg-black/40 text-white top-2.5 right-2.5 size-7 rounded-md group-hover:opacity-100 opacity-0"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(id);
            }}
            icon={<DeleteOutlined className="block text-base" />}
          />
        )}
      </div>
      <div className="flex flex-col text-xs gap-1 p-2.5">
        <div className="flex items-center justify-between">{titleBlock}</div>
        <div className="flex items-center justify-between text-[var(--theme-text-color-3)] text-xs">
          <span className="truncate">{dateLabel}</span>
        </div>
      </div>
    </div>
  );
}
