/**
 * [INPUT]: 依赖 antd Modal/Select/Checkbox，APlusFormState，canvasElementsApi，MultiSourceImageUpload
 * [OUTPUT]: 对外提供 APlusModal（套图生成大弹窗 o1e 复刻，含商品尺寸/分辨率）
 * [POS]: canvas 页 A+ 工作流入口；产品图经 Gs 三源（本地/素材库/历史）取远程 URL
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Button, Checkbox, Input, Modal, Select, message } from 'antd';
import { CloseOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import {
  APLUS_PREVIEW_IMAGE,
  DEFAULT_APLUS_FORM,
  type APlusFormState,
} from '@/types/aplus';
import { canvasElementsApi } from '@/services/canvasElementsApi';
import { MultiSourceImageUpload } from '@/components/canvas/MultiSourceImageUpload';

const { TextArea } = Input;
const MAX_IMAGES = 3;

const REGION_OPTIONS = [
  { value: '美国', label: '美国' },
  { value: '中国', label: '中国' },
  { value: '日本', label: '日本' },
  { value: '德国', label: '德国' },
  { value: '英国', label: '英国' },
];

const LANGUAGE_OPTIONS = [
  { value: '英语', label: '英语' },
  { value: '中文', label: '中文' },
  { value: '日语', label: '日语' },
  { value: '德语', label: '德语' },
];

const RATIO_OPTIONS = [
  { label: '1:1', value: '1:1' },
  { label: '3:4', value: '3:4' },
  { label: '2:3', value: '2:3' },
];

const SIZE_UNIT_OPTIONS = [
  { label: '英寸', value: 'in' as const },
  { label: '英尺', value: 'ft' as const },
  { label: '厘米', value: 'cm' as const },
  { label: '米', value: 'm' as const },
];

const RESOLUTION_OPTIONS = ['1K', '2K', '4K'] as const;

/** SOURCE: bundle kp — 尺寸输入只允许数字与小数点，最多两位小数 */
function sanitizeDecimalInput(value: string) {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [int = '', ...rest] = cleaned.split('.');
  const dec = rest.join('').slice(0, 2);
  return cleaned.includes('.') ? `${int}.${dec}` : int;
}

interface APlusModalProps {
  open: boolean;
  onClose: () => void;
  onGenerate?: (form: APlusFormState) => Promise<boolean>;
  /** 画布绑定文件夹 — 本地上传与历史记录同源（SOURCE: Gs + cf.canvasFolderId） */
  canvasFolderId?: string;
  canvasFolderLoading?: boolean;
}

function CountStepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  return (
    <div className="flex border border-[var(--theme-border-base)] rounded-lg w-min p-1">
      <Button type="text" disabled={value <= min} className="size-7 rounded-lg" icon={<MinusOutlined />} onClick={() => set(value - 1)} />
      <span className="min-w-8 text-center text-sm leading-7">{value}</span>
      <Button type="text" disabled={value >= max} className="size-7 rounded-lg" icon={<PlusOutlined />} onClick={() => set(value + 1)} />
    </div>
  );
}

export function APlusModal({
  open,
  onClose,
  onGenerate,
  canvasFolderId,
  canvasFolderLoading,
}: APlusModalProps) {
  const [form, setForm] = useState<APlusFormState>(DEFAULT_APLUS_FORM);
  const [generating, setGenerating] = useState(false);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(DEFAULT_APLUS_FORM);
  }, [open]);

  const patch = <K extends keyof APlusFormState>(key: K, value: APlusFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const patchProductSize = (partial: Partial<APlusFormState['productSize']>) => {
    setForm((prev) => ({ ...prev, productSize: { ...prev.productSize, ...partial } }));
  };

  const imageCount = form.referenceImages.filter(Boolean).length;

  const handleExtractSellingPoints = async () => {
    if (!form.productTitle.trim()) {
      message.warning('请先填写商品标题');
      return;
    }
    if (imageCount === 0) {
      message.warning('请先上传至少一张产品图');
      return;
    }
    setExtracting(true);
    try {
      const data = await canvasElementsApi.generateAPlusParams({
        productTitle: form.productTitle.trim(),
        images: form.referenceImages.filter(Boolean),
      });
      const text =
        typeof data === 'string'
          ? data.trim()
          : String(data?.coreSellingPoints ?? data?.sellingPoints ?? '').trim();
      if (!text) {
        message.warning('未获取到卖点内容，请稍后重试');
        return;
      }
      patch('coreSellingPoints', text);
      message.success('已自动填充核心卖点');
    } catch (err) {
      message.error(err instanceof Error ? err.message : '提取失败');
    } finally {
      setExtracting(false);
    }
  };

  const handleGenerate = async () => {
    if (!form.includeMainScheme && !form.includeAdvancedScheme && !form.includeNormalScheme) {
      message.warning('请先完成套图方案配置');
      return;
    }
    if (!onGenerate) {
      message.info('套图生成已启动（演示）');
      onClose();
      return;
    }
    setGenerating(true);
    try {
      const ok = await onGenerate(form);
      if (ok) {
        setForm(DEFAULT_APLUS_FORM);
        onClose();
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      closeIcon={null}
      centered
      width={1300}
      footer={null}
      maskClosable={false}
      className="aplus-modal"
      styles={{ container: { padding: 0, overflow: 'hidden', borderRadius: 24, background: 'var(--theme-bg-ui)' } }}
      destroyOnHidden
    >
      <div className="aplus-content aplus-main relative">
        <button
          type="button"
          aria-label="关闭"
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center"
          onClick={onClose}
        >
          <CloseOutlined />
        </button>

        <div className="aplus-left-panel">
          <div className="aplus-drawer-header" aria-label="A+ 套图生成标题栏">
            <span className="aplus-drawer-title">套图生成</span>
          </div>

          <div className="aplus-drawer-body" aria-label="A+ 套图生成表单列表">
            <section className="aplus-section" aria-label="上传产品图">
              <div className="aplus-section-label">
                上传产品图
                <span className="aplus-required">*</span>
                <span className="aplus-description">
                  ({imageCount}/{MAX_IMAGES}) 建议上传不同角度的产品图，白底图效果最佳
                </span>
              </div>
              {/* SOURCE: Gs — 本地 / 素材库 / 历史记录 */}
              <MultiSourceImageUpload
                maxCount={MAX_IMAGES}
                value={form.referenceImages}
                uploadText="上传产品图"
                assetType="image"
                folderId={canvasFolderId}
                canvasFolderLoading={canvasFolderLoading}
                onChange={(urls) => patch('referenceImages', urls)}
              />
            </section>

            <section className="aplus-section" aria-label="商品名">
              <div className="aplus-section-label">
                商品名
                <span className="aplus-required">*</span>
              </div>
              <Input
                variant="borderless"
                value={form.productTitle}
                onChange={(e) => patch('productTitle', e.target.value)}
                placeholder="请输入或选择商品标题"
                className="aplus-input"
              />
            </section>

            <section className="aplus-section" aria-label="核心卖点">
              <div className="aplus-section-label">
                核心卖点
                <span className="aplus-required">*</span>
              </div>
              <div className="aplus-core-selling-wrap">
                <TextArea
                  variant="borderless"
                  value={form.coreSellingPoints}
                  onChange={(e) => patch('coreSellingPoints', e.target.value)}
                  placeholder="请描述商品的核心卖点，如：超轻材质、防水设计、人体工学..."
                  autoSize={{ minRows: 3, maxRows: 6 }}
                  className="aplus-textarea aplus-core-selling-textarea"
                />
                <div className="aplus-core-selling-actions">
                  <Button
                    type="text"
                    loading={extracting}
                    className="aplus-extract-selling-points-btn"
                    onClick={() => void handleExtractSellingPoints()}
                  >
                    AI提取卖点
                  </Button>
                </div>
              </div>
            </section>

            <section className="aplus-section" aria-label="商品尺寸">
              <div className="aplus-section-label">商品尺寸</div>
              <div className="aplus-size-input">
                <Input
                  variant="borderless"
                  placeholder="长"
                  className="aplus-input"
                  inputMode="decimal"
                  value={form.productSize.length}
                  onChange={(e) => patchProductSize({ length: sanitizeDecimalInput(e.target.value) })}
                />
                <span className="text-[var(--theme-text-color-3)]">-</span>
                <Input
                  variant="borderless"
                  placeholder="宽"
                  className="aplus-input"
                  inputMode="decimal"
                  value={form.productSize.width}
                  onChange={(e) => patchProductSize({ width: sanitizeDecimalInput(e.target.value) })}
                />
                <span className="text-[var(--theme-text-color-3)]">-</span>
                <Input
                  variant="borderless"
                  placeholder="高"
                  className="aplus-input"
                  inputMode="decimal"
                  value={form.productSize.height}
                  onChange={(e) => patchProductSize({ height: sanitizeDecimalInput(e.target.value) })}
                />
                <Select
                  value={form.productSize.unit}
                  onChange={(v) => patchProductSize({ unit: v })}
                  options={SIZE_UNIT_OPTIONS}
                  className="aplus-select aplus-size-select"
                />
              </div>
            </section>

            <section className="aplus-section aplus-section-row" aria-label="地区与语言">
              <div className="aplus-field">
                <div className="aplus-section-label">
                  产品销售地区
                  <span className="aplus-required">*</span>
                </div>
                <Select value={form.audienceRegion} onChange={(v) => patch('audienceRegion', v)} options={REGION_OPTIONS} className="aplus-select w-full" />
              </div>
              <div className="aplus-field">
                <div className="aplus-section-label">
                  语言
                  <span className="aplus-required">*</span>
                </div>
                <Select value={form.language} onChange={(v) => patch('language', v)} options={LANGUAGE_OPTIONS} className="aplus-select w-full" />
              </div>
            </section>

            <section className="aplus-section" aria-label="套图方案">
              <div className="aplus-section-label">
                套图方案
                <span className="aplus-required">*</span>
                <span className="aplus-description">(可多选，至少选择1种)</span>
              </div>

              <div className="aplus-plan-v2-wrapper">
                <div className="aplus-plan-v2-row">
                  <div className="aplus-plan-v2-header">
                    <Checkbox
                      className="aplus-checkbox w-full"
                      checked={form.includeMainScheme}
                      onChange={(e) => patch('includeMainScheme', e.target.checked)}
                    >
                      主副套图
                    </Checkbox>
                  </div>
                  {form.includeMainScheme && (
                    <div className="aplus-plan-v2-content">
                      <div className="aplus-plan-v2-content-item">
                        <div className="aplus-plan-v2-content-item-title">图片比例</div>
                        <div className="aplus-ratio-btn-group aplus-plan-v2-btn-group">
                          {RATIO_OPTIONS.map((opt) => (
                            <Button
                              key={opt.value}
                              type="text"
                              className={`aplus-ratio-btn ${form.ratioMain === opt.value ? 'active' : ''}`}
                              onClick={() => patch('ratioMain', opt.value)}
                            >
                              {opt.label}
                            </Button>
                          ))}
                        </div>
                      </div>
                      <div className="aplus-plan-v2-content-item">
                        <div className="aplus-plan-v2-content-item-title">
                          生成张数
                          <span className="aplus-plan-v2-content-item-title-desc">（可选：2-10）</span>
                        </div>
                        <CountStepper value={form.mainSchemeCount} min={2} max={10} onChange={(v) => patch('mainSchemeCount', v)} />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="aplus-plan-v2-wrapper">
                <div className="aplus-plan-v2-row">
                  <div className="aplus-plan-v2-header">
                    <Checkbox
                      className="aplus-checkbox w-full"
                      checked={form.includeAdvancedScheme}
                      onChange={(e) => patch('includeAdvancedScheme', e.target.checked)}
                    >
                      高级 A+
                    </Checkbox>
                  </div>
                  {form.includeAdvancedScheme && (
                    <div className="aplus-plan-v2-content">
                      <div className="aplus-plan-v2-content-item">
                        <div className="aplus-plan-v2-content-item-title">
                          生成张数
                          <span className="aplus-plan-v2-content-item-title-desc">（可选：2-10）</span>
                        </div>
                        <CountStepper value={form.advancedSchemeCount} min={2} max={10} onChange={(v) => patch('advancedSchemeCount', v)} />
                      </div>
                      <Checkbox
                        className="aplus-checkbox"
                        checked={form.includeMobileAdvancedScheme}
                        onChange={(e) => patch('includeMobileAdvancedScheme', e.target.checked)}
                      >
                        同时生成移动端高级 A+
                      </Checkbox>
                    </div>
                  )}
                </div>
              </div>

              <div className="aplus-plan-v2-wrapper">
                <div className="aplus-plan-v2-row">
                  <div className="aplus-plan-v2-header">
                    <Checkbox
                      className="aplus-checkbox w-full"
                      checked={form.includeNormalScheme}
                      onChange={(e) => patch('includeNormalScheme', e.target.checked)}
                    >
                      普通 A+
                    </Checkbox>
                  </div>
                  {form.includeNormalScheme && (
                    <div className="aplus-plan-v2-content">
                      <div className="aplus-plan-v2-content-item">
                        <div className="aplus-plan-v2-content-item-title">
                          生成张数
                          <span className="aplus-plan-v2-content-item-title-desc">（可选：2-10）</span>
                        </div>
                        <CountStepper value={form.normalSchemeCount} min={2} max={10} onChange={(v) => patch('normalSchemeCount', v)} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="aplus-section" aria-label="图片分辨率">
              <div className="aplus-section-label">
                图片分辨率
                <span className="aplus-required">*</span>
              </div>
              <div className="aplus-ratio-btn-group aplus-ratio-grid-2">
                {RESOLUTION_OPTIONS.map((res) => (
                  <Button
                    key={res}
                    type="text"
                    className={`aplus-ratio-btn ${form.resolution === res ? 'active' : ''}`}
                    onClick={() => patch('resolution', res)}
                  >
                    {res}
                  </Button>
                ))}
              </div>
            </section>
          </div>

          <div className="aplus-drawer-footer">
            <Button
              type="primary"
              block
              loading={generating}
              disabled={generating}
              className="aplus-generate-btn"
              onClick={() => void handleGenerate()}
            >
              立即生成
            </Button>
          </div>
        </div>

        <div className="aplus-preview-panel">
          <div className="aplus-preview-card">
            <div className="aplus-preview-title">套图设计</div>
            <div className="aplus-preview-subtitle">上传产品图，AI 将自动识别产品外观并融入图片设计中</div>
            <img src={APLUS_PREVIEW_IMAGE} alt="A+ 预览图" className="aplus-preview-image" />
          </div>
        </div>
      </div>
    </Modal>
  );
}
