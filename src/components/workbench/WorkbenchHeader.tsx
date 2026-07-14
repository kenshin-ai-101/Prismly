/**
 * [INPUT]: 依赖 CreditsPopover、UserMenuPopover、OfficialQrPopover、Logo
 * [OUTPUT]: 对外提供 WorkbenchHeader
 * [POS]: workbench 主顶栏，对齐原站 gV app-header 登录态结构
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import { Logo } from '@/components/shared/Logo';
import { CreditFilledIcon } from '@/components/shared/CreditIcons';
import { MessageBellIcon } from '@/components/workbench/WorkbenchSidebarIcons';
import { CreditsPopover } from '@/components/workbench/CreditsPopover';
import { OfficialQrPopover } from '@/components/workbench/OfficialQrPopover';
import { UserMenuPopover } from '@/components/workbench/UserMenuPopover';
import { useUserStore } from '@/store/userStore';

const SURVEY_URL =
  'https://vcn6wd99o1t0.feishu.cn/share/base/form/shrcntUEZQNnJLcc9Ocvk7m88Eh';

export function WorkbenchHeader() {
  const user = useUserStore((s) => s.user);

  return (
    <header className="app-header">
      <div className="app-header-content relative">
        <Logo height={28} to="/workbench" />
        <div className="app-header-right-item">
          <Button
            type="text"
            className="app-header-survey-pill"
            href={SURVEY_URL}
            target="_blank"
            rel="noreferrer"
          >
            <img src="/images/survey-icon.png" alt="问卷调查" className="w-5 h-5" />
            30 秒小调查，领 50 积分
          </Button>
          <div className="flex items-center gap-1">
            <OfficialQrPopover />
            <Button
              type="text"
              className="relative size-9 rounded-xl hover:bg-black/10"
              aria-label="站内消息"
              icon={<MessageBellIcon className="block text-xl" />}
            />
            <CreditsPopover>
              <Button
                type="text"
                className="h-9 rounded-xl hover:bg-black/10 gap-1 px-2.5"
                aria-label="积分"
                icon={<CreditFilledIcon className="block text-[var(--theme-light-green)] text-base" />}
              >
                <span className="text-sm font-medium tabular-nums">{user?.score ?? 0}</span>
              </Button>
            </CreditsPopover>
            <div className="app-header-avatar-ml">
              <UserMenuPopover />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
