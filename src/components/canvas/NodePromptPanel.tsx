/**
 * [INPUT]: 依赖 modelApi、modelParams、modelPricing、PromptParamsPopover、useCreditCharge、CanvasGenerateContext
 * [OUTPUT]: 对外提供 NodePromptPanel（完整提示词生成面板）
 * [POS]: canvas 节点底部 prompt-textarea，对齐原站 Vq：placeholder「输入你的创意想法」+ canvas_model_* 默认模型
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Input, Select } from 'antd';
import { CreditFilledIcon } from '@/components/shared/CreditIcons';
import { IconPromptSubmit } from '@/components/canvas/CanvasToolbarIcons';
import { modelApi } from '@/services/modelApi';
import type { CanvasModelRecord, NodeGenerateSettings } from '@/types/canvasModels';
import { useCanvasGenerateContext } from '@/contexts/CanvasGenerateContext';
import {
  buildDefaultParams,
  filterModelsByMedia,
  formatParamSummary,
  pickDefaultModelName,
  rememberCanvasModel,
  type MediaKind,
} from '@/utils/modelParams';
import { calculateModelCost } from '@/utils/modelPricing';
import { PromptParamsPopover } from '@/components/canvas/PromptParamsPopover';
import { useCreditCharge } from '@/contexts/CreditChargeContext';

const { TextArea } = Input;

/** SOURCE: SZ placeholder 默认「输入你的创意想法」 */
const PROMPT_PLACEHOLDER = '输入你的创意想法';

interface NodePromptPanelProps {
  nodeId: string;
  mediaType: MediaKind;
  prompt: string;
  imageUrl?: string;
  videoUrl?: string;
  genSettings?: NodeGenerateSettings;
  onPromptChange: (prompt: string) => void;
  onSettingsChange: (settings: NodeGenerateSettings) => void;
}

export function NodePromptPanel({
  nodeId,
  mediaType,
  prompt,
  imageUrl,
  videoUrl,
  genSettings,
  onPromptChange,
  onSettingsChange,
}: NodePromptPanelProps) {
  const { message } = App.useApp();
  const { chargeCredits } = useCreditCharge();
  const { runGenerate } = useCanvasGenerateContext() ?? {};
  const [models, setModels] = useState<CanvasModelRecord[]>([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState(prompt);
  const [modelName, setModelName] = useState(genSettings?.model ?? '');
  const [params, setParams] = useState<Record<string, string | number>>(
    genSettings?.params ?? {},
  );
  const [count, setCount] = useState(genSettings?.count ?? 1);

  const mediaModels = useMemo(
    () => filterModelsByMedia(models, mediaType),
    [models, mediaType],
  );

  const selectedModel = useMemo(
    () => mediaModels.find((m) => m.modelName === modelName) ?? mediaModels[0] ?? null,
    [mediaModels, modelName],
  );

  useEffect(() => {
    setDraft(prompt);
  }, [prompt]);

  useEffect(() => {
    if (genSettings?.model) setModelName(genSettings.model);
    if (genSettings?.params && Object.keys(genSettings.params).length > 0) {
      setParams(genSettings.params);
    }
    if (genSettings?.count) setCount(genSettings.count);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 切换节点时恢复持久化参数
  }, [nodeId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await modelApi.listModels();
        if (!cancelled) setModels(list);
      } catch {
        if (!cancelled) message.error('模型列表加载失败');
      } finally {
        if (!cancelled) setLoadingModels(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [message]);

  useEffect(() => {
    if (!mediaModels.length) return;
    const next = pickDefaultModelName(mediaModels, mediaType, modelName || genSettings?.model);
    if (next && next !== modelName) setModelName(next);
    const model = mediaModels.find((m) => m.modelName === next) ?? mediaModels[0] ?? null;
    if (!genSettings?.params || Object.keys(genSettings.params).length === 0) {
      setParams(buildDefaultParams(model));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 模型列表就绪时落默认模型
  }, [mediaModels, mediaType]);

  const persistSettings = useCallback(
    (patch: Partial<NodeGenerateSettings>) => {
      const next: NodeGenerateSettings = {
        model: patch.model ?? modelName ?? selectedModel?.modelName,
        params: patch.params ?? params,
        count: patch.count ?? count,
      };
      onSettingsChange(next);
      if (next.model) rememberCanvasModel(mediaType, next.model);
    },
    [count, mediaType, modelName, onSettingsChange, params, selectedModel?.modelName],
  );

  const handleModelChange = (nextModel: string) => {
    setModelName(nextModel);
    const model = mediaModels.find((m) => m.modelName === nextModel) ?? null;
    const nextParams = buildDefaultParams(model);
    setParams(nextParams);
    persistSettings({ model: nextModel, params: nextParams });
  };

  const handleParamsChange = (next: Record<string, string | number>) => {
    setParams(next);
    persistSettings({ params: next });
  };

  const handleCountChange = (next: number) => {
    setCount(next);
    persistSettings({ count: next });
  };

  const handlePromptBlur = () => {
    if (draft !== prompt) onPromptChange(draft);
  };

  const cost = useMemo(
    () => calculateModelCost(selectedModel, params, count),
    [selectedModel, params, count],
  );

  const summary = useMemo(
    () => formatParamSummary(selectedModel, params, mediaType, count),
    [selectedModel, params, mediaType, count],
  );

  const modelOptions = useMemo(() => {
    const paid = mediaModels.filter((m) => (m.level ?? 0) === 0);
    const free = mediaModels.filter((m) => (m.level ?? 0) > 0 && (m.paramsJson?.base_cost ?? 0) === 0);
    const groups: Array<{ label: string; options: Array<{ label: string; value: string }> }> = [];
    if (paid.length) {
      groups.push({
        label: '积分高速通道',
        options: paid.map((m) => ({ label: m.displayName, value: m.modelName })),
      });
    }
    if (free.length) {
      groups.push({
        label: '订阅专属福利',
        options: free.map((m) => ({ label: `${m.displayName} · 限免`, value: m.modelName })),
      });
    }
    return groups.flatMap((g) => g.options);
  }, [mediaModels]);

  const handleGenerate = async () => {
    const text = draft.trim();
    if (!text) {
      message.warning('请先输入提示词');
      return;
    }
    if (!selectedModel) {
      message.warning('请选择模型');
      return;
    }
    onPromptChange(text);
    persistSettings({});

    const consumeType =
      mediaType === 'image' ? '图片生成' : mediaType === 'video' ? '视频生成' : '文本生成';
    const paid = await chargeCredits(cost, consumeType);
    if (!paid) return;

    setGenerating(true);
    try {
      if (!runGenerate) {
        message.error('生成服务未就绪');
        return;
      }
      const ok = await runGenerate({
        nodeId,
        mediaType,
        prompt: text,
        model: selectedModel.modelName,
        count: mediaType === 'text' ? 1 : count,
        params,
        imageUrl,
        videoUrl,
        genSettings: {
          model: selectedModel.modelName,
          count: mediaType === 'text' ? 1 : count,
          params,
        },
      });
      if (!ok) return;
    } catch {
      message.error('生成失败，请稍后重试');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="node-prompt-panel nodrag nopan nowheel"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <TextArea
        aria-label="节点提示词"
        className="node-prompt-textarea"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handlePromptBlur}
        placeholder={PROMPT_PLACEHOLDER}
        autoSize={{ minRows: 3, maxRows: 8 }}
        autoFocus
      />

      <div className="node-prompt-toolbar">
        <Select
          aria-label="生成模型"
          className="node-prompt-model-select"
          loading={loadingModels}
          disabled={generating || modelOptions.length <= 1}
          value={selectedModel?.modelName}
          onChange={handleModelChange}
          options={modelOptions}
          popupMatchSelectWidth={false}
          variant="borderless"
        />

        {mediaType !== 'text' ? (
          <PromptParamsPopover
            model={selectedModel}
            mediaType={mediaType}
            params={params}
            count={count}
            loading={generating}
            summary={summary}
            onParamsChange={handleParamsChange}
            onCountChange={handleCountChange}
          />
        ) : null}

        <div className="node-prompt-toolbar-right">
          <div className="node-prompt-cost" aria-label="预计消耗积分">
            <CreditFilledIcon className="node-prompt-cost-icon" />
            <span className="node-prompt-cost-value">{cost}</span>
          </div>
          <Button
            aria-label="提示词提交按钮"
            type="primary"
            className="node-prompt-submit-btn"
            icon={
              <IconPromptSubmit
                className={`text-base flex ${!draft.trim() || generating ? 'text-zinc-400' : 'text-white'}`}
              />
            }
            loading={generating}
            disabled={!draft.trim() || generating}
            onClick={() => void handleGenerate()}
          />
        </div>
      </div>
    </div>
  );
}
