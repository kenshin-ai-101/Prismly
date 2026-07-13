/**
 * [INPUT]: 依赖 teamApi、CreditInsufficientModal、useUserStore、ApiError
 * [OUTPUT]: 对外提供 CreditChargeProvider、useCreditCharge
 * [POS]: 画布创作扣费中枢，失败时弹出 cse 切换偏好并重试；团队过期(30033)引导续费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { App } from 'antd';
import {
  CreditInsufficientModal,
  type CreditInsufficientCode,
} from '@/components/canvas/CreditInsufficientModal';
import { ApiError } from '@/services/httpClient';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';

interface PendingCharge {
  amount: number;
  consumeType: string;
}

interface CreditChargeContextValue {
  /** 扣费成功返回 true；用户取消或失败返回 false */
  chargeCredits: (amount: number, consumeType: string) => Promise<boolean>;
}

const CreditChargeContext = createContext<CreditChargeContextValue | null>(null);

export function CreditChargeProvider({ children }: { children: ReactNode }) {
  const { message } = App.useApp();
  const refreshUser = useUserStore((s) => s.refreshUser);
  const [code, setCode] = useState<CreditInsufficientCode | null>(null);
  const [switching, setSwitching] = useState(false);
  const pendingRef = useRef<PendingCharge | null>(null);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const finish = useCallback((ok: boolean) => {
    setCode(null);
    setSwitching(false);
    pendingRef.current = null;
    resolveRef.current?.(ok);
    resolveRef.current = null;
  }, []);

  const tryDeduct = useCallback(
    async (amount: number, consumeType: string) => {
      await teamApi.deductCredits(amount, consumeType);
      await refreshUser();
    },
    [refreshUser],
  );

  const chargeCredits = useCallback(
    async (amount: number, consumeType: string): Promise<boolean> => {
      const cost = Math.max(0, Math.floor(amount));
      if (cost <= 0) return true;

      try {
        await tryDeduct(cost, consumeType);
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.code === 500031) {
          const suggestTeam = (e.data as { suggestTeam?: boolean } | null)?.suggestTeam;
          if (!suggestTeam) {
            message.error(e.message);
            return false;
          }
          pendingRef.current = { amount: cost, consumeType };
          setCode(500031);
          return new Promise<boolean>((resolve) => {
            resolveRef.current = resolve;
          });
        }
        if (e instanceof ApiError && e.code === 500032) {
          pendingRef.current = { amount: cost, consumeType };
          setCode(500032);
          return new Promise<boolean>((resolve) => {
            resolveRef.current = resolve;
          });
        }
        if (e instanceof ApiError && e.code === 30033) {
          message.warning(e.message || '团队订阅已过期，请续费');
          useUserStore.getState().openTeamSubscribe();
          return false;
        }
        message.error(e instanceof Error ? e.message : '积分扣减失败');
        return false;
      }
    },
    [message, tryDeduct],
  );

  const handleClose = useCallback(() => {
    if (switching) return;
    finish(false);
  }, [finish, switching]);

  const handleSwitch = useCallback(
    async (targetPreference: 1 | 2) => {
      const pending = pendingRef.current;
      if (!pending) {
        finish(false);
        return;
      }
      setSwitching(true);
      try {
        await teamApi.updateCreditPreference(targetPreference);
        await refreshUser();
        await tryDeduct(pending.amount, pending.consumeType);
        message.success('已切换抵扣来源并完成扣费');
        finish(true);
      } catch (e) {
        message.error(e instanceof Error ? e.message : '切换后扣费仍失败');
        finish(false);
      }
    },
    [finish, message, refreshUser, tryDeduct],
  );

  return (
    <CreditChargeContext.Provider value={{ chargeCredits }}>
      {children}
      <CreditInsufficientModal
        code={code}
        switching={switching}
        onClose={handleClose}
        onSwitch={(pref) => void handleSwitch(pref)}
      />
    </CreditChargeContext.Provider>
  );
}

export function useCreditCharge() {
  const ctx = useContext(CreditChargeContext);
  if (!ctx) {
    throw new Error('useCreditCharge must be used within CreditChargeProvider');
  }
  return ctx;
}
