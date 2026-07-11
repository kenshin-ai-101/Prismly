/**
 * [INPUT]: 依赖 antd Button
 * [OUTPUT]: 对外提供 TemplateCard（灵感广场模板大卡）
 * [POS]: 灵感广场模板单元，SOURCE: 登录态截图 + /api/canvas/templates/public
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';

interface TemplateCardProps {
  name: string;
  coverUrl: string;
  tags?: string[];
  importCount?: number;
  onApply: () => void;
  onPreview: () => void;
}

export function TemplateCard({
  name,
  coverUrl,
  tags = [],
  importCount,
  onApply,
  onPreview,
}: TemplateCardProps) {
  return (
    <div className="group relative flex flex-col rounded-[20px] overflow-hidden aspect-[3/4] bg-[var(--theme-bg-base)] border border-[var(--theme-border-base)]">
      <div className="relative flex-1 cursor-pointer" onClick={onPreview}>
        <img src={coverUrl} alt={name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <Button size="small" type="text" className="!text-white text-xs" onClick={(e) => { e.stopPropagation(); onPreview(); }}>
            查看
          </Button>
          <Button size="small" className="!bg-black/80 !text-white text-xs !border-none" onClick={(e) => { e.stopPropagation(); onApply(); }}>
            应用
          </Button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/70 to-transparent pointer-events-none">
        <p className="text-white text-sm font-medium line-clamp-2 mb-2">{name}</p>
        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-wrap gap-1 min-w-0">
            {tags.slice(0, 3).map((tag) => (
              <span key={tag} className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] backdrop-blur-sm">
                {tag}
              </span>
            ))}
          </div>
          {importCount !== undefined && (
            <span className="text-white/80 text-[10px] shrink-0">应用: {importCount}</span>
          )}
        </div>
      </div>
    </div>
  );
}
