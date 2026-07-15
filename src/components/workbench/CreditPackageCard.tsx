/**
 * [INPUT]: 依赖 CreditPackageRecord、CreditFilledIcon
 * [OUTPUT]: 对外提供 CreditPackageCard（SOURCE: FP）
 * [POS]: CreditHistoryPanel「积分卡包」网格卡片，状态色与进度条对齐原站 PP/OP/RP
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CreditFilledIcon } from '@/components/shared/CreditIcons';
import type { CreditPackageRecord } from '@/types';

type ThemeKey = 'active' | 'pending' | 'disabled';

const THEME: Record<
  ThemeKey,
  { cardFrom: string; image: string; badge: string; progress: string }
> = {
  active: {
    cardFrom: 'from-[#CDFEE8]',
    image: '',
    badge: 'bg-[var(--theme-brand)]/20 text-[var(--theme-green)]',
    progress: 'bg-[var(--theme-light-green)]',
  },
  pending: {
    cardFrom: 'from-[#FFFEA6]',
    image: 'grayscale',
    badge: 'bg-[#A7A7A7]/20 text-[var(--theme-text-base)]',
    progress: 'bg-[#FFD04E]',
  },
  disabled: {
    cardFrom: 'from-[#EEEEEE]',
    image: 'grayscale',
    badge: 'bg-[var(--theme-border-base)] text-[var(--theme-text-color-3)]',
    progress: 'bg-[var(--theme-bg-5,#e5e7eb)]',
  },
};

function themeKey(status?: string): ThemeKey {
  if (status === 'expired' || status === 'used_up' || status === 'returned') return 'disabled';
  if (status === 'pending') return 'pending';
  return 'active';
}

function remainingPercent(item: CreditPackageRecord) {
  if (!item.total_credit || item.total_credit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((item.remaining_credit / item.total_credit) * 100)));
}

function formatCredit(n: number) {
  return Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('zh-CN');
}

function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatExpire(expired?: string | null, start?: string | null) {
  if (!expired) return '—';
  const end = new Date(expired);
  if (Number.isNaN(end.getTime())) return '—';
  if (start) {
    const s = new Date(start);
    if (!Number.isNaN(s.getTime()) && (end.getTime() - s.getTime()) / 86_400_000 / 365 >= 20) {
      return '永久有效';
    }
  }
  return formatDateTime(expired);
}

function GradientText({ text }: { text: string }) {
  return (
    <span className="bg-[linear-gradient(90deg,#2B372D_0%,#30684D_100%)] bg-clip-text text-transparent">
      {text}
    </span>
  );
}

interface CreditPackageCardProps {
  item: CreditPackageRecord;
}

export function CreditPackageCard({ item }: CreditPackageCardProps) {
  const theme = THEME[themeKey(item.status)];
  const pct = remainingPercent(item);
  const start = item.effect_start_time || item.create_time;
  const title = item.purchase_name || item.source_text || '积分包';

  return (
    <article
      className={[
        'relative overflow-hidden rounded-xl border border-[var(--theme-border-base)] bg-linear-to-b to-60%',
        theme.cardFrom,
      ].join(' ')}
    >
      <CreditFilledIcon
        className={[
          'absolute top-0 -left-1 text-[88px] opacity-[0.06] pointer-events-none select-none',
          theme.image,
        ].join(' ')}
      />
      <div className="relative p-2.5 pl-3.5 min-h-44 flex flex-col">
        <div className="flex items-start justify-between gap-3 pt-2.5">
          <div className="min-w-0 flex flex-col gap-1">
            <h2 className="m-0 truncate text-sm font-bold text-[var(--theme-text-base)]">
              <GradientText text={title} />
            </h2>
            <span className="truncate text-[10px] text-[var(--theme-text-color-2)]">
              {item.credit_scope_name}
            </span>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1">
            <span
              className={[
                'grid place-items-center rounded-md px-3 h-5 text-[10px]',
                theme.badge,
              ].join(' ')}
            >
              {item.status_text || (item.status === 'expired' ? '已失效' : '生效中')}
            </span>
          </div>
        </div>

        <div className="my-auto flex items-end gap-1.5">
          <div className="text-[42px] leading-none font-bold tracking-tight">
            <GradientText text={formatCredit(item.remaining_credit)} />
          </div>
          <div className="pb-1 text-xs">
            <GradientText text="积分可用" />
          </div>
        </div>

        <div className="mt-auto">
          <div className="mb-0.5 flex items-center justify-between text-[10px] text-[var(--theme-text-color-2)]">
            <span>总额度 {formatCredit(item.total_credit)}</span>
            <span>{pct}% 剩余</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--theme-bg-gray)]">
            <div className={['h-full rounded-full', theme.progress].join(' ')} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 py-4 px-3 border-t border-[var(--theme-border-base)] text-xs text-[var(--theme-text-color-3)] leading-none">
        <div className="flex items-center justify-between gap-3">
          <span>生效时间:</span>
          <span>{formatDateTime(start)}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>到期时间:</span>
          <span>{formatExpire(item.expired_time, start)}</span>
        </div>
      </div>
    </article>
  );
}
