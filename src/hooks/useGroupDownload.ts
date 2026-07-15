/**
 * [INPUT]: 依赖 downloadMediaUrl、React Flow selection、antd message
 * [OUTPUT]: 对外提供 useGroupDownload（分组子节点批量下载）
 * [POS]: 对齐原站 Kne.handleDownloadGroup — 组内 image/video URL 逐条下载
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useState } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { downloadMediaUrl } from '@/utils/downloadMedia';

interface UseGroupDownloadOptions {
  nodes: Node<CanvasNodeData>[];
  selectedNodeIds: string[];
}

function resolveMediaUrl(node: Node<CanvasNodeData>): string | null {
  const apiData = node.data.apiElement?.data as
    | { images?: Array<{ url?: string }>; videos?: Array<{ url?: string }> }
    | undefined;
  const url =
    node.data.imageUrl ??
    node.data.videoUrl ??
    apiData?.images?.[0]?.url ??
    apiData?.videos?.[0]?.url;
  return typeof url === 'string' && url.trim() ? url : null;
}

export function useGroupDownload({ nodes, selectedNodeIds }: UseGroupDownloadOptions) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);

  const downloadGroup = useCallback(async () => {
    if (selectedNodeIds.length !== 1) return;
    const group = nodes.find((n) => n.id === selectedNodeIds[0] && n.type === 'groupNode');
    if (!group) return;

    const children = nodes.filter((n) => n.parentId === group.id);
    setBusy(true);
    let count = 0;
    try {
      for (const child of children) {
        const url = resolveMediaUrl(child);
        if (!url) continue;
        const label = (child.data.label ?? '').trim();
        const ok = await downloadMediaUrl(url, label ? { fileName: label } : undefined);
        if (ok) count += 1;
      }
      if (count === 0) {
        message.warning('无可下载内容');
        return;
      }
      message.success(`已开始下载 ${count} 个文件`);
    } finally {
      setBusy(false);
    }
  }, [message, nodes, selectedNodeIds]);

  return { downloadGroup, downloadBusy: busy };
}
