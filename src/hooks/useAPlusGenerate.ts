/**
 * [INPUT]: 依赖 canvasElementsApi、taskApi、elementsToFlow、aplusPayload、canvasViewport、antd message
 * [OUTPUT]: 对外提供 useAPlusGenerate（一键生成：set-generate → 灌节点 → 登记 knownIds → 立即返回 → 逐图后台轮询）
 * [POS]: 对齐原站 Ef.generateAPlus + tp：落点后 startPolling 不阻塞弹窗关闭；失败态走 zq 文案；knownIds 对齐 import 模板路径
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Edge, Node, ReactFlowInstance } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { APlusFormState } from '@/types/aplus';
import { canvasElementsApi } from '@/services/canvasElementsApi';
import { taskApi } from '@/services/taskApi';
import { buildAPlusSetGenerateBody } from '@/utils/aplusPayload';
import { elementsToFlow, type TemplateApiElement } from '@/utils/templateFlow';
import { focusImportedTemplateViewport } from '@/utils/canvasViewport';
import {
  ELEMENT_STATUS_FAILED,
  ELEMENT_STATUS_PROCESSING,
  ELEMENT_STATUS_SUCCESS,
  TaskStatus,
} from '@/types/task';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import { useCanvasStore } from '@/store/canvasStore';

/** SOURCE: zq 默认可重试文案 */
const APLUS_FAIL_MESSAGE = 'AI 算力通道短暂波动，请尝试重新生成';

interface UseAPlusGenerateOptions {
  canvasId: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  setEdges?: Dispatch<SetStateAction<Edge[]>>;
  sync?: CanvasSyncBridge;
  /** 可选：落点后 fitView 到新建套图分组（对齐 tp.centerNode） */
  getFlowInstance?: () => ReactFlowInstance<Node<CanvasNodeData>, Edge> | null;
}

function collectTaskBindings(elements: TemplateApiElement[]) {
  const bindings: Array<{ elementId: string; taskId: string }> = [];
  for (const el of elements) {
    if (el.type !== 'image') continue;
    for (const t of el.tasks ?? []) {
      if (t?.id) bindings.push({ elementId: el.id, taskId: String(t.id) });
    }
  }
  return bindings;
}

function patchNodeFromTask(
  n: Node<CanvasNodeData>,
  live: Awaited<ReturnType<typeof taskApi.pollUntilSettled>>[number],
  failMessage: string,
): Node<CanvasNodeData> {
  const ok = live.status === TaskStatus.Success;
  const failed = live.status === TaskStatus.Failed;
  const url = ok ? live.result?.url ?? n.data.imageUrl : undefined;
  const apiEl = n.data.apiElement as TemplateApiElement | undefined;
  const prevTask = apiEl?.tasks?.find((t) => String(t.id) === live.id);
  const promptFromTask =
    typeof prevTask?.params?.prompt === 'string' ? prevTask.params.prompt : undefined;
  const errMsg =
    (live.error || live.result?.error || '').toString().trim() || failMessage;

  const nextApiTasks = (apiEl?.tasks ?? []).map((t) =>
    String(t.id) === live.id
      ? {
          ...t,
          status: live.status,
          ...(failed ? { error: errMsg } : {}),
        }
      : t,
  );

  return {
    ...n,
    data: {
      ...n.data,
      isGenerating: false,
      status: ok
        ? ELEMENT_STATUS_SUCCESS
        : failed
          ? ELEMENT_STATUS_FAILED
          : n.data.status,
      imageUrl: url,
      ...(failed ? { error: errMsg } : { error: undefined }),
      ...(promptFromTask && promptFromTask !== 'preparing'
        ? { prompt: promptFromTask }
        : {}),
      tasks: [{ id: live.id, type: live.type ?? 220, status: live.status }],
      ...(apiEl
        ? {
            apiElement: {
              ...apiEl,
              status: ok
                ? ELEMENT_STATUS_SUCCESS
                : failed
                  ? ELEMENT_STATUS_FAILED
                  : apiEl.status,
              tasks: nextApiTasks,
            },
          }
        : {}),
    },
  };
}

export function useAPlusGenerate({
  canvasId,
  setNodes,
  setEdges,
  sync,
  getFlowInstance,
}: UseAPlusGenerateOptions) {
  const { message } = App.useApp();

  return useCallback(
    async (form: APlusFormState): Promise<boolean> => {
      try {
        const body = buildAPlusSetGenerateBody(canvasId, form);
        if (!body.productImages.length) {
          message.warning('请先上传至少一张产品图');
          return false;
        }
        if (body.productImages.some((u) => String(u).startsWith('blob:'))) {
          message.error('产品图仍是本地预览地址，请重新上传后再生成');
          return false;
        }
        if (!body.schemes.length) {
          message.warning('请先完成套图方案配置');
          return false;
        }

        const data = await canvasElementsApi.generateAPlus(
          body as unknown as Record<string, unknown>,
        );
        const elements = (data?.elements ?? []) as TemplateApiElement[];
        if (!elements.length) {
          throw new Error('套图生成未返回 elements');
        }

        const flow = elementsToFlow(elements, { interactive: true });
        const withGenerating = flow.nodes.map((n) => {
          if (n.type !== 'imageNode') return n;
          const apiTasks = (n.data.apiElement as TemplateApiElement | undefined)?.tasks ?? [];
          return {
            ...n,
            data: {
              ...n.data,
              isGenerating: true,
              status: ELEMENT_STATUS_PROCESSING,
              // 保留 params（含 images/model/metadata），供重试 amazon-plus 复用
              tasks: apiTasks.map((t) => ({
                id: t.id,
                type: t.type,
                status: (t.status ?? TaskStatus.Preparing) as typeof TaskStatus.Preparing,
                ...(t.params ? { params: t.params } : {}),
              })),
            },
          };
        });

        // set-generate 已写库；登记 knownIds，避免后续 debounce 误 create / 删除漏发 delete
        const prevNodes = useCanvasStore.getState().nodes;
        const prevEdges = useCanvasStore.getState().edges;
        const nextNodes = [...prevNodes, ...withGenerating];
        const nextEdges = flow.edges.length ? [...prevEdges, ...flow.edges] : prevEdges;

        sync?.cancelPendingFlush?.();
        setNodes(nextNodes);
        if (setEdges && flow.edges.length) {
          setEdges(nextEdges);
        }
        sync?.replaceKnownIds?.(
          new Set(nextNodes.map((n) => n.id)),
          new Set(nextEdges.map((e) => e.id)),
        );
        sync?.replaceSyncedSnapshot?.(nextNodes, nextEdges);
        // nodes + edges 双写 → 两次 scheduleFlush
        sync?.skipNextFlush?.(2);

        const instance = getFlowInstance?.();
        if (instance) {
          // 等一帧让 React Flow 量好节点再 focus
          requestAnimationFrame(() => {
            focusImportedTemplateViewport(instance, withGenerating);
          });
        }

        const bindings = collectTaskBindings(elements);
        if (!bindings.length) {
          message.success('套图节点已创建');
          return true;
        }

        message.success('套图生成已启动');

        // SOURCE: tp — 落点后 startPolling，不 await 全套完成（弹窗可立即关闭）
        void Promise.allSettled(
          bindings.map(async ({ elementId, taskId }) => {
            try {
              const polled = await taskApi.pollUntilSettled([taskId], undefined, undefined, {
                intervalMs: 2500,
                maxPolls: 120,
              });
              const live = polled[0];
              if (!live) return;
              setNodes((prev) =>
                prev.map((n) => (n.id === elementId ? patchNodeFromTask(n, live, APLUS_FAIL_MESSAGE) : n)),
              );
            } catch (err) {
              const errMsg =
                err instanceof Error && err.message.trim()
                  ? err.message.trim()
                  : APLUS_FAIL_MESSAGE;
              setNodes((prev) =>
                prev.map((n) =>
                  n.id === elementId
                    ? {
                        ...n,
                        data: {
                          ...n.data,
                          isGenerating: false,
                          status: ELEMENT_STATUS_FAILED,
                          error: errMsg,
                        },
                      }
                    : n,
                ),
              );
            }
          }),
        );

        return true;
      } catch (err) {
        message.error(err instanceof Error ? err.message : '套图生成失败');
        return false;
      }
    },
    [canvasId, getFlowInstance, message, setEdges, setNodes, sync],
  );
}
