/**
 * [INPUT]: 无外部业务依赖
 * [OUTPUT]: 对外提供 QuickStartCard（3/4 封面 + 1/4 标题，hover 居中「试一试」）
 * [POS]: workbench 快速开始区卡片，SOURCE: bundle Z1e + /api/canvas/quick-start/public
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

interface QuickStartCardProps {
  title: string;
  cover: string;
  coverType?: number;
  onClick?: () => void;
}

export function QuickStartCard({ title, cover, coverType = 0, onClick }: QuickStartCardProps) {
  const isVideo = coverType === 1;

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
      className={`quick-start-card w-full aspect-square rounded-[20px] overflow-hidden bg-[var(--theme-bg-ui)] border border-[var(--theme-border-base)] ${onClick ? 'cursor-pointer is-clickable' : ''}`}
      onClick={onClick}
    >
      <div className="quick-start-card__cover relative overflow-hidden">
        {isVideo ? (
          <video
            src={cover}
            autoPlay
            muted
            loop
            playsInline
            className="w-full h-full object-cover scale-101"
          />
        ) : (
          <img src={cover} alt={title} loading="lazy" className="w-full h-full object-cover scale-101" />
        )}
        {onClick && (
          <div className="quick-start-card__overlay absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-black/20">
            <span className="px-4 py-1.5 rounded-full bg-theme-bg-base text-theme-text-base text-sm font-medium">
              试一试
            </span>
          </div>
        )}
      </div>
      <div className="quick-start-card__title flex px-2 items-center justify-center text-base font-medium text-[var(--theme-text-base)]">
        <span className="truncate">{title}</span>
      </div>
    </div>
  );
}
