/**
 * [INPUT]: 依赖 downloadMediaUrl、React Flow selection、antd message
 * [OUTPUT]: 对外提供 useGroupDownload（分组/多选节点批量下载）
 * [POS]: 对齐原站 Kne.handleDownloadGroup — 单选 group 下子节点；否则逐个选中节点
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

async function tryDownloadNode(node: Node<CanvasNodeData>): Promise<boolean> {
  const url = resolveMediaUrl(node);
  if (!url) return false;
  const label = (node.data.label ?? '').trim();
  return downloadMediaUrl(url, label ? { fileName: label } : undefined);
}

export function useGroupDownload({ nodes, selectedNodeIds }: UseGroupDownloadOptions) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);

  const downloadGroup = useCallback(async () => {
    if (selectedNodeIds.length === 0) return;

    setBusy(true);
    let count = 0;
    try {
      if (selectedNodeIds.length === 1) {
        const group = nodes.find(
          (n) => n.id === selectedNodeIds[0] && n.type === 'groupNode',
        );
        if (group) {
          for (const child of nodes.filter((n) => n.parentId === group.id)) {
            if (await tryDownloadNode(child)) count += 1;
          }
          if (count === 0) {
            message.warning('无可下载内容');
            return;
          }
          message.success(`已开始下载 ${count} 个文件`);
          return;
        }
      }

      for (const id of selectedNodeIds) {
        const node = nodes.find((n) => n.id === id);
        if (node && (await tryDownloadNode(node))) count += 1;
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
