/**
 * [INPUT]: 依赖 antd Popover/Button、CanvasToolbarIcons、LibraryAssetsPanel、HistoryAssetsPanel、LibraryAsset
 * [OUTPUT]: 对外提供 AssetSourcePicker（本地 / 素材库 / 历史 / custom 四级选源）
 * [POS]: 对齐原站 ih；套图 Gs、模板封面 customSource、节点参考图等共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Button, Empty, Popover } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import type { LibraryAsset } from '@/types';
import { LibraryAssetsPanel } from '@/components/canvas/LibraryAssetsPanel';
import { HistoryAssetsPanel } from '@/components/canvas/HistoryAssetsPanel';
import {
  IconToolbarAssets,
  IconToolbarHistory,
} from '@/components/canvas/CanvasToolbarIcons';

export type AssetSourceKind = 'local' | 'library' | 'history' | 'custom';
export type AssetSourceMediaType = 'image' | 'video' | 'all';

/** SOURCE: Gs customSource — 模版节点选取等 */
export interface AssetCustomSourceItem {
  id: string;
  name: string;
  url: string;
  type?: 'image' | 'video';
}

export interface AssetCustomSource {
  title: string;
  icon?: ReactNode;
  items: AssetCustomSourceItem[];
}

const DEFAULT_SOURCES: AssetSourceKind[] = ['local', 'library', 'history'];

interface AssetSourcePickerProps {
  children: ReactNode;
  onLocalUpload: () => void;
  /** 返回 false 时保持面板打开（类型不符等） */
  onApplyAsset: (asset: LibraryAsset) => boolean | void | Promise<boolean | void>;
  assetType?: AssetSourceMediaType;
  disabled?: boolean;
  placement?: 'bottomLeft' | 'bottom' | 'topLeft';
  sources?: AssetSourceKind[];
  canvasFolderId?: string;
  canvasFolderLoading?: boolean;
  /** SOURCE: Gs — 如「模版节点选取」 */
  customSource?: AssetCustomSource;
}

type PickerView = 'menu' | 'library' | 'history' | 'custom';

function mediaLabel(assetType: AssetSourceMediaType) {
  if (assetType === 'video') return '视频';
  if (assetType === 'all') return '素材';
  return '图片';
}

export function AssetSourcePicker({
  children,
  onLocalUpload,
  onApplyAsset,
  assetType = 'image',
  disabled = false,
  placement = 'bottomLeft',
  sources,
  canvasFolderId,
  canvasFolderLoading,
  customSource,
}: AssetSourcePickerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<PickerView>('menu');

  const activeSources = useMemo(
    () => (sources?.length ? sources : DEFAULT_SOURCES),
    [sources],
  );

  const close = useCallback(() => {
    setOpen(false);
    setView('menu');
  }, []);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (disabled) {
        close();
        return;
      }
      setOpen(next);
      if (!next) setView('menu');
    },
    [close, disabled],
  );

  const handleApply = useCallback(
    async (asset: LibraryAsset) => {
      const ok = await onApplyAsset(asset);
      if (ok !== false) close();
    },
    [close, onApplyAsset],
  );

  const historyFilter =
    assetType === 'all' ? undefined : (assetType as 'image' | 'video');

  let content: ReactNode;
  if (view === 'menu') {
    content = (
      <div className="asset-source-menu">
        <div className="asset-source-menu-title">添加{mediaLabel(assetType)}</div>
        {activeSources.map((kind) => {
          if (kind === 'custom' && customSource) {
            return (
              <Button
                key="custom"
                type="text"
                className="asset-source-menu-item"
                icon={customSource.icon ?? <IconToolbarAssets className="text-xl" />}
                onClick={() => setView('custom')}
              >
                {customSource.title}
              </Button>
            );
          }
          if (kind === 'local') {
            return (
              <Button
                key="local"
                type="text"
                className="asset-source-menu-item"
                icon={<UploadOutlined className="text-xl" />}
                onClick={() => {
                  onLocalUpload();
                  close();
                }}
              >
                本地上传
              </Button>
            );
          }
          if (kind === 'library') {
            return (
              <Button
                key="library"
                type="text"
                className="asset-source-menu-item"
                icon={<IconToolbarAssets className="text-xl" />}
                onClick={() => setView('library')}
              >
                素材库
              </Button>
            );
          }
          if (kind === 'history') {
            return (
              <Button
                key="history"
                type="text"
                className="asset-source-menu-item"
                icon={<IconToolbarHistory className="text-xl" />}
                onClick={() => setView('history')}
              >
                历史记录
              </Button>
            );
          }
          return null;
        })}
      </div>
    );
  } else if (view === 'library') {
    content = (
      <div className="asset-source-panel">
        <LibraryAssetsPanel
          onApply={handleApply}
          filter={assetType === 'all' ? undefined : (assetType as 'image' | 'video')}
        />
      </div>
    );
  } else if (view === 'custom') {
    const items = customSource?.items ?? [];
    content = (
      <div className="asset-source-panel asset-source-custom">
        <div className="asset-source-menu-title px-3 pt-3">{customSource?.title ?? '选取'}</div>
        {items.length === 0 ? (
          <Empty description="暂无可选节点" className="py-8" />
        ) : (
          <div className="asset-source-custom-grid">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="asset-source-custom-item"
                onClick={() =>
                  void handleApply({
                    id: item.id,
                    name: item.name,
                    url: item.url,
                    type: item.type ?? 'image',
                    updatedAt: new Date().toISOString(),
                  })
                }
              >
                {item.type === 'video' ? (
                  <video src={item.url} className="asset-source-custom-media" muted playsInline />
                ) : (
                  <img src={item.url} alt="" className="asset-source-custom-media" draggable={false} />
                )}
                <span className="asset-source-custom-name" title={item.name}>
                  {item.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  } else {
    content = (
      <div className="asset-source-panel">
        <HistoryAssetsPanel
          canvasFolderId={canvasFolderId}
          folderLoading={canvasFolderLoading}
          filter={historyFilter}
          onApplyAsset={handleApply}
        />
      </div>
    );
  }

  return (
    <Popover
      trigger="click"
      placement={placement}
      arrow={false}
      destroyOnHidden
      open={disabled ? false : open}
      onOpenChange={handleOpenChange}
      getPopupContainer={() => document.body}
      zIndex={1200}
      classNames={{ root: 'asset-source-popover', container: 'asset-source-popover-inner' }}
      content={content}
    >
      {children}
    </Popover>
  );
}
