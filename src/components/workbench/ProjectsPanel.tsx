/**
 * [INPUT]: 依赖 mockApi、ProjectCard、CreateProjectCard
 * [OUTPUT]: 对外提供 ProjectsPanel（我的项目面板 X1e）
 * [POS]: WorkbenchNavModal 内「我的项目」内容区，5 列网格 + 底部分页统计
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, Input, Pagination, Spin } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { mockApi } from '@/services/mockApi';
import type { CanvasProject } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';
import { CreateProjectCard } from './CreateProjectCard';
import { ProjectCard } from './ProjectCard';

interface ProjectsPanelProps {
  open: boolean;
}

export function ProjectsPanel({ open }: ProjectsPanelProps) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const composingRef = useRef(false);
  const [searchInput, setSearchInput] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [projects, setProjects] = useState<CanvasProject[]>([]);
  const [total, setTotal] = useState(0);
  const pageSize = 19;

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
      navigate(`/canvas/${p.id}?openCanvas=${!isMobile}`, { state: { showGuide: true } });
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
  const showEmptyAll = !trimmed && !loading && total === 0;
  const showGrid = trimmed.length ? projects.length > 0 : !loading || projects.length > 0 || total === 0;
  const showPagination = total > 0;

  return (
    <div className="flex flex-col gap-2.5 h-full min-h-0 spin-no-bg">
      <div className="shrink-0 flex pr-12">
        <Input
          allowClear
          value={searchInput}
          onChange={(e) => {
            const value = e.target.value;
            setSearchInput(value);
            if (!composingRef.current) {
              setDebounced(value);
              setPage(1);
            }
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(e) => {
            composingRef.current = false;
            setDebounced(e.currentTarget.value);
            setPage(1);
          }}
          placeholder="搜索项目"
          prefix={<SearchOutlined className="text-base text-[var(--theme-text-color-2)]" />}
          className="w-50 h-10 rounded-xl bg-[var(--theme-bg-ui)] border-[var(--theme-border-base)] text-xs"
          classNames={{ input: 'placeholder:text-[var(--theme-text-color-3)]' }}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pr-2">
        <Spin spinning={loading} className="w-full">
          <div className="grid w-full grid-cols-5 gap-2.5 content-start min-h-[240px] pt-2.5">
            {showGrid && (
              <CreateProjectCard variant="grid" onClick={handleCreate} loading={creating} />
            )}
            {showGrid && projects.length === 0 && !showEmptySearch && (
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
            ) : showEmptyAll ? (
              <div className="col-span-5 w-full flex items-center justify-center min-h-[200px]">
                <Empty description="暂无项目" />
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
      </div>

      {showPagination && (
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
      )}
    </div>
  );
}
