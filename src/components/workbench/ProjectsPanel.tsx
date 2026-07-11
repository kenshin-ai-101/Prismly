/**
 * [INPUT]: 依赖 mockApi、ProjectCard、CreateProjectCard
 * [OUTPUT]: 对外提供 ProjectsPanel（我的项目抽屉面板）
 * [POS]: workbench 侧边「我的项目」全屏抽屉，对应原站 X1e 组件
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

  if (!open) return null;

  return (
    <div className="flex flex-col gap-2.5 h-full">
      <Input
        allowClear
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        placeholder="搜索项目"
        prefix={<SearchOutlined className="text-[var(--theme-text-color-2)]" />}
        className="w-50 h-10 rounded-xl bg-[var(--theme-bg-ui)] border-[var(--theme-border-base)]"
      />
      <Spin spinning={loading}>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 min-h-[240px]">
          <CreateProjectCard onClick={handleCreate} loading={creating} />
          {projects.length === 0 && debounced ? (
            <div className="col-span-full flex items-center justify-center min-h-[200px]">
              <Empty description={`未找到与 "${debounced}" 匹配的项目`} />
            </div>
          ) : (
            projects.map((p) => (
              <ProjectCard
                key={p.id}
                id={p.id}
                title={p.name}
                coverUrls={p.coverUrls}
                updateAt={p.updatedAt}
                onClick={() => navigate(`/canvas/${p.id}?openCanvas=true`)}
                onNameChange={(id, name) => mockApi.renameProject(id, name).then(load)}
              />
            ))
          )}
        </div>
      </Spin>
      {total > 0 && (
        <Pagination
          className="custom-pagination flex justify-center mt-4"
          current={page}
          total={total}
          pageSize={pageSize}
          showTotal={(t) => `共 ${t} 个项目`}
          onChange={setPage}
        />
      )}
    </div>
  );
}
