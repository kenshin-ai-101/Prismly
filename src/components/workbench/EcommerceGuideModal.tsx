/**
 * [INPUT]: 依赖 antd Modal/Checkbox/Button；引导图走本地 /images/ecom_guide
 * [OUTPUT]: 对外提供 EcommerceGuideModal、shouldShowEcommerceGuide
 * [POS]: workbench 电商工具引导弹窗（SOURCE: B1e）；桌面 img-box 886×470，container≈934×583
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { Button, Checkbox, Modal } from 'antd';
import { resolveMediaUrl } from '@/utils/mediaUrl';

const GUIDE_DISMISS_KEY = 'guide-modal-dont-show';

export interface EcommerceGuideTarget {
  seed: string;
  title: string;
  image: string;
}

interface EcommerceGuideModalProps {
  open: boolean;
  title: string;
  image: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function shouldShowEcommerceGuide() {
  return localStorage.getItem(GUIDE_DISMISS_KEY) !== 'true';
}

/** SOURCE: bundle B1e — width=auto centered guide-modal */
export function EcommerceGuideModal({
  open,
  title,
  image,
  onConfirm,
  onCancel,
}: EcommerceGuideModalProps) {
  const [dontShow, setDontShow] = useState(false);

  const persistDismiss = () => {
    if (dontShow) localStorage.setItem(GUIDE_DISMISS_KEY, 'true');
  };

  const handleConfirm = () => {
    persistDismiss();
    onConfirm();
  };

  const handleCancel = () => {
    persistDismiss();
    onCancel();
  };

  return (
    <Modal
      open={open}
      title={null}
      onOk={handleConfirm}
      onCancel={handleCancel}
      cancelText="下次再看"
      width="auto"
      centered
      className="guide-modal"
      destroyOnHidden
      footer={null}
    >
      <div className="guide-content">
        <div className="guide-img-box">
          <img src={resolveMediaUrl(image)} alt="" className="block select-none pointer-events-none" />
        </div>
        <div className="flex items-center pt-5 guide-checkbox-row">
          <div className="mr-auto">
            <Checkbox
              className="ml-2 font-normal"
              checked={dontShow}
              onChange={(e) => setDontShow(e.target.checked)}
            >
              当前版本不再提示
            </Checkbox>
          </div>
          <Button
            type="link"
            className="text-[var(--theme-text-color-2)] hover:text-[var(--theme-text-base)] h-9"
            onClick={handleCancel}
          >
            下次再看
          </Button>
          <Button
            type="primary"
            className="h-9 px-4 text-sm hover:opacity-90 hover:text-white rounded-full border-0"
            onClick={handleConfirm}
          >
            立即体验：AI {title}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
