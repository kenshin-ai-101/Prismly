/**
 * [INPUT]: 依赖 antd Popover
 * [OUTPUT]: 对外提供 OfficialQrPopover 顶栏官方客服二维码
 * [POS]: workbench 顶栏「官方二维码」Popover，对齐原站 gV/sV
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Popover } from 'antd';
import { OfficialQrHeaderIcon } from '@/components/workbench/WorkbenchSidebarIcons';

function OfficialQrContent() {
  return (
    <div className="p-5 bg-[var(--theme-bg-base)] rounded-3xl border border-[var(--theme-border-base)] flex gap-2.5 shadow-[var(--shadow-ui-base)]">
      <div className="flex flex-col gap-2 items-center">
        <div className="rounded-[10px] bg-[var(--theme-bg-gray)] p-2">
          <img
            src="/images/skildart_kf.png"
            alt="Skild Art 官方客服"
            className="block size-29 border border-transparent"
          />
        </div>
        <span className="text-sm leading-none">添加官方客服</span>
      </div>
    </div>
  );
}

export function OfficialQrPopover() {
  return (
    <span className="app-header-wechat-btn">
      <Popover
        arrow={false}
        trigger="click"
        placement="bottom"
        classNames={{ root: 'p-0 bg-transparent shadow-none' }}
        content={<OfficialQrContent />}
      >
        <button
          type="button"
          className="size-9 rounded-xl hover:bg-black/10 flex items-center justify-center text-[var(--theme-text-color)]"
          aria-label="官方二维码"
        >
          <OfficialQrHeaderIcon className="block text-xl" />
        </button>
      </Popover>
    </span>
  );
}
