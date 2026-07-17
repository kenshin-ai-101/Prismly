/**
 * [INPUT]: 依赖 antd App、mockCanvasElementsApi、useCreditCharge、toolCreditCost、runImageToolTask
 * [OUTPUT]: 对外提供 useCanvasCapabilities（节点 AI 工具 handler + 下载/裁剪状态）
 * [POS]: canvas 图片节点能力中枢（原站 One）；请求体对齐 Tre（images[] 含参考图）；积分先扣再提交
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useMemo, useState } from 'react';
import { App } from 'antd';
import { mockCanvasElementsApi } from '@/services/mockCanvasElementsApi';
import type {
  BackgroundReplacePayload,
  EcomMainPayload,
  HdUpscalePayload,
  ImageToolKey,
  ImageToolSubmitPayload,
  MarketingPosterPayload,
  ModalImageToolKey,
  ModelFitPayload,
  ProductColorPayload,
} from '@/types/canvasTools';
import type { CanvasNodeActionsValue } from '@/contexts/CanvasNodeActionsContext';
import { useCreditCharge } from '@/contexts/CreditChargeContext';
import { IMAGE_CROP_FEATURE_KEY } from '@/constants/canvasTools';
import { getDirectToolCost, getToolConsumeLabel, getToolSubmitCost } from '@/utils/toolCreditCost';
import { ElementTaskType } from '@/utils/elementTasks';
import type { RunImageToolTaskParams } from '@/hooks/useCanvasElementTasks';

interface UseCanvasCapabilitiesOptions {
  openTaskModal: (nodeId: string, imageUrl: string, nodeLabel: string, tool: ModalImageToolKey) => void;
  openImageCrop: (nodeId: string, imageUrl: string, nodeLabel: string) => void;
  swapImage: (nodeId: string) => void;
  runImageToolTask?: (params: RunImageToolTaskParams) => Promise<boolean>;
}

function toolLoadingKey(nodeId: string, tool: ImageToolKey) {
  return `${nodeId}:${tool}`;
}

export function useCanvasCapabilities({
  openTaskModal,
  openImageCrop,
  swapImage,
  runImageToolTask,
}: UseCanvasCapabilitiesOptions) {
  const { message } = App.useApp();
  const { chargeCredits } = useCreditCharge();
  const [loadingKeys, setLoadingKeys] = useState<Set<string>>(() => new Set());
  const [cropFeatureNew, setCropFeatureNew] = useState(
    () => localStorage.getItem(IMAGE_CROP_FEATURE_KEY) !== 'true',
  );

  const setLoading = useCallback((nodeId: string, tool: ImageToolKey, loading: boolean) => {
    const key = toolLoadingKey(nodeId, tool);
    setLoadingKeys((prev) => {
      const next = new Set(prev);
      if (loading) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const isToolLoading = useCallback(
    (nodeId: string, tool: ImageToolKey) => loadingKeys.has(toolLoadingKey(nodeId, tool)),
    [loadingKeys],
  );

  const downloadNode = useCallback((url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name || 'image';
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
    message.success('已开始下载');
  }, [message]);

  const runDirectTool = useCallback(
    async (nodeId: string, imageUrl: string, tool: 'matting' | 'optimize') => {
      const cost = getDirectToolCost(tool);
      const consumeType = tool === 'matting' ? '抠图' : 'AI 精修';
      const paid = await chargeCredits(cost, consumeType);
      if (!paid) return;

      setLoading(nodeId, tool, true);
      try {
        const taskType = tool === 'matting' ? ElementTaskType.Matting : ElementTaskType.Optimize;
        const submit =
          tool === 'matting'
            ? () => mockCanvasElementsApi.matting({ elementId: nodeId, images: [imageUrl] })
            : () => mockCanvasElementsApi.optimize({ elementId: nodeId, images: [imageUrl] });

        if (runImageToolTask) {
          await runImageToolTask({ nodeId, imageUrl, taskType, submit });
        } else {
          const res = await submit();
          if (res.taskIds.length) message.success('任务已提交');
        }
      } catch {
        message.error('处理失败，请稍后重试');
      } finally {
        setLoading(nodeId, tool, false);
      }
    },
    [chargeCredits, message, runImageToolTask, setLoading],
  );

  const submitTaskModal = useCallback(
    async (nodeId: string, imageUrl: string, payload: ImageToolSubmitPayload) => {
      const cost = getToolSubmitCost(payload);
      const paid = await chargeCredits(cost, getToolConsumeLabel(payload));
      if (!paid) return { success: false, taskIds: [] as string[] };

      // 请求体对齐原站 Tre/Xt：images[] 含产品图 + 可选参考图
      switch (payload.tool) {
        case 'productColor': {
          const d = payload.data as ProductColorPayload;
          return mockCanvasElementsApi.ecomRecolor({
            elementId: nodeId,
            images: [imageUrl],
            targetColor: d.mode === 'color' ? d.color : d.text,
            outputRatio: d.ratio || 'auto',
            mode: d.mode,
          });
        }
        case 'backgroundReplace': {
          const d = payload.data as BackgroundReplacePayload;
          const images =
            d.mode === 'image' && d.imageUrl ? [imageUrl, d.imageUrl] : [imageUrl];
          return mockCanvasElementsApi.ecomBgSwap({
            elementId: nodeId,
            images,
            mode: d.mode === 'image' ? '背景参考图' : '文本描述',
            backgroundValue: d.mode === 'text' ? d.text : undefined,
            outputRatio: d.ratio || '按照原图比例',
          });
        }
        case 'ecomMainImage': {
          const d = payload.data as EcomMainPayload;
          return mockCanvasElementsApi.ecomMain({
            elementId: nodeId,
            images: [imageUrl],
            platformName: d.platform,
          });
        }
        case 'modelFit': {
          const d = payload.data as ModelFitPayload;
          const images =
            d.mode === 'image' && d.imageUrl ? [imageUrl, d.imageUrl] : [imageUrl];
          return mockCanvasElementsApi.ecomModelFit({
            elementId: nodeId,
            images,
            mode: d.mode === 'image' ? '模特图' : '文本描述',
            modelDesc: d.mode === 'text' ? d.text : undefined,
            outputRatio: d.ratio || '按照原图比例',
          });
        }
        case 'marketingPoster': {
          const d = payload.data as MarketingPosterPayload;
          const images = d.refImageUrl ? [imageUrl, d.refImageUrl] : [imageUrl];
          return mockCanvasElementsApi.ecomMarketingPoster({
            elementId: nodeId,
            images,
            posterStyle: d.posterStyle,
            moodKeywords: d.moodKeywords,
            refImage: d.refImageUrl,
            outputRatio: d.ratio || '按照原图比例',
          });
        }
        case 'hdUpscale': {
          const d = payload.data as HdUpscalePayload;
          return mockCanvasElementsApi.superResolution({
            elementId: nodeId,
            images: [imageUrl],
            resolution: d.resolution,
          });
        }
        default:
          return { taskIds: [] };
      }
    },
    [chargeCredits],
  );

  const runModalToolTask = useCallback(
    async (nodeId: string, imageUrl: string, payload: ImageToolSubmitPayload) => {
      const submitRes = await submitTaskModal(nodeId, imageUrl, payload);
      if (!submitRes.taskIds.length) return false;

      const taskTypeByTool: Partial<Record<ImageToolSubmitPayload['tool'], number>> = {
        productColor: ElementTaskType.EcomRecolor,
        backgroundReplace: ElementTaskType.EcomBgSwap,
        ecomMainImage: ElementTaskType.EcomMain,
        modelFit: ElementTaskType.EcomModelFit,
        marketingPoster: ElementTaskType.EcomMarketingPoster,
        hdUpscale: ElementTaskType.SuperResolution,
      };
      const taskType = taskTypeByTool[payload.tool] ?? ElementTaskType.Matting;

      if (!runImageToolTask) {
        message.success('任务已提交');
        return true;
      }

      return runImageToolTask({
        nodeId,
        imageUrl,
        taskType,
        submit: async () => submitRes,
      });
    },
    [message, runImageToolTask, submitTaskModal],
  );

  const markCropFeatureViewed = useCallback(() => {
    localStorage.setItem(IMAGE_CROP_FEATURE_KEY, 'true');
    setCropFeatureNew(false);
  }, []);

  const actions: CanvasNodeActionsValue = useMemo(
    () => ({
      openTaskModal,
      openImageCrop,
      runDirectTool,
      downloadNode,
      swapImage,
      isToolLoading,
      isCropFeatureNew: cropFeatureNew,
      markCropFeatureViewed,
    }),
    [
      cropFeatureNew,
      downloadNode,
      isToolLoading,
      markCropFeatureViewed,
      openImageCrop,
      openTaskModal,
      runDirectTool,
      swapImage,
    ],
  );

  return { actions, submitTaskModal, runModalToolTask, isToolLoading, setLoading };
}
