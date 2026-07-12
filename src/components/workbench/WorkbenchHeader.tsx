/**
 * [INPUT]: 依赖 CreditsPopover、UserMenuPopover、Logo
 * [OUTPUT]: 对外提供 WorkbenchHeader
 * [POS]: workbench 主顶栏：Logo + 调查链接 + 消息/积分/头像（SOURCE: gV 登录态顶栏）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Badge } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { Logo } from '@/components/shared/Logo';
import { CreditsPopover } from '@/components/workbench/CreditsPopover';
import { OfficialQrPopover } from '@/components/workbench/OfficialQrPopover';
import { UserMenuPopover } from '@/components/workbench/UserMenuPopover';

export function WorkbenchHeader() {
  return (
    <header className="workbench-header h-14 shrink-0 grid grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6 bg-[var(--theme-bg-base)] border-b border-[var(--theme-border-base)]">
      <Logo height={24} />
      <a
        href="https://vcn6wd99o1t0.feishu.cn/share/base/form/shrcntUEZQNnJLcc9Ocvk7m88Eh"
        target="_blank"
        rel="noreferrer"
        className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#eef4ff] text-[#1a56db] text-xs font-medium hover:opacity-90 justify-self-center"
      >
        30 秒小调查，领 50 积分
      </a>
      <div className="flex items-center gap-3 justify-self-end">
        <OfficialQrPopover />
        <Badge dot>
          <button
            type="button"
            className="w-9 h-9 rounded-full hover:bg-[var(--theme-bg-gray)] flex items-center justify-center text-[var(--theme-text-color-2)]"
            aria-label="站内消息"
          >
            <BellOutlined />
          </button>
        </Badge>
        <CreditsPopover />
        <UserMenuPopover />
      </div>
    </header>
  );
}
