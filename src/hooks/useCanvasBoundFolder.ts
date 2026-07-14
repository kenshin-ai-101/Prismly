/**
 * [INPUT]: 依赖 canvasApi.getBoundFolder
 * [OUTPUT]: 对外提供 useCanvasBoundFolder（canvasFolderId + loading）
 * [POS]: 画布页绑定素材文件夹，对齐原站 Bs.getBoundFolder → canvasFolderId 注入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { canvasApi } from '@/services/canvasApi';

export function useCanvasBoundFolder(canvasId: string | undefined) {
  const [canvasFolderId, setCanvasFolderId] = useState<string>();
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
        const id = folder?.id != null ? String(folder.id) : undefined;
        setCanvasFolderId(id);
      })
      .catch(() => {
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
