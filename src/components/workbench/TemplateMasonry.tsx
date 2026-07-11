/**
 * [INPUT]: 依赖 antd Masonry、TemplateItem
 * [OUTPUT]: 对外提供 TemplateMasonry（灵感广场瀑布流）
 * [POS]: 对齐原站 Vx 内 fI：columns xs2→xl6、gutter 16、itemRender 渲染 cne 卡片
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Masonry } from 'antd';
import type { ReactNode } from 'react';
import type { TemplateItem } from '@/types';

/** SOURCE: Vx → fI Masonry columns + Fb page size gutter */
const MASONRY_COLUMNS = { xs: 2, sm: 3, md: 4, lg: 5, xl: 6 } as const;

interface TemplateMasonryProps {
  templates: TemplateItem[];
  renderItem: (template: TemplateItem) => ReactNode;
}

export function TemplateMasonry({ templates, renderItem }: TemplateMasonryProps) {
  return (
    <Masonry
      className="template-masonry-ant"
      columns={MASONRY_COLUMNS}
      gutter={16}
      items={templates.map((template) => ({
        key: template.id,
        data: template,
      }))}
      itemRender={({ data }) => renderItem(data)}
      classNames={{
        root: 'template-masonry-ant__root',
        item: 'template-masonry-ant__item',
      }}
    />
  );
}
