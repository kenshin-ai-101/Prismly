/**
 * [INPUT]: 无外部业务依赖；缩略图来自 public/assets（原站 /assets/*.png）
 * [OUTPUT]: 对外提供 EcommerceToolCard、ECOMMERCE_TOOLS 常量
 * [POS]: workbench 欢迎区下方 5 个电商快捷工具（SOURCE: bundle U1e + wfe）；
 *       卡片尺寸 live≈195×80、圆角 20、缩略 46+叠层 32×38；
 *       依赖 index.css `.ecommerce-tool-card` 压过 Ant css-in-js 默认 height:32
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import type { EcommerceTool } from '@/types';

/** SOURCE: bundle wfe — 原站 /assets/*.png + /images/ecom_guide/*.jpg */
export const ECOMMERCE_TOOLS: EcommerceTool[] = [
  {
    seed: 'product',
    title: '电商主图',
    description: '一键高质量主图',
    image: '/assets/product-CoJUAuiJ.png',
    guideImage: '/images/ecom_guide/product.jpg',
  },
  {
    seed: 'poster',
    title: '营销海报',
    description: '任意风格创意海报',
    image: '/assets/poster-BuguRtcY.png',
    guideImage: '/images/ecom_guide/poster.jpg',
  },
  {
    seed: 'bg',
    title: '背景替换',
    description: '告别抠图',
    image: '/assets/bg-CghVMat_.png',
    guideImage: '/images/ecom_guide/bg.jpg',
  },
  {
    seed: 'cloth',
    title: '模特试穿',
    description: '一个模特千张展示图',
    image: '/assets/cloth-CnZAap9Y.png',
    guideImage: '/images/ecom_guide/cloth.jpg',
  },
  {
    seed: 'color',
    title: '产品换色',
    description: '所有颜色随心换',
    image: '/assets/color-DuVI6UxW.png',
    guideImage: '/images/ecom_guide/color.jpg',
  },
];

interface EcommerceToolCardProps {
  tool: EcommerceTool;
  onClick: () => void;
}

/** SOURCE: bundle U1e — class 与原站一致；`.ecommerce-tool-card` 对抗 Ant css-in-js 覆盖 height/padding */
export function EcommerceToolCard({ tool, onClick }: EcommerceToolCardProps) {
  return (
    <Button
      type="default"
      onClick={onClick}
      className={`ecommerce-tool-card flex-1 min-w-36 p-4 size-auto rounded-[20px] text-sm hover gap-[10px]
      bg-[var(--theme-bg-base)] border-[var(--theme-border-base)] text-[var(--theme-text-color)] shadow-none`}
    >
      <div className="relative flex items-center justify-center shrink-0 w-[48px] h-[46px]">
        <div
          className="absolute top-1 -right-1 w-8 h-9.5 bg-[var(--theme-border-base)] rounded-[10px]"
          aria-label="hidden"
        />
        <img
          src={tool.image}
          alt={tool.title}
          className="relative shrink-0 w-[46px] h-[46px] rounded-[10px] object-cover"
        />
      </div>
      <div className="flex-1 flex flex-col gap-1 text-sm text-left text-[var(--theme-text-color)] min-w-0">
        <h3 className="text-sm">{tool.title}</h3>
        <p className="text-[var(--theme-text-color-3)] text-xs">{tool.description}</p>
      </div>
    </Button>
  );
}
