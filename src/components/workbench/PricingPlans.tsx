/**
 * [INPUT]: 依赖 mockUserApi、antd、useUserStore、subscriptionLevels 的 isSamePackageTier
 * [OUTPUT]: 对外提供 PricingPlans 定价套餐区（SOURCE: Sj）；含月/年切换与团队版入口
 * [POS]: 订阅弹窗/landing 定价区；团队版按钮对齐原站，与月年切换同排展示
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useMemo, useState } from 'react';
import { Button, Modal, Spin, message } from 'antd';
import { ReloadOutlined, TeamOutlined } from '@ant-design/icons';
import { mockUserApi } from '@/services/mockUserApi';
import { useUserStore } from '@/store/userStore';
import { isSamePackageTier } from '@/utils/subscriptionLevels';
import type { SubscriptionPackage } from '@/types';

interface PricingPlansProps {
  showTitle?: boolean;
  guestMode?: boolean;
  onGuestSubscribe?: () => void;
  onSubscribeSuccess?: () => void;
}

function durationLabel(days: number) {
  if (days === 30) return '月';
  if (days === 365) return '年';
  return `${days}天`;
}

export function PricingPlans({
  showTitle = true,
  guestMode = false,
  onGuestSubscribe,
  onSubscribeSuccess,
}: PricingPlansProps) {
  const user = useUserStore((s) => s.user);
  const refreshUser = useUserStore((s) => s.refreshUser);
  const closeSubscribe = useUserStore((s) => s.closeSubscribe);
  const openTeamSubscribe = useUserStore((s) => s.openTeamSubscribe);
  const [yearly, setYearly] = useState(false);
  const [packages, setPackages] = useState<SubscriptionPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [activePkg, setActivePkg] = useState<SubscriptionPackage | null>(null);
  const [qrUrl, setQrUrl] = useState('');

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      setPackages(await mockUserApi.listPackages());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(
    () => packages.filter((p) => p.type === (yearly ? 1 : 0)).sort((a, b) => a.level - b.level),
    [packages, yearly],
  );

  const handleSubscribe = async (pkg: SubscriptionPackage) => {
    if (guestMode) {
      onGuestSubscribe?.();
      return;
    }
    if (isSamePackageTier(user?.level, pkg.level)) return;
    setActivePkg(pkg);
    setPayOpen(true);
    setPaying(true);
    try {
      const order = await mockUserApi.placeOrder(pkg.id);
      setQrUrl(order.qrCodeUrl);
      setPaying(false);
      setTimeout(async () => {
        const updated = await mockUserApi.completeOrder(pkg.id);
        useUserStore.setState({ user: updated });
        await refreshUser();
        message.success('支付成功');
        setPayOpen(false);
        onSubscribeSuccess?.();
      }, 3000);
    } catch {
      message.error('下单失败，请稍后重试');
      setPayOpen(false);
      setPaying(false);
    }
  };

  const isCurrentTier = (pkg: SubscriptionPackage) =>
    isSamePackageTier(user?.level, pkg.level);

  const btnState = (pkg: SubscriptionPackage) => {
    if (isCurrentTier(pkg)) return 'current';
    return 'upgrade';
  };

  const btnLabel = (pkg: SubscriptionPackage) => {
    if (isCurrentTier(pkg)) return '当前套餐';
    return pkg.duration_days === 7 ? '订阅' : '立即升级';
  };

  return (
    <section className="psn-section">
      <div className="psn-title-box">
        {showTitle && <div className="psn-title">选择你的增长计划</div>}
        <div className="psn-title-toolbar">
          <div className="psn-toggle">
            <button
              type="button"
              className={`psn-toggle-btn ${yearly ? '' : 'active'}`}
              onClick={() => setYearly(false)}
            >
              按月付费
            </button>
            <button
              type="button"
              className={`psn-toggle-btn ${yearly ? 'active' : ''}`}
              onClick={() => setYearly(true)}
            >
              按年付费
            </button>
          </div>
          <button
            type="button"
            className="psn-team-btn"
            onClick={() => {
              closeSubscribe();
              openTeamSubscribe();
            }}
          >
            <TeamOutlined className="text-base" />
            团队版
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spin />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-[var(--theme-text-color-3)]">
          <span>套餐加载失败，请稍后重试</span>
          <Button icon={<ReloadOutlined />} onClick={load}>
            重新加载
          </Button>
        </div>
      ) : (
        <div className="psn-grid" style={{ ['--psn-cols' as string]: visible.length }}>
          {visible.map((pkg) => {
            const state = btnState(pkg);
            return (
              <div key={pkg.id} className="psn-card">
                <div className="psn-card-header">
                  <h3>{pkg.name}</h3>
                  <div className="moveable-bg">
                    {pkg.recommend === 1 && <div className="psn-card-recommend-tag">推荐</div>}
                  </div>
                </div>
                <div className="psn-card-content">
                  <div className="psn-card-desc">{pkg.banner_description}</div>
                  <div className="psn-price">
                    <div className="flex items-end gap-1">
                      <span className="psn-price-symbol">￥</span>
                      <span className="psn-price-num">{pkg.price}</span>
                      <div className="flex flex-col text-xs text-[var(--theme-text-color-3)] ml-1 mb-1">
                        <span className="line-through">￥{pkg.original_price}</span>
                        <span>{durationLabel(pkg.duration_days)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`psn-upgrade-btn ${state}`}
                      disabled={state === 'current'}
                      onClick={() => handleSubscribe(pkg)}
                    >
                      {btnLabel(pkg)}
                    </button>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm text-[var(--theme-text-color-2)]">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className="text-[var(--theme-light-green)]">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={payOpen}
        title={activePkg?.name ?? '扫码支付'}
        footer={null}
        centered
        onCancel={() => !paying && setPayOpen(false)}
        destroyOnHidden
      >
        <div className="flex flex-col items-center gap-4 py-4">
          {paying ? (
            <Spin tip="生成支付码..." />
          ) : (
            <>
              <img src={qrUrl} alt="支付二维码" className="w-44 h-44 rounded-lg border" />
              <p className="text-sm text-[var(--theme-text-color-2)]">
                请使用微信扫码支付 ￥{activePkg?.price}（演示模式 3 秒后自动成功）
              </p>
            </>
          )}
        </div>
      </Modal>
    </section>
  );
}
