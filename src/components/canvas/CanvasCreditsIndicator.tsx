/**
 * [INPUT]: 依赖 useUserStore、CreditsPopover
 * [OUTPUT]: 对外提供 CanvasCreditsIndicator 画布顶栏紧凑积分展示
 * [POS]: canvas-header 积分区，对应原站 Rie 紧凑指示器
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CreditFilledIcon } from '@/components/shared/CreditIcons';
import { CreditsPopover } from '@/components/workbench/CreditsPopover';
import { useUserStore } from '@/store/userStore';

export function CanvasCreditsIndicator() {
  const user = useUserStore((s) => s.user);
  const score = user?.score ?? 0;

  return (
    <CreditsPopover>
      <div className="points-indicator">
        <CreditFilledIcon className="flex text-base text-[var(--theme-light-green)]" />
        <span className="text-[var(--theme-text-base)] tabular-nums font-medium">{score}</span>
      </div>
    </CreditsPopover>
  );
}
