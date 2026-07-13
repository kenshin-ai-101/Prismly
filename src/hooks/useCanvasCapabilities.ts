/**
 * [INPUT]: 依赖 antd App、mockCanvasElementsApi、CanvasUploadContext、useCreditCharge、toolCreditCost
 * [OUTPUT]: 对外提供 useCanvasCapabilities（节点 AI 工具 handler + 下载/裁剪状态）
 * [POS]: canvas 图片节点能力中枢，对齐原站 One hook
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

interface UseCanvasCapabilitiesOptions {
  openTaskModal: (nodeId: string, imageUrl: string, nodeLabel: string, tool: ModalImageToolKey) => void;
  openImageCrop: (nodeId: string, imageUrl: string, nodeLabel: string) => void;
  swapImage: (nodeId: string) => void;
}

function toolLoadingKey(nodeId: string, tool: ImageToolKey) {
  return `${nodeId}:${tool}`;
}

export function useCanvasCapabilities({
  openTaskModal,
  openImageCrop,
  swapImage,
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
        const api = tool === 'matting' ? mockCanvasElementsApi.matting : mockCanvasElementsApi.optimize;
        const res = await api({ elementId: nodeId, images: [imageUrl] });
        message.success(res.message);
      } catch {
        message.error('处理失败，请稍后重试');
      } finally {
        setLoading(nodeId, tool, false);
      }
    },
    [chargeCredits, message, setLoading],
  );

  const submitTaskModal = useCallback(
    async (nodeId: string, imageUrl: string, payload: ImageToolSubmitPayload) => {
      const cost = getToolSubmitCost(payload);
      const paid = await chargeCredits(cost, getToolConsumeLabel(payload));
      if (!paid) return { success: false, message: '积分不足' };

      const bodyBase = { elementId: nodeId, images: [imageUrl] };
      switch (payload.tool) {
        case 'productColor': {
          const d = payload.data as ProductColorPayload;
          return mockCanvasElementsApi.ecomRecolor({
            ...bodyBase,
            targetColor: d.mode === 'color' ? d.color : d.text,
            outputRatio: d.ratio,
            mode: d.mode,
          });
        }
        case 'backgroundReplace': {
          const d = payload.data as BackgroundReplacePayload;
          return mockCanvasElementsApi.ecomBgSwap({
            ...bodyBase,
            mode: d.mode === 'image' ? '背景参考图' : '文本描述',
            backgroundValue: d.mode === 'image' ? d.imageUrl : d.text,
            outputRatio: d.ratio,
          });
        }
        case 'ecomMainImage': {
          const d = payload.data as EcomMainPayload;
          return mockCanvasElementsApi.ecomMain({ ...bodyBase, platformName: d.platform });
        }
        case 'modelFit': {
          const d = payload.data as ModelFitPayload;
          return mockCanvasElementsApi.ecomModelFit({
            ...bodyBase,
            mode: d.mode === 'image' ? '模特图' : '文本描述',
            modelDesc: d.mode === 'image' ? d.imageUrl : d.text,
            outputRatio: d.ratio,
          });
        }
        case 'marketingPoster': {
          const d = payload.data as MarketingPosterPayload;
          return mockCanvasElementsApi.ecomMarketingPoster({
            ...bodyBase,
            posterStyle: d.posterStyle,
            moodKeywords: d.moodKeywords,
            refImage: d.refImageUrl,
            outputRatio: d.ratio || '按照原图比例',
          });
        }
        case 'hdUpscale': {
          const d = payload.data as HdUpscalePayload;
          return mockCanvasElementsApi.superResolution({ ...bodyBase, resolution: d.resolution });
        }
        default:
          return { success: false, message: '未知工具' };
      }
    },
    [chargeCredits],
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

  return { actions, submitTaskModal, isToolLoading, setLoading };
}
