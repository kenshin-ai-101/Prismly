/**
 * [INPUT]: 依赖 sessionsApi、elementsToFlow、taskApi、canvasPersistApi、agentRetry
 * [OUTPUT]: 对外提供 useAgentGenerate（tool_calls 执行 + record 重生成）
 * [POS]: Agent gen_image/gen_video 桥接；落点后写 tasks 供节点/Dhe 文案；poll 完刷新 records
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { AgentToolCall, CanvasNodeData, ChatMessage } from '@/types';
import { TaskStatus } from '@/types/task';
import { sessionsApi, type ImGenerateItem, type ImGenerateResult } from '@/services/sessionsApi';
import { taskApi } from '@/services/taskApi';
import { elementsToFlow, type TemplateApiElement } from '@/utils/templateFlow';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import {
  getRegenerateKind,
  getRegenerateRecordId,
} from '@/utils/agentRetry';

interface UseAgentGenerateOptions {
  canvasId: string;
  sessionId: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
  onRecordsAppended?: () => void | Promise<void>;
  getSessionId?: () => Promise<string>;
}

function parseToolItems(toolCalls: AgentToolCall[], kind: 'gen_image' | 'gen_video'): ImGenerateItem[] {
  return toolCalls
    .filter((tc) => tc.function.name === kind && tc.function.arguments.trim())
    .map((tc) => {
      try {
        const args = JSON.parse(tc.function.arguments) as ImGenerateItem;
        return { ...args, callId: tc.id };
      } catch {
        return { prompt: tc.function.arguments, callId: tc.id };
      }
    })
    .filter((item) => String(item.prompt ?? '').trim());
}

export function useAgentGenerate({
  canvasId,
  sessionId,
  setNodes,
  sync,
  onRecordsAppended,
  getSessionId,
}: UseAgentGenerateOptions) {
  const { message } = App.useApp();

  const applyGeneratedElements = useCallback(
    async (elements: TemplateApiElement[]) => {
      const { nodes } = elementsToFlow(elements, { interactive: true });
      if (!nodes.length) return;

      setNodes((prev) => [...prev, ...nodes]);
      for (const node of nodes) {
        sync?.registerElementId(node.id);
      }

      await canvasPersistApi.batchUpdate({
        canvasId,
        elements: {
          create: elements.map((el) => ({ ...el, canvasId })),
        },
      });
    },
    [canvasId, setNodes, sync],
  );

  const pollAndPatchNodes = useCallback(
    async (taskIds: string[], elementIds: string[]) => {
      if (!taskIds.length) return;
      const settled = await taskApi.pollUntilSettled(taskIds);
      const successByElement = new Map<string, string>();

      for (const task of settled) {
        if (task.status !== TaskStatus.Success || !task.elementId) continue;
        const url = task.result?.url;
        if (url) successByElement.set(task.elementId, url);
      }

      if (!successByElement.size) return;

      setNodes((prev) =>
        prev.map((n) => {
          const url = successByElement.get(n.id);
          if (!url) return n;
          if (n.type === 'videoNode') {
            return { ...n, data: { ...n.data, videoUrl: url, isGenerating: false, status: 3 } };
          }
          return { ...n, data: { ...n.data, imageUrl: url, isGenerating: false, status: 3 } };
        }),
      );

      if (successByElement.size) {
        await canvasPersistApi.batchUpdate({
          canvasId,
          elements: {
            update: elementIds
              .map((id) => {
                const url = successByElement.get(id);
                if (!url) return null;
                const isVideo = settled.some((t) => t.elementId === id && t.type === 101);
                return {
                  id,
                  canvasId,
                  type: (isVideo ? 'video' : 'image') as TemplateApiElement['type'],
                  status: 3,
                  data: isVideo ? { videos: [{ url }] } : { images: [{ url }] },
                } satisfies TemplateApiElement;
              })
              .filter(Boolean) as TemplateApiElement[],
          },
        });
      }

      // 任务结束后刷新 records，收起 Agent 气泡 Dhe 轮换
      await onRecordsAppended?.();
    },
    [canvasId, onRecordsAppended, setNodes],
  );

  const executeToolCalls = useCallback(
    async (msg: ChatMessage) => {
      if (!msg.toolCalls?.length) return false;
      const imageItems = parseToolItems(msg.toolCalls, 'gen_image');
      const videoItems = parseToolItems(msg.toolCalls, 'gen_video');
      if (!imageItems.length && !videoItems.length) {
        message.warning('暂无可执行的生成工具');
        return false;
      }

      try {
        let allTaskIds: string[] = [];
        let allElementIds: string[] = [];

        const taskRefsByElement = new Map<string, NonNullable<ImGenerateResult['tasks']>>();

        if (imageItems.length) {
          const res = await sessionsApi.generateIMImage({
            sessionId,
            canvasId,
            toolCallRecordId: msg.assistantRecordId ?? msg.id,
            items: imageItems,
          });
          await applyGeneratedElements(res.elements);
          allTaskIds = [...allTaskIds, ...res.taskIds];
          allElementIds = [...allElementIds, ...res.elements.map((e) => e.id)];
          res.elements.forEach((el, i) => {
            const t = res.tasks?.[i];
            if (!t) return;
            const list = taskRefsByElement.get(el.id) ?? [];
            list.push({ ...t, elementId: el.id });
            taskRefsByElement.set(el.id, list);
          });
        }

        if (videoItems.length) {
          const res = await sessionsApi.generateIMVideo({
            sessionId,
            canvasId,
            toolCallRecordId: msg.assistantRecordId ?? msg.id,
            items: videoItems,
          });
          await applyGeneratedElements(res.elements);
          allTaskIds = [...allTaskIds, ...res.taskIds];
          allElementIds = [...allElementIds, ...res.elements.map((e) => e.id)];
          res.elements.forEach((el, i) => {
            const t = res.tasks?.[i];
            if (!t) return;
            const list = taskRefsByElement.get(el.id) ?? [];
            list.push({ ...t, elementId: el.id });
            taskRefsByElement.set(el.id, list);
          });
        }

        setNodes((prev) =>
          prev.map((n) => {
            if (!allElementIds.includes(n.id)) return n;
            const tasks = taskRefsByElement.get(n.id);
            return {
              ...n,
              data: {
                ...n.data,
                isGenerating: true,
                status: 2,
                ...(tasks?.length ? { tasks } : {}),
              },
            };
          }),
        );

        void pollAndPatchNodes(allTaskIds, allElementIds);
        await onRecordsAppended?.();
        message.success('已提交生成任务，节点已添加到画布');
        return true;
      } catch (err) {
        message.error(err instanceof Error ? err.message : '生成失败');
        return false;
      }
    },
    [
      applyGeneratedElements,
      canvasId,
      message,
      onRecordsAppended,
      pollAndPatchNodes,
      sessionId,
      setNodes,
    ],
  );

  const regenerateFromRecord = useCallback(
    async (msg: ChatMessage) => {
      const sid = sessionId || (await getSessionId?.());
      if (!sid) {
        message.warning('请先选择或创建会话');
        return false;
      }

      const recordId = getRegenerateRecordId(msg);
      const kind = getRegenerateKind(msg);

      try {
        const res =
          kind === 'video'
            ? await sessionsApi.regenerateIMVideo({
                recordId,
                sessionId: sid,
                canvasId,
                toolCallRecordId: msg.assistantRecordId,
              })
            : await sessionsApi.regenerateIMImage({
                recordId,
                sessionId: sid,
                canvasId,
                toolCallRecordId: msg.assistantRecordId,
              });

        await applyGeneratedElements(res.elements);
        const elementIds = res.elements.map((e) => e.id);

        setNodes((prev) =>
          prev.map((n) =>
            elementIds.includes(n.id)
              ? { ...n, data: { ...n.data, isGenerating: true, status: 2 } }
              : n,
          ),
        );

        void pollAndPatchNodes(res.taskIds, elementIds);
        await onRecordsAppended?.();
        message.success('已重新提交生成任务');
        return true;
      } catch (err) {
        message.error(err instanceof Error ? err.message : '重新生成失败');
        return false;
      }
    },
    [
      applyGeneratedElements,
      canvasId,
      getSessionId,
      message,
      onRecordsAppended,
      pollAndPatchNodes,
      sessionId,
      setNodes,
    ],
  );

  return { executeToolCalls, regenerateFromRecord };
}
