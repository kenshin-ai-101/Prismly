/**
 * [INPUT]: 依赖 antd Popover、useIsMobile
 * [OUTPUT]: 对外提供 TemplateGuideTrigger（灵感广场「如何使用模板」气泡）
 * [POS]: 对齐原站 q1e + G1e，被 WorkbenchPage 灵感广场标题旁消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { Popover } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useIsMobile } from '@/hooks/useIsMobile';

const GUIDE_STEPS = [
  '选择适合场景的模板，悬停卡片可快速查看简介。',
  '点击预览，查看完整工作流和需要替换的内容。',
  '应用模板后，将橙色节点替换为你的素材，选中整组模板，点击【整组执行】即可运行。',
];

function TemplateGuideContent() {
  return (
    <div className="w-full sm:w-[320px]">
      <h3 className="mb-4 text-base font-semibold text-[var(--theme-text-color)]">如何使用模板</h3>
      <ol className="flex flex-col gap-3">
        {GUIDE_STEPS.map((step, index) => (
          <li key={step} className="flex items-start gap-3">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-light-green)]/15 text-xs font-medium text-[var(--theme-text-color)]">
              {index + 1}
            </span>
            <span className="text-sm leading-relaxed text-[var(--theme-text-color-2)]">{step}</span>
          </li>
        ))}
      </ol>
      <div className="my-4 h-px bg-[var(--theme-border-base)]" />
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-sm text-[var(--theme-text-color-2)]">
          <span className="size-2 shrink-0 rounded-full bg-[var(--theme-orange)]" />
          橙色：需要替换
        </span>
        <span className="flex items-center gap-2 text-sm text-[var(--theme-text-color-2)]">
          <span className="size-2 shrink-0 rounded-full bg-[var(--theme-green)]" />
          绿色：生成结果
        </span>
      </div>
    </div>
  );
}

export function TemplateGuideTrigger() {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  return (
    <Popover
      content={<TemplateGuideContent />}
      trigger={isMobile ? 'click' : 'hover'}
      open={isMobile ? open : undefined}
      onOpenChange={isMobile ? setOpen : undefined}
      placement={isMobile ? 'bottom' : 'bottomLeft'}
      arrow={false}
      destroyOnHidden
      getPopupContainer={() => document.body}
      classNames={{ root: 'p-4 sm:p-5 rounded-2xl' }}
    >
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[var(--theme-text-color-2)] transition-colors hover:text-[var(--theme-text-color)]"
        aria-label="如何使用模板"
      >
        <QuestionCircleOutlined className="text-base" />
      </button>
    </Popover>
  );
}
