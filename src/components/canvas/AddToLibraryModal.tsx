/**
 * [INPUT]: 依赖 antd Modal/Select、libraryApi
 * [OUTPUT]: 对外提供 AddToLibraryModal、AddToLibraryTarget（URL 入库 / 历史素材 collect）
 * [POS]: canvas 右键「添加到素材库」与历史面板「收藏」共用确认层，对齐原站 zj
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Modal, Select } from 'antd';
import { libraryApi } from '@/services/libraryApi';
import { apiRequest } from '@/services/httpClient';

export interface AddToLibraryTarget {
  /** 节点 URL 入库（collect-from-url） */
  ossUrl?: string;
  /** 历史/已有素材入库（collect-to-library），优先于 ossUrl */
  assetId?: string;
  previewKind: 'image' | 'video';
  fileName?: string;
}

interface AddToLibraryModalProps {
  open: boolean;
  target: AddToLibraryTarget | null;
  defaultFolderId?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FolderOption {
  label: string;
  value: string;
}

export function AddToLibraryModal({
  open,
  target,
  defaultFolderId,
  onClose,
  onSuccess,
}: AddToLibraryModalProps) {
  const { message } = App.useApp();
  const [tag, setTag] = useState<string>();
  const [folderId, setFolderId] = useState<string>();
  const [folders, setFolders] = useState<FolderOption[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const tagOptions = useMemo(
    () => libraryApi.getTags().filter((item) => item.value !== 'all'),
    [],
  );

  const folderOptions = useMemo(() => {
    if (!defaultFolderId || folders.some((item) => item.value === defaultFolderId)) {
      return folders;
    }
    return [{ label: '我的素材', value: defaultFolderId }, ...folders];
  }, [defaultFolderId, folders]);

  const reset = useCallback(() => {
    setTag(undefined);
    setFolderId(defaultFolderId);
    setSubmitting(false);
  }, [defaultFolderId]);

  useEffect(() => {
    if (!open) return;
    reset();
    void (async () => {
      try {
        const res = await apiRequest<{ data: Array<{ id: string; name: string }> }>('/folders');
        setFolders(res.data.data.map((item) => ({ label: item.name, value: item.id })));
      } catch {
        setFolders([]);
      }
    })();
  }, [open, reset]);

  const handleConfirm = async () => {
    if (!target) return;
    if (!tag) {
      message.warning('请先选择标签');
      return;
    }
    const resolvedFolderId = (folderId ?? defaultFolderId ?? '').trim();
    if (!resolvedFolderId) {
      message.warning('请选择文件夹');
      return;
    }

    setSubmitting(true);
    try {
      if (target.assetId) {
        await libraryApi.collectToLibrary(target.assetId, {
          targetFolderId: resolvedFolderId,
          tag,
        });
      } else if (target.ossUrl) {
        await libraryApi.collectFromUrl({
          ossUrl: target.ossUrl,
          tag,
          targetFolderId: resolvedFolderId,
          fileName: target.fileName?.trim() || undefined,
        });
      } else {
        message.warning('缺少素材地址');
        return;
      }
      message.success('已添加到素材库');
      onSuccess?.();
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '添加失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title="添加到素材库"
      width={390}
      centered
      destroyOnHidden
    >
      <div className="add-to-library-field">
        <div className="add-to-library-label">标签</div>
        <Select
          value={tag}
          onChange={setTag}
          options={tagOptions}
          placeholder="选择标签（必填）"
          className="add-to-library-select"
        />
      </div>
      <div className="add-to-library-field">
        <div className="add-to-library-label">文件夹</div>
        <Select
          value={folderId ?? defaultFolderId}
          onChange={setFolderId}
          options={folderOptions}
          placeholder="选择文件夹"
          className="add-to-library-select"
        />
      </div>
      {target?.ossUrl ? (
        <div className="add-to-library-preview">
          {target.previewKind === 'video' ? (
            <video src={target.ossUrl} className="add-to-library-media" muted playsInline />
          ) : (
            <img src={target.ossUrl} alt="" className="add-to-library-media" draggable={false} />
          )}
        </div>
      ) : null}
      <button
        type="button"
        className="add-to-library-submit"
        disabled={submitting || !target}
        onClick={() => void handleConfirm()}
      >
        {submitting ? '添加中…' : '确认添加'}
      </button>
    </Modal>
  );
}
