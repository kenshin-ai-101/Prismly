/**
 * [INPUT]: 依赖 PricingPlans、useUserStore、antd Modal
 * [OUTPUT]: 对外提供 SubscribeModal 订阅弹窗（SOURCE: dme 组件）
 * [POS]: workbench 全局定价弹窗，由促销条/积分区/用户菜单触发
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Modal } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { useUserStore } from '@/store/userStore';
import { PricingPlans } from '@/components/workbench/PricingPlans';

export function SubscribeModal() {
  const open = useUserStore((s) => s.subscribeOpen);
  const close = useUserStore((s) => s.closeSubscribe);

  return (
    <Modal
      open={open}
      onCancel={close}
      footer={null}
      centered
      destroyOnHidden
      width="min(1350px, calc(100vw - 32px))"
      className="subscribe-modal"
      styles={{ container: { borderRadius: 24, padding: '16px 32px', background: 'var(--theme-bg-ui)' } }}
      title={<span className="text-2xl sm:text-[40px] font-bold">选择你的增长计划</span>}
      closeIcon={<CloseOutlined />}
    >
      <div className="min-h-90 sm:min-h-120">
        <PricingPlans showTitle={false} onSubscribeSuccess={close} />
      </div>
    </Modal>
  );
}
