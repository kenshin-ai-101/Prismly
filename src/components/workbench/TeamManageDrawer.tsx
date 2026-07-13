/**
 * [INPUT]: 依赖 team panels、useUserStore、antd Drawer
 * [OUTPUT]: 对外提供 TeamManageDrawer 团队管理侧栏（SOURCE: KF/Th）
 * [POS]: 管理员「我的团队」入口，承载账户一览/成员/配额/流水
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';
import { App, Drawer } from 'antd';
import {
  BarChartOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  TransactionOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { TeamConsumptionPanel } from '@/components/workbench/team/TeamConsumptionPanel';
import { TeamMembersPanel } from '@/components/workbench/team/TeamMembersPanel';
import { TeamOverviewPanel } from '@/components/workbench/team/TeamOverviewPanel';
import { TeamQuotaPoolPanel } from '@/components/workbench/team/TeamQuotaPoolPanel';
import { TeamTransactionPanel } from '@/components/workbench/team/TeamTransactionPanel';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';
import type { TeamManageTab } from '@/types';

const NAV: Array<{ id: TeamManageTab; title: string; icon: ReactNode }> = [
  { id: 'account-overview', title: '账户一览', icon: <BarChartOutlined className="text-xl" /> },
  { id: 'member-management', title: '成员管理', icon: <TeamOutlined className="text-xl" /> },
  { id: 'consumption-records', title: '消费记录', icon: <ThunderboltOutlined className="text-xl" /> },
  { id: 'team-quota-pool', title: '团队配额池', icon: <TransactionOutlined className="text-xl" /> },
  { id: 'allocation-recycle-records', title: '分配与回收', icon: <TransactionOutlined className="text-xl" /> },
  { id: 'dissolve-team', title: '解散团队', icon: <WarningOutlined className="text-xl" /> },
];

export function TeamManageDrawer() {
  const { message, modal } = App.useApp();
  const open = useUserStore((s) => s.teamManageOpen);
  const tab = useUserStore((s) => s.teamManageTab);
  const close = useUserStore((s) => s.closeTeamManage);
  const openTeamManage = useUserStore((s) => s.openTeamManage);
  const refreshUser = useUserStore((s) => s.refreshUser);

  const renderContent = () => {
    switch (tab) {
      case 'account-overview':
        return <TeamOverviewPanel />;
      case 'member-management':
        return <TeamMembersPanel />;
      case 'consumption-records':
        return <TeamConsumptionPanel />;
      case 'team-quota-pool':
        return <TeamQuotaPoolPanel />;
      case 'allocation-recycle-records':
        return <TeamTransactionPanel />;
      case 'dissolve-team':
        return (
          <div className="py-8 text-center">
            <p className="text-[var(--theme-text-color-2)] mb-4">
              解散后所有成员将退出团队，未消耗配额将回收。此操作不可撤销。
            </p>
            <button
              type="button"
              className="h-10 px-6 rounded-xl bg-[var(--theme-red)] text-white text-sm"
              onClick={() => {
                modal.confirm({
                  title: '确认解散团队',
                  content: '确定要解散团队吗？',
                  okType: 'danger',
                  okText: '解散',
                  onOk: async () => {
                    await teamApi.dissolveTeam();
                    message.success('团队已解散');
                    close();
                    await refreshUser();
                  },
                });
              }}
            >
              解散团队
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Drawer
      title="团队管理"
      open={open}
      onClose={close}
      width="min(920px, 100vw)"
      styles={{ body: { padding: 0 } }}
    >
      <div className="flex h-full min-h-[480px]">
        <nav className="w-44 shrink-0 border-r border-[var(--theme-border-base)] p-2 flex flex-col gap-1">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openTeamManage(item.id)}
              className={`flex items-center gap-2 h-10 px-3 rounded-xl text-sm transition-colors ${
                tab === item.id
                  ? 'bg-[var(--theme-bg-gray)] text-[var(--theme-text-color)] font-medium'
                  : 'text-[var(--theme-text-color-2)] hover:bg-[var(--theme-bg-gray)]'
              }`}
            >
              {item.icon}
              {item.title}
            </button>
          ))}
        </nav>
        <div className="flex-1 p-5 overflow-y-auto">{renderContent()}</div>
      </div>
    </Drawer>
  );
}
