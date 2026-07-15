/**
 * [INPUT]: 依赖 antd Modal、平台修饰键探测
 * [OUTPUT]: 对外提供 CanvasShortcutsModal
 * [POS]: 对齐原站 ose 快捷键弹窗（SOURCE: uy 列表）；由右下角帮助菜单打开
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Modal } from 'antd';

const IS_APPLE = /Mac|iPhone|iPad|iPod/.test(
  typeof navigator !== 'undefined' ? navigator.userAgent : '',
);
const MOD = IS_APPLE ? '⌘' : 'Ctrl';
const SHIFT = IS_APPLE ? '⇧' : 'Shift';

interface ShortcutItem {
  title: string;
  keys: string[];
}

interface ShortcutSection {
  title: string;
  items: ShortcutItem[];
}

/** SOURCE: uy — 快捷键清单 */
const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    title: '基础',
    items: [
      { title: '删除', keys: ['⌫'] },
      { title: '撤销', keys: [MOD, 'Z'] },
      { title: '重做', keys: [SHIFT, MOD, 'Z'] },
      { title: '复制', keys: [MOD, 'C'] },
      { title: '粘贴', keys: [MOD, 'V'] },
      { title: '图片标注', keys: [MOD, '鼠标左键'] },
    ],
  },
  {
    title: '分组',
    items: [
      { title: '创建分组', keys: [MOD, 'G'] },
      { title: '解除分组', keys: [MOD, SHIFT, 'G'] },
    ],
  },
  {
    title: '工具',
    items: [
      { title: '选择工具', keys: ['V'] },
      { title: '平移工具', keys: ['H'] },
      { title: '标注工具', keys: ['M'] },
    ],
  },
  {
    title: '画布',
    items: [
      { title: '移动画布', keys: ['Space', '鼠标左键'] },
      { title: '缩放画布', keys: [MOD, '滚轮'] },
    ],
  },
];

function KeyCap({ label }: { label: string }) {
  return (
    <div className="canvas-shortcut-key">
      {label}
    </div>
  );
}

function ShortcutSectionView({ section }: { section: ShortcutSection }) {
  return (
    <div>
      <div className="canvas-shortcut-section-title">{section.title}</div>
      <div className="canvas-shortcut-section-list">
        {section.items.map((item) => (
          <div key={item.title} className="canvas-shortcut-row">
            <span className="canvas-shortcut-label">{item.title}</span>
            <div className="canvas-shortcut-keys">
              {item.keys.map((key, i) => (
                <KeyCap key={`${item.title}-${i}`} label={key} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CanvasShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function CanvasShortcutsModal({ open, onClose }: CanvasShortcutsModalProps) {
  const [basic, ...rest] = SHORTCUT_SECTIONS;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="快捷键"
      footer={null}
      centered
      width={560}
      destroyOnHidden
    >
      <div className="canvas-shortcuts-modal-body">
        <div className="canvas-shortcuts-col">
          <ShortcutSectionView section={basic} />
        </div>
        <div className="canvas-shortcuts-divider" />
        <div className="canvas-shortcuts-col canvas-shortcuts-col-stack">
          {rest.map((section) => (
            <ShortcutSectionView key={section.title} section={section} />
          ))}
        </div>
      </div>
    </Modal>
  );
}
