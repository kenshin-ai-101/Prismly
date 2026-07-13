/**
 * [INPUT]: 依赖 antd Modal/Button、CreditFilledIcon
 * [OUTPUT]: 对外提供 CreditInsufficientModal 积分不足切换弹窗（SOURCE: cse/lse）
 * [POS]: 画布创作扣费失败时提示切换个人/团队额度来源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button, Modal } from 'antd';
import { CreditFilledIcon } from '@/components/shared/CreditIcons';

export type CreditInsufficientCode = 500031 | 500032;

export const CREDIT_SWITCH_CONFIG: Record<
  CreditInsufficientCode,
  {
    currentSource: string;
    alternateSource: string;
    targetPreference: 1 | 2;
    hint: string;
  }
> = {
  500031: {
    currentSource: '仅消耗个人额度',
    alternateSource: '仅团队分配额度',
    targetPreference: 2,
    hint: '系统检测到您的团队仍有余量，是否立即切换抵扣来源？',
  },
  500032: {
    currentSource: '仅团队分配额度',
    alternateSource: '仅消耗个人额度',
    targetPreference: 1,
    hint: '系统检测到您的个人额度仍有余量，是否立即切换抵扣来源？',
  },
};

interface CreditInsufficientModalProps {
  code: CreditInsufficientCode | null;
  switching: boolean;
  onClose: () => void;
  onSwitch: (targetPreference: 1 | 2, alternateSource: string) => void;
}

export function CreditInsufficientModal({
  code,
  switching,
  onClose,
  onSwitch,
}: CreditInsufficientModalProps) {
  const config = code ? CREDIT_SWITCH_CONFIG[code] : null;

  return (
    <Modal
      open={!!config}
      centered
      width="min(345px, calc(100vw - 12px))"
      footer={null}
      closable={false}
      mask={{ closable: !switching }}
      onCancel={onClose}
      classNames={{
        container:
          'overflow-hidden rounded-3xl p-0 shadow-[0_12px_30px_rgba(15,23,42,0.28)] max-md:rounded-2xl',
      }}
    >
      {config && (
        <div
          className="flex flex-col items-center bg-white px-5 py-3.5 text-[var(--theme-text-base)] max-md:px-3 max-md:pt-3 max-md:pb-[15px]"
          aria-label="积分不足"
        >
          <div aria-label="图标和标题" className="flex flex-col items-center gap-2.5">
            <div
              className="flex size-[52px] items-center justify-center rounded-full bg-[var(--theme-orange)]/10 text-[var(--theme-orange)]"
              aria-hidden
            >
              <CreditFilledIcon className="text-[22px]" />
            </div>
            <h2 className="text-xl leading-tight font-semibold m-0 max-md:text-base">积分不足</h2>
          </div>

          <div
            aria-label="提示信息"
            className="my-5 text-center text-sm leading-relaxed text-[var(--theme-text-color-2)] max-md:my-2 max-md:text-xs"
          >
            您当前选择的抵扣来源为
            <strong className="block font-semibold text-[var(--theme-text-base)]">
              「{config.currentSource}」
            </strong>
            该来源可用积分已耗尽。
          </div>

          <div
            aria-label="发现其他可用额度"
            className="w-full flex flex-col rounded-md text-[var(--theme-orange)] bg-[var(--theme-orange)]/10 p-2.5"
          >
            <div>
              <div className="text-sm leading-tight font-medium max-md:text-xs">发现其他可用额度</div>
              <p className="text-sm leading-relaxed m-0 mt-1 max-md:text-xs">{config.hint}</p>
            </div>
            <Button
              type="text"
              className="mx-3 mt-5 flex h-8 rounded-md border-0 !bg-[var(--theme-orange)] !text-white text-sm max-md:rounded-lg max-md:text-xs"
              onClick={() => onSwitch(config.targetPreference, config.alternateSource)}
              disabled={switching}
            >
              {switching ? '切换中...' : `一键切换为 ${config.alternateSource}`}
            </Button>
          </div>

          <Button
            type="text"
            className="mt-5 h-auto text-xs text-[var(--theme-text-color-3)] bg-transparent"
            onClick={onClose}
            disabled={switching}
          >
            稍后再说
          </Button>
        </div>
      )}
    </Modal>
  );
}
