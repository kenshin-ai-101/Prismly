/**
 * [INPUT]: 依赖 antd Modal、@xyflow/react、CropShape 类型
 * [OUTPUT]: 对外提供 ImageCropModal 图片裁剪编辑器
 * [POS]: canvas 图片裁剪弹窗，对齐原站 E6/handleOpenImageCrop
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Button, Modal, Segmented } from 'antd';
import { useReactFlow } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CropShape } from '@/types/canvasTools';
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

const SHAPE_OPTIONS: { label: string; value: CropShape }[] = [
  { label: '方形', value: 'rect' },
  { label: '圆角', value: 'rounded' },
  { label: '圆形', value: 'ellipse' },
];

export function ImageCropModal({ state, onClose, setNodes }: ImageCropModalProps) {
  const { getNode } = useReactFlow();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shape, setShape] = useState<CropShape>('rect');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!state.open) return;
    setShape('rect');
  }, [state.open, state.nodeId]);

  const handleConfirm = async () => {
    if (!state.imageUrl) return;
    setProcessing(true);
    try {
      const img = await loadImage(state.imageUrl);
      const canvas = canvasRef.current ?? document.createElement('canvas');
      const size = Math.min(img.width, img.height, 800);
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      ctx.clearRect(0, 0, size, size);

      if (shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(size / 2, size / 2, size / 2, size / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      } else if (shape === 'rounded') {
        roundRect(ctx, 0, 0, size, size, size * 0.12);
        ctx.clip();
      }

      ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
      const croppedUrl = canvas.toDataURL('image/png');

      const source = getNode(state.nodeId);
      const basePos = source?.position ?? { x: 0, y: 0 };
      const newNode: Node<CanvasNodeData> = {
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
      };
      setNodes((nds) => [...nds, newNode]);
      onClose();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      open={state.open}
      onCancel={onClose}
      width={720}
      centered
      destroyOnHidden
      className="image-crop-modal"
      title="图片裁剪"
      footer={[
        <Button key="cancel" onClick={onClose}>
          取消
        </Button>,
        <Button key="ok" type="primary" loading={processing} onClick={() => void handleConfirm()}>
          确认裁剪
        </Button>,
      ]}
    >
      <div className="image-crop-modal-body">
        <Segmented
          value={shape}
          onChange={(v) => setShape(v as CropShape)}
          options={SHAPE_OPTIONS}
          className="mb-4"
        />
        <div className={`image-crop-create-stage shape-${shape}`}>
          {state.imageUrl ? (
            <img src={state.imageUrl} alt="" className="image-crop-create-preview" />
          ) : null}
          <span className="image-crop-create-size-badge">1:1</span>
        </div>
        <canvas ref={canvasRef} className="hidden" aria-hidden />
      </div>
    </Modal>
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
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
