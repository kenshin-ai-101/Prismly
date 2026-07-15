/**
 * [INPUT]: 依赖 canvasApi.getBoundFolder
 * [OUTPUT]: 对外提供 useCanvasBoundFolder（canvasFolderId + loading）
 * [POS]: hooks 层画布绑定文件夹，对齐原站 b1e 的 Me(Bs.getBoundFolder)
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { canvasApi } from '@/services/canvasApi';

export function useCanvasBoundFolder(canvasId: string | undefined) {
  const [canvasFolderId, setCanvasFolderId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!canvasId?.trim()) {
      setCanvasFolderId(undefined);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setCanvasFolderId(undefined);

    void canvasApi
      .getBoundFolder(canvasId)
      .then((folder) => {
        if (cancelled) return;
        setCanvasFolderId(folder.id ? String(folder.id) : undefined);
      })
      .catch((err) => {
        console.error('[useCanvasBoundFolder] 获取画布文件夹失败', err);
        if (!cancelled) setCanvasFolderId(undefined);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canvasId]);

  return { canvasFolderId, loading };
}
