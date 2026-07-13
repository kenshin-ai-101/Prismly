/**
 * [INPUT]: 依赖 antd Modal/Tabs/Upload、useAssetUpload、canvasTools 常量与类型
 * [OUTPUT]: 对外提供 ImageTaskModal（920×520 AI 工具弹窗，SOURCE: ire/jre/JA）
 * [POS]: canvas 图片节点 Modal 工具集合，营销海报对齐原站 bre+qb+Lf 结构
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useMemo, useState } from 'react';
import { Button, ColorPicker, Input, Modal, Radio, Select, Upload, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { CreditOutlinedIcon } from '@/components/shared/CreditIcons';
import { useAssetUpload } from '@/hooks/useAssetUpload';
import {
  ASPECT_RATIO_OPTIONS,
  ECOMMERCE_PLATFORMS,
  HD_RESOLUTION_OPTIONS,
  POSTER_STYLE_MODE_OPTIONS,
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
const RECENT_COLORS_KEY = 'skild:recent-colors';
const DEFAULT_RECENT_COLORS = ['#0f0f0f', '#ffffff', '#d2fdf3', '#195c48', '#ff5d5d', '#f5f5f5'];

function loadRecentColors(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_COLORS_KEY);
    if (!raw) return DEFAULT_RECENT_COLORS;
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_RECENT_COLORS;
  } catch {
    return DEFAULT_RECENT_COLORS;
  }
}

function pushRecentColor(hex: string) {
  const next = [hex, ...loadRecentColors().filter((c) => c !== hex)].slice(0, 8);
  localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next));
}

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

function TitleModeSegment({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="image-task-mode-segment">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`image-task-mode-segment-btn ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function AspectRatioIcon({ ratio }: { ratio: string }) {
  const [w, h] = ratio.split(':').map(Number);
  const boxW = 26;
  const boxH = 18;
  const scale = Math.min(22 / w, 14 / h);
  const rectW = Math.max(2, Math.round(w * scale));
  const rectH = Math.max(2, Math.round(h * scale));
  const x = (boxW - rectW) / 2;
  const y = (boxH - rectH) / 2;
  return (
    <svg width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`} fill="none" className="shrink-0">
      <rect x={x} y={y} width={rectW} height={rectH} stroke="currentColor" strokeWidth="1.5" rx="1" />
    </svg>
  );
}

function OutputRatioPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const normalized = value === 'auto' ? '' : value;
  const ratioOptions = ASPECT_RATIO_OPTIONS.filter((opt) => opt.value !== 'auto');

  return (
    <section className="image-task-ratio-section">
      <FormHeading title="请选择输出比例" description="(选填，默认保持原图比例)" />
      <div className="image-task-ratio-icon-grid">
        {ratioOptions.map((opt) => {
          const active = normalized === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`image-task-ratio-icon-item ${active ? 'active' : ''}`}
              onClick={() => onChange(active ? '' : opt.value)}
            >
              <AspectRatioIcon ratio={opt.value} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </section>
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
        icon={<CreditOutlinedIcon className="block text-lg" />}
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
  const [recentColors, setRecentColors] = useState(loadRecentColors);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [productColor, setProductColor] = useState<ProductColorPayload>({
    mode: 'color',
    color: '#0f0f0f',
    ratio: 'auto',
  });
  const [bgReplace, setBgReplace] = useState<BackgroundReplacePayload>({
    mode: 'image',
    text: '',
    ratio: 'auto',
  });
  const [ecomMain, setEcomMain] = useState<EcomMainPayload>({ platform: 'Amazon' });
  const [modelFit, setModelFit] = useState<ModelFitPayload>({
    mode: 'image',
    text: '',
    ratio: 'auto',
  });
  const [poster, setPoster] = useState({
    mode: 'preset' as 'preset' | 'custom',
    presetStyle: POSTER_STYLE_PRESETS[0],
    customStyle: '',
    moodKeywords: '',
    refImageUrl: undefined as string | undefined,
    ratio: '',
  });
  const [hdUpscale, setHdUpscale] = useState<HdUpscalePayload>({ resolution: '4k' });

  useEffect(() => {
    if (!state.open) return;
    setProductColor({ mode: 'color', color: '#0f0f0f', ratio: 'auto' });
    setBgReplace({ mode: 'image', text: '', ratio: 'auto' });
    setEcomMain({ platform: 'Amazon' });
    setModelFit({ mode: 'image', text: '', ratio: 'auto' });
    setPoster({
      mode: 'preset',
      presetStyle: POSTER_STYLE_PRESETS[0],
      customStyle: '',
      moodKeywords: '',
      refImageUrl: undefined,
      ratio: '',
    });
    setHdUpscale({ resolution: '4k' });
    setRecentColors(loadRecentColors());
  }, [state.open, state.nodeId]);

  const activeCost = useMemo(() => {
    if (state.activeTool === 'hdUpscale') {
      return HD_RESOLUTION_OPTIONS.find((opt) => opt.value === hdUpscale.resolution)?.cost ?? 0;
    }
    return TOOL_CREDIT_COST[state.activeTool] ?? 0;
  }, [state.activeTool, hdUpscale.resolution]);
  /** SOURCE: Dre — v = tools.length > 1 时才展示 Tab */
  const showTabs = state.tools.length > 1;

  const tabItems = useMemo(
    () =>
      state.tools.map((tool) => ({
        key: tool,
        label: TASK_MODAL_TITLES[tool],
      })),
    [state.tools],
  );

  const modalTitle = useMemo(() => {
    if (showTabs) return null;
    switch (state.activeTool) {
      case 'productColor':
        return (
          <div className="image-task-modal-title-segment">
            <TitleModeSegment
              value={productColor.mode}
              onChange={(v) => setProductColor((p) => ({ ...p, mode: v as 'color' | 'text' }))}
              options={[
                { label: '颜色选择器选色', value: 'color' },
                { label: '文案描述颜色', value: 'text' },
              ]}
            />
          </div>
        );
      case 'backgroundReplace':
        return (
          <div className="image-task-modal-title-segment">
            <TitleModeSegment
              value={bgReplace.mode}
              onChange={(v) => setBgReplace((p) => ({ ...p, mode: v as 'image' | 'text' }))}
              options={[
                { label: '上传背景图', value: 'image' },
                { label: '文案描述背景', value: 'text' },
              ]}
            />
          </div>
        );
      case 'modelFit':
        return (
          <div className="image-task-modal-title-segment">
            <TitleModeSegment
              value={modelFit.mode}
              onChange={(v) => setModelFit((p) => ({ ...p, mode: v as 'image' | 'text' }))}
              options={[
                { label: '上传模特照片', value: 'image' },
                { label: '文案描述模特', value: 'text' },
              ]}
            />
          </div>
        );
      case 'marketingPoster':
        return (
          <div className="image-task-modal-title-segment">
            <TitleModeSegment
              value={poster.mode}
              onChange={(v) =>
                setPoster((p) => ({
                  ...p,
                  mode: v as 'preset' | 'custom',
                }))
              }
              options={[...POSTER_STYLE_MODE_OPTIONS]}
            />
          </div>
        );
      default:
        return null;
    }
  }, [showTabs, state.activeTool, productColor.mode, bgReplace.mode, modelFit.mode, poster.mode]);

  const validate = (): string | null => {
    switch (state.activeTool) {
      case 'productColor':
        if (productColor.mode === 'text' && !productColor.text?.trim()) return '请输入目标颜色';
        return null;
      case 'backgroundReplace':
        if (bgReplace.mode === 'text' && !bgReplace.text?.trim()) return '请输入背景图描述';
        if (bgReplace.mode === 'image' && !bgReplace.imageUrl) return '请上传背景图';
        return null;
      case 'modelFit':
        if (modelFit.mode === 'text' && !modelFit.text?.trim()) return '请填写模特描述';
        if (modelFit.mode === 'image' && !modelFit.imageUrl) return '请上传模特图';
        return null;
      case 'marketingPoster':
        if (poster.mode === 'custom' && !poster.customStyle.trim()) return '请输入海报风格描述';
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
    const posterSubmit: MarketingPosterPayload = {
      mode: poster.mode,
      posterStyle: poster.mode === 'preset' ? poster.presetStyle : poster.customStyle.trim(),
      moodKeywords: poster.moodKeywords.trim() || undefined,
      refImageUrl: poster.refImageUrl,
      ratio: poster.ratio,
    };

    const payloadMap: Record<ModalImageToolKey, ImageToolSubmitPayload> = {
      productColor: { tool: 'productColor', data: productColor },
      backgroundReplace: { tool: 'backgroundReplace', data: bgReplace },
      ecomMainImage: { tool: 'ecomMainImage', data: ecomMain },
      modelFit: { tool: 'modelFit', data: modelFit },
      marketingPoster: { tool: 'marketingPoster', data: posterSubmit },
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
            {productColor.mode === 'color' ? (
              <>
                <FormHeading title="请选择目标颜色" required />
                <ColorPicker
                  value={productColor.color}
                  open={colorPickerOpen}
                  onOpenChange={setColorPickerOpen}
                  placement="rightTop"
                  showText
                  className="image-task-color-picker"
                  onChange={(_, hex) => {
                    setProductColor((p) => ({ ...p, color: hex }));
                    pushRecentColor(hex);
                    setRecentColors(loadRecentColors());
                  }}
                  panelRender={(panel) => (
                    <div className="image-task-color-panel">
                      <div className="image-task-color-panel-head">
                        <span>点击下方面板选取颜色</span>
                        <Button type="text" size="small" onClick={() => setColorPickerOpen(false)}>
                          确认
                        </Button>
                      </div>
                      {panel}
                    </div>
                  )}
                />
                {recentColors.length > 0 && (
                  <>
                    <FormHeading title="最近使用" description="" />
                    <div className="image-task-recent-colors">
                      {recentColors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className="image-task-recent-color"
                          style={{ background: color }}
                          title={color}
                          onClick={() => setProductColor((p) => ({ ...p, color }))}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <FormHeading title="请描述你需要的颜色" required />
                <Input
                  placeholder="示例：雾霾蓝"
                  maxLength={50}
                  showCount
                  value={productColor.text}
                  onChange={(e) => setProductColor((p) => ({ ...p, text: e.target.value }))}
                  className="image-task-input-gray"
                />
              </>
            )}
            <OutputRatioPicker
              value={productColor.ratio}
              onChange={(ratio) => setProductColor((p) => ({ ...p, ratio }))}
            />
          </div>
        );
      case 'backgroundReplace':
        return (
          <div className="image-task-form">
            <FormHeading title={bgReplace.mode === 'image' ? '上传背景图' : '请描述背景'} required />
            {bgReplace.mode === 'image' ? (
              <RefUploadButton
                label="上传背景图"
                value={bgReplace.imageUrl}
                onChange={(imageUrl) => setBgReplace((p) => ({ ...p, imageUrl }))}
              />
            ) : (
              <TextArea
                rows={3}
                placeholder="北欧客厅自然光"
                maxLength={200}
                showCount
                value={bgReplace.text}
                onChange={(e) => setBgReplace((p) => ({ ...p, text: e.target.value }))}
                className="image-task-input-gray"
              />
            )}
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
            <FormHeading title={modelFit.mode === 'image' ? '上传模特图' : '请描述模特'} required />
            {modelFit.mode === 'image' ? (
              <RefUploadButton
                label="上传模特图"
                value={modelFit.imageUrl}
                onChange={(imageUrl) => setModelFit((p) => ({ ...p, imageUrl }))}
              />
            ) : (
              <TextArea
                rows={3}
                placeholder="25岁女性，亚洲面孔，自然微笑"
                maxLength={200}
                showCount
                value={modelFit.text}
                onChange={(e) => setModelFit((p) => ({ ...p, text: e.target.value }))}
                className="image-task-input-gray"
              />
            )}
            <OutputRatioPicker value={modelFit.ratio} onChange={(ratio) => setModelFit((p) => ({ ...p, ratio }))} />
          </div>
        );
      case 'marketingPoster':
        return (
          <div className="image-task-form">
            {poster.mode === 'preset' ? (
              <Select
                variant="borderless"
                className="image-task-poster-preset-select"
                popupMatchSelectWidth={false}
                value={poster.presetStyle}
                onChange={(presetStyle) => setPoster((p) => ({ ...p, presetStyle }))}
                options={POSTER_STYLE_PRESETS.map((s) => ({ label: s, value: s }))}
              />
            ) : (
              <Input
                className="image-task-input-gray"
                placeholder="示例：复古国潮中国风"
                maxLength={50}
                showCount
                value={poster.customStyle}
                onChange={(e) => setPoster((p) => ({ ...p, customStyle: e.target.value }))}
              />
            )}
            <section className="image-task-form-section">
              <FormHeading title="补充氛围关键词" description="(可选，帮助 AI 更好地理解你的需求)" />
              <Input
                placeholder="示例：高级感、清透、自然光"
                maxLength={50}
                showCount
                value={poster.moodKeywords}
                onChange={(e) => setPoster((p) => ({ ...p, moodKeywords: e.target.value }))}
                className="image-task-input-gray"
              />
            </section>
            <section className="image-task-form-section image-task-form-section--compact">
              <FormHeading title="上传海报板式参考" description="(可选，帮助 AI 参照你喜欢的排版)" />
              <RefUploadButton
                label="上传参考海报"
                value={poster.refImageUrl}
                onChange={(refImageUrl) => setPoster((p) => ({ ...p, refImageUrl }))}
              />
            </section>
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
      title={modalTitle}
      data-testid="image-task-modal"
      data-tools={state.tools.join(',')}
      data-show-tabs={showTabs}
    >
      <div className="image-task-modal-inner">
        <div className="image-task-modal-body">
          <div className="image-task-preview" data-testid="preview-panel">
            <p className="image-task-preview-label">原图预览</p>
            {state.imageUrl ? (
              <div className="image-task-preview-frame">
                <img src={state.imageUrl} alt={state.nodeLabel} className="image-task-preview-img" data-testid="preview-image" />
              </div>
            ) : (
              <div className="image-task-preview-empty">暂无图片</div>
            )}
          </div>
          <div className="image-task-main">
            {showTabs ? (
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
            ) : null}
            <div className="image-task-form-scroll">{renderForm()}</div>
            <SubmitFooter cost={activeCost} loading={loading} onSubmit={() => void handleSubmit()} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
