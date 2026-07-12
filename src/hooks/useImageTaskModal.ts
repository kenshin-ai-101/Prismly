/**
 * [INPUT]: 依赖 react useState/useCallback
 * [OUTPUT]: 对外提供 useImageTaskModal
 * [POS]: canvas 图片 Task Modal 状态机，对齐原站 nd/handleOpenTaskModal
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useState } from 'react';
import type { ModalImageToolKey, TaskModalState } from '@/types/canvasTools';

const CLOSED: TaskModalState = {
  open: false,
  nodeId: '',
  imageUrl: '',
  nodeLabel: '',
  tools: [],
  activeTool: 'productColor',
};

export function useImageTaskModal() {
  const [state, setState] = useState<TaskModalState>(CLOSED);

  const openTaskModal = useCallback(
    (nodeId: string, imageUrl: string, nodeLabel: string, activeTool: ModalImageToolKey) => {
      setState({
        open: true,
        nodeId,
        imageUrl,
        nodeLabel,
        tools: [
          'productColor',
          'backgroundReplace',
          'ecomMainImage',
          'modelFit',
          'marketingPoster',
          'hdUpscale',
        ],
        activeTool,
      });
    },
    [],
  );

  const closeTaskModal = useCallback(() => setState(CLOSED), []);

  const setActiveTool = useCallback((activeTool: ModalImageToolKey) => {
    setState((s) => ({ ...s, activeTool }));
  }, []);

  return { taskModal: state, openTaskModal, closeTaskModal, setActiveTool };
}
