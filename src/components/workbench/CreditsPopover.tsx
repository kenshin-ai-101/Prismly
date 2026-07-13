/**
 * [INPUT]: 依赖 mockUserApi、useUserStore、antd Popover/Segmented
 * [OUTPUT]: 对外提供 CreditsPopover 积分消耗 Popover（SOURCE: LC 组件）
 * [POS]: workbench 顶栏积分按钮的浮层，展示个人/团队积分与消耗顺序
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState, type ReactNode } from 'react';
import { App, Button, Popover, Segmented } from 'antd';
import { RightOutlined } from '@ant-design/icons';
import { CreditFilledIcon } from '@/components/shared/CreditIcons';
import { useTeamContext } from '@/hooks/useTeamContext';
import { mockUserApi } from '@/services/mockUserApi';
import { useUserStore } from '@/store/userStore';
import type { CreditStatus } from '@/types';

const PREF_OPTIONS = [
  { value: 1, label: '仅消耗个人额度' },
  { value: 2, label: '仅团队分配额度' },
];

function formatScore(n: number) {
  return n.toLocaleString('zh-CN');
}

interface CreditsPopoverProps {
  children?: ReactNode;
}

export function CreditsPopover({ children }: CreditsPopoverProps) {
  const { message } = App.useApp();
  const user = useUserStore((s) => s.user);
  const openSubscribe = useUserStore((s) => s.openSubscribe);
  const openAccount = useUserStore((s) => s.openAccount);
  const refreshUser = useUserStore((s) => s.refreshUser);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<CreditStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const { inTeam } = useTeamContext();

  useEffect(() => {
    if (open && inTeam) {
      mockUserApi.getCreditStatus().then(setStatus);
    }
  }, [open, inTeam]);

  const handlePrefChange = async (val: 1 | 2) => {
    setLoading(true);
    try {
      const pref = await mockUserApi.updateCreditPreference(val);
      setStatus((s) => (s ? { ...s, credit_preference: pref } : s));
      message.success(`积分消耗顺序已更新为：${PREF_OPTIONS.find((o) => o.value === pref)?.label}`);
      await refreshUser();
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div className="w-72 md:w-[420px] rounded-3xl border border-[var(--theme-border-base)] p-3.5 flex flex-col gap-2.5 bg-[var(--theme-bg-base)] shadow-lg">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
        <div className="text-base text-[var(--theme-text-color-3)] leading-none">
          当前等级：
          <span className="text-[var(--theme-light-green)]">{user?.levelName ?? '免费版'}</span>
        </div>
        <Button
          type="link"
          className="flex text-sm text-[var(--theme-text-color-3)] hover:text-[var(--theme-text-base)] p-0 h-fit leading-none gap-1"
          onClick={() => {
            setOpen(false);
            openAccount('my-credit-package');
          }}
        >
          查看积分消耗记录
          <RightOutlined className="text-base" />
        </Button>
      </div>

      <div
        className="relative h-20 bg-[var(--theme-bg-gray)] rounded-xl px-6 flex gap-2 overflow-hidden cursor-pointer"
        onClick={() => {
          setOpen(false);
          openAccount('my-credit-package');
        }}
      >
        <div className="relative flex-1 flex flex-col justify-center">
          <div className="text-sm text-[var(--theme-text-color-2)]">个人积分</div>
          <div className="text-2xl font-semibold tabular-nums">{formatScore(user?.personalScore ?? 0)}</div>
        </div>
        <div className="relative flex-1 flex flex-col justify-center">
          <div className="text-sm text-[var(--theme-text-color-2)]">团队积分</div>
          <div className="text-2xl font-semibold tabular-nums">{formatScore(user?.teamScore ?? 0)}</div>
        </div>
        <img
          src="/images/logo.svg"
          alt=""
          className="absolute z-0 -right-2 -top-5 h-29 w-auto opacity-[0.03] grayscale -rotate-20 pointer-events-none select-none"
          draggable={false}
        />
      </div>

      {(user?.expiringScore7Days ?? 0) > 0 && (
        <div className="text-xs text-[var(--theme-orange)]">
          您有 <span className="tabular-nums font-medium">{formatScore(user!.expiringScore7Days)}</span>{' '}
          积分将于 7 天内过期，请及时使用
        </div>
      )}

      {inTeam && status && (
        <div aria-label="积分消耗顺序" className="text-[var(--theme-text-color-2)]">
          积分消耗顺序：
          <Segmented
            block
            size="large"
            className="mt-2 p-1 rounded-xl"
            value={status.credit_preference}
            disabled={loading}
            options={PREF_OPTIONS}
            onChange={(v) => handlePrefChange(v as 1 | 2)}
          />
        </div>
      )}

      <Button
        block
        type="primary"
        className="h-9 rounded-full border-none shadow-none mt-2.5 text-[var(--theme-text-base)] !bg-[var(--theme-brand)]"
        onClick={() => {
          setOpen(false);
          openSubscribe();
        }}
      >
        升级会员，获取更多积分
      </Button>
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
      {children ?? (
        <button type="button" className="workbench-credits-btn" aria-label="积分">
          <CreditFilledIcon className="block text-base text-[var(--theme-light-green)]" />
          <span className="text-sm font-medium tabular-nums">{formatScore(user?.score ?? 0)}</span>
        </button>
      )}
    </Popover>
  );
}
