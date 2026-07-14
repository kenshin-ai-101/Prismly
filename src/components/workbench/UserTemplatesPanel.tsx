/**
 * [INPUT]: 依赖 canvasApi、antd、resolveMediaUrl
 * [OUTPUT]: 对外提供 UserTemplatesPanel（我的模板 CRUD 列表）
 * [POS]: WorkbenchNavModal「我的模板」内容区，对齐原站 templates.list/update/delete
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Empty, Input, Modal, Pagination, Popconfirm, Spin } from 'antd';
import { DeleteOutlined, EditOutlined, SearchOutlined } from '@ant-design/icons';
import { canvasApi } from '@/services/canvasApi';
import type { TemplateItem } from '@/types';
import { resolveMediaUrl } from '@/utils/mediaUrl';

interface UserTemplatesPanelProps {
  open: boolean;
}

export function UserTemplatesPanel({ open }: UserTemplatesPanelProps) {
  const { message } = App.useApp();
  const [searchInput, setSearchInput] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [total, setTotal] = useState(0);
  const [editing, setEditing] = useState<TemplateItem | null>(null);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);
  const pageSize = 12;

  useEffect(() => {
    if (!open) return;
    setPage(1);
    setSearchInput('');
    setDebounced('');
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const res = await canvasApi.listUserTemplates(page, pageSize, debounced);
      setItems(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [debounced, open, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (id: string) => {
    try {
      await canvasApi.deleteUserTemplate(id);
      message.success('模板已删除');
      await load();
    } catch {
      message.error('删除失败');
    }
  };

  const openEdit = (item: TemplateItem) => {
    setEditing(item);
    setEditName(item.name);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const name = editName.trim();
    if (!name) {
      message.warning('请输入模板名称');
      return;
    }
    setSaving(true);
    try {
      await canvasApi.updateUserTemplate({ id: editing.id, name });
      message.success('已更新');
      setEditing(null);
      await load();
    } catch {
      message.error('更新失败');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="user-templates-panel flex h-full min-h-0 flex-col">
      <div className="mb-4 flex items-center gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined className="text-[var(--theme-text-color-3)]" />}
          placeholder="搜索模板名称"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <span className="text-xs text-[var(--theme-text-color-3)]">共 {total} 个模板</span>
      </div>

      <Spin spinning={loading} className="min-h-0 flex-1">
        {!loading && items.length === 0 ? (
          <Empty description={debounced.trim() ? '未找到匹配模板' : '暂无自建模板，可在画布分组中保存'} className="py-16" />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const cover = resolveMediaUrl(item.coverUrl || item.coverUrls?.[0] || '');
              return (
                <div
                  key={item.id}
                  className="user-template-card overflow-hidden rounded-2xl border border-[var(--theme-border-color)] bg-[var(--theme-bg-ui)]"
                >
                  <div className="aspect-[4/3] bg-[var(--theme-bg-gray)]">
                    {cover ? (
                      <img src={cover} alt="" className="h-full w-full object-cover" draggable={false} />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--theme-text-color-3)]">
                        无封面
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="truncate text-sm font-medium" title={item.name}>
                      {item.name}
                    </div>
                    {item.description ? (
                      <div className="mt-1 line-clamp-2 text-xs text-[var(--theme-text-color-3)]">
                        {item.description}
                      </div>
                    ) : null}
                    <div className="mt-2 flex gap-1">
                      <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEdit(item)}>
                        重命名
                      </Button>
                      <Popconfirm title="确定删除此模板？" onConfirm={() => void handleDelete(item.id)}>
                        <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                          删除
                        </Button>
                      </Popconfirm>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Spin>

      {total > pageSize ? (
        <div className="mt-4 flex justify-end">
          <Pagination
            size="small"
            current={page}
            total={total}
            pageSize={pageSize}
            onChange={setPage}
            showSizeChanger={false}
          />
        </div>
      ) : null}

      <Modal
        open={!!editing}
        title="重命名模板"
        okText="保存"
        confirmLoading={saving}
        onCancel={() => setEditing(null)}
        onOk={() => void handleSaveEdit()}
        destroyOnHidden
      >
        <Input
          value={editName}
          maxLength={50}
          showCount
          onChange={(e) => setEditName(e.target.value)}
          placeholder="模板名称"
        />
      </Modal>
    </div>
  );
}
