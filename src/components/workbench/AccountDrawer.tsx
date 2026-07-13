/**
 * [INPUT]: 依赖 ProfilePanel/CreditHistoryPanel/OrdersPanel、useUserStore、antd Drawer
 * [OUTPUT]: 对外提供 AccountDrawer 账户管理抽屉（SOURCE: W1/Th 组件）
 * [POS]: workbench 全局账户侧栏，承载个人中心/积分记录/订单/积分加购
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';
import { Drawer } from 'antd';
import { ShoppingOutlined, UserOutlined } from '@ant-design/icons';
import {
  CreditHistoryIcon,
  CreditPackAddonIcon,
} from '@/components/shared/CreditIcons';
import { useUserStore } from '@/store/userStore';
import type { AccountDrawerTab } from '@/types';
import { ProfilePanel } from '@/components/workbench/ProfilePanel';
import { CreditHistoryPanel } from '@/components/workbench/CreditHistoryPanel';
import { OrdersPanel } from '@/components/workbench/OrdersPanel';

const NAV: Array<{ id: AccountDrawerTab; title: string; icon: ReactNode; memberOnly?: boolean }> = [
  { id: 'profile', title: '个人中心', icon: <UserOutlined className="text-xl" /> },
  { id: 'my-credit-package', title: '积分记录', icon: <CreditHistoryIcon className="text-xl" /> },
  { id: 'my-orders', title: '我的订单', icon: <ShoppingOutlined className="text-xl" /> },
  { id: 'credit-pack-addon', title: '积分加购', icon: <CreditPackAddonIcon className="text-xl" />, memberOnly: true },
];

export function AccountDrawer() {
  const tab = useUserStore((s) => s.accountTab);
  const close = useUserStore((s) => s.closeAccount);
  const openAccount = useUserStore((s) => s.openAccount);
  const user = useUserStore((s) => s.user);
  const isMember = (user?.level ?? 0) > 0;

  const items = NAV.filter((n) => !n.memberOnly || isMember);
  const activeId = items.some((i) => i.id === tab) ? tab! : 'profile';

  const renderContent = () => {
    switch (activeId) {
      case 'profile':
        return <ProfilePanel />;
      case 'my-credit-package':
        return <CreditHistoryPanel />;
      case 'my-orders':
        return <OrdersPanel />;
      case 'credit-pack-addon':
        return (
          <div className="py-12 text-center text-[var(--theme-text-color-2)]">
            积分加购包功能演示占位（会员专享）
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Drawer
      title="账户管理"
      open={tab !== null}
      onClose={close}
      width="min(920px, 100vw)"
      styles={{ body: { padding: 0 } }}
    >
      <div className="flex h-full min-h-[480px]">
        <nav className="w-44 shrink-0 border-r border-[var(--theme-border-base)] p-2 flex flex-col gap-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openAccount(item.id)}
              className={`flex items-center gap-2 h-10 px-3 rounded-xl text-sm transition-colors ${
                activeId === item.id
                  ? 'bg-[var(--theme-bg-gray)] text-[var(--theme-text-color)] font-medium'
                  : 'text-[var(--theme-text-color-2)] hover:bg-[var(--theme-bg-gray)]'
              }`}
            >
              {item.icon}
              {item.title}
            </button>
          ))}
        </nav>
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">{renderContent()}</div>
      </div>
    </Drawer>
  );
}
