/**
 * [INPUT]: 依赖 mockApi、ProjectCard、CreateProjectCard
 * [OUTPUT]: 对外提供 ProjectsPanel（我的项目抽屉面板 X1e）
 * [POS]: workbench 侧边「我的项目」全屏抽屉，5 列网格 + Nv 卡片变体
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, Input, Pagination, Spin } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { mockApi } from '@/services/mockApi';
import type { CanvasProject } from '@/types';
import { CreateProjectCard } from './CreateProjectCard';
import { ProjectCard } from './ProjectCard';

interface ProjectsPanelProps {
  open: boolean;
}

export function ProjectsPanel({ open }: ProjectsPanelProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [projects, setProjects] = useState<CanvasProject[]>([]);
  const [total, setTotal] = useState(0);
  const pageSize = 19;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const res = await mockApi.listProjects(page, pageSize, debounced);
      setProjects(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [open, page, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const p = await mockApi.createProject();
      navigate(`/canvas/${p.id}?openCanvas=true`);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    await mockApi.deleteProject(id);
    await load();
  };

  if (!open) return null;

  const trimmed = debounced.trim();
  const showEmptySearch = !!trimmed && !loading && projects.length === 0;
  const showGrid = trimmed.length ? projects.length > 0 : !loading || projects.length > 0;

  return (
    <div className="flex flex-col gap-2.5 h-full">
      <Input
        allowClear
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        placeholder="搜索项目"
        prefix={<SearchOutlined className="text-base text-[var(--theme-text-color-2)]" />}
        className="w-50 h-10 rounded-xl bg-[var(--theme-bg-ui)] border-[var(--theme-border-base)] text-xs placeholder:text-[var(--theme-text-color-3)]"
      />
      <div className="flex-1 overflow-y-auto pr-2">
        <div className="w-max flex flex-col gap-5 pt-2.5 min-h-full">
          <Spin spinning={loading} className="w-full">
            <div className="flex-1 h-full gap-2.5 mb-auto content-start grid grid-cols-5 min-h-[240px]">
              {showGrid && <CreateProjectCard onClick={handleCreate} loading={creating} />}
              {showGrid && projects.length === 0 && (
                <div className="invisible" aria-hidden>
                  <ProjectCard
                    id="__layout-placeholder__"
                    title=""
                    coverUrls={[]}
                    updateAt=""
                    onClick={() => {}}
                    variant="drawer"
                  />
                </div>
              )}
              {showEmptySearch ? (
                <div className="col-span-5 w-full flex items-center justify-center min-h-[200px]">
                  <Empty description={`未找到与 “${trimmed}” 匹配的项目`} />
                </div>
              ) : (
                projects.map((p) => (
                  <ProjectCard
                    key={p.id}
                    id={p.id}
                    title={p.name}
                    coverUrls={p.coverUrls}
                    coverType={p.coverType}
                    updateAt={p.updatedAt}
                    variant="drawer"
                    onClick={() => navigate(`/canvas/${p.id}?openCanvas=true`)}
                    onNameChange={(id, name) => mockApi.renameProject(id, name).then(load)}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>
          </Spin>
          {projects.length > 0 && (
            <div className="flex justify-center mt-auto p-2.5">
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
          )}
        </div>
      </div>
    </div>
  );
}
