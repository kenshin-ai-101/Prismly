/**
 * [INPUT]: 依赖 canvasApi、ProjectCard
 * [OUTPUT]: 对外提供 RecycleBinPanel（最近删除 / 回收站列表）
 * [POS]: WorkbenchNavModal「最近删除」内容区，对齐原站 Dj.list/restore/permanently
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Empty, Pagination, Popconfirm, Spin } from 'antd';
import { DeleteOutlined, UndoOutlined } from '@ant-design/icons';
import { canvasApi } from '@/services/canvasApi';
import type { CanvasProject } from '@/types';
import { ProjectCard } from './ProjectCard';

interface RecycleBinPanelProps {
  open: boolean;
}

type RecycledProject = CanvasProject & { deletedAt?: string };

export function RecycleBinPanel({ open }: RecycleBinPanelProps) {
  const { message } = App.useApp();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<RecycledProject[]>([]);
  const [total, setTotal] = useState(0);
  const pageSize = 19;

  useEffect(() => {
    if (!open) return;
    setPage(1);
  }, [open]);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const res = await canvasApi.listRecycleBin(page, pageSize);
      setItems(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [open, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRestore = async (id: string) => {
    try {
      await canvasApi.restoreProjects([id]);
      message.success('项目已恢复');
      await load();
    } catch {
      message.error('恢复失败');
    }
  };

  const handlePermanentDelete = async (id: string) => {
    try {
      await canvasApi.permanentlyDeleteProjects([id]);
      message.success('已彻底删除');
      await load();
    } catch {
      message.error('删除失败');
    }
  };

  if (!open) return null;

  const showEmpty = !loading && total === 0;
  const showPagination = total > 0;

  return (
    <div className="recycle-bin-panel flex h-full min-h-0 flex-col gap-2.5">
      <p className="shrink-0 text-xs text-[var(--theme-text-color-3)] pr-12">
        删除的项目会在此保留，可恢复或彻底删除。彻底删除后无法找回。
      </p>

      <div className="flex-1 min-h-0 overflow-y-auto pr-2">
        <Spin spinning={loading} className="w-full">
          <div className="grid w-full grid-cols-5 gap-2.5 content-start min-h-[240px] pt-2.5">
            {showEmpty ? (
              <div className="col-span-5 flex min-h-[200px] items-center justify-center">
                <Empty description="回收站为空" />
              </div>
            ) : (
              items.map((p) => (
                <div key={p.id} className="flex flex-col gap-1">
                  <ProjectCard
                    id={p.id}
                    title={p.name}
                    coverUrls={p.coverUrls}
                    coverType={p.coverType}
                    updateAt={p.deletedAt ?? p.updatedAt}
                    variant="drawer"
                    onClick={() => {}}
                  />
                  <div className="flex gap-1 px-0.5">
                    <Button
                      type="text"
                      size="small"
                      className="flex-1 text-xs"
                      icon={<UndoOutlined />}
                      onClick={() => void handleRestore(p.id)}
                    >
                      恢复
                    </Button>
                    <Popconfirm
                      title="彻底删除后无法恢复，确定吗？"
                      onConfirm={() => void handlePermanentDelete(p.id)}
                    >
                      <Button
                        type="text"
                        size="small"
                        danger
                        className="flex-1 text-xs"
                        icon={<DeleteOutlined />}
                      >
                        彻底删除
                      </Button>
                    </Popconfirm>
                  </div>
                </div>
              ))
            )}
          </div>
        </Spin>
      </div>

      {showPagination ? (
        <div className="shrink-0 flex justify-center border-t border-[var(--theme-border-base)] pt-2.5 pb-0.5">
          <Pagination
            className="custom-pagination"
            disabled={loading}
            current={page}
            total={total}
            pageSize={pageSize}
            showQuickJumper={total / pageSize > 5}
            showTotal={(t) => `共 ${t} 个项目`}
            onChange={setPage}
          />
        </div>
      ) : null}
    </div>
  );
}
