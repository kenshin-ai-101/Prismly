/**
 * [INPUT]: 依赖 react-image-crop、antd Modal、@xyflow/react、cropPresets 常量
 * [OUTPUT]: 对外提供 ImageCropModal 图片裁剪编辑器（SOURCE: ImageCropCreateModal / E6）
 * [POS]: canvas 图片裁剪弹窗，1280×840 + 右侧浮层侧栏，对齐原站结构与交互
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { Button, InputNumber, Modal, Segmented, Select, Slider, Spin, Tooltip, message } from 'antd';
import { LockOutlined, ReloadOutlined, UnlockOutlined } from '@ant-design/icons';
import { useReactFlow } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import ReactCrop, { centerCrop, makeAspectCrop, type Crop, type PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import type { CanvasNodeData } from '@/types';
import type { CropShape } from '@/types/canvasTools';
import {
  CROP_DEFAULT_RADIUS,
  CROP_MIN_SIZE,
  CROP_MODAL_HEIGHT,
  CROP_MODAL_WIDTH,
  CROP_PRESET_GROUPS,
  CROP_SIDEBAR_WIDTH,
  CROP_STAGE_PADDING,
  cropPresetMeta,
  cropPresetThumbAspect,
  type CropPreset,
} from '@/constants/cropPresets';
import { NODE_SIZE } from '@/store/canvasStore';

export interface CropModalState {
  open: boolean;
  nodeId: string;
  imageUrl: string;
  nodeLabel: string;
}

interface ImageCropModalProps {
  state: CropModalState;
  onClose: () => void;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
}

const STAGE_FALLBACK = {
  width: CROP_MODAL_WIDTH - CROP_SIDEBAR_WIDTH,
  height: CROP_MODAL_HEIGHT,
};

const SHAPE_OPTIONS = [
  {
    label: '方形',
    value: 'rect' as CropShape,
    icon: <div className="image-crop-shape-icon image-crop-shape-icon--rect" />,
  },
  {
    label: '圆角',
    value: 'rounded' as CropShape,
    icon: <div className="image-crop-shape-icon image-crop-shape-icon--rounded" />,
  },
  {
    label: '圆形',
    value: 'ellipse' as CropShape,
    icon: <div className="image-crop-shape-icon image-crop-shape-icon--ellipse" />,
  },
];

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

/** SOURCE: ay — 默认全图选区 */
function fullImageCrop(): Crop {
  return { unit: '%', x: 0, y: 0, width: 100, height: 100 };
}

function cropToPixels(crop: Crop, imgW: number, imgH: number): PixelCrop {
  const x = crop.x ?? 0;
  const y = crop.y ?? 0;
  const width = crop.width ?? 0;
  const height = crop.height ?? 0;
  return {
    unit: 'px',
    x: (x / 100) * imgW,
    y: (y / 100) * imgH,
    width: (width / 100) * imgW,
    height: (height / 100) * imgH,
  };
}

function cropFromPixelSize(
  current: Crop,
  natural: { width: number; height: number },
  pixelW: number,
  pixelH: number,
): Crop {
  const widthPct = clamp((pixelW / natural.width) * 100, 1, 100);
  const heightPct = clamp((pixelH / natural.height) * 100, 1, 100);
  const cx = (current.x ?? 0) + (current.width ?? 0) / 2;
  const cy = (current.y ?? 0) + (current.height ?? 0) / 2;
  return {
    unit: '%',
    width: widthPct,
    height: heightPct,
    x: clamp(cx - widthPct / 2, 0, 100 - widthPct),
    y: clamp(cy - heightPct / 2, 0, 100 - heightPct),
  };
}

function aspectCrop(aspect: number, imgW: number, imgH: number): Crop {
  return centerCrop(makeAspectCrop({ unit: '%', width: 90 }, aspect, imgW, imgH), imgW, imgH);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ImageCropModal({ state, onClose, setNodes }: ImageCropModalProps) {
  const { getNode } = useReactFlow();
  const maskId = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [resolvedUrl, setResolvedUrl] = useState('');
  const [imageError, setImageError] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [stageSize, setStageSize] = useState(STAGE_FALLBACK);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<Crop>();
  const [aspect, setAspect] = useState<number | undefined>(undefined);
  const [shape, setShape] = useState<CropShape>('rect');
  const [cornerRadius, setCornerRadius] = useState(CROP_DEFAULT_RADIUS);
  const [presetGroup, setPresetGroup] = useState(CROP_PRESET_GROUPS[0].value);
  const [activePresetLabel, setActivePresetLabel] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [editingField, setEditingField] = useState<'width' | 'height' | null>(null);
  const [draftSize, setDraftSize] = useState<{ width: number | null; height: number | null }>({
    width: null,
    height: null,
  });

  const activeGroup = useMemo(
    () => CROP_PRESET_GROUPS.find((g) => g.value === presetGroup) ?? CROP_PRESET_GROUPS[0],
    [presetGroup],
  );

  const maxCornerRadius = useMemo(
    () => (naturalSize.width > 0 ? Math.floor(Math.min(naturalSize.width, naturalSize.height) / 2) : 0),
    [naturalSize],
  );

  const activeCrop = completedCrop ?? crop;

  const pixelCrop = useMemo(() => {
    if (!activeCrop || naturalSize.width <= 0) return { width: 0, height: 0 };
    const px = cropToPixels(activeCrop, naturalSize.width, naturalSize.height);
    return { width: Math.round(px.width), height: Math.round(px.height) };
  }, [activeCrop, naturalSize]);

  const displaySize = useMemo(() => {
    if (naturalSize.width <= 0 || naturalSize.height <= 0) return { width: 0, height: 0 };
    const maxW = Math.max(stageSize.width - CROP_STAGE_PADDING * 2, 120);
    const maxH = Math.max(stageSize.height - CROP_STAGE_PADDING * 2, 120);
    const scale = Math.min(maxW / naturalSize.width, maxH / naturalSize.height);
    return { width: naturalSize.width * scale, height: naturalSize.height * scale };
  }, [naturalSize, stageSize]);

  const positionerStyle = useMemo((): CSSProperties => {
    if (!activeCrop || displaySize.width <= 0) {
      return { width: 0, height: 0, left: 0, top: 0, '--crop-radius': `${cornerRadius}px` } as CSSProperties;
    }
    const cx = (activeCrop.x ?? 0) + (activeCrop.width ?? 0) / 2;
    const cy = (activeCrop.y ?? 0) + (activeCrop.height ?? 0) / 2;
    return {
      width: displaySize.width,
      height: displaySize.height,
      left: stageSize.width / 2 - (cx / 100) * displaySize.width,
      top: stageSize.height / 2 - (cy / 100) * displaySize.height,
      '--crop-radius': `${cornerRadius}px`,
    } as CSSProperties;
  }, [activeCrop, displaySize, stageSize, cornerRadius]);

  const cropVisible = imageReady && !imageError && displaySize.width > 0 && !!activeCrop;

  const cropClassName = [
    'image-crop-create-crop',
    shape === 'rounded'
      ? 'image-crop-create-crop-shaped image-crop-create-crop-rounded ReactCrop--no-animate ReactCrop--circular-crop'
      : '',
    shape === 'ellipse' ? 'image-crop-create-crop-shaped image-crop-create-crop-ellipse' : '',
  ]
    .filter(Boolean)
    .join(' ');

  // ── 打开时重置 + blob 加载远程图 ──
  useEffect(() => {
    if (!state.open) return;

    setImageError(false);
    setImageReady(false);
    setNaturalSize({ width: 0, height: 0 });
    setCrop(undefined);
    setCompletedCrop(undefined);
    setAspect(undefined);
    setShape('rect');
    setCornerRadius(CROP_DEFAULT_RADIUS);
    setPresetGroup(CROP_PRESET_GROUPS[0].value);
    setActivePresetLabel(null);
    setEditingField(null);
    setDraftSize({ width: null, height: null });

    const isRemote = state.imageUrl.startsWith('http://') || state.imageUrl.startsWith('https://');
    if (!isRemote) {
      setResolvedUrl(state.imageUrl);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    void fetch(state.imageUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('图片加载失败');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const objectUrl = URL.createObjectURL(blob);
        blobUrlRef.current = objectUrl;
        setResolvedUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResolvedUrl(state.imageUrl);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [state.open, state.nodeId, state.imageUrl]);

  useEffect(() => {
    if (state.open) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, [state.open]);

  useLayoutEffect(() => {
    if (!state.open) return;
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.open]);

  const updateCrop = useCallback((next: Crop) => {
    setCrop(next);
    setCompletedCrop(next);
  }, []);

  const handleImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      const size = { width: img.naturalWidth, height: img.naturalHeight };
      setNaturalSize(size);
      setImageError(false);
      setImageReady(true);
      const initial = fullImageCrop();
      updateCrop(initial);
    },
    [updateCrop],
  );

  const handleImageError = useCallback(() => {
    setImageError(true);
    setImageReady(true);
    message.error('图片加载失败，请更换图片后重试');
  }, []);

  const applyPreset = useCallback(
    (preset: CropPreset) => {
      if (naturalSize.width <= 0) return;
      if (shape === 'ellipse') setShape('rect');
      setActivePresetLabel(preset.label);
      if (!preset.aspect) {
        setAspect(undefined);
        updateCrop(fullImageCrop());
        return;
      }
      setAspect(preset.aspect);
      updateCrop(aspectCrop(preset.aspect, naturalSize.width, naturalSize.height));
    },
    [naturalSize, shape, updateCrop],
  );

  const handleReset = useCallback(() => {
    if (naturalSize.width <= 0) return;
    setShape('rect');
    setCornerRadius(Math.min(CROP_DEFAULT_RADIUS, maxCornerRadius || CROP_DEFAULT_RADIUS));
    setAspect(undefined);
    setActivePresetLabel(null);
    updateCrop(fullImageCrop());
  }, [maxCornerRadius, naturalSize.width, updateCrop]);

  const toggleAspectLock = useCallback(() => {
    if (aspect) {
      setAspect(undefined);
      setActivePresetLabel(null);
      return;
    }
    if (!activeCrop || naturalSize.width <= 0) return;
    const px = cropToPixels(activeCrop, naturalSize.width, naturalSize.height);
    if (px.width > 0 && px.height > 0) {
      setAspect(px.width / px.height);
      setActivePresetLabel(null);
    }
  }, [aspect, activeCrop, naturalSize.width]);

  const handleShapeChange = useCallback(
    (next: CropShape) => {
      setShape(next);
      if (next === 'ellipse') {
        setAspect(1);
        setActivePresetLabel(null);
        if (naturalSize.width > 0) {
          updateCrop(aspectCrop(1, naturalSize.width, naturalSize.height));
        }
      }
    },
    [naturalSize, updateCrop],
  );

  const commitDimension = useCallback(
    (field: 'width' | 'height') => {
      const draft = draftSize[field];
      setEditingField(null);
      setDraftSize((prev) => ({ ...prev, [field]: null }));
      if (!activeCrop || !draft || naturalSize.width <= 0) return;

      let nextW = field === 'width' ? draft : pixelCrop.width;
      let nextH = field === 'height' ? draft : pixelCrop.height;

      if (aspect) {
        if (field === 'width') {
          nextH = nextW / aspect;
          if (nextH > naturalSize.height) {
            nextH = naturalSize.height;
            nextW = nextH * aspect;
          }
        } else {
          nextW = nextH * aspect;
          if (nextW > naturalSize.width) {
            nextW = naturalSize.width;
            nextH = nextW / aspect;
          }
        }
      }

      nextW = clamp(Math.round(nextW), 1, naturalSize.width);
      nextH = clamp(Math.round(nextH), 1, naturalSize.height);
      updateCrop(cropFromPixelSize(activeCrop, naturalSize, nextW, nextH));
      setActivePresetLabel(null);
    },
    [activeCrop, aspect, draftSize, naturalSize, pixelCrop.height, pixelCrop.width, updateCrop],
  );

  const handleConfirm = async () => {
    const img = imgRef.current;
    const c = activeCrop;
    if (!img || !c || (c.width ?? 0) <= 0 || (c.height ?? 0) <= 0) {
      message.warning('请先选择裁剪区域');
      return;
    }
    setProcessing(true);
    try {
      const px = cropToPixels(c, img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(px.width);
      canvas.height = Math.round(px.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const radius = shape === 'rounded' ? clamp(cornerRadius, 0, maxCornerRadius) : 0;
      if (shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(px.width / 2, px.height / 2, px.width / 2, px.height / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      } else if (shape === 'rounded' && radius > 0) {
        roundRectPath(ctx, 0, 0, px.width, px.height, radius);
        ctx.clip();
      }

      ctx.drawImage(img, px.x, px.y, px.width, px.height, 0, 0, px.width, px.height);
      const croppedUrl = canvas.toDataURL('image/png');

      const source = getNode(state.nodeId);
      const basePos = source?.position ?? { x: 0, y: 0 };
      setNodes((nds) => [
        ...nds,
        {
          id: `imageNode-crop-${Date.now()}`,
          type: 'imageNode',
          position: { x: basePos.x + 80, y: basePos.y },
          data: {
            type: 'image',
            label: `${state.nodeLabel}-裁剪`,
            prompt: '',
            width: NODE_SIZE.image.width,
            height: NODE_SIZE.image.height,
            imageUrl: croppedUrl,
          },
        } as Node<CanvasNodeData>,
      ]);
      onClose();
    } catch {
      message.error('图片裁剪失败，请重试');
    } finally {
      setProcessing(false);
    }
  };

  const renderSelectionAddon = () => {
    if (pixelCrop.width <= 0) return null;
    const w = pixelCrop.width;
    const h = pixelCrop.height;
    const r = clamp(cornerRadius, 0, Math.min(w, h) / 2);
    const showShape = shape === 'rounded' || shape === 'ellipse';
    const pad = 0;
    return (
      <>
        {showShape && (
          <svg
            aria-hidden
            className="image-crop-create-shape-mask"
            width="100%"
            height="100%"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
          >
            <defs>
              <mask id={maskId}>
                <rect width="100%" height="100%" fill="white" />
                {shape === 'ellipse' ? (
                  <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="black" />
                ) : (
                  <rect width="100%" height="100%" rx={r} ry={r} fill="black" />
                )}
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="black"
              fillOpacity={shape === 'ellipse' ? 0 : 0.5}
              mask={`url(#${maskId})`}
            />
            {shape === 'ellipse' ? (
              <ellipse
                className="image-crop-create-shape-mask-border"
                cx={w / 2}
                cy={h / 2}
                rx={Math.max(w / 2 - pad, 0)}
                ry={Math.max(h / 2 - pad, 0)}
              />
            ) : (
              <rect
                className="image-crop-create-shape-mask-border"
                x={pad}
                y={pad}
                width={Math.max(w - pad * 2, 0)}
                height={Math.max(h - pad * 2, 0)}
                rx={Math.max(r - pad, 0)}
                ry={Math.max(r - pad, 0)}
              />
            )}
          </svg>
        )}
        <div className="image-crop-create-size-badge">
          <span>宽: {pixelCrop.width}px</span>
          <span>高: {pixelCrop.height}px</span>
        </div>
      </>
    );
  };

  return (
    <Modal
      open={state.open}
      onCancel={onClose}
      footer={null}
      closable={false}
      centered
      destroyOnHidden
      width={CROP_MODAL_WIDTH}
      className="image-crop-modal"
      mask={{ closable: false }}
      classNames={{
        container: 'image-crop-modal-container',
        body: 'image-crop-modal-body-wrap',
      }}
    >
      <div className="image-crop-modal-layout" style={{ height: CROP_MODAL_HEIGHT }}>
        <div className="image-crop-modal-stage-column">
          <div ref={stageRef} className="image-crop-create-stage">
            {(!cropVisible || imageError) && resolvedUrl && (
              <div className="image-crop-modal-loading">
                {imageError ? '图片加载失败' : <Spin />}
              </div>
            )}
            {cropVisible && resolvedUrl && (
              <div className="image-crop-create-positioner" style={positionerStyle}>
                <ReactCrop
                  crop={crop}
                  aspect={aspect}
                  circularCrop={shape === 'ellipse'}
                  minWidth={CROP_MIN_SIZE}
                  minHeight={CROP_MIN_SIZE}
                  ruleOfThirds
                  className={cropClassName}
                  style={{ width: displaySize.width, height: displaySize.height }}
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  onComplete={(_, percentCrop) => setCompletedCrop(percentCrop)}
                  renderSelectionAddon={renderSelectionAddon}
                >
                  <img
                    ref={imgRef}
                    src={resolvedUrl}
                    alt="裁剪图片"
                    className="image-crop-create-image"
                    style={{
                      width: displaySize.width,
                      height: displaySize.height,
                      maxWidth: 'none',
                      maxHeight: 'none',
                    }}
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                    draggable={false}
                  />
                </ReactCrop>
              </div>
            )}
            {resolvedUrl && !imageReady && !imageError && (
              <img
                src={resolvedUrl}
                alt=""
                className="hidden"
                onLoad={handleImageLoad}
                onError={handleImageError}
              />
            )}
          </div>
        </div>

        <aside className="image-crop-sidebar" style={{ width: CROP_SIDEBAR_WIDTH }}>
          <div className="image-crop-sidebar-body">
            <div className="image-crop-block">
              <div className="image-crop-block-head">
                <span>裁剪尺寸（px）</span>
                <Button type="text" icon={<ReloadOutlined />} className="image-crop-reset-btn" onClick={handleReset}>
                  重置
                </Button>
              </div>
              <div className="image-crop-size-row">
                <div className="image-crop-size-field">
                  <span className="image-crop-size-label">W</span>
                  <InputNumber
                    min={1}
                    max={naturalSize.width || undefined}
                    controls={false}
                    variant="borderless"
                    className="image-crop-size-input"
                    value={editingField === 'width' ? draftSize.width : pixelCrop.width || null}
                    onFocus={() => setEditingField('width')}
                    onChange={(v) => setDraftSize((s) => ({ ...s, width: v }))}
                    onBlur={() => commitDimension('width')}
                    onPressEnter={() => commitDimension('width')}
                  />
                </div>
                <Tooltip title={aspect ? '已锁定比例' : '未锁定比例'}>
                  <Button
                    type="text"
                    aria-label="锁定比例"
                    aria-pressed={!!aspect}
                    icon={aspect ? <LockOutlined /> : <UnlockOutlined />}
                    className={`image-crop-lock-btn ${aspect ? 'active' : ''}`}
                    disabled={!cropVisible}
                    onClick={toggleAspectLock}
                  />
                </Tooltip>
                <div className="image-crop-size-field">
                  <span className="image-crop-size-label">H</span>
                  <InputNumber
                    min={1}
                    max={naturalSize.height || undefined}
                    controls={false}
                    variant="borderless"
                    className="image-crop-size-input"
                    value={editingField === 'height' ? draftSize.height : pixelCrop.height || null}
                    onFocus={() => setEditingField('height')}
                    onChange={(v) => setDraftSize((s) => ({ ...s, height: v }))}
                    onBlur={() => commitDimension('height')}
                    onPressEnter={() => commitDimension('height')}
                  />
                </div>
              </div>
            </div>

            <div className="image-crop-block">
              <div className="image-crop-block-label">裁剪形状</div>
              <Segmented block options={SHAPE_OPTIONS} value={shape} onChange={(v) => handleShapeChange(v as CropShape)} />
            </div>

            {shape === 'rounded' && (
              <div className="image-crop-block image-crop-block--radius">
                <div className="image-crop-block-head">
                  <span>圆角（px）</span>
                  <div className="image-crop-radius-field">
                    <InputNumber
                      min={0}
                      max={maxCornerRadius}
                      controls={false}
                      variant="borderless"
                      className="image-crop-radius-input"
                      value={cornerRadius}
                      disabled={maxCornerRadius <= 0}
                      onChange={(v) => setCornerRadius(clamp(v ?? 0, 0, maxCornerRadius))}
                    />
                    <span>px</span>
                  </div>
                </div>
                <Slider min={0} max={maxCornerRadius} value={cornerRadius} onChange={setCornerRadius} />
              </div>
            )}

            <div className="image-crop-block image-crop-block--presets">
              <div className="image-crop-preset-head">
                <span className="image-crop-preset-head-label">预设</span>
                <Select
                  value={presetGroup}
                  variant="borderless"
                  className="image-crop-preset-select"
                  popupMatchSelectWidth={false}
                  options={CROP_PRESET_GROUPS.map((g) => ({ label: g.label, value: g.value }))}
                  onChange={(v) => {
                    setPresetGroup(v);
                    setActivePresetLabel(null);
                  }}
                />
              </div>
              <div className="image-crop-preset-list">
                {activeGroup.presets.map((preset) => {
                  const active = activePresetLabel === preset.label;
                  const thumbAspect = cropPresetThumbAspect(preset, naturalSize);
                  const meta = cropPresetMeta(preset);
                  return (
                    <button
                      key={`${preset.label}-${preset.ratioLabel}`}
                      type="button"
                      className={`image-crop-preset-item ${active ? 'active' : ''}`}
                      onClick={() => applyPreset(preset)}
                    >
                      <div className="image-crop-preset-thumb-wrap">
                        <div
                          className={`image-crop-preset-thumb ${thumbAspect >= 1 ? 'is-wide' : 'is-tall'}`}
                          style={{ aspectRatio: thumbAspect >= 1 ? `${thumbAspect} / 1` : `1 / ${1 / thumbAspect}` }}
                        />
                      </div>
                      <span className="image-crop-preset-text">
                        <span>{preset.label}</span>
                        {meta ? <span className="image-crop-preset-meta">{meta}</span> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="image-crop-footer">
            <Button type="text" className="image-crop-cancel-btn" onClick={onClose} disabled={processing}>
              取消
            </Button>
            <Button
              type="text"
              className="image-crop-confirm-btn"
              loading={processing}
              disabled={!cropVisible}
              onClick={() => void handleConfirm()}
            >
              确定
            </Button>
          </div>
        </aside>
      </div>
    </Modal>
  );
}
