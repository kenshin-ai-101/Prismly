/**
 * [INPUT]: 依赖 antd Button/Image/App、useAssetUpload、AssetSourcePicker、LibraryAsset
 * [OUTPUT]: 对外提供 MultiSourceImageUpload（多图 URL 列表 + 本地/库/历史/custom 选源）
 * [POS]: 对齐原站 Gs；支持 customSource（Die 封面「模版节点选取」）；本地强制 canvasFolder
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { App, Button, Image } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import type { LibraryAsset } from '@/types';
import { useAssetUpload } from '@/hooks/useAssetUpload';
import {
  AssetSourcePicker,
  type AssetCustomSource,
  type AssetSourceKind,
  type AssetSourceMediaType,
} from '@/components/canvas/AssetSourcePicker';

export interface MultiSourceImageItem {
  uid: string;
  name: string;
  url: string;
}

interface MultiSourceImageUploadProps {
  maxCount?: number;
  value?: string[];
  onChange?: (urls: string[]) => void;
  uploadText?: string;
  assetType?: AssetSourceMediaType;
  disabled?: boolean;
  sources?: AssetSourceKind[];
  /** SOURCE: Gs customSource */
  customSource?: AssetCustomSource;
  /** 优先画布绑定文件夹（与历史记录同源）；缺省走用户 defaultFolder */
  folderId?: string;
  canvasFolderLoading?: boolean;
  className?: string;
}

function urlsToItems(urls: string[] | undefined, maxCount: number): MultiSourceImageItem[] {
  if (!urls?.length) return [];
  return urls.slice(0, maxCount).map((url, i) => ({
    uid: `-${i + 1}`,
    name: `image-${i + 1}`,
    url,
  }));
}

let uidSeq = 0;
function nextUid() {
  uidSeq += 1;
  return `ms-${Date.now()}-${uidSeq}`;
}

export function MultiSourceImageUpload({
  maxCount = 1,
  value,
  onChange,
  uploadText = '上传图片',
  assetType = 'image',
  disabled = false,
  sources,
  customSource,
  folderId,
  canvasFolderLoading,
  className,
}: MultiSourceImageUploadProps) {
  const { message } = App.useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState(() => urlsToItems(value, maxCount));
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const { uploadMedia, uploading } = useAssetUpload(folderId);

  const controlled = value !== undefined;
  const visibleItems = controlled ? urlsToItems(value, maxCount) : items;

  useEffect(() => {
    if (!controlled) return;
    setItems(urlsToItems(value, maxCount));
  }, [controlled, maxCount, value]);

  const commit = useCallback(
    (next: MultiSourceImageItem[]) => {
      const sliced = next.slice(0, maxCount);
      if (!controlled) setItems(sliced);
      onChange?.(sliced.map((i) => i.url).filter(Boolean));
    },
    [controlled, maxCount, onChange],
  );

  const removeAt = useCallback(
    (uid: string) => {
      commit(visibleItems.filter((i) => i.uid !== uid));
    },
    [commit, visibleItems],
  );

  const accept =
    assetType === 'video' ? 'video/*' : assetType === 'all' ? 'image/*,video/*' : 'image/*';

  const triggerLocal = useCallback(() => {
    // SOURCE: Gs — 本地上传必须落入 canvasFolder，禁止静默进 defaultFolder
    if (canvasFolderLoading) {
      message.warning('画布文件夹加载中，请稍后重试');
      return;
    }
    if (!folderId?.trim()) {
      message.error('画布历史文件夹未就绪，请刷新画布后重试');
      return;
    }
    const el = fileRef.current;
    if (!el) return;
    el.value = '';
    el.click();
  }, [canvasFolderLoading, folderId, message]);

  const onFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files?.length) return;
      if (!folderId?.trim()) {
        message.error('画布历史文件夹未就绪，请刷新画布后重试');
        return;
      }
      const room = maxCount - visibleItems.length;
      const picked = Array.from(files).slice(0, Math.max(0, room));
      if (!picked.length) return;

      let next = [...visibleItems];
      for (const file of picked) {
        const isVideo = file.type?.startsWith('video/');
        const isImage = file.type?.startsWith('image/');
        const ok =
          assetType === 'all'
            ? isVideo || isImage
            : assetType === 'video'
              ? isVideo
              : isImage;
        if (file.type && !ok) {
          message.warning(
            assetType === 'video'
              ? '请选择视频'
              : assetType === 'image'
                ? '请选择图片'
                : '请选择图片或视频',
          );
          continue;
        }
        try {
          const uploaded = await uploadMedia(file, {
            tag: isVideo ? 'video' : 'image',
            allowLocalFallback: false,
            allowDefaultFolderFallback: false,
          });
          const url = uploaded.ossURL;
          if (!url || url.startsWith('blob:')) {
            message.error('上传成功但未返回可用地址');
            continue;
          }
          next = [...next, { uid: nextUid(), name: file.name, url }].slice(0, maxCount);
        } catch (err) {
          message.error(err instanceof Error ? err.message : '上传失败');
        }
      }
      commit(next);
    },
    [assetType, commit, folderId, maxCount, message, uploadMedia, visibleItems],
  );

  const onApplyAsset = useCallback(
    (asset: LibraryAsset): boolean => {
      if (assetType !== 'all' && asset.type !== assetType) {
        message.warning(`请选择${assetType === 'video' ? '视频' : '图片'}素材`);
        return false;
      }
      if (!asset.url?.trim()) {
        message.warning('素材缺少地址');
        return false;
      }
      if (visibleItems.length >= maxCount) {
        message.warning(`最多上传 ${maxCount} 张`);
        return false;
      }
      commit([
        ...visibleItems,
        { uid: nextUid(), name: asset.name || 'asset', url: asset.url },
      ]);
      return true;
    },
    [assetType, commit, maxCount, message, visibleItems],
  );

  return (
    <div className={`multi-source-upload ${className ?? ''}`.trim()}>
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        multiple={maxCount > 1}
        className="canvas-hidden-file-input"
        aria-hidden
        disabled={disabled}
        onChange={(e) => void onFileChange(e)}
      />

      <div className="multi-source-upload-grid">
        {visibleItems.map((item) => (
          <div key={item.uid} className="multi-source-thumb group">
            <button
              type="button"
              className="multi-source-thumb-preview"
              aria-label="预览图片"
              onClick={() => {
                setPreviewUrl(item.url);
                setPreviewOpen(true);
              }}
            >
              <img src={item.url} alt="" draggable={false} />
            </button>
            {!disabled && (
              <Button
                type="text"
                size="small"
                className="multi-source-thumb-remove"
                aria-label="移除图片"
                icon={<CloseOutlined className="text-[10px] font-bold" />}
                onClick={(e) => {
                  e.stopPropagation();
                  removeAt(item.uid);
                }}
              />
            )}
          </div>
        ))}

        {visibleItems.length < maxCount && (
          <div className="multi-source-thumb multi-source-thumb--add">
            <AssetSourcePicker
              onLocalUpload={triggerLocal}
              onApplyAsset={onApplyAsset}
              disabled={disabled}
              assetType={assetType}
              sources={sources}
              customSource={customSource}
              canvasFolderId={folderId}
              canvasFolderLoading={canvasFolderLoading}
            >
              <div className="multi-source-add-inner">
                <Button
                  type="text"
                  block
                  loading={uploading}
                  disabled={disabled}
                  icon={<PlusOutlined />}
                  className="multi-source-add-btn"
                >
                  {uploading ? '上传中…' : uploadText}
                </Button>
              </div>
            </AssetSourcePicker>
          </div>
        )}
      </div>

      {previewUrl ? (
        <Image
          styles={{ root: { display: 'none' } }}
          preview={{
            open: previewOpen,
            onOpenChange: (open) => {
              setPreviewOpen(open);
              if (!open) setPreviewUrl('');
            },
          }}
          src={previewUrl}
        />
      ) : null}
    </div>
  );
}
