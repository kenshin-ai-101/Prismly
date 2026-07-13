/**
 * [INPUT]: 依赖 teamApi
 * [OUTPUT]: 对外提供 useTeamOrderPolling（支付轮询，SOURCE: SO）
 * [POS]: 团队版下单后轮询 /team/subscribe/order/:id/status，mock 约 3s 自动成功
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef } from 'react';
import { teamApi } from '@/services/teamApi';

const POLL_INTERVAL_MS = 2000;

interface UseTeamOrderPollingOptions {
  onPaid?: () => void;
  onTerminal?: () => void;
}

export function useTeamOrderPolling({ onPaid, onTerminal }: UseTeamOrderPollingOptions = {}) {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callbacksRef = useRef({ onPaid, onTerminal });

  useEffect(() => {
    callbacksRef.current = { onPaid, onTerminal };
  }, [onPaid, onTerminal]);

  const stopPolling = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startPolling = useCallback(
    (orderId: string) => {
      stopPolling();
      timerRef.current = setInterval(async () => {
        try {
          const data = await teamApi.getOrderStatus(orderId);
          if (data.status === 0) return;
          stopPolling();
          if (data.status === 1) callbacksRef.current.onPaid?.();
          else callbacksRef.current.onTerminal?.();
        } catch {
          // 网络抖动时继续轮询
        }
      }, POLL_INTERVAL_MS);
    },
    [stopPolling],
  );

  useEffect(() => stopPolling, [stopPolling]);

  return { startPolling, stopPolling };
}
