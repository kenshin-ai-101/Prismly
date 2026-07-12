/**
 * [INPUT]: 依赖 antd Popover
 * [OUTPUT]: 对外提供 OfficialQrPopover 顶栏官方客服二维码按钮
 * [POS]: workbench 顶栏右侧动作区，对齐原站「官方二维码」Popover（SOURCE: gV）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Popover } from 'antd';

const QR_URL = '/images/skildart_kf.png';

export function OfficialQrPopover() {
  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      arrow={false}
      content={
        <div className="flex flex-col items-center gap-2 p-1">
          <img
            src={QR_URL}
            alt="Skild Art 官方客服"
            width={114}
            height={114}
            className="rounded-lg"
            draggable={false}
          />
          <span className="text-xs text-[var(--theme-text-color-2)]">扫码联系官方客服</span>
        </div>
      }
    >
      <button
        type="button"
        className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs text-[var(--theme-text-color-2)] hover:bg-[var(--theme-bg-gray)]"
        aria-label="官方二维码"
      >
        <img src="/images/skildart_kf.png" alt="" width={14} height={14} className="rounded-sm" />
        官方二维码
      </button>
    </Popover>
  );
}
