/**
 * [INPUT]: 依赖 teamApi、useTeamContext、antd Spin
 * [OUTPUT]: 对外提供 TeamOverviewPanel 团队账户一览（SOURCE: x4 + Jg Phase B 过期态）
 * [POS]: TeamManageDrawer「账户一览」Tab，过期/禁用时展示续费引导
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Alert, Spin } from 'antd';
import { teamApi } from '@/services/teamApi';
import { useTeamContext } from '@/hooks/useTeamContext';
import { useUserStore } from '@/store/userStore';
import type { TeamOverview } from '@/types';

function formatScore(n: number) {
  return n.toLocaleString('zh-CN');
}

function statusLabel(status: string) {
  const map: Record<string, { text: string; className: string }> = {
    active: { text: '生效中', className: 'text-[var(--theme-light-green)]' },
    expired: { text: '已过期', className: 'text-[var(--theme-orange)]' },
    disabled: { text: '已禁用', className: 'text-[var(--theme-red)]' },
    dissolved: { text: '已解散', className: 'text-[var(--theme-text-color-3)]' },
  };
  return map[status] ?? { text: status, className: '' };
}

function billingCycleLabel(cycle?: number) {
  if (cycle === 1) return '年付';
  if (cycle === 0) return '月付';
  return '—';
}

export function TeamOverviewPanel() {
  const openTeamSubscribe = useUserStore((s) => s.openTeamSubscribe);
  const { isAdmin, isTeamExpired, isTeamDisabled } = useTeamContext();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TeamOverview | null>(null);

  useEffect(() => {
    setLoading(true);
    teamApi
      .getOverview()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin className="block py-16" />;
  if (!data) return <div className="py-12 text-center text-[var(--theme-text-color-3)]">暂无数据</div>;

  const status = statusLabel(data.team.team_status_view);
  const packageCount = data.credit_summary.packages?.length ?? 0;
  const showExpiredBanner = isTeamExpired || isTeamDisabled;

  return (
    <div className="flex flex-col gap-4">
      {showExpiredBanner && isAdmin && (
        <Alert
          type={isTeamDisabled ? 'error' : 'warning'}
          showIcon
          message={isTeamDisabled ? '团队已禁用' : '团队订阅已过期'}
          description={
            isTeamDisabled
              ? '当前团队已被禁用，请联系平台客服处理。'
              : '邀请成员、分配配额与团队积分扣费已暂停，续费后立即恢复。'
          }
          action={
            !isTeamDisabled ? (
              <button
                type="button"
                className="shrink-0 rounded-full bg-[var(--theme-light-green)]/20 px-4 py-1.5 text-sm text-[var(--theme-green)]"
                onClick={() => openTeamSubscribe()}
              >
                立即续费
              </button>
            ) : undefined
          }
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-medium m-0">{data.team.name}</h2>
          <div className="text-sm text-[var(--theme-text-color-3)] mt-1">
            席位 {data.member_summary.total_members}/{data.team.max_members}
            <span className={`ml-3 ${status.className}`}>{status.text}</span>
          </div>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="h-9 px-4 rounded-full text-sm bg-[var(--theme-light-green)]/20 text-[var(--theme-green)]"
            onClick={() => openTeamSubscribe()}
          >
            {isTeamExpired ? '立即续费' : '续费'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4">
          <div className="text-sm text-[var(--theme-text-color-2)]">团队积分池</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{formatScore(data.credit_summary.balance)}</div>
        </div>
        <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4">
          <div className="text-sm text-[var(--theme-text-color-2)]">可分配额度</div>
          <div className="text-2xl font-semibold tabular-nums mt-1 text-[var(--theme-light-green)]">
            {formatScore(data.credit_summary.available_quota)}
          </div>
        </div>
        <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4">
          <div className="text-sm text-[var(--theme-text-color-2)]">已分配给成员</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">
            {formatScore(data.credit_summary.member_allocated_quota)}
          </div>
        </div>
      </div>

      <div className="text-sm text-[var(--theme-text-color-3)] flex flex-col gap-1">
        <div>
          订阅周期：{billingCycleLabel(data.subscribe.billing_cycle)} · 席位数 {data.subscribe.seats}
        </div>
        <div>
          订阅到期：
          {data.subscribe.expire_at
            ? new Date(data.subscribe.expire_at).toLocaleDateString('zh-CN')
            : '—'}
        </div>
        {packageCount > 1 && (
          <div>生效中的积分包：{packageCount} 个（续费叠加）</div>
        )}
      </div>
    </div>
  );
}
