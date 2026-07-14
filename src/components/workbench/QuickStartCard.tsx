/**
 * [INPUT]: 依赖 @/utils/mediaUrl 的 resolveMediaUrl/thumbCoverUrl
 * [OUTPUT]: 对外提供 QuickStartCard（3/4 封面 + 1/4 标题，hover 居中「试一试」）
 * [POS]: workbench 快速开始区卡片，SOURCE: bundle Z1e + /api/canvas/quick-start/public；封面走 COS 真链+Pn
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { resolveMediaUrl, thumbCoverUrl } from '@/utils/mediaUrl';

interface QuickStartCardProps {
  title: string;
  cover: string;
  coverType?: number;
  onClick?: () => void;
}

export function QuickStartCard({ title, cover, coverType = 0, onClick }: QuickStartCardProps) {
  const isVideo = coverType === 1;
  const mediaSrc = isVideo ? resolveMediaUrl(cover) : thumbCoverUrl(cover);

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`w-full aspect-square rounded-[20px] overflow-hidden bg-[var(--theme-bg-ui)] border border-[var(--theme-border-base)] ${onClick ? 'cursor-pointer' : ''}`}
      onClick={onClick}
    >
      <div className="relative h-3/4 overflow-hidden group/cover">
        {isVideo ? (
          <video
            src={mediaSrc}
            autoPlay
            muted
            loop
            playsInline
            className="w-full h-full object-cover scale-101"
          />
        ) : (
          <img src={mediaSrc} alt={title} loading="lazy" className="w-full h-full object-cover scale-101" />
        )}
        {onClick && (
          <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-black/20 opacity-0 group-hover/cover:opacity-100 transition-opacity duration-200">
            <span className="px-4 py-1.5 rounded-full bg-[var(--theme-bg-base)] text-[var(--theme-text-base)] text-sm font-medium">
              试一试
            </span>
          </div>
        )}
      </div>
      <div className="h-1/4 flex px-2 items-center justify-center text-base font-medium text-[var(--theme-text-base)]">
        <span className="truncate">{title}</span>
      </div>
    </div>
  );
}
