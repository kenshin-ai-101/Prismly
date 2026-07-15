/**
 * [INPUT]: 依赖 WorkbenchNavModal、ProfilePanel/CreditHistoryPanel/OrdersPanel、useUserStore
 * [OUTPUT]: 对外提供 AccountDrawer 账户管理居中弹窗（SOURCE: W1/Th）
 * [POS]: workbench/canvas 全局账户层，复用 Th 居中壳承载个人中心/积分记录/订单/积分加购
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useMemo, type ReactNode } from 'react';
import { ShoppingOutlined, UserOutlined } from '@ant-design/icons';
import {
  CreditHistoryIcon,
  CreditPackAddonIcon,
} from '@/components/shared/CreditIcons';
import { useUserStore } from '@/store/userStore';
import type { AccountDrawerTab } from '@/types';
import { WorkbenchNavModal } from '@/components/workbench/WorkbenchNavModal';
import type { WorkbenchNavItem } from '@/components/workbench/workbenchNavTypes';
import { ProfilePanel } from '@/components/workbench/ProfilePanel';
import { CreditHistoryPanel } from '@/components/workbench/CreditHistoryPanel';
import { OrdersPanel } from '@/components/workbench/OrdersPanel';

const NAV: Array<WorkbenchNavItem & { id: AccountDrawerTab; memberOnly?: boolean }> = [
  { id: 'profile', title: '个人中心', icon: <UserOutlined className="text-xl" /> },
  { id: 'my-credit-package', title: '积分记录', icon: <CreditHistoryIcon className="text-xl" /> },
  { id: 'my-orders', title: '我的订单', icon: <ShoppingOutlined className="text-xl" /> },
  {
    id: 'credit-pack-addon',
    title: '积分加购',
    icon: <CreditPackAddonIcon className="text-xl" />,
    memberOnly: true,
  },
];

export function AccountDrawer() {
  const tab = useUserStore((s) => s.accountTab);
  const close = useUserStore((s) => s.closeAccount);
  const openAccount = useUserStore((s) => s.openAccount);
  const user = useUserStore((s) => s.user);
  const isMember = (user?.level ?? 0) > 0;

  const items = useMemo(
    () =>
      NAV.filter((n) => !n.memberOnly || isMember).map((n) => ({
        id: n.id,
        title: n.title,
        icon: n.icon,
      })),
    [isMember],
  );

  const activeId = items.some((i) => i.id === tab) ? (tab as string) : 'profile';

  const renderContent = useCallback((id: string): ReactNode => {
    switch (id as AccountDrawerTab) {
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
  }, []);

  return (
    <WorkbenchNavModal
      open={tab !== null}
      onClose={close}
      items={items}
      title="账户管理"
      activeId={activeId}
      onActiveChange={(id) => openAccount(id as AccountDrawerTab)}
      renderContent={renderContent}
    />
  );
}
