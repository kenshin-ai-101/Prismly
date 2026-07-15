/**
 * [INPUT]: 依赖 antd、canvasApi、mediaUrl、TEMPLATE_STATUS
 * [OUTPUT]: 对外提供 CanvasTemplatesPanel（SOURCE: xie）
 * [POS]: 画布左侧工具栏「我的模板」浮层：我的模板 / 灵感广场双 Tab + 应用到画布
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Empty,
  Modal,
  Pagination,
  Spin,
  Tabs,
} from 'antd';
import {
  DeleteOutlined,
  EyeOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { canvasApi } from '@/services/canvasApi';
import type { TemplateItem, TemplateTag } from '@/types';
import { TEMPLATE_STATUS } from '@/types';
import { resolveMediaUrl, getShowcaseFallback } from '@/utils/mediaUrl';

const PAGE_SIZE = 8;

type MyFilter = 'all' | 'pending' | 'published';

interface CanvasTemplatesPanelProps {
  canvasId?: string;
  applyingId: string | null;
  onApplyTemplate: (tmplId: string) => Promise<boolean>;
  onApplied?: () => void;
}

function isVideoCover(url?: string) {
  return !!url && /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);
}

function canMutateTemplate(item: TemplateItem) {
  const status = item.status ?? TEMPLATE_STATUS.DRAFT;
  return status !== TEMPLATE_STATUS.PENDING && status !== TEMPLATE_STATUS.PUBLISHED;
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`canvas-tpl-chip ${active ? 'active' : ''}`}
    >
      {label}
    </button>
  );
}

function TemplateCard({
  item,
  applyingId,
  applyDisabled,
  onApply,
  onView,
  onPublish,
  onDelete,
}: {
  item: TemplateItem;
  applyingId: string | null;
  applyDisabled: boolean;
  onApply: (item: TemplateItem) => void;
  onView: (item: TemplateItem) => void;
  onPublish?: (item: TemplateItem) => void;
  onDelete?: (item: TemplateItem) => void;
}) {
  const cover = item.coverUrls?.[0] ?? item.coverUrl;
  const video = isVideoCover(cover);
  const mutable = canMutateTemplate(item);
  const rejected = item.status === TEMPLATE_STATUS.REJECTED;

  return (
    <div className="canvas-tpl-card">
      <div className={`canvas-tpl-cover ${rejected ? 'rejected' : ''}`}>
        {cover ? (
          video ? (
            <video
              src={cover}
              className="canvas-tpl-media"
              autoPlay
              muted
              loop
              playsInline
              poster={resolveMediaUrl(cover)}
            />
          ) : (
            <img
              src={resolveMediaUrl(cover)}
              alt=""
              className="canvas-tpl-media"
              loading="lazy"
              draggable={false}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getShowcaseFallback(cover);
              }}
            />
          )
        ) : (
          <div className="canvas-tpl-cover-empty">无封面</div>
        )}
        <div className="canvas-tpl-overlay">
          <div className="canvas-tpl-overlay-head">
            <span className="canvas-tpl-overlay-title">{item.name}</span>
            {mutable && onDelete ? (
              <Button
                type="text"
                className="canvas-tpl-delete"
                icon={<DeleteOutlined />}
                onClick={() => onDelete(item)}
              />
            ) : null}
          </div>
          <div className="canvas-tpl-overlay-desc">
            <p className={rejected ? 'rejected' : undefined}>
              {rejected ? `审核失败：${item.remark || '未通过'}` : item.description || '暂无描述'}
            </p>
          </div>
          <div className="canvas-tpl-overlay-actions">
            <Button
              block
              className="canvas-tpl-apply"
              loading={applyingId === item.id}
              disabled={applyDisabled}
              onClick={() => onApply(item)}
            >
              + 应用到画布
            </Button>
            <div className="canvas-tpl-overlay-row">
              {mutable && onPublish ? (
                <Button
                  type="text"
                  className="canvas-tpl-secondary"
                  icon={<SendOutlined />}
                  onClick={() => onPublish(item)}
                >
                  发布
                </Button>
              ) : null}
              <Button
                type="text"
                className="canvas-tpl-secondary"
                icon={<EyeOutlined />}
                onClick={() => onView(item)}
              >
                查看
              </Button>
            </div>
          </div>
        </div>
      </div>
      <span className="canvas-tpl-name" title={item.name}>
        {item.name}
      </span>
    </div>
  );
}

function TemplateDetailModal({
  open,
  tpl,
  applyingId,
  applyDisabled,
  onClose,
  onApply,
}: {
  open: boolean;
  tpl: TemplateItem | null;
  applyingId: string | null;
  applyDisabled: boolean;
  onClose: () => void;
  onApply: (item: TemplateItem) => void;
}) {
  if (!tpl) return null;
  const cover = tpl.coverUrls?.[0] ?? tpl.coverUrl;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title="模版详情"
      width={400}
      centered
      destroyOnHidden
      classNames={{ container: 'canvas-tpl-detail-modal' }}
    >
      <div className="canvas-tpl-detail">
        {cover ? (
          <div className="canvas-tpl-detail-cover">
            {isVideoCover(cover) ? (
              <video src={cover} className="canvas-tpl-detail-media" controls playsInline />
            ) : (
              <img
                src={resolveMediaUrl(cover)}
                alt=""
                className="canvas-tpl-detail-media"
                draggable={false}
              />
            )}
          </div>
        ) : null}
        <h2 className="canvas-tpl-detail-title">{tpl.name}</h2>
        {tpl.updatedAt ? (
          <p className="canvas-tpl-detail-meta">
            最近更新：{new Date(tpl.updatedAt).toLocaleString()}
          </p>
        ) : null}
        <p className="canvas-tpl-detail-desc">{tpl.description || '暂无描述'}</p>
        {tpl.userTags?.length ? (
          <div className="canvas-tpl-detail-tags">
            {tpl.userTags.map((tag) => (
              <span key={tag.id} className="canvas-tpl-detail-tag">
                {tag.name}
              </span>
            ))}
          </div>
        ) : null}
        <div className="canvas-tpl-detail-footer">
          <Button
            type="primary"
            className="rounded-full"
            loading={applyingId === tpl.id}
            disabled={applyDisabled}
            onClick={() => onApply(tpl)}
          >
            应用到画布
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function CanvasTemplatesPanel({
  canvasId,
  applyingId,
  onApplyTemplate,
  onApplied,
}: CanvasTemplatesPanelProps) {
  const { message, modal } = App.useApp();
  const [tab, setTab] = useState<'my' | 'published'>('my');
  const [myFilter, setMyFilter] = useState<MyFilter>('all');
  const [myPage, setMyPage] = useState(1);
  const [myItems, setMyItems] = useState<TemplateItem[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myLoading, setMyLoading] = useState(false);

  const [tagId, setTagId] = useState('all');
  const [tags, setTags] = useState<TemplateTag[]>([]);
  const [pubPage, setPubPage] = useState(1);
  const [pubItems, setPubItems] = useState<TemplateItem[]>([]);
  const [pubTotal, setPubTotal] = useState(0);
  const [pubLoading, setPubLoading] = useState(false);

  const [detail, setDetail] = useState<TemplateItem | null>(null);
  const applyDisabled = !canvasId || applyingId !== null;

  const loadMy = useCallback(async () => {
    setMyLoading(true);
    try {
      const options =
        myFilter === 'pending'
          ? { type: 0, statuses: [TEMPLATE_STATUS.PENDING, TEMPLATE_STATUS.REJECTED] }
          : myFilter === 'published'
            ? { type: 1, statuses: [TEMPLATE_STATUS.PUBLISHED] }
            : { type: 0 };
      const res = await canvasApi.listUserTemplates(myPage, PAGE_SIZE, '', options);
      setMyItems(res.data);
      setMyTotal(res.total);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载模板失败');
      setMyItems([]);
      setMyTotal(0);
    } finally {
      setMyLoading(false);
    }
  }, [message, myFilter, myPage]);

  const loadPublished = useCallback(async () => {
    setPubLoading(true);
    try {
      const res = await canvasApi.listTemplates(tagId, '', pubPage, PAGE_SIZE);
      setPubItems(res.data);
      setPubTotal(res.total);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载灵感广场失败');
      setPubItems([]);
      setPubTotal(0);
    } finally {
      setPubLoading(false);
    }
  }, [message, pubPage, tagId]);

  useEffect(() => {
    void canvasApi.fetchTemplateTags().then(setTags).catch(() => setTags([{ id: 'all', name: '全部' }]));
  }, []);

  useEffect(() => {
    void loadMy();
  }, [loadMy]);

  useEffect(() => {
    void loadPublished();
  }, [loadPublished]);

  const handleApply = useCallback(
    async (item: TemplateItem) => {
      const ok = await onApplyTemplate(item.id);
      if (ok) {
        setDetail(null);
        onApplied?.();
      }
    },
    [onApplied, onApplyTemplate],
  );

  const handlePublish = useCallback(
    (item: TemplateItem) => {
      modal.confirm({
        className: 'custom-modal',
        icon: null,
        centered: true,
        title: '发布审核确认',
        content: (
          <div>
            <p className="text-left">
              提交后，我们的官方审核团队预计将在1~3天内完成内容合规性检查。在此期间，模板将处于&quot;锁定&quot;状态，不可修改。
            </p>
            <div className="canvas-tpl-publish-warn">
              请确保您的模板不包含侵权素材或敏感信息，否则可能会导致审核不通过。
            </div>
          </div>
        ),
        okText: '确定',
        cancelText: '取消',
        onOk: async () => {
          await canvasApi.updateUserTemplate({
            tmplId: item.id,
            id: item.id,
            status: TEMPLATE_STATUS.PENDING,
          });
          message.success('提交成功，等待审核...');
          await loadMy();
        },
      });
    },
    [loadMy, message, modal],
  );

  const handleDelete = useCallback(
    (item: TemplateItem) => {
      modal.confirm({
        className: 'custom-modal',
        icon: null,
        centered: true,
        title: '删除模板',
        content: (
          <div className="text-left">
            <p>确认要删除该模版吗？</p>
            <p className="mt-1 text-[var(--theme-text-color-2)]">
              删除后该模板将无法找回，所有关联的工作流也可能受到影响
            </p>
          </div>
        ),
        okText: '删除',
        okButtonProps: { danger: true },
        cancelText: '取消',
        onOk: async () => {
          await canvasApi.deleteUserTemplate(item.id);
          message.success('已删除');
          await loadMy();
        },
      });
    },
    [loadMy, message, modal],
  );

  const bodyClass = 'canvas-tpl-body';

  const myTab = (
    <div className={bodyClass}>
      <div className="canvas-tpl-chips">
        {(
          [
            { key: 'all', label: '全部' },
            { key: 'pending', label: '审核中' },
            { key: 'published', label: '已发布' },
          ] as const
        ).map((chip) => (
          <FilterChip
            key={chip.key}
            active={myFilter === chip.key}
            label={chip.label}
            onClick={() => {
              setMyFilter(chip.key);
              setMyPage(1);
            }}
          />
        ))}
      </div>
      <div className="canvas-tpl-scroll">
        <Spin spinning={myLoading} className="min-h-40 w-full">
          {!myLoading && myItems.length === 0 ? (
            <div className="canvas-tpl-empty">
              <Empty description="暂无模板" className="text-theme-text-color-3" />
            </div>
          ) : (
            <div className="canvas-tpl-grid">
              {myItems.map((item) => (
                <TemplateCard
                  key={item.id}
                  item={item}
                  applyingId={applyingId}
                  applyDisabled={applyDisabled}
                  onApply={handleApply}
                  onView={setDetail}
                  onPublish={handlePublish}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </Spin>
      </div>
      {myTotal > PAGE_SIZE ? (
        <div className="canvas-tpl-pagination">
          <Pagination
            size="small"
            simple
            current={myPage}
            total={myTotal}
            pageSize={PAGE_SIZE}
            onChange={setMyPage}
            showSizeChanger={false}
          />
        </div>
      ) : null}
    </div>
  );

  const publishedTab = (
    <div className={bodyClass}>
      <div className="canvas-tpl-chips">
        {tags.map((tag) => (
          <FilterChip
            key={tag.id}
            active={tagId === tag.id}
            label={tag.name}
            onClick={() => {
              setTagId(tag.id);
              setPubPage(1);
            }}
          />
        ))}
      </div>
      <div className="canvas-tpl-scroll">
        <Spin spinning={pubLoading} className="min-h-40 w-full">
          {!pubLoading && pubItems.length === 0 ? (
            <div className="canvas-tpl-empty">
              <Empty description="暂无模板" className="text-theme-text-color-3" />
            </div>
          ) : (
            <div className="canvas-tpl-grid">
              {pubItems.map((item) => (
                <TemplateCard
                  key={item.id}
                  item={item}
                  applyingId={applyingId}
                  applyDisabled={applyDisabled}
                  onApply={handleApply}
                  onView={setDetail}
                />
              ))}
            </div>
          )}
        </Spin>
      </div>
      {pubTotal > PAGE_SIZE ? (
        <div className="canvas-tpl-pagination">
          <Pagination
            size="small"
            simple
            current={pubPage}
            total={pubTotal}
            pageSize={PAGE_SIZE}
            onChange={setPubPage}
            showSizeChanger={false}
          />
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="canvas-templates-panel">
      <div className="canvas-templates-card">
        <Tabs
          activeKey={tab}
          onChange={(key) => setTab(key as 'my' | 'published')}
          className="recolor-tabs"
          tabBarGutter={0}
          items={[
            { key: 'my', label: '我的模板', children: myTab },
            { key: 'published', label: '灵感广场', children: publishedTab },
          ]}
        />
      </div>
      <TemplateDetailModal
        open={!!detail}
        tpl={detail}
        applyingId={applyingId}
        applyDisabled={applyDisabled}
        onClose={() => setDetail(null)}
        onApply={handleApply}
      />
    </div>
  );
}
