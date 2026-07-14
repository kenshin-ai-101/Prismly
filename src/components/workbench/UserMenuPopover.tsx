/**
 * [INPUT]: 依赖 useUserStore、useLogout、useIsMobile、antd Popover/Button、CreditIcons
 * [OUTPUT]: 对外提供 UserMenuPopover 头像下拉菜单（SOURCE: MC/JF/L4）
 * [POS]: workbench/canvas 顶栏头像区；菜单项 hover 对齐原站 group-hover 图标变色 + 灰底过渡
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode, SVGProps } from 'react';
import { useState } from 'react';
import { Avatar, Popover } from 'antd';
import { TeamOutlined, UserOutlined } from '@ant-design/icons';
import {
  CreditHistoryIcon,
  CreditRechargeIcon,
} from '@/components/shared/CreditIcons';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useTeamContext } from '@/hooks/useTeamContext';
import { useLogout } from '@/hooks/useLogout';
import { useUserStore } from '@/store/userStore';

/** SOURCE: Ug — 个人中心菜单图标 */
function ProfileUserIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      {...props}
    >
      <path
        d="M8.00008 8.00016C9.84103 8.00016 11.3334 6.50778 11.3334 4.66683C11.3334 2.82588 9.84103 1.3335 8.00008 1.3335C6.15913 1.3335 4.66675 2.82588 4.66675 4.66683C4.66675 6.50778 6.15913 8.00016 8.00008 8.00016Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.7266 14.6667C13.7266 12.0867 11.16 10 7.99998 10C4.83998 10 2.27332 12.0867 2.27332 14.6667"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Xw — 退出登录 */
function LogoutIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      {...props}
    >
      <path
        d="M15.0996 7.56023C14.7896 3.96023 12.9396 2.49023 8.88961 2.49023H8.75961C4.28961 2.49023 2.49961 4.28023 2.49961 8.75023V15.2702C2.49961 19.7402 4.28961 21.5302 8.75961 21.5302H8.88961C12.9096 21.5302 14.7596 20.0802 15.0896 16.5402"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.00086 12H20.3809"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.15 8.6499L21.5 11.9999L18.15 15.3499"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Rr — 菜单内头像圆形展示 */
function UserAvatar({ avatarUrl, className = '' }: { avatarUrl?: string; className?: string }) {
  return (
    <div
      className={`bg-[var(--theme-bg-gray)] rounded-full select-none overflow-hidden shrink-0 ${className}`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="size-full object-cover rounded-full select-none"
          draggable={false}
        />
      ) : (
        <div className="flex items-center justify-center size-full rounded-full bg-[var(--theme-bg-gray)]">
          <ProfileUserIcon className="w-1/2 h-1/2 text-[var(--theme-text-color-3)]" />
        </div>
      )}
    </div>
  );
}

/** SOURCE: L4 — 菜单项（group-hover 图标变色 + 灰底过渡） */
function MenuItem({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="user-menu-item group flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl border-none bg-transparent px-2 text-left text-xs text-[var(--theme-text-base)]"
      onClick={onClick}
    >
      <span className="user-menu-item__icon grid h-6 w-6 shrink-0 place-items-center text-[var(--theme-text-color-2)] transition-colors duration-150 group-hover:text-[var(--theme-text-base)]">
        {icon}
      </span>
      <span className="min-w-0 truncate">{label}</span>
    </button>
  );
}

export function UserMenuPopover() {
  const user = useUserStore((s) => s.user);
  const openSubscribe = useUserStore((s) => s.openSubscribe);
  const openAccount = useUserStore((s) => s.openAccount);
  const openTeamManage = useUserStore((s) => s.openTeamManage);
  const openTeamMy = useUserStore((s) => s.openTeamMy);
  const { isAdmin, isMember } = useTeamContext();
  const { confirmLogout } = useLogout();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const content = (
    <div className="user-menu-panel">
      <div className="p-2 pb-0">
        <button
          type="button"
          className="flex w-full cursor-pointer items-center gap-1.5 border-none bg-transparent px-2 mt-1 text-left"
          onClick={() => {
            close();
            openAccount('profile');
          }}
        >
          <UserAvatar avatarUrl={user?.avatar} className="w-10 h-10" />
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-sm font-medium truncate">{user?.nickname ?? '—'}</span>
            </div>
            <span className="text-xs text-[var(--theme-text-color-3)] truncate">
              {user?.username ?? '-'}
            </span>
          </div>
        </button>
      </div>

      <div className="p-2">
        <MenuItem
          icon={<ProfileUserIcon className="text-lg" />}
          label="个人中心"
          onClick={() => {
            close();
            openAccount('profile');
          }}
        />
        <MenuItem
          icon={<CreditHistoryIcon className="text-xl" />}
          label="积分记录"
          onClick={() => {
            close();
            openAccount('my-credit-package');
          }}
        />
        <MenuItem
          icon={<CreditRechargeIcon className="block text-xl" />}
          label="积分充值"
          onClick={() => {
            close();
            openSubscribe();
          }}
        />
        {isAdmin && (
          <MenuItem
            icon={<TeamOutlined className="text-xl" />}
            label="我的团队"
            onClick={() => {
              close();
              openTeamManage();
            }}
          />
        )}
        {isMember && (
          <MenuItem
            icon={<TeamOutlined className="text-xl" />}
            label="我的团队"
            onClick={() => {
              close();
              openTeamMy();
            }}
          />
        )}
      </div>

      <div className="h-px bg-[var(--theme-border-base)]" />

      <div className="p-2">
        <MenuItem
          icon={<LogoutIcon className="text-xl" />}
          label="退出登录"
          onClick={() => {
            close();
            confirmLogout();
          }}
        />
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger={isMobile ? 'click' : 'hover'}
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      arrow={false}
      classNames={{
        root: 'user-menu-popover',
        container: 'user-menu-popover__container',
      }}
    >
      <Avatar
        size={44}
        src={user?.avatar || undefined}
        icon={<UserOutlined />}
        className="!size-8 md:!size-11 bg-[var(--theme-bg-gray)] cursor-pointer"
      />
    </Popover>
  );
}
