/**
 * [INPUT]: 依赖 react useState/useEffect/useRef/useLayoutEffect；constants/generationLoadingCopy 的间隔常量
 * [OUTPUT]: 对外提供 useRotatingLoadingText（current/incoming/sliding）
 * [POS]: 对齐原站 The/mv/Ihe — 随机抽文案 + 2–5s 轮换 + 350ms 上滑相位
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState } from 'react';
import {
  TIP_ROTATE_MAX_MS,
  TIP_ROTATE_MIN_MS,
  TIP_SLIDE_MS,
} from '@/constants/generationLoadingCopy';

function pickRandomTip(list: readonly string[], avoid?: string): string {
  if (list.length <= 1) return list[0] ?? '';
  let next = list[Math.floor(Math.random() * list.length)] ?? '';
  while (next === avoid) {
    next = list[Math.floor(Math.random() * list.length)] ?? '';
  }
  return next;
}

function nextRotateDelayMs(): number {
  return (
    TIP_ROTATE_MIN_MS +
    Math.floor(Math.random() * (TIP_ROTATE_MAX_MS - TIP_ROTATE_MIN_MS + 1))
  );
}

/** SOURCE: bundle The — 返回 current / incoming / sliding */
export function useRotatingLoadingText(list: readonly string[]) {
  const [current, setCurrent] = useState(() => pickRandomTip(list));
  const [incoming, setIncoming] = useState<string | null>(null);
  const [sliding, setSliding] = useState(false);
  const currentRef = useRef(current);
  currentRef.current = current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;

    const schedule = () => {
      timerRef.current = setTimeout(() => {
        if (!alive) return;
        const next = pickRandomTip(list, currentRef.current);
        setIncoming(next);
        requestAnimationFrame(() => {
          if (!alive) return;
          requestAnimationFrame(() => {
            if (alive) setSliding(true);
          });
        });
        setTimeout(() => {
          if (!alive) return;
          setCurrent(next);
          setIncoming(null);
          setSliding(false);
          schedule();
        }, TIP_SLIDE_MS + 100);
      }, nextRotateDelayMs());
    };

    schedule();
    return () => {
      alive = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // 文案池是模块常量，挂载一次即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { current, incoming, sliding };
}
