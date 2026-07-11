/**
 * [INPUT]: 依赖 antd、mockLibraryApi、useUserStore、LibraryAsset 类型
 * [OUTPUT]: 对外提供 LibraryAssetsPanel 完整素材库浮层（SOURCE: _3）
 * [POS]: canvas 左侧工具栏「我的素材」Popover 内容，含标签筛选/网格/预览/应用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Empty, Modal, Pagination, Spin, Tabs } from 'antd';
import type { LibraryAsset } from '@/types';
import { mockLibraryApi } from '@/services/mockLibraryApi';
import { useUserStore } from '@/store/userStore';

interface LibraryAssetsPanelProps {
  onApply: (asset: LibraryAsset) => void | Promise<void>;
}

function LibraryOnboardingBanner({ onClose }: { onClose: () => void }) {
  return (
    <div className="library-onboarding-banner">
      <img
        src="https://cdn-static.skildart.cn/homepage_showcase/hero.png"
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
}: {
  items: LibraryAsset[];
  loading: boolean;
  applyingId: string | null;
  onApply: (asset: LibraryAsset) => void;
  onPreview: (asset: LibraryAsset) => void;
  showOwner?: boolean;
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
        {items.map((asset) => (
          <div key={asset.id} className="library-asset-card">
            <div className="library-asset-thumb">
              {asset.type === 'video' ? (
                <video src={asset.url} className="library-asset-media" muted playsInline />
              ) : (
                <img src={asset.url} alt={asset.name} className="library-asset-media" draggable={false} />
              )}
              <div className="library-asset-overlay">
                <Button type="text" className="library-asset-overlay-btn" onClick={() => onPreview(asset)}>
                  查看
                </Button>
                <Button
                  type="text"
                  className="library-asset-overlay-btn primary"
                  loading={applyingId === asset.id}
                  disabled={applyingId !== null && applyingId !== asset.id}
                  onClick={() => onApply(asset)}
                >
                  应用
                </Button>
              </div>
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
        ))}
      </div>
    </Spin>
  );
}

function LibraryTabBody({
  scope,
  onApply,
}: {
  scope: 'personal' | 'team';
  onApply: (asset: LibraryAsset) => void | Promise<void>;
}) {
  const { message } = App.useApp();
  const tags = mockLibraryApi.getTags();
  const [activeTag, setActiveTag] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<LibraryAsset[]>([]);
  const [total, setTotal] = useState(0);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<LibraryAsset | null>(null);
  const [previewVideo, setPreviewVideo] = useState<LibraryAsset | null>(null);
  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mockLibraryApi.listAssets({ scope, tag: activeTag, page, pageSize });
      setItems(res.list);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [activeTag, page, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApply = async (asset: LibraryAsset) => {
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

  return (
    <>
      <div className="library-tag-row">
        {tags.map((tag) => (
          <Button
            key={tag.value}
            type="text"
            className={`library-tag-btn ${activeTag === tag.value ? 'active' : ''}`}
            onClick={() => {
              setActiveTag(tag.value);
              setPage(1);
            }}
          >
            {tag.label}
          </Button>
        ))}
      </div>

      <div className="library-grid-scroll">
        <AssetGrid
          items={items}
          loading={loading}
          applyingId={applyingId}
          onApply={handleApply}
          onPreview={handlePreview}
          showOwner={scope === 'team'}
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
          />
        </div>
      )}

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
          <img src={previewImage.url} alt={previewImage.name} className="library-image-preview" />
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
          <video src={previewVideo.url} controls autoPlay className="library-video-preview" />
        ) : null}
      </Modal>
    </>
  );
}

export function LibraryAssetsPanel({ onApply }: LibraryAssetsPanelProps) {
  const user = useUserStore((s) => s.user);
  const inTeam = Boolean(user?.teamId) || (user?.teamScore ?? 0) > 0;
  const [showBanner, setShowBanner] = useState(() => {
    try {
      return localStorage.getItem('martskill_library_onboarding_dismissed') !== '1';
    } catch {
      return true;
    }
  });

  const dismissBanner = () => {
    setShowBanner(false);
    localStorage.setItem('martskill_library_onboarding_dismissed', '1');
  };

  const tabBody = (scope: 'personal' | 'team') => <LibraryTabBody scope={scope} onApply={onApply} />;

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
