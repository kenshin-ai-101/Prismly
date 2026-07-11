/**
 * [INPUT]: 无外部业务依赖
 * [OUTPUT]: 对外提供 EcommerceToolCard、ECOMMERCE_TOOLS 常量
 * [POS]: workbench 欢迎区下方的 5 个电商快捷工具入口（SOURCE: wfe 数组）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { EcommerceTool } from '@/types';

/** SOURCE: bundle wfe 数组 — 电商主图/营销海报/背景替换/模特试穿/产品换色 */
export const ECOMMERCE_TOOLS: EcommerceTool[] = [
  {
    seed: 'product',
    title: '电商主图',
    description: '一键高质量主图',
    image: 'https://cdn-static.skildart.cn/homepage_showcase/hero.png',
    guideImage: '/images/ecom_guide/product.jpg',
  },
  {
    seed: 'poster',
    title: '营销海报',
    description: '任意风格创意海报',
    image: 'https://cdn-static.skildart.cn/homepage_showcase/hero1.png',
    guideImage: '/images/ecom_guide/poster.jpg',
  },
  {
    seed: 'bg',
    title: '背景替换',
    description: '告别抠图',
    image: 'https://cdn-static.skildart.cn/homepage_showcase/hero2.png',
    guideImage: '/images/ecom_guide/bg.jpg',
  },
  {
    seed: 'cloth',
    title: '模特试穿',
    description: '一个模特千张展示图',
    image: 'https://cdn-static.skildart.cn/homepage_showcase/hero3.png',
    guideImage: '/images/ecom_guide/cloth.jpg',
  },
  {
    seed: 'color',
    title: '产品换色',
    description: '所有颜色随心换',
    image: 'https://cdn-static.skildart.cn/homepage_showcase/hero4.png',
    guideImage: '/images/ecom_guide/color.jpg',
  },
];

interface EcommerceToolCardProps {
  tool: EcommerceTool;
  onClick: () => void;
}

export function EcommerceToolCard({ tool, onClick }: EcommerceToolCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 shrink-0 w-[200px] md:w-auto md:flex-1 p-3 rounded-2xl
        bg-[var(--theme-bg-base)] border border-[var(--theme-border-base)]
        hover:bg-[var(--theme-bg-gray)] transition-all cursor-pointer text-left"
    >
      <div className="relative shrink-0 w-[46px] h-[46px]">
        <div
          className="absolute top-1 -right-1 w-8 h-9 bg-[var(--theme-border-base)] rounded-[10px]"
          aria-hidden
        />
        <img
          src={tool.image}
          alt={tool.title}
          className="relative w-[46px] h-[46px] rounded-[10px] object-cover"
        />
      </div>
      <div className="flex flex-col gap-0.5 min-w-0">
        <h3 className="text-sm text-[var(--theme-text-color)]">{tool.title}</h3>
        <p className="text-xs text-[var(--theme-text-color-3)] truncate">{tool.description}</p>
      </div>
    </button>
  );
}
