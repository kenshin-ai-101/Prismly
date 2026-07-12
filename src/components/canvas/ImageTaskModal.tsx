/**
 * [INPUT]: 依赖 antd Modal/Tabs/Upload、useAssetUpload、canvasTools 常量与类型
 * [OUTPUT]: 对外提供 ImageTaskModal（920×520 AI 工具弹窗，SOURCE: ire/jre）
 * [POS]: canvas 图片节点 Modal 工具集合，对齐原站 6 个 Task 表单
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useMemo, useState } from 'react';
import { Button, ColorPicker, Input, Modal, Radio, Segmented, Select, Upload, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useAssetUpload } from '@/hooks/useAssetUpload';
import {
  ASPECT_RATIO_OPTIONS,
  ECOMMERCE_PLATFORMS,
  HD_RESOLUTION_OPTIONS,
  POSTER_STYLE_PRESETS,
  TASK_MODAL_TITLES,
  TOOL_CREDIT_COST,
} from '@/constants/canvasTools';
import type {
  BackgroundReplacePayload,
  EcomMainPayload,
  HdUpscalePayload,
  ImageToolSubmitPayload,
  MarketingPosterPayload,
  ModalImageToolKey,
  ModelFitPayload,
  ProductColorPayload,
  TaskModalState,
} from '@/types/canvasTools';

const { TextArea } = Input;

interface ImageTaskModalProps {
  state: TaskModalState;
  onClose: () => void;
  onActiveToolChange: (tool: ModalImageToolKey) => void;
  onSubmit: (payload: ImageToolSubmitPayload) => Promise<boolean>;
}

function FormHeading({
  title,
  required,
  description,
}: {
  title: string;
  required?: boolean;
  description?: string;
}) {
  return (
    <h3 className="image-task-form-heading">
      <span>{title}</span>
      {required ? <strong className="text-[#FF5D5D]">*</strong> : null}
      {description ? <span className="image-task-form-desc">{description}</span> : null}
    </h3>
  );
}

function OutputRatioPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="image-task-ratio-grid">
      {ASPECT_RATIO_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`image-task-ratio-item ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function SubmitFooter({
  cost,
  loading,
  disabled,
  onSubmit,
}: {
  cost: number;
  loading: boolean;
  disabled?: boolean;
  onSubmit: () => void;
}) {
  return (
    <div className="image-task-footer">
      <Button
        type="primary"
        block
        loading={loading}
        disabled={disabled}
        className="image-task-generate-btn"
        onClick={onSubmit}
      >
        立即生成
        {cost > 0 ? <span className="image-task-generate-cost">消耗 {cost} 积分</span> : null}
      </Button>
    </div>
  );
}

function RefUploadButton({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (url?: string) => void;
}) {
  const { uploadMedia } = useAssetUpload();
  const [loading, setLoading] = useState(false);

  return (
    <Upload
      accept="image/*"
      showUploadList={false}
      beforeUpload={(file) => {
        void (async () => {
          setLoading(true);
          try {
            const result = await uploadMedia(file, { tag: 'image' });
            if (result.isLocalFallback) {
              message.warning('参考图使用本地预览（云端上传不可用）');
            }
            onChange(result.ossURL);
          } catch (err) {
            message.error(err instanceof Error ? err.message : '参考图上传失败');
          } finally {
            setLoading(false);
          }
        })();
        return false;
      }}
    >
      <button type="button" className="image-task-ref-upload nodrag" disabled={loading}>
        {value ? (
          <img src={value} alt="" className="image-task-ref-thumb" />
        ) : (
          <>
            <PlusOutlined />
            <span>{loading ? '上传中...' : label}</span>
          </>
        )}
      </button>
    </Upload>
  );
}

export function ImageTaskModal({
  state,
  onClose,
  onActiveToolChange,
  onSubmit,
}: ImageTaskModalProps) {
  const [loading, setLoading] = useState(false);
  const [productColor, setProductColor] = useState<ProductColorPayload>({
    mode: 'color',
    color: '#0f0f0f',
    ratio: 'auto',
  });
  const [bgReplace, setBgReplace] = useState<BackgroundReplacePayload>({
    mode: 'text',
    text: '',
    ratio: 'auto',
  });
  const [ecomMain, setEcomMain] = useState<EcomMainPayload>({ platform: 'Amazon' });
  const [modelFit, setModelFit] = useState<ModelFitPayload>({
    mode: 'text',
    text: '',
    ratio: 'auto',
  });
  const [poster, setPoster] = useState<MarketingPosterPayload>({
    posterStyle: POSTER_STYLE_PRESETS[0],
    moodKeywords: '',
    ratio: 'auto',
  });
  const [hdUpscale, setHdUpscale] = useState<HdUpscalePayload>({ resolution: '4k' });

  useEffect(() => {
    if (!state.open) return;
    setProductColor({ mode: 'color', color: '#0f0f0f', ratio: 'auto' });
    setBgReplace({ mode: 'text', text: '', ratio: 'auto' });
    setEcomMain({ platform: 'Amazon' });
    setModelFit({ mode: 'text', text: '', ratio: 'auto' });
    setPoster({ posterStyle: POSTER_STYLE_PRESETS[0], moodKeywords: '', ratio: 'auto' });
    setHdUpscale({ resolution: '4k' });
  }, [state.open, state.nodeId]);

  const activeCost = TOOL_CREDIT_COST[state.activeTool] ?? 0;

  const tabItems = useMemo(
    () =>
      state.tools.map((tool) => ({
        key: tool,
        label: TASK_MODAL_TITLES[tool],
      })),
    [state.tools],
  );

  const validate = (): string | null => {
    switch (state.activeTool) {
      case 'productColor':
        if (productColor.mode === 'text' && !productColor.text?.trim()) return '请填写颜色描述';
        return null;
      case 'backgroundReplace':
        if (bgReplace.mode === 'text' && !bgReplace.text?.trim()) return '请填写背景描述';
        if (bgReplace.mode === 'image' && !bgReplace.imageUrl) return '请上传背景参考图';
        return null;
      case 'modelFit':
        if (modelFit.mode === 'text' && !modelFit.text?.trim()) return '请填写模特描述';
        if (modelFit.mode === 'image' && !modelFit.imageUrl) return '请上传模特参考图';
        return null;
      case 'marketingPoster':
        if (poster.posterStyle === 'custom' && !poster.moodKeywords?.trim()) return '请填写自定义风格';
        return null;
      default:
        return null;
    }
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) {
      message.warning(err);
      return;
    }
    setLoading(true);
    const payloadMap: Record<ModalImageToolKey, ImageToolSubmitPayload> = {
      productColor: { tool: 'productColor', data: productColor },
      backgroundReplace: { tool: 'backgroundReplace', data: bgReplace },
      ecomMainImage: { tool: 'ecomMainImage', data: ecomMain },
      modelFit: { tool: 'modelFit', data: modelFit },
      marketingPoster: { tool: 'marketingPoster', data: poster },
      hdUpscale: { tool: 'hdUpscale', data: hdUpscale },
    };
    const ok = await onSubmit(payloadMap[state.activeTool]);
    setLoading(false);
    if (ok) onClose();
  };

  const renderForm = () => {
    switch (state.activeTool) {
      case 'productColor':
        return (
          <div className="image-task-form">
            <FormHeading title="换色方式" required />
            <Segmented
              value={productColor.mode}
              onChange={(v) => setProductColor((p) => ({ ...p, mode: v as 'color' | 'text' }))}
              options={[
                { label: '颜色选择', value: 'color' },
                { label: '文字描述', value: 'text' },
              ]}
            />
            {productColor.mode === 'color' ? (
              <ColorPicker
                value={productColor.color}
                onChange={(_, hex) => setProductColor((p) => ({ ...p, color: hex }))}
                className="mt-4"
              />
            ) : (
              <Input
                className="mt-4"
                placeholder="雾霾蓝"
                maxLength={50}
                value={productColor.text}
                onChange={(e) => setProductColor((p) => ({ ...p, text: e.target.value }))}
              />
            )}
            <FormHeading title="输出比例" />
            <OutputRatioPicker value={productColor.ratio} onChange={(ratio) => setProductColor((p) => ({ ...p, ratio }))} />
          </div>
        );
      case 'backgroundReplace':
        return (
          <div className="image-task-form">
            <FormHeading title="背景方式" required />
            <Segmented
              value={bgReplace.mode}
              onChange={(v) => setBgReplace((p) => ({ ...p, mode: v as 'image' | 'text' }))}
              options={[
                { label: '参考图', value: 'image' },
                { label: '文字描述', value: 'text' },
              ]}
            />
            {bgReplace.mode === 'image' ? (
              <RefUploadButton
                label="上传背景图"
                value={bgReplace.imageUrl}
                onChange={(imageUrl) => setBgReplace((p) => ({ ...p, imageUrl }))}
              />
            ) : (
              <TextArea
                className="mt-4"
                rows={3}
                placeholder="北欧客厅自然光"
                maxLength={200}
                value={bgReplace.text}
                onChange={(e) => setBgReplace((p) => ({ ...p, text: e.target.value }))}
              />
            )}
            <FormHeading title="输出比例" />
            <OutputRatioPicker value={bgReplace.ratio} onChange={(ratio) => setBgReplace((p) => ({ ...p, ratio }))} />
          </div>
        );
      case 'ecomMainImage':
        return (
          <div className="image-task-form">
            <FormHeading title="选择平台" required description="AI 将按平台规范生成主图" />
            <div className="image-task-platform-grid">
              {ECOMMERCE_PLATFORMS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`image-task-platform-item ${ecomMain.platform === p.value ? 'active' : ''}`}
                  onClick={() => setEcomMain({ platform: p.value })}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        );
      case 'modelFit':
        return (
          <div className="image-task-form">
            <FormHeading title="模特方式" required />
            <Segmented
              value={modelFit.mode}
              onChange={(v) => setModelFit((p) => ({ ...p, mode: v as 'image' | 'text' }))}
              options={[
                { label: '模特图', value: 'image' },
                { label: '文字描述', value: 'text' },
              ]}
            />
            {modelFit.mode === 'image' ? (
              <RefUploadButton
                label="上传模特图"
                value={modelFit.imageUrl}
                onChange={(imageUrl) => setModelFit((p) => ({ ...p, imageUrl }))}
              />
            ) : (
              <TextArea
                className="mt-4"
                rows={3}
                placeholder="25岁女性，亚洲面孔，自然微笑"
                maxLength={200}
                value={modelFit.text}
                onChange={(e) => setModelFit((p) => ({ ...p, text: e.target.value }))}
              />
            )}
            <FormHeading title="输出比例" />
            <OutputRatioPicker value={modelFit.ratio} onChange={(ratio) => setModelFit((p) => ({ ...p, ratio }))} />
          </div>
        );
      case 'marketingPoster':
        return (
          <div className="image-task-form">
            <FormHeading title="海报风格" required />
            <Select
              className="w-full"
              value={poster.posterStyle}
              onChange={(posterStyle) => setPoster((p) => ({ ...p, posterStyle }))}
              options={[
                ...POSTER_STYLE_PRESETS.map((s) => ({ label: s, value: s })),
                { label: '自定义风格', value: 'custom' },
              ]}
            />
            {poster.posterStyle === 'custom' && (
              <Input
                className="mt-3"
                placeholder="输入自定义风格"
                maxLength={50}
                value={poster.moodKeywords}
                onChange={(e) => setPoster((p) => ({ ...p, moodKeywords: e.target.value }))}
              />
            )}
            <FormHeading title="氛围关键词" description="可选" />
            <Input
              placeholder="温暖、极简、节日"
              maxLength={50}
              value={poster.moodKeywords}
              onChange={(e) => setPoster((p) => ({ ...p, moodKeywords: e.target.value }))}
            />
            <FormHeading title="参考海报" description="可选" />
            <RefUploadButton
              label="上传参考海报"
              value={poster.refImageUrl}
              onChange={(refImageUrl) => setPoster((p) => ({ ...p, refImageUrl }))}
            />
            <FormHeading title="输出比例" />
            <OutputRatioPicker value={poster.ratio} onChange={(ratio) => setPoster((p) => ({ ...p, ratio }))} />
          </div>
        );
      case 'hdUpscale':
        return (
          <div className="image-task-form">
            <FormHeading title="输出分辨率" required />
            <Radio.Group
              value={hdUpscale.resolution}
              onChange={(e) => setHdUpscale({ resolution: e.target.value })}
              className="image-task-hd-group"
            >
              {HD_RESOLUTION_OPTIONS.map((opt) => (
                <Radio.Button key={opt.value} value={opt.value}>
                  {opt.label}
                  <span className="image-task-hd-cost">{opt.cost} 积分</span>
                </Radio.Button>
              ))}
            </Radio.Group>
            <p className="image-task-hd-tip">支持 JPG/PNG/WebP，最大 5MB，边长不超过 4096px</p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Modal
      open={state.open}
      onCancel={onClose}
      footer={null}
      width={920}
      centered
      destroyOnHidden
      maskClosable={false}
      className="image-task-modal"
      title={null}
      data-testid="image-task-modal"
    >
      <div className="image-task-modal-body">
        <div className="image-task-preview">
          <p className="image-task-preview-label">原图预览</p>
          {state.imageUrl ? (
            <img src={state.imageUrl} alt={state.nodeLabel} className="image-task-preview-img" />
          ) : (
            <div className="image-task-preview-empty">暂无图片</div>
          )}
        </div>
        <div className="image-task-main">
          {state.tools.length > 1 ? (
            <div className="image-task-tabs">
              {tabItems.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`image-task-tab ${state.activeTool === tab.key ? 'active' : ''}`}
                  onClick={() => onActiveToolChange(tab.key as ModalImageToolKey)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <h2 className="image-task-single-title">{TASK_MODAL_TITLES[state.activeTool]}</h2>
          )}
          <div className="image-task-form-scroll">{renderForm()}</div>
          <SubmitFooter
            cost={activeCost}
            loading={loading}
            onSubmit={() => void handleSubmit()}
          />
        </div>
      </div>
    </Modal>
  );
}
