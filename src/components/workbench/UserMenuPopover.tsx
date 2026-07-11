/**
 * [INPUT]: 依赖 useUserStore、antd Popover/Modal、UserOutlined 等图标
 * [OUTPUT]: 对外提供 UserMenuPopover 头像下拉菜单（SOURCE: MC/JF 组件）
 * [POS]: workbench 顶栏头像区，承载个人中心/积分记录/积分充值/退出登录
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';
import { useState } from 'react';
import { App, Avatar, Popover } from 'antd';
import {
  CreditCardOutlined,
  FileTextOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useUserStore } from '@/store/userStore';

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
      onClick={onClick}
      className="w-full flex items-center gap-2 h-10 px-3 rounded-xl text-sm text-[var(--theme-text-color)] hover:bg-[var(--theme-bg-gray)] transition-colors"
    >
      <span className="text-xl w-6 flex justify-center">{icon}</span>
      {label}
    </button>
  );
}

export function UserMenuPopover() {
  const { modal } = App.useApp();
  const user = useUserStore((s) => s.user);
  const openSubscribe = useUserStore((s) => s.openSubscribe);
  const openAccount = useUserStore((s) => s.openAccount);
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const handleLogout = () => {
    close();
    modal.confirm({
      centered: true,
      title: '确认登出',
      content: '确定要退出登录吗？',
      okText: '确定',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        localStorage.removeItem('martskill_user');
        window.location.reload();
      },
    });
  };

  const content = (
    <div className="w-55 rounded-3xl overflow-hidden bg-[var(--theme-bg-base)] text-[var(--theme-text-base)] border border-[var(--theme-border-base)] shadow-lg">
      <div className="p-2 pb-0">
        <button
          type="button"
          className="flex items-center gap-2 px-2 mt-1 w-full text-left rounded-xl hover:bg-[var(--theme-bg-gray)] py-2"
          onClick={() => {
            close();
            openAccount('profile');
          }}
        >
          <Avatar size={40} src={user?.avatar || undefined} icon={<UserOutlined />} />
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-medium truncate">{user?.nickname ?? '—'}</span>
            <span className="text-xs text-[var(--theme-text-color-3)] truncate">{user?.username ?? '-'}</span>
          </div>
        </button>
      </div>
      <div className="p-2 flex flex-col gap-0.5">
        <MenuItem
          icon={<UserOutlined />}
          label="个人中心"
          onClick={() => {
            close();
            openAccount('profile');
          }}
        />
        <MenuItem
          icon={<FileTextOutlined />}
          label="积分记录"
          onClick={() => {
            close();
            openAccount('my-credit-package');
          }}
        />
        <MenuItem
          icon={<CreditCardOutlined />}
          label="积分充值"
          onClick={() => {
            close();
            openSubscribe();
          }}
        />
      </div>
      <div className="h-px bg-[var(--theme-border-base)]" />
      <div className="p-2">
        <MenuItem icon={<LogoutOutlined />} label="退出登录" onClick={handleLogout} />
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      arrow={false}
      classNames={{ root: 'user-menu-popover' }}
    >
      <Avatar
        size={32}
        src={user?.avatar || undefined}
        icon={<UserOutlined />}
        className="bg-[var(--theme-bg-gray)] cursor-pointer"
      />
    </Popover>
  );
}
