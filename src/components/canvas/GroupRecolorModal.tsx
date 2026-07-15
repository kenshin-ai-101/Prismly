/**
 * [INPUT]: 依赖 antd Modal/ColorPicker、ProductColorPayload
 * [OUTPUT]: 对外提供 GroupRecolorModal（Kne 分组换色）
 * [POS]: canvas「批量换色」弹窗，复用 productColor 表单语义（对齐原站 Iie）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Button, ColorPicker, Input, Modal, Radio } from 'antd';
import { ASPECT_RATIO_OPTIONS } from '@/constants/canvasTools';
import type { ProductColorPayload } from '@/types/canvasTools';

const { TextArea } = Input;

interface GroupRecolorModalProps {
  open: boolean;
  groupLabel?: string;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (payload: ProductColorPayload) => void | Promise<void>;
}

export function GroupRecolorModal({
  open,
  groupLabel,
  loading = false,
  onClose,
  onSubmit,
}: GroupRecolorModalProps) {
  const [mode, setMode] = useState<ProductColorPayload['mode']>('color');
  const [color, setColor] = useState('#195c48');
  const [text, setText] = useState('');
  const [ratio, setRatio] = useState('按照原图比例');

  useEffect(() => {
    if (!open) return;
    setMode('color');
    setColor('#195c48');
    setText('');
    setRatio('按照原图比例');
  }, [open]);

  const handleOk = () => {
    void onSubmit({
      mode,
      color: mode === 'color' ? color : undefined,
      text: mode === 'text' ? text.trim() : undefined,
      ratio,
    });
  };

  return (
    <Modal
      title={`批量换色${groupLabel ? ` · ${groupLabel}` : ''}`}
      open={open}
      onCancel={onClose}
      width={520}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          取消
        </Button>,
        <Button key="ok" type="primary" loading={loading} onClick={handleOk}>
          开始换色
        </Button>,
      ]}
    >
      <p className="text-sm text-[var(--theme-text-color-2)] mb-4">
        将克隆当前分组内的图片节点并批量换色，原分组保持不变。
      </p>

      <div className="flex flex-col gap-4">
        <div>
          <div className="text-sm font-medium mb-2">换色方式</div>
          <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
            <Radio value="color">指定颜色</Radio>
            <Radio value="text">文本描述</Radio>
          </Radio.Group>
        </div>

        {mode === 'color' ? (
          <div>
            <div className="text-sm font-medium mb-2">目标颜色</div>
            <ColorPicker value={color} onChange={(_, hex) => setColor(hex)} showText />
          </div>
        ) : (
          <div>
            <div className="text-sm font-medium mb-2">颜色描述</div>
            <TextArea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="例如：莫兰迪绿、浅香槟金"
            />
          </div>
        )}

        <div>
          <div className="text-sm font-medium mb-2">输出比例</div>
          <Radio.Group
            value={ratio}
            onChange={(e) => setRatio(e.target.value)}
            className="flex flex-wrap gap-2"
          >
            {ASPECT_RATIO_OPTIONS.map((opt) => (
              <Radio.Button key={opt.value} value={opt.value}>
                {opt.label}
              </Radio.Button>
            ))}
          </Radio.Group>
        </div>
      </div>
    </Modal>
  );
}
