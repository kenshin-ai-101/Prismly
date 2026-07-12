/**
 * [INPUT]: 依赖 antd Popover、canvasModels 类型、modelParams
 * [OUTPUT]: 对外提供 PromptParamsPopover（宽高比/分辨率/画质/张数参数面板）
 * [POS]: NodePromptPanel 的参数 Popover，对齐原站 Nq + Aq 组合
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Popover } from 'antd';
import type { CanvasModelRecord, ModelParamConfig } from '@/types/canvasModels';
import { IMAGE_GENERATION_COUNTS } from '@/types/canvasModels';
import { listEditableParams } from '@/utils/modelParams';

function AspectRatioIcon({ value }: { value: string }) {
  let w = 1;
  let h = 1;
  if (value !== 'auto' && value.includes(':')) {
    const [rw, rh] = value.split(':').map(Number);
    if (rw && rh) {
      w = rw;
      h = rh;
    }
  }
  const max = 18;
  const scale = max / Math.max(w, h);
  const width = Math.max(6, Math.round(w * scale));
  const height = Math.max(6, Math.round(h * scale));
  return (
    <span
      className="prompt-ratio-icon"
      style={{ width, height }}
      aria-hidden
    />
  );
}

function SegmentedPicker({
  label,
  options,
  value,
  disabled,
  onChange,
  variant = 'text',
}: {
  label: string;
  options: Array<{ label: string; value: string | number }>;
  value: string | number | undefined;
  disabled?: boolean;
  onChange: (v: string | number) => void;
  variant?: 'text' | 'ratio';
}) {
  return (
    <div className="prompt-param-block">
      <div className="prompt-param-label">{label}</div>
      {variant === 'ratio' ? (
        <div className="prompt-ratio-grid">
          {options.map((opt) => {
            const active = String(value) === String(opt.value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                disabled={disabled}
                className={`prompt-ratio-item ${active ? 'active' : ''}`}
                onClick={() => onChange(opt.value)}
              >
                <AspectRatioIcon value={String(opt.value)} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="prompt-segmented">
          {options.map((opt) => {
            const active = String(value) === String(opt.value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                disabled={disabled}
                className={`prompt-segmented-item ${active ? 'active' : ''}`}
                onClick={() => onChange(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function renderParamField(
  key: string,
  config: ModelParamConfig,
  value: string | number | undefined,
  disabled: boolean,
  onChange: (key: string, val: string | number) => void,
) {
  const options = (config.options ?? []).map((o) => ({ label: String(o.label), value: o.value }));
  if (!options.length) return null;
  const isRatio = key === 'aspectRatio';
  return (
    <SegmentedPicker
      key={key}
      label={config.label ?? key}
      options={options}
      value={value}
      disabled={disabled}
      variant={isRatio ? 'ratio' : 'text'}
      onChange={(v) => onChange(key, v)}
    />
  );
}

interface PromptParamsPopoverProps {
  model: CanvasModelRecord | null;
  mediaType: 'image' | 'video';
  params: Record<string, string | number>;
  count: number;
  loading?: boolean;
  summary: string;
  onParamsChange: (next: Record<string, string | number>) => void;
  onCountChange: (count: number) => void;
}

export function PromptParamsPopover({
  model,
  mediaType,
  params,
  count,
  loading,
  summary,
  onParamsChange,
  onCountChange,
}: PromptParamsPopoverProps) {
  const fields = listEditableParams(model);
  if (!fields.length && mediaType !== 'image') return null;

  const content = (
    <div className="prompt-params-popover nodrag nopan nowheel">
      {fields.map(({ key, config }) =>
        renderParamField(key, config, params[key], !!loading, (k, v) =>
          onParamsChange({ ...params, [k]: v }),
        ),
      )}
      {mediaType === 'image' && (
        <div className="prompt-param-block">
          <div className="prompt-param-label">生成张数</div>
          <div className="prompt-segmented prompt-segmented-count">
            {IMAGE_GENERATION_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                disabled={loading}
                className={`prompt-segmented-item ${count === n ? 'active' : ''}`}
                onClick={() => onCountChange(n)}
              >
                {n}张
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement="top"
      arrow={false}
      content={content}
      overlayClassName="prompt-params-popover-root"
    >
      <button type="button" className="prompt-params-trigger nodrag nopan" disabled={loading}>
        <span className="prompt-params-trigger-text">{summary || '参数'}</span>
      </button>
    </Popover>
  );
}
