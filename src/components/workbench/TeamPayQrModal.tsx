/**
 * [INPUT]: 依赖 antd Modal、ModalCloseButton
 * [OUTPUT]: 对外提供 TeamPayQrModal 团队版支付二维码弹窗（SOURCE: uC 精简版）
 * [POS]: TeamSubscribeModal 下单后的扫码支付层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button, Modal, Spin } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { ModalCloseButton } from '@/components/workbench/ModalCloseButton';

export type TeamPaymentMethod = 'wechat' | 'alipay';

const PAYMENT_TABS: Array<{ key: TeamPaymentMethod; label: string }> = [
  { key: 'wechat', label: '微信' },
  { key: 'alipay', label: '支付宝' },
];

function formatPrice(n: number) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

interface TeamPayQrModalProps {
  open: boolean;
  title: string;
  mode: 'place' | 'renew';
  billingCycle: 'monthly' | 'annual';
  unitPrice: number;
  seats: number;
  amount: number;
  qrCodeUrl: string;
  paymentMethod: TeamPaymentMethod;
  loading?: boolean;
  error?: boolean;
  onClose: () => void;
  onPaymentMethodChange: (method: TeamPaymentMethod) => void;
  onRetry: () => void;
}

export function TeamPayQrModal({
  open,
  title,
  mode,
  billingCycle,
  unitPrice,
  seats,
  amount,
  qrCodeUrl,
  paymentMethod,
  loading = false,
  error = false,
  onClose,
  onPaymentMethodChange,
  onRetry,
}: TeamPayQrModalProps) {
  const unitSuffix = billingCycle === 'annual' ? '年' : '月';
  const note =
    mode === 'renew'
      ? '续费权益将在当前团队套餐到期后按所选周期接续生效。'
      : '团队积分将在支付成功后发放到团队池，可由管理员分配给成员。';

  const renderQr = () => {
    if (loading) {
      return (
        <div className="flex flex-col items-center gap-3 py-8 text-[var(--theme-text-color-2)]">
          <Spin />
          <span className="text-sm">支付二维码生成中...</span>
        </div>
      );
    }
    if (error) {
      return (
        <div className="flex flex-col items-center gap-3 py-8">
          <p className="text-sm text-[var(--theme-red)]">支付二维码生成失败，请稍后重试</p>
          <Button type="text" icon={<ReloadOutlined />} onClick={onRetry}>
            重新生成二维码
          </Button>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center gap-3">
        <img src={qrCodeUrl} alt="支付二维码" className="w-[190px] h-[190px] rounded-lg border border-[var(--theme-border-base)]" />
        <p className="text-xs text-[var(--theme-text-color-3)]">演示模式约 3 秒后自动支付成功</p>
      </div>
    );
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      width={450}
      destroyOnHidden
      closeIcon={null}
      mask={{ closable: false }}
      className="pay-qr-modal"
      classNames={{ container: 'pay-qr-modal-container rounded-3xl p-0' }}
    >
      <ModalCloseButton onClick={onClose} />
      <div className="px-6 pb-6 pt-2">
        <h2 className="text-lg font-medium text-center mb-4">{title}</h2>

        <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4 text-sm space-y-2 mb-4">
          <div className="flex justify-between">
            <span className="text-[var(--theme-text-color-2)]">订单状态</span>
            <strong>待支付</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--theme-text-color-2)]">
              {billingCycle === 'annual' ? '年付席位单价' : '月付席位单价'}
            </span>
            <strong>
              ￥{formatPrice(unitPrice)}/{unitSuffix}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--theme-text-color-2)]">购买席位</span>
            <strong>
              {seats} 席位
            </strong>
          </div>
          <div className="flex justify-between text-base pt-1 border-t border-[var(--theme-border-base)]">
            <span>应付金额</span>
            <strong className="text-[var(--theme-green)]">￥{formatPrice(amount)}</strong>
          </div>
        </div>

        <div className="flex justify-center gap-2 mb-4">
          {PAYMENT_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              disabled={loading}
              className={`h-8 px-4 rounded-full text-sm border ${
                paymentMethod === tab.key
                  ? 'border-[var(--theme-green)] bg-[var(--theme-light-green)]/15 text-[var(--theme-green)]'
                  : 'border-transparent bg-[var(--theme-bg-gray)] text-[var(--theme-text-color-2)]'
              }`}
              onClick={() => onPaymentMethodChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {renderQr()}
        <p className="text-xs text-[var(--theme-text-color-3)] text-center mt-4">{note}</p>
      </div>
    </Modal>
  );
}
