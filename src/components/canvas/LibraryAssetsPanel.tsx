/**
 * [INPUT]: 依赖 antd、libraryApi、useTeamContext、LibraryAsset 类型
 * [OUTPUT]: 对外提供 LibraryAssetsPanel 素材库浮层（SOURCE: _3；标签 全部/场景/人物/产品/画风/其它）
 * [POS]: 画布 Cie 对齐 _3（标签+3列网格+应用）；个人库 defaultFolder 递归，不含画布历史 folder
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Checkbox, Empty, Modal, Pagination, Select, Spin, Tabs } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import type { LibraryAsset, LibraryAssetTag } from '@/types';
import { libraryApi } from '@/services/libraryApi';
import { useTeamContext } from '@/hooks/useTeamContext';
import { useUserStore } from '@/store/userStore';
import { resolveMediaUrl, getShowcaseFallback } from '@/utils/mediaUrl';

interface LibraryAssetsPanelProps {
  onApply?: (asset: LibraryAsset) => void | Promise<void>;
  /** Workbench 素材库仅预览，不注入画布 */
  previewOnly?: boolean;
  /** SOURCE: _3 filter — 套图选源等仅要图片/视频 */
  filter?: 'image' | 'video';
  /**
   * 批量管理（删除/移动/共享）。原站画布 Cie→_3 无此能力，默认关闭；
   * workbench 深度素材管理可显式开启。
   */
  enableManage?: boolean;
}

interface FolderOption {
  label: string;
  value: string;
}

function LibraryOnboardingBanner({ onClose }: { onClose: () => void }) {
  return (
    <div className="library-onboarding-banner">
      <img
        src={resolveMediaUrl('https://cdn-static.skildart.cn/homepage_showcase/hero.png')}
        alt=""
        className="library-onboarding-cover"
        draggable={false}
      />
      <div className="library-onboarding-body">
        <h4 className="library-onboarding-title">构建你的资产库</h4>
        <p className="library-onboarding-desc">
          收藏喜爱的节点，或从公共库中发现更多资产。
        </p>
        <Button type="text" className="library-onboarding-dismiss" onClick={onClose}>
          知道了
        </Button>
      </div>
    </div>
  );
}

function AssetGrid({
  items,
  loading,
  applyingId,
  onApply,
  onPreview,
  showOwner,
  previewOnly,
  selectionMode,
  selectedIds,
  onToggleSelect,
}: {
  items: LibraryAsset[];
  loading: boolean;
  applyingId: string | null;
  onApply?: (asset: LibraryAsset) => void;
  onPreview: (asset: LibraryAsset) => void;
  showOwner?: boolean;
  previewOnly?: boolean;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (assetId: string) => void;
}) {
  if (!loading && items.length === 0) {
    return (
      <div className="library-empty-wrap">
        <Empty description={showOwner ? '团队还没有共享素材' : '暂无素材'} />
      </div>
    );
  }

  return (
    <Spin spinning={loading} className="library-grid-spin">
      <div className="library-asset-grid">
        {items.map((asset) => {
          const checked = selectedIds?.has(asset.id) ?? false;
          return (
            <div
              key={asset.id}
              className={`library-asset-card ${selectionMode ? 'selectable' : ''} ${checked ? 'selected' : ''}`}
              onClick={
                selectionMode
                  ? () => onToggleSelect?.(asset.id)
                  : undefined
              }
            >
              <div className="library-asset-thumb">
                {asset.type === 'video' ? (
                  <video src={resolveMediaUrl(asset.url)} className="library-asset-media" muted playsInline />
                ) : (
                  <img
                    src={resolveMediaUrl(asset.url)}
                    alt={asset.name}
                    className="library-asset-media"
                    draggable={false}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = getShowcaseFallback(asset.url);
                    }}
                  />
                )}
                {selectionMode ? (
                  <div
                    className={`library-asset-check ${checked ? 'checked' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect?.(asset.id);
                    }}
                  >
                    {checked ? <CheckOutlined /> : null}
                  </div>
                ) : (
                  <div className="library-asset-overlay">
                    <Button
                      type="text"
                      className="library-asset-overlay-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreview(asset);
                      }}
                    >
                      查看
                    </Button>
                    {!previewOnly && onApply ? (
                      <Button
                        type="text"
                        className="library-asset-overlay-btn primary"
                        loading={applyingId === asset.id}
                        disabled={applyingId !== null && applyingId !== asset.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onApply(asset);
                        }}
                      >
                        应用
                      </Button>
                    ) : null}
                  </div>
                )}
                {asset.isTeamShared && !selectionMode ? (
                  <span className="library-asset-team-badge">已共享</span>
                ) : null}
              </div>
              <div className="library-asset-meta">
                <span className="library-asset-name" title={asset.name}>
                  {asset.name}
                </span>
                {showOwner && asset.ownerName ? (
                  <span className="library-asset-owner">来自 {asset.ownerName}</span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Spin>
  );
}

function BatchMoveModal({
  open,
  folders,
  folderId,
  loading,
  onFolderChange,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  folders: FolderOption[];
  folderId?: string;
  loading: boolean;
  onFolderChange: (id: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title="移动到文件夹"
      okText="移动"
      cancelText="取消"
      confirmLoading={loading}
      onOk={onConfirm}
      onCancel={onCancel}
      destroyOnHidden
      centered
    >
      <div className="library-move-field">
        <span className="library-move-label">目标文件夹</span>
        <Select
          className="library-move-select"
          placeholder="选择文件夹"
          options={folders}
          value={folderId}
          onChange={onFolderChange}
          showSearch
          optionFilterProp="label"
        />
      </div>
    </Modal>
  );
}

function LibraryTabBody({
  scope,
  onApply,
  previewOnly,
  filter,
  enableManage,
}: {
  scope: 'personal' | 'team';
  onApply?: (asset: LibraryAsset) => void | Promise<void>;
  previewOnly?: boolean;
  filter?: 'image' | 'video';
  enableManage?: boolean;
}) {
  const { message, modal } = App.useApp();
  const { inTeam } = useTeamContext();
  const defaultFolderId = useUserStore((s) => s.user?.defaultFolderId);
  const [tags, setTags] = useState<LibraryAssetTag[]>(() => libraryApi.getTags());
  const [activeTag, setActiveTag] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<LibraryAsset[]>([]);
  const [total, setTotal] = useState(0);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<LibraryAsset | null>(null);
  const [previewVideo, setPreviewVideo] = useState<LibraryAsset | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchBusy, setBatchBusy] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveFolderId, setMoveFolderId] = useState<string>();
  const [folders, setFolders] = useState<FolderOption[]>([]);
  const pageSize = 15;

  useEffect(() => {
    void libraryApi.fetchOverview().then((res) => {
      if (res.tags?.length) setTags(res.tags);
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // SOURCE: _3 / Bj — 个人素材 = defaultFolder 递归，不含画布历史文件夹（parentId 空）
      if (scope === 'personal') {
        if (!defaultFolderId) {
          setItems([]);
          setTotal(0);
          return;
        }
        const res = await libraryApi.listAssetsRecursive(defaultFolderId, {
          tag: activeTag,
          page,
          pageSize,
          ...(filter ? { type: filter } : {}),
          sortBy: 'updated_at',
          sortOrder: 'desc',
        });
        setItems(res.list);
        setTotal(res.total);
        return;
      }

      const res = await libraryApi.listAssets({
        scope,
        tag: activeTag,
        page,
        pageSize,
        ...(filter ? { type: filter } : {}),
      });
      setItems(res.list);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [activeTag, defaultFolderId, filter, page, pageSize, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, [scope, activeTag, page]);

  const selectedAssets = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  const selectedCount = selectedIds.size;
  const allSelected = items.length > 0 && items.every((item) => selectedIds.has(item.id));

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const toggleSelect = (assetId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(items.map((item) => item.id)));
  };

  const runBatchAction = async (action: () => Promise<void>, successText: string) => {
    if (selectedCount === 0) {
      message.warning('请先选择素材');
      return;
    }
    setBatchBusy(true);
    try {
      await action();
      message.success(successText);
      exitSelectionMode();
      await load();
    } catch (e) {
      message.error(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchDelete = () => {
    if (scope !== 'personal') return;
    const ids = [...selectedIds];
    modal.confirm({
      title: `删除 ${ids.length} 个素材？`,
      content: '删除后无法恢复，请确认是否继续。',
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () =>
        runBatchAction(() => libraryApi.batchDelete(ids), `已删除 ${ids.length} 个素材`),
    });
  };

  const openMoveModal = async () => {
    if (scope !== 'personal') return;
    if (selectedCount === 0) {
      message.warning('请先选择素材');
      return;
    }
    try {
      const res = await libraryApi.listFolders({ pageSize: 100 });
      const options = (res.items ?? []).map((item) => ({
        label: String(item.name ?? '未命名文件夹'),
        value: String(item.id),
      }));
      setFolders(options);
      setMoveFolderId(defaultFolderId ?? options[0]?.value);
      setMoveOpen(true);
    } catch (e) {
      message.error(e instanceof Error ? e.message : '加载文件夹失败');
    }
  };

  const handleBatchMove = async () => {
    const target = (moveFolderId ?? '').trim();
    if (!target) {
      message.warning('请选择目标文件夹');
      return;
    }
    const ids = [...selectedIds];
    setBatchBusy(true);
    try {
      await libraryApi.batchMove(ids, target);
      message.success(`已移动 ${ids.length} 个素材`);
      setMoveOpen(false);
      exitSelectionMode();
      await load();
    } catch (e) {
      message.error(e instanceof Error ? e.message : '移动失败');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleShareToTeam = () => {
    if (!inTeam || scope !== 'personal') return;
    const ids = [...selectedIds];
    modal.confirm({
      title: `共享 ${ids.length} 个素材到团队？`,
      content: '团队成员可在「团队素材」中查看并使用这些素材。',
      okText: '共享',
      cancelText: '取消',
      onOk: () =>
        runBatchAction(() => libraryApi.shareToTeam(ids), `已共享 ${ids.length} 个素材`),
    });
  };

  const handleCancelTeamShare = () => {
    const ids =
      scope === 'team'
        ? selectedAssets.filter((item) => item.isMine).map((item) => item.id)
        : selectedAssets.filter((item) => item.isTeamShared).map((item) => item.id);

    if (ids.length === 0) {
      message.warning(scope === 'team' ? '只能取消自己共享的素材' : '所选素材未共享到团队');
      return;
    }

    modal.confirm({
      title: `取消 ${ids.length} 个素材的团队共享？`,
      content: '取消后团队成员将无法在团队素材中看到它们。',
      okText: '取消共享',
      okButtonProps: { danger: true },
      cancelText: '保留',
      onOk: () =>
        runBatchAction(() => libraryApi.cancelTeamShares(ids), `已取消 ${ids.length} 个共享`),
    });
  };

  const handleApply = async (asset: LibraryAsset) => {
    if (!onApply) return;
    setApplyingId(asset.id);
    try {
      await onApply(asset);
    } catch (e) {
      message.error(e instanceof Error ? e.message : '应用失败');
    } finally {
      setApplyingId(null);
    }
  };

  const handlePreview = (asset: LibraryAsset) => {
    if (asset.type === 'video') {
      setPreviewVideo(asset);
      return;
    }
    setPreviewImage(asset);
  };

  const canDelete = scope === 'personal' && selectedCount > 0;
  const canMove = scope === 'personal' && selectedCount > 0;
  const canShare = scope === 'personal' && inTeam && selectedCount > 0;
  const canCancelShare =
    selectedCount > 0 &&
    (scope === 'team'
      ? selectedAssets.some((item) => item.isMine)
      : selectedAssets.some((item) => item.isTeamShared));

  return (
    <>
      <div className="library-tag-row">
        <div className="library-tag-list">
          {tags.map((tag) => (
            <Button
              key={tag.value}
              type="text"
              className={`library-tag-btn ${activeTag === tag.value ? 'active' : ''}`}
              disabled={selectionMode}
              onClick={() => {
                setActiveTag(tag.value);
                setPage(1);
              }}
            >
              {tag.label}
            </Button>
          ))}
        </div>
        {enableManage && !selectionMode ? (
          <Button type="text" className="library-manage-btn" onClick={() => setSelectionMode(true)}>
            管理
          </Button>
        ) : null}
      </div>

      {selectionMode ? (
        <div className="library-batch-bar">
          <div className="library-batch-left">
            <Checkbox checked={allSelected} indeterminate={selectedCount > 0 && !allSelected} onChange={toggleSelectAll}>
              全选
            </Checkbox>
            <span className="library-batch-count">已选 {selectedCount} 项</span>
          </div>
          <div className="library-batch-actions">
            {canDelete ? (
              <Button type="text" danger loading={batchBusy} onClick={handleBatchDelete}>
                删除
              </Button>
            ) : null}
            {canMove ? (
              <Button type="text" loading={batchBusy} onClick={() => void openMoveModal()}>
                移动
              </Button>
            ) : null}
            {canShare ? (
              <Button type="text" loading={batchBusy} onClick={handleShareToTeam}>
                共享到团队
              </Button>
            ) : null}
            {canCancelShare ? (
              <Button type="text" loading={batchBusy} onClick={handleCancelTeamShare}>
                取消共享
              </Button>
            ) : null}
            <Button type="text" className="library-batch-done" onClick={exitSelectionMode}>
              完成
            </Button>
          </div>
        </div>
      ) : null}

      <div className="library-grid-scroll">
        <AssetGrid
          items={items}
          loading={loading}
          applyingId={applyingId}
          onApply={previewOnly ? undefined : handleApply}
          onPreview={handlePreview}
          showOwner={scope === 'team'}
          previewOnly={previewOnly}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      </div>

      {total > pageSize && (
        <div className="library-pagination">
          <Pagination
            size="small"
            simple
            current={page}
            total={total}
            pageSize={pageSize}
            onChange={setPage}
            showSizeChanger={false}
            disabled={selectionMode}
          />
        </div>
      )}

      <BatchMoveModal
        open={moveOpen}
        folders={folders}
        folderId={moveFolderId}
        loading={batchBusy}
        onFolderChange={setMoveFolderId}
        onConfirm={() => void handleBatchMove()}
        onCancel={() => setMoveOpen(false)}
      />

      <Modal
        open={!!previewImage}
        title={previewImage?.name ?? '图片预览'}
        footer={null}
        onCancel={() => setPreviewImage(null)}
        width={720}
        destroyOnHidden
        centered
      >
        {previewImage ? (
          <img src={resolveMediaUrl(previewImage.url)} alt={previewImage.name} className="library-image-preview" />
        ) : null}
      </Modal>

      <Modal
        open={!!previewVideo}
        title={previewVideo?.name ?? '视频预览'}
        footer={null}
        onCancel={() => setPreviewVideo(null)}
        width={920}
        destroyOnHidden
      >
        {previewVideo ? (
          <video src={resolveMediaUrl(previewVideo.url)} controls autoPlay className="library-video-preview" />
        ) : null}
      </Modal>
    </>
  );
}

export function LibraryAssetsPanel({
  onApply,
  previewOnly = false,
  filter,
  enableManage = false,
}: LibraryAssetsPanelProps) {
  const { inTeam } = useTeamContext();
  // SOURCE: _3 — FZ 引导默认关闭（useState(!1)）
  const [showBanner, setShowBanner] = useState(false);

  const dismissBanner = () => {
    setShowBanner(false);
  };

  const tabBody = (scope: 'personal' | 'team') => (
    <LibraryTabBody
      scope={scope}
      onApply={onApply}
      previewOnly={previewOnly}
      filter={filter}
      enableManage={enableManage}
    />
  );

  return (
    <div className="library-assets-panel">
      {showBanner && <LibraryOnboardingBanner onClose={dismissBanner} />}
      <div className="library-panel-card">
        <Tabs
          className="recolor-tabs library-tabs"
          defaultActiveKey="personal"
          tabBarGutter={0}
          items={[
            {
              key: 'personal',
              label: inTeam ? '个人素材' : '我的素材',
              children: tabBody('personal'),
            },
            ...(inTeam
              ? [{ key: 'team', label: '团队素材', children: tabBody('team') }]
              : []),
          ]}
        />
      </div>
    </div>
  );
}
