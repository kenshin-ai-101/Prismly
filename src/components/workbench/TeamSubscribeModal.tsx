/**
 * [INPUT]: 依赖 teamApi、TeamPayQrModal、useTeamOrderPolling、useTeamContext
 * [OUTPUT]: 对外提供 TeamSubscribeModal 团队版开通/续费弹窗（SOURCE: Jg Phase A/B）
 * [POS]: 全局层，由定价页「团队版」与团队概览「续费」触发；续费席位数≥成员数、billing_cycle 同步
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Modal, Skeleton } from 'antd';
import { CheckOutlined, MinusOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { ModalCloseButton } from '@/components/workbench/ModalCloseButton';
import { TeamPayQrModal, type TeamPaymentMethod } from '@/components/workbench/TeamPayQrModal';
import { useTeamContext } from '@/hooks/useTeamContext';
import { useTeamOrderPolling } from '@/hooks/useTeamOrderPolling';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';
import type { TeamOverview, TeamPricing, TeamPricingPlan } from '@/types';

type BillingCycle = 'monthly' | 'annual';
type OrderKind = 'place' | 'renew';

const DEFAULT_MONTHLY_FEATURES = ['专属高速处理通道', '统一团队管理', '抢先体验所有 AI 新功能'];
const DEFAULT_ANNUAL_FEATURES = [...DEFAULT_MONTHLY_FEATURES, '年付积分一次性到账'];

function formatPrice(n: number) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function flattenBenefits(plan?: TeamPricingPlan) {
  const groups = plan?.benefit_groups ?? [];
  const items = groups
    .slice()
    .sort((a, b) => a.sort - b.sort)
    .flatMap((g) =>
      g.items
        .filter((i) => i.enabled)
        .sort((a, b) => a.sort - b.sort)
        .map((i) => i.label),
    );
  return items.length > 0 ? items : null;
}

function buildDefaultTeamName(nickname?: string) {
  const name = String(nickname ?? '').trim() || '用户';
  return `${name}的团队`;
}

interface TeamSubscribeModalProps {
  open: boolean;
  onClose: () => void;
  onSubscribeSuccess?: (payload: { kind: OrderKind }) => void;
}

export function TeamSubscribeModal({ open, onClose, onSubscribeSuccess }: TeamSubscribeModalProps) {
  const { message } = App.useApp();
  const user = useUserStore((s) => s.user);
  const refreshUser = useUserStore((s) => s.refreshUser);
  const { isAdmin, isMember } = useTeamContext();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [pricing, setPricing] = useState<TeamPricing | null>(null);
  const [overview, setOverview] = useState<TeamOverview | null>(null);
  const [loadingPricing, setLoadingPricing] = useState(false);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [pricingError, setPricingError] = useState(false);
  const [seats, setSeats] = useState(3);
  const [salesOpen, setSalesOpen] = useState(false);

  const [payOpen, setPayOpen] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<TeamPaymentMethod>('wechat');
  const [payInfo, setPayInfo] = useState<{ qr: string; amount: number; orderId: string } | null>(null);

  const orderKindRef = useRef<OrderKind>('place');
  const orderSeqRef = useRef(0);
  const stopPollingRef = useRef<() => void>(() => {});

  const orderKind: OrderKind = isAdmin ? 'renew' : 'place';
  const primaryLabel = orderKind === 'renew' ? '续费' : '开通团队版';

  const minSeats = useMemo(() => {
    const floor = pricing?.min_seats ?? 3;
    if (orderKind === 'renew') {
      const memberCount = overview?.member_summary?.total_members ?? floor;
      return Math.max(floor, memberCount);
    }
    return floor;
  }, [pricing, overview, orderKind]);

  const maxSeats = pricing?.max_seats ?? 9;

  const loadPricing = useCallback(async () => {
    setLoadingPricing(true);
    setPricingError(false);
    try {
      setPricing(await teamApi.getPricing());
    } catch {
      setPricingError(true);
    } finally {
      setLoadingPricing(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) {
      setOverview(null);
      return;
    }
    setLoadingOverview(true);
    try {
      setOverview(await teamApi.getOverview());
    } catch {
      setOverview(null);
    } finally {
      setLoadingOverview(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!open) return;
    void loadPricing();
    void loadOverview();
  }, [open, loadPricing, loadOverview]);

  useEffect(() => {
    if (!open || !pricing) return;
    const current = overview?.subscribe?.seats ?? overview?.team.seats ?? minSeats;
    setSeats(Math.min(maxSeats, Math.max(minSeats, current)));
    if (isAdmin && overview?.subscribe?.billing_cycle === 1) {
      setBillingCycle('annual');
    } else if (isAdmin && overview?.subscribe?.billing_cycle === 0) {
      setBillingCycle('monthly');
    }
  }, [open, pricing, overview, minSeats, maxSeats, isAdmin]);

  const activePlan = useMemo(
    () => (billingCycle === 'annual' ? pricing?.annual : pricing?.monthly),
    [billingCycle, pricing],
  );

  const monthlyFeatures = flattenBenefits(pricing?.monthly) ?? DEFAULT_MONTHLY_FEATURES;
  const annualFeatures = flattenBenefits(pricing?.annual) ?? DEFAULT_ANNUAL_FEATURES;

  const unitPrice = activePlan?.price_per_seat ?? 0;
  const originalUnitPrice = activePlan?.original_price_per_seat ?? 0;
  const totalPrice = seats * unitPrice;
  const originalTotal = seats * originalUnitPrice;
  const discount =
    originalTotal > 0 ? Math.round((totalPrice / originalTotal) * 100) / 10 : 10;

  const resetPayState = useCallback(() => {
    orderSeqRef.current += 1;
    setPayOpen(false);
    setPayInfo(null);
    setPayError(false);
    setPayLoading(false);
    stopPollingRef.current();
  }, []);

  const { startPolling, stopPolling } = useTeamOrderPolling({
    onPaid: async () => {
      const kind = orderKindRef.current;
      resetPayState();
      if (kind === 'renew') message.success('续费成功');
      else message.success('团队创建成功');
      await refreshUser();
      onSubscribeSuccess?.({ kind });
      onClose();
    },
    onTerminal: () => {
      resetPayState();
      message.info('订单已取消或已过期');
    },
  });

  stopPollingRef.current = stopPolling;

  const submitOrder = useCallback(
    async (kind: OrderKind, method: TeamPaymentMethod) => {
      if (!user) return;
      if (kind === 'place' && isMember) {
        message.warning('您已是团队成员，请联系团队管理员进行续费');
        return;
      }

      const seq = (orderSeqRef.current += 1);
      orderKindRef.current = kind;
      setPayLoading(true);
      setPayError(false);
      setPaymentMethod(method);

      try {
        const billing = billingCycle === 'annual' ? 1 : 0;
        const payload = {
          billing_cycle: billing as 0 | 1,
          seats,
          payment: method,
          ...(kind === 'place' ? { team_name: buildDefaultTeamName(user.nickname) } : {}),
        };
        const result =
          kind === 'renew' ? await teamApi.renewOrder(payload) : await teamApi.placeOrder(payload);

        if (seq !== orderSeqRef.current) return;

        const qr = result.payment_url ?? result.qr_code_url ?? '';
        if (!result.order_id || !qr) {
          setPayError(true);
          return;
        }

        setPayInfo({ qr, amount: result.total_price, orderId: result.order_id });
        setPayOpen(true);
        startPolling(result.order_id);
      } catch (e) {
        if (seq !== orderSeqRef.current) return;
        const err = e as { code?: number; message?: string };
        if (err.code === 30010) {
          message.warning('您已在团队中，请联系团队管理员进行续费');
          setPayOpen(false);
          return;
        }
        setPayError(true);
        setPayOpen(true);
      } finally {
        if (seq === orderSeqRef.current) setPayLoading(false);
      }
    },
    [user, isMember, billingCycle, seats, message, startPolling],
  );

  const handlePrimaryClick = async () => {
    if (isMember) {
      message.warning('您已是团队成员，请联系团队管理员进行续费');
      return;
    }
    setPayOpen(true);
    await submitOrder(orderKind, 'wechat');
  };

  const handleClose = () => {
    resetPayState();
    onClose();
  };

  const priceLoading = loadingPricing || (isAdmin && loadingOverview);

  return (
    <>
      <Modal
        open={open}
        onCancel={handleClose}
        footer={null}
        centered
        width={780}
        destroyOnHidden
        closeIcon={null}
        classNames={{ container: 'team-pricing-modal-container rounded-3xl p-0 overflow-hidden' }}
      >
        <ModalCloseButton onClick={handleClose} />
        <div className="team-pricing-modal px-6 pb-6 pt-2">
          <h2 className="team-pricing-modal__title text-2xl font-semibold text-center mb-4">
            Skild Art 团队版
          </h2>

          <div className="flex justify-center mb-6">
            <div className="psn-toggle">
              <button
                type="button"
                className={`psn-toggle-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
                onClick={() => setBillingCycle('monthly')}
              >
                按月付费
              </button>
              <button
                type="button"
                className={`psn-toggle-btn ${billingCycle === 'annual' ? 'active' : ''}`}
                onClick={() => setBillingCycle('annual')}
              >
                按年付费
              </button>
            </div>
          </div>

          <div className="team-pricing-modal__grid grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="team-pricing-modal__card team-pricing-modal__card--featured rounded-2xl border border-[var(--theme-border-base)] bg-[var(--theme-bg-base)] p-5 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-[var(--theme-light-green)]" />
              <div className="flex items-start justify-between gap-3 mb-4">
                <h3 className="text-lg font-medium m-0">团队版</h3>
                <div className="flex items-center gap-2 rounded-full bg-[var(--theme-bg-gray)] px-2 py-1 text-sm">
                  <button
                    type="button"
                    className="team-pricing-modal__seat-icon w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
                    disabled={seats <= minSeats}
                    aria-label="减少席位"
                    onClick={() => setSeats((v) => Math.max(minSeats, v - 1))}
                  >
                    <MinusOutlined className="text-xs" />
                  </button>
                  <span className="tabular-nums">{seats} 席位</span>
                  <button
                    type="button"
                    className="team-pricing-modal__seat-icon w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
                    disabled={seats >= maxSeats}
                    aria-label="增加席位"
                    onClick={() => setSeats((v) => Math.min(maxSeats, v + 1))}
                  >
                    <PlusOutlined className="text-xs" />
                  </button>
                </div>
              </div>
              {orderKind === 'renew' && overview && (
                <p className="text-xs text-[var(--theme-text-color-3)] -mt-2 mb-2">
                  续费席位数不可低于当前成员数（{overview.member_summary.total_members} 人）
                </p>
              )}

              <p className="text-sm text-[var(--theme-text-color-2)] min-h-12 mb-4">
                {activePlan?.banner_description ?? '适合轻量团队统一开通、付费、分配预算'}
              </p>

              <div className="psn-price mb-4">
                {pricingError ? (
                  <Button type="text" icon={<ReloadOutlined />} onClick={loadPricing}>
                    重试
                  </Button>
                ) : priceLoading ? (
                  <Skeleton.Input active className="!w-32 !h-9" />
                ) : (
                  <div className="flex items-end gap-2 flex-wrap">
                    <span className="psn-price-symbol text-xl">￥</span>
                    <span className="psn-price-num text-4xl font-semibold">{formatPrice(totalPrice)}</span>
                    <div className="flex flex-col text-xs text-[var(--theme-text-color-3)] mb-1">
                      {originalTotal > 0 && (
                        <span className="line-through">￥{formatPrice(originalTotal)}</span>
                      )}
                      <span>{billingCycle === 'monthly' ? '月' : '年'}</span>
                    </div>
                    {originalTotal > 0 && (
                      <em className="psn-card-discount not-italic text-xs px-2 py-0.5 rounded-full bg-[var(--theme-light-green)]/15 text-[var(--theme-green)]">
                        {discount}折
                      </em>
                    )}
                  </div>
                )}
              </div>

              {!pricingError && !priceLoading && (
                <p className="text-xs text-[var(--theme-text-color-3)] mb-4">
                  {billingCycle === 'monthly' ? '月付' : '年付'} · {seats} 席位 × ￥{formatPrice(unitPrice)}
                  {activePlan?.credits_per_seat
                    ? ` · 每席位 ${activePlan.credits_per_seat.toLocaleString()} 积分`
                    : ''}
                </p>
              )}

              <button
                type="button"
                className="psn-upgrade-btn upgrade w-full h-10 rounded-xl bg-[var(--theme-green)] text-white text-sm font-medium disabled:opacity-60"
                disabled={payLoading || priceLoading || pricingError || isMember}
                onClick={handlePrimaryClick}
              >
                {payLoading ? '处理中…' : primaryLabel}
              </button>

              <div className="border-t border-[var(--theme-border-base)] my-4" />
              <p className="text-sm text-[var(--theme-text-color-2)] mb-2">适用于小团队及工作室</p>
              <ul className="space-y-2 text-sm">
                {monthlyFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckOutlined className="text-[var(--theme-light-green)] mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="team-pricing-modal__card rounded-2xl border border-[var(--theme-border-base)] bg-[var(--theme-bg-base)] p-5">
              <h3 className="text-base font-medium mb-4">10人以上团队</h3>
              <p className="text-sm text-[var(--theme-text-color-2)] min-h-12 mb-6">
                {pricing?.annual.banner_description ?? '年付更省，适合稳定协作团队'}
              </p>
              <div className="mb-6">
                <p className="text-2xl font-semibold mb-3">联系销售</p>
                <button
                  type="button"
                  className="psn-upgrade-btn upgrade w-full h-10 rounded-xl bg-[var(--theme-green)] text-white text-sm font-medium"
                  onClick={() => setSalesOpen(true)}
                >
                  联系销售
                </button>
              </div>
              <div className="border-t border-[var(--theme-border-base)] my-4" />
              <p className="text-sm text-[var(--theme-text-color-2)] mb-2">包含团队所有功能，以及：</p>
              <ul className="space-y-2 text-sm">
                {annualFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckOutlined className="text-[var(--theme-light-green)] mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={salesOpen}
        onCancel={() => setSalesOpen(false)}
        footer={null}
        centered
        width={260}
        destroyOnHidden
        closeIcon={null}
      >
        <ModalCloseButton onClick={() => setSalesOpen(false)} />
        <div className="flex flex-col items-center gap-3 pt-4 pb-2">
          <p className="text-base font-medium">添加官方客服</p>
          <div className="rounded-[10px] bg-[var(--theme-bg-gray)] p-2 text-sm text-[var(--theme-text-color-3)] w-40 h-40 flex items-center justify-center text-center">
            客服二维码占位
          </div>
          <p className="text-sm text-[var(--theme-text-color-3)]">扫码添加官方客服，获取专属报价</p>
        </div>
      </Modal>

      <TeamPayQrModal
        open={payOpen}
        title={`Skild Art 团队版${orderKindRef.current === 'renew' ? '续费' : ''}`}
        mode={orderKindRef.current}
        billingCycle={billingCycle}
        unitPrice={unitPrice}
        seats={seats}
        amount={payInfo?.amount ?? totalPrice}
        qrCodeUrl={payInfo?.qr ?? ''}
        paymentMethod={paymentMethod}
        loading={payLoading}
        error={payError}
        onClose={() => {
          resetPayState();
        }}
        onPaymentMethodChange={(method) => {
          void submitOrder(orderKindRef.current, method);
        }}
        onRetry={() => {
          void submitOrder(orderKindRef.current, paymentMethod);
        }}
      />
    </>
  );
}
