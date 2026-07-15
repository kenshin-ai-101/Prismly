/**
 * [INPUT]: 依赖 antd、libraryApi、AddToLibraryModal、useUserStore、mediaUrl
 * [OUTPUT]: 对外提供 HistoryAssetsPanel（画布历史素材面板）
 * [POS]: canvas 左侧工具栏 / AssetSourcePicker「历史记录」内容，对齐原站 _j（可选 filter 锁类型）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Empty, Spin, Tabs } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import type { LibraryAsset } from '@/types';
import { libraryApi } from '@/services/libraryApi';
import { useUserStore } from '@/store/userStore';
import { resolveMediaUrl, getShowcaseFallback } from '@/utils/mediaUrl';
import { AddToLibraryModal, type AddToLibraryTarget } from '@/components/canvas/AddToLibraryModal';

const PAGE_SIZE = 15;

const HISTORY_TABS = [
  { key: 'image', label: '图片历史', type: 'image' as const },
  { key: 'video', label: '视频历史', type: 'video' as const },
];

interface HistoryAssetsPanelProps {
  canvasFolderId?: string;
  folderLoading?: boolean;
  onApplyAsset: (asset: LibraryAsset) => void | Promise<void>;
  /** SOURCE: _j filter — 锁定媒体类型（套图选源仅图片时隐藏视频 tab） */
  filter?: 'image' | 'video';
}

interface HistoryDateGroup {
  dateKey: string;
  label: string;
  items: LibraryAsset[];
}

function formatHistoryDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function groupAssetsByDate(items: LibraryAsset[]): HistoryDateGroup[] {
  const map = new Map<string, LibraryAsset[]>();
  for (const item of items) {
    const dateKey = (item.updatedAt || '').slice(0, 10) || 'unknown';
    const list = map.get(dateKey) ?? [];
    list.push(item);
    map.set(dateKey, list);
  }
  return [...map.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((dateKey) => ({
      dateKey,
      label: formatHistoryDateLabel(dateKey),
      items: map.get(dateKey) ?? [],
    }));
}

function HistoryAssetCard({
  file,
  applyingId,
  applyDisabled,
  collectBusy,
  onApply,
  onCollect,
}: {
  file: LibraryAsset;
  applyingId: string | null;
  applyDisabled: boolean;
  collectBusy: boolean;
  onApply: (file: LibraryAsset) => void;
  onCollect: (file: LibraryAsset) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const thumb = resolveMediaUrl(file.url);

  const onEnter = () => {
    if (file.type === 'video') void videoRef.current?.play().catch(() => undefined);
  };
  const onLeave = () => {
    if (file.type !== 'video') return;
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  };

  return (
    <div
      className="history-asset-card"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      {file.type === 'video' ? (
        <video
          ref={videoRef}
          src={thumb}
          className="history-asset-media"
          muted
          playsInline
          loop
          preload="none"
          poster={thumb}
        />
      ) : (
        <img
          src={thumb}
          alt=""
          className="history-asset-media"
          loading="lazy"
          draggable={false}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getShowcaseFallback(file.url);
          }}
        />
      )}
      <div className="history-asset-overlay">
        <Button
          type="text"
          className="history-asset-action"
          loading={applyingId === file.id}
          disabled={applyDisabled && applyingId !== file.id}
          onClick={() => onApply(file)}
        >
          应用
        </Button>
        <Button
          type="text"
          className="history-asset-action"
          disabled={collectBusy}
          onClick={() => onCollect(file)}
        >
          收藏
        </Button>
      </div>
    </div>
  );
}

export function HistoryAssetsPanel({
  canvasFolderId,
  folderLoading = false,
  onApplyAsset,
  filter,
}: HistoryAssetsPanelProps) {
  const { message } = App.useApp();
  const defaultFolderId = useUserStore((s) => s.user?.defaultFolderId);
  const [tab, setTab] = useState<'image' | 'video'>(filter ?? 'image');
  const [items, setItems] = useState<LibraryAsset[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [collectTarget, setCollectTarget] = useState<AddToLibraryTarget | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<() => void>(() => undefined);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (filter) setTab(filter);
  }, [filter]);

  const mediaType = filter ?? tab;
  const groups = useMemo(() => groupAssetsByDate(items), [items]);
  const hasMore = items.length > 0 && items.length < total;
  const emptyLoading = loading && items.length === 0;

  const fetchPage = useCallback(
    async (nextPage: number, append: boolean) => {
      if (!canvasFolderId) return;
      const reqId = ++requestIdRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const res = await libraryApi.listAssets({
          scope: 'personal',
          folderId: canvasFolderId,
          type: mediaType,
          page: nextPage,
          pageSize: PAGE_SIZE,
          sortBy: 'updated_at',
          sortOrder: 'desc',
        });
        if (reqId !== requestIdRef.current) return;
        setItems((prev) => (append ? [...prev, ...res.list] : res.list));
        setTotal(res.total);
        setPage(nextPage);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        console.error('[HistoryAssetsPanel] list failed', err);
        message.error(err instanceof Error ? err.message : '加载历史失败');
        if (!append) {
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [canvasFolderId, mediaType, message],
  );

  useEffect(() => {
    setItems([]);
    setTotal(0);
    setPage(1);
    if (!canvasFolderId) {
      setLoading(false);
      return;
    }
    void fetchPage(1, false);
  }, [canvasFolderId, mediaType, fetchPage]);

  const loadMore = useCallback(() => {
    if (!canvasFolderId || loading || loadingMore || !hasMore) return;
    void fetchPage(page + 1, true);
  }, [canvasFolderId, fetchPage, hasMore, loading, loadingMore, page]);

  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  useEffect(() => {
    if (!hasMore || loading || loadingMore) return;
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreRef.current();
      },
      { root, rootMargin: '0px 0px 80px 0px', threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, items.length]);

  const handleApply = useCallback(
    async (file: LibraryAsset) => {
      setApplyingId(file.id);
      try {
        await onApplyAsset(file);
      } catch (err) {
        message.error(err instanceof Error ? err.message : '应用失败');
      } finally {
        setApplyingId(null);
      }
    },
    [message, onApplyAsset],
  );

  const handleCollect = useCallback(
    (file: LibraryAsset) => {
      if (!defaultFolderId) {
        message.warning('素材库未就绪，请重新登录');
        return;
      }
      setCollectTarget({
        assetId: file.id,
        ossUrl: file.url,
        previewKind: file.type,
        fileName: file.name,
      });
    },
    [defaultFolderId, message],
  );

  const applyDisabled = applyingId !== null;

  return (
    <div className="history-assets-panel">
      <div className="history-panel-card">
        {!filter && (
          <Tabs
            activeKey={tab}
            onChange={(key) => setTab(key as 'image' | 'video')}
            className="recolor-tabs tab-bar-only"
            tabBarGutter={0}
            items={HISTORY_TABS.map((item) => ({ key: item.key, label: item.label }))}
          />
        )}
        <div className="history-panel-body">
          <div ref={scrollRef} className="history-panel-scroll">
            <Spin spinning={emptyLoading || folderLoading} className="history-panel-spin">
              {!canvasFolderId && !folderLoading ? (
                <div className="history-panel-empty">
                  <Empty description="画布文件夹加载中…" className="text-theme-text-color-3" />
                </div>
              ) : items.length === 0 && !emptyLoading ? (
                <div className="history-panel-empty">
                  <Empty description="暂无素材记录" className="text-theme-text-color-3" />
                </div>
              ) : (
                <div className="history-panel-sections">
                  {groups.map((group) => (
                    <section key={group.dateKey} className="history-date-section">
                      <div className="history-date-label">{group.label}</div>
                      <div className="history-asset-grid">
                        {group.items.map((file) => (
                          <HistoryAssetCard
                            key={file.id}
                            file={file}
                            applyingId={applyingId}
                            applyDisabled={applyDisabled}
                            collectBusy={!!collectTarget}
                            onApply={handleApply}
                            onCollect={handleCollect}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                  {hasMore ? (
                    <div ref={sentinelRef} className="history-scroll-sentinel" aria-hidden />
                  ) : items.length > 0 && !loading ? (
                    <div className="history-panel-footer">没有更多了</div>
                  ) : null}
                  {loadingMore ? (
                    <div className="history-panel-footer">
                      <LoadingOutlined className="text-theme-text-color-3" />
                      <span>正在加载更多…</span>
                    </div>
                  ) : null}
                </div>
              )}
            </Spin>
          </div>
        </div>
      </div>

      <AddToLibraryModal
        open={!!collectTarget}
        target={collectTarget}
        defaultFolderId={defaultFolderId}
        onClose={() => setCollectTarget(null)}
      />
    </div>
  );
}
