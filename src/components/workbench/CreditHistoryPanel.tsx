/**
 * [INPUT]: 依赖 userApi、useTeamContext、CreditPackageCard、antd
 * [OUTPUT]: 对外提供 CreditHistoryPanel（SOURCE: $P 积分明细）
 * [POS]: 账户「积分记录」Tab；个人/团队 scope + 积分卡包/流水双视图，对齐 /credit/packages|/transactions
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Empty, Pagination, Segmented, Select, Spin } from 'antd';
import { FilterOutlined } from '@ant-design/icons';
import { CreditPackageCard } from '@/components/workbench/CreditPackageCard';
import { useTeamContext } from '@/hooks/useTeamContext';
import { userApi } from '@/services/userApi';
import type { CreditPackageRecord, CreditTransactionRecord } from '@/types';

type CreditScope = 'personal' | 'team';
type DetailView = 'packages' | 'transactions';
type PackageStatusFilter =
  | 'available'
  | 'all'
  | 'pending'
  | 'expiring_soon'
  | 'used_up'
  | 'expired'
  | 'returned';
type FlowFilter = 'all' | 'inflow' | 'outflow';

const PKG_PAGE_SIZE = 8;
const TX_PAGE_SIZE = 10;

const SCOPE_OPTIONS: Array<{ value: CreditScope; label: string }> = [
  { value: 'personal', label: '个人积分' },
  { value: 'team', label: '团队积分' },
];

const PACKAGE_STATUS_OPTIONS: Array<{ value: PackageStatusFilter; label: string }> = [
  { value: 'available', label: '仅展示可用' },
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待生效' },
  { value: 'expiring_soon', label: '即将过期' },
  { value: 'used_up', label: '已用完' },
  { value: 'expired', label: '已过期' },
  { value: 'returned', label: '已退回' },
];

const FLOW_OPTIONS = [
  { label: '全部', value: 'all' },
  { label: '获得', value: 'inflow' },
  { label: '消耗', value: 'outflow' },
];

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatAmount(n: number) {
  if (n > 0) return `+${n}`;
  return String(n);
}

interface CreditHistoryPanelProps {
  initialScope?: CreditScope;
  initialDetailView?: DetailView;
}

export function CreditHistoryPanel({
  initialScope = 'personal',
  initialDetailView = 'packages',
}: CreditHistoryPanelProps) {
  const { inTeam } = useTeamContext();
  const scopeTabs = useMemo(
    () => SCOPE_OPTIONS.filter((o) => o.value !== 'team' || inTeam),
    [inTeam],
  );

  const [scope, setScope] = useState<CreditScope>(initialScope);
  const [detailView, setDetailView] = useState<DetailView>(initialDetailView);
  const [pkgStatus, setPkgStatus] = useState<PackageStatusFilter>('available');
  const [flow, setFlow] = useState<FlowFilter>('all');
  const [pkgPage, setPkgPage] = useState(1);
  const [txPage, setTxPage] = useState(1);

  const [pkgLoading, setPkgLoading] = useState(false);
  const [packages, setPackages] = useState<CreditPackageRecord[]>([]);
  const [pkgTotal, setPkgTotal] = useState(0);

  const [txLoading, setTxLoading] = useState(false);
  const [transactions, setTransactions] = useState<CreditTransactionRecord[]>([]);
  const [txTotal, setTxTotal] = useState(0);

  const activeScope: CreditScope = inTeam ? scope : 'personal';

  const loadPackages = useCallback(async () => {
    setPkgLoading(true);
    try {
      const res = await userApi.listCreditPackages({
        page: pkgPage,
        size: PKG_PAGE_SIZE,
        scope: activeScope,
        status: pkgStatus,
      });
      setPackages(res.list);
      setPkgTotal(res.total);
    } catch {
      setPackages([]);
      setPkgTotal(0);
    } finally {
      setPkgLoading(false);
    }
  }, [activeScope, pkgPage, pkgStatus]);

  const loadTransactions = useCallback(async () => {
    setTxLoading(true);
    try {
      const res = await userApi.listCreditTransactions({
        page: txPage,
        size: TX_PAGE_SIZE,
        scope: activeScope,
        inflow: flow === 'all' ? null : flow === 'inflow',
      });
      setTransactions(res.list);
      setTxTotal(res.total);
    } catch {
      setTransactions([]);
      setTxTotal(0);
    } finally {
      setTxLoading(false);
    }
  }, [activeScope, flow, txPage]);

  useEffect(() => {
    if (detailView !== 'packages') return;
    void loadPackages();
  }, [detailView, loadPackages]);

  useEffect(() => {
    if (detailView !== 'transactions') return;
    void loadTransactions();
  }, [detailView, loadTransactions]);

  const onScopeChange = (next: CreditScope) => {
    setScope(next);
    setFlow('all');
    setPkgPage(1);
    setTxPage(1);
  };

  const onDetailChange = (next: DetailView) => {
    setDetailView(next);
    setPkgPage(1);
    setTxPage(1);
  };

  return (
    <div className="flex h-full w-full flex-col gap-3 mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h1 className="text-base text-[var(--theme-text-base)] m-0 font-medium">积分明细</h1>
      </div>

      <div className="flex flex-col bg-[var(--theme-bg-base)] rounded-xl shadow-[var(--shadow-ui-base)] mt-1 flex-1 min-h-0">
        <div
          aria-label="切换个人与团队"
          className="flex items-center gap-5 px-7 border-b border-[var(--theme-border-base)]"
        >
          {scopeTabs.map(({ value, label }) => (
            <Button
              key={value}
              type="text"
              className={[
                'h-11 rounded-none border-0 border-b px-0 text-sm -mb-px hover:!bg-transparent hover:!text-[var(--theme-text-base)]',
                activeScope === value
                  ? 'border-[var(--theme-text-base)] text-[var(--theme-text-base)]'
                  : 'border-transparent text-[var(--theme-text-color-2)]',
              ].join(' ')}
              onClick={() => onScopeChange(value)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-4 py-4 flex-1 min-h-0">
          <div aria-label="积分明细工具栏" className="flex flex-wrap gap-3.5 px-7 items-center">
            <Button
              type="text"
              className={[
                'h-8 rounded-full border text-xs',
                detailView === 'packages'
                  ? 'border-current bg-current/20 text-[var(--theme-light-green)]'
                  : 'border-[var(--theme-border-base)] bg-transparent text-[var(--theme-text-color-2)]',
              ].join(' ')}
              onClick={() => onDetailChange('packages')}
            >
              积分卡包
            </Button>
            <Button
              type="text"
              className={[
                'h-8 rounded-full border text-xs',
                detailView === 'transactions'
                  ? 'border-current bg-current/20 text-[var(--theme-light-green)]'
                  : 'border-[var(--theme-border-base)] bg-transparent text-[var(--theme-text-color-2)]',
              ].join(' ')}
              onClick={() => onDetailChange('transactions')}
            >
              积分流水明细
            </Button>

            <div
              aria-label="积分包工具栏"
              className={['ml-auto items-center gap-5', detailView === 'packages' ? 'flex' : 'hidden'].join(' ')}
            >
              <Select
                aria-label="按积分包状态筛选"
                variant="borderless"
                value={pkgStatus}
                options={PACKAGE_STATUS_OPTIONS}
                onChange={(v) => {
                  setPkgStatus(v);
                  setPkgPage(1);
                }}
                className="h-8 min-w-32 text-xs text-[var(--theme-text-color-2)] bg-[var(--theme-bg-gray)] rounded-full"
                prefix={<FilterOutlined className="text-[var(--theme-text-color-2)] text-base" />}
                loading={pkgLoading}
              />
            </div>

            <div
              aria-label="积分流水工具栏"
              className={['ml-auto items-center gap-3', detailView === 'transactions' ? 'flex' : 'hidden'].join(' ')}
            >
              <Segmented
                className="text-xs"
                value={flow}
                onChange={(v) => {
                  setFlow(v as FlowFilter);
                  setTxPage(1);
                }}
                options={FLOW_OPTIONS}
              />
            </div>
          </div>

          {detailView === 'packages' ? (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto px-7">
                <Spin spinning={pkgLoading} className="min-h-50 w-full">
                  {packages.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 min-h-50">
                      {packages.map((item) => (
                        <CreditPackageCard key={item.id} item={item} />
                      ))}
                    </div>
                  ) : (
                    !pkgLoading && (
                      <Empty
                        description={
                          pkgStatus === 'available' ? '暂无可用积分包，可切换「全部状态」查看' : '暂无积分包'
                        }
                        className="py-16"
                      />
                    )
                  )}
                </Spin>
              </div>
              {pkgTotal > PKG_PAGE_SIZE && (
                <div className="flex justify-center mt-auto px-7 pb-2">
                  <Pagination
                    current={pkgPage}
                    pageSize={PKG_PAGE_SIZE}
                    total={pkgTotal}
                    onChange={setPkgPage}
                    showSizeChanger={false}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <Spin spinning={txLoading}>
                  <div className="overflow-hidden text-sm text-[var(--theme-text-base)] min-h-50">
                    <table className="w-full table-fixed border-collapse">
                      <colgroup>
                        <col className="w-[45%]" />
                        <col className="w-[35%]" />
                        <col className="w-[20%]" />
                      </colgroup>
                      <thead className="bg-[var(--theme-bg-ui)]">
                        <tr>
                          <th className="p-2 pl-10 text-left font-normal">流水明细</th>
                          <th className="py-2 pl-2 text-left font-normal">时间</th>
                          <th className="p-2 text-left text-xs font-normal">积分变动</th>
                        </tr>
                      </thead>
                      {transactions.length > 0 && (
                        <tbody>
                          {transactions.map((row) => (
                            <tr key={row.id} className="border-b border-[var(--theme-border-base)] text-sm">
                              <td aria-label="流水明细" className="p-4 pl-10">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate">{row.detail}</span>
                                </div>
                              </td>
                              <td aria-label="时间" className="p-4 pl-2 tabular-nums">
                                {formatTime(row.time)}
                              </td>
                              <td
                                aria-label="积分变动"
                                className={[
                                  'p-4 tabular-nums font-semibold',
                                  row.amount > 0
                                    ? 'text-[var(--theme-green)]'
                                    : row.amount < 0
                                      ? 'text-[var(--theme-red)]'
                                      : 'text-[var(--theme-text-color-2)]',
                                ].join(' ')}
                              >
                                {formatAmount(row.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      )}
                    </table>
                    {transactions.length === 0 && !txLoading && (
                      <Empty description="没有找到相关流水记录" className="py-16" />
                    )}
                  </div>
                </Spin>
              </div>
              {txTotal > TX_PAGE_SIZE && (
                <div className="mt-auto flex justify-center px-7 pb-2">
                  <Pagination
                    current={txPage}
                    pageSize={TX_PAGE_SIZE}
                    total={txTotal}
                    onChange={setTxPage}
                    showSizeChanger={false}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
