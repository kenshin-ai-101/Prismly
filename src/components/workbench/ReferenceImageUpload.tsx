/**
 * [INPUT]: 依赖 antd App/Button/Popover、UploadOutlined、IconToolbarAssets、LibraryAssetsPanel；复用 asset-source-popover 去壳
 * [OUTPUT]: 对外提供 ReferenceImageUpload、ReferenceImageUploadHandle
 * [POS]: workbench Agent 输入区参考图上传，SOURCE: bundle vM + bv；菜单本地/素材库双源，Popover container 去壳避免双层叠影
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { App, Button, Popover } from 'antd';
import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import type { LibraryAsset } from '@/types';
import { LibraryAssetsPanel } from '@/components/canvas/LibraryAssetsPanel';
import { IconToolbarAssets } from '@/components/canvas/CanvasToolbarIcons';

const CARD_GAP = 5;
const MAX_ITEMS = 5;
const ROTATE_EXPANDED = [-8, 5, -8, 5, -8, 4, -8, 4, -8, 5];
const ROTATE_STACKED = [-8, 4, -22, 8, -8, 4, -7, 4, -8, 8];

type MenuView = 'menu' | 'library';

export interface ReferenceImageItem {
  id: string;
  url: string;
  loading?: boolean;
}

export interface ReferenceImageUploadHandle {
  setRemoteUrls: (urls: string[]) => void;
  addFiles: (files: File[]) => void;
  clear: () => void;
}

interface ReferenceImageUploadProps {
  disabled?: boolean;
  maxItems?: number;
  onChange?: (urls: string[]) => void;
}

function StackSlot({
  index,
  expand,
  rotate,
  isUpload,
  showClose,
  onClose,
  children,
}: {
  index: number;
  expand: boolean;
  rotate: number;
  isUpload?: boolean;
  showClose?: boolean;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="absolute top-0 left-0 w-12 h-16 transition-all duration-200"
      style={{
        transform: `translateX(${expand ? index * (48 + CARD_GAP) : 0}px)`,
        ['--rotate' as string]: `${rotate}deg`,
      }}
    >
      <div
        className={`relative size-full transition-all duration-200 group
          ${(!isUpload || expand) ? 'rotate-[var(--rotate)]' : ''}
          ${expand ? 'hover:scale-125 hover:-translate-y-2' : ''}`}
      >
        {children}
        {showClose && onClose && (
          <div className="absolute top-0.5 right-0.5 px-1 translate-x-1/2 -translate-y-1/2">
            <Button
              type="text"
              className="size-4 grid place-items-center bg-[#22252A] rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 border-none p-0 min-w-0"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              icon={<PlusOutlined className="text-[#9CA6AD] text-[10px] block rotate-45" />}
              aria-label="移除参考图"
            />
          </div>
        )}
      </div>
    </div>
  );
}

let idSeq = 0;
function nextId() {
  idSeq += 1;
  return `ref-${idSeq}`;
}

export const ReferenceImageUpload = forwardRef<ReferenceImageUploadHandle, ReferenceImageUploadProps>(
  function ReferenceImageUpload({ disabled = false, maxItems = MAX_ITEMS, onChange }, ref) {
    const { message } = App.useApp();
    const [items, setItems] = useState<ReferenceImageItem[]>([]);
    const [hovered, setHovered] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [view, setView] = useState<MenuView>('menu');
    const fileRef = useRef<HTMLInputElement>(null);
    const hoverLock = useRef(false);
    const itemsRef = useRef(items);
    itemsRef.current = items;

    const notify = useCallback(
      (next: ReferenceImageItem[]) => {
        onChange?.(next.filter((i) => !i.loading).map((i) => i.url));
      },
      [onChange],
    );

    const closeMenu = useCallback(() => {
      setMenuOpen(false);
      setView('menu');
      if (!hoverLock.current) setHovered(false);
    }, []);

    const addFiles = useCallback(
      (files: File[]) => {
        if (disabled) return;
        setItems((prev) => {
          const room = maxItems - prev.length;
          if (room <= 0) return prev;
          const imageFiles = files.filter((f) => f.type.startsWith('image/')).slice(0, room);
          if (imageFiles.length === 0) return prev;
          const added = imageFiles.map((file) => ({
            id: nextId(),
            url: URL.createObjectURL(file),
            loading: false,
          }));
          const next = [...prev, ...added].slice(0, maxItems);
          notify(next);
          return next;
        });
      },
      [disabled, maxItems, notify],
    );

    const clear = useCallback(() => {
      setItems((prev) => {
        prev.forEach((item) => {
          if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
        });
        return [];
      });
      notify([]);
    }, [notify]);

    const setRemoteUrls = useCallback(
      (urls: string[]) => {
        setItems((prev) => {
          prev.forEach((item) => {
            if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
          });
          const next = urls.slice(0, maxItems).map((url) => ({
            id: nextId(),
            url,
            loading: false,
          }));
          notify(next);
          return next;
        });
      },
      [maxItems, notify],
    );

    useImperativeHandle(ref, () => ({ setRemoteUrls, addFiles, clear }), [setRemoteUrls, addFiles, clear]);

    useEffect(
      () => () => {
        setItems((prev) => {
          prev.forEach((item) => {
            if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
          });
          return prev;
        });
      },
      [],
    );

    const removeAt = (index: number) => {
      setItems((prev) => {
        const target = prev[index];
        if (target?.url.startsWith('blob:')) URL.revokeObjectURL(target.url);
        const next = prev.filter((_, i) => i !== index);
        notify(next);
        return next;
      });
    };

    const showUpload = items.length < maxItems;
    const slotCount = items.length + (showUpload ? 1 : 0);
    const expand = items.length === 0 || hovered;
    const rotatePreset = expand ? ROTATE_EXPANDED : ROTATE_STACKED;
    const trackWidth = expand ? (48 + CARD_GAP) * Math.max(1, slotCount) : '100%';

    const handleMouseEnter = () => {
      if (items.length > 0) {
        hoverLock.current = true;
        if (!menuOpen) setHovered(true);
      }
    };

    const handleMouseLeave = () => {
      if (items.length > 0) {
        hoverLock.current = false;
        if (!menuOpen) setHovered(false);
      }
    };

    const pickLocal = () => {
      fileRef.current?.click();
      closeMenu();
    };

    /** SOURCE: vM onApplyLibraryAsset — 未满上限可连选，填满最后一格才关菜单 */
    const applyLibraryAsset = useCallback(
      (asset: LibraryAsset) => {
        if (disabled) return;
        const room = maxItems - itemsRef.current.length;
        if (room <= 0) {
          message.warning('已达参考图数量上限');
          return;
        }
        if (!asset.url) {
          message.warning('素材缺少地址');
          return;
        }
        if (asset.type !== 'image') {
          message.warning('当前素材类型暂不支持作为参考图');
          return;
        }
        const isLast = room === 1;
        setItems((prev) => {
          if (prev.length >= maxItems) return prev;
          const next = [...prev, { id: nextId(), url: asset.url, loading: false }];
          notify(next);
          return next;
        });
        message.success('已添加参考图');
        if (isLast) closeMenu();
      },
      [closeMenu, disabled, maxItems, message, notify],
    );

    const uploadBtnClass = expand
      ? 'size-full right-0 bottom-0 rounded-xs'
      : 'w-7 h-7 -right-2 -bottom-2 rounded-[99px]';

    const menuItemClass =
      'h-10 text-xs px-2 rounded-xl justify-start hover:bg-[var(--theme-bg-gray)]';

    const popoverContent =
      view === 'menu' ? (
        <div className="flex flex-col p-2 min-w-36 rounded-3xl bg-[var(--theme-bg-base)] border border-[var(--theme-border-base)]">
          <div className="text-xs text-[var(--theme-text-color-2)] ml-2 my-1">添加图片</div>
          <Button type="text" className={menuItemClass} icon={<UploadOutlined className="text-xl" />} onClick={pickLocal}>
            本地上传
          </Button>
          <Button
            type="text"
            className={menuItemClass}
            icon={<IconToolbarAssets className="text-xl" />}
            onClick={() => setView('library')}
          >
            素材库
          </Button>
        </div>
      ) : (
        <div className="border border-[var(--theme-border-base)] rounded-2xl overflow-hidden">
          <LibraryAssetsPanel onApply={applyLibraryAsset} filter="image" />
        </div>
      );

    return (
      <div className="relative w-12 h-16 m-2 z-[1]">
        <div
          className="relative h-full min-w-12"
          style={{ width: typeof trackWidth === 'number' ? `${trackWidth}px` : trackWidth }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {items.map((item, index) => (
            <StackSlot
              key={item.id}
              index={index}
              expand={expand}
              rotate={rotatePreset[index % rotatePreset.length] ?? 0}
              showClose
              onClose={() => removeAt(index)}
            >
              <button
                type="button"
                className="relative size-full p-0 border-0 rounded-xs overflow-hidden cursor-pointer bg-[#F1F1F1]"
              >
                <img
                  src={item.url}
                  alt=""
                  className={`size-full object-cover pointer-events-none ${item.loading ? 'opacity-30' : 'opacity-100'}`}
                />
              </button>
            </StackSlot>
          ))}

          {showUpload && (
            <StackSlot
              index={items.length}
              expand={expand}
              rotate={rotatePreset[items.length % rotatePreset.length] ?? 0}
              isUpload
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                aria-hidden
                onChange={(e) => {
                  const list = e.target.files;
                  if (list?.length) addFiles(Array.from(list));
                  e.target.value = '';
                }}
              />
              <Popover
                trigger="click"
                placement="bottomLeft"
                arrow={false}
                destroyOnHidden
                open={disabled ? false : menuOpen}
                onOpenChange={(open) => {
                  if (open) {
                    setMenuOpen(true);
                  } else {
                    closeMenu();
                  }
                }}
                classNames={{
                  root: 'asset-source-popover',
                  container: 'asset-source-popover-inner',
                }}
                content={popoverContent}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!disabled) setMenuOpen(true);
                    }
                  }}
                  className={`absolute grid place-items-center bg-[#F1F1F1] transition-all duration-300
                    ${disabled ? 'opacity-50 pointer-events-none cursor-not-allowed' : 'hover:bg-[#E5E5E5] cursor-pointer'}
                    ${uploadBtnClass}`}
                >
                  <PlusOutlined className="text-xs text-[#9CA6AD]" />
                </div>
              </Popover>
            </StackSlot>
          )}
        </div>
      </div>
    );
  },
);
