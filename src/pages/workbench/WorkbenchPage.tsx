/**
 * [INPUT]: 依赖 react-router-dom、mockApi、workbench 子组件、RegisterWorkbenchHandlers、templateDeepLink、ApiError
 * [OUTPUT]: 对外提供 WorkbenchPage 默认导出
 * [POS]: pages/workbench 核心页；最近项目 load 带取消与重试；复刻 Cfe；支持 ?templateId= 深链
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Empty, Modal, Spin, message } from 'antd';
import {
  CloseOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { WorkbenchProjectNavIcon, WorkbenchAssetsNavIcon, WorkbenchTemplatesNavIcon, WorkbenchRecycleNavIcon } from '@/components/workbench/WorkbenchNavIcons';
import { AnimatePresence, motion } from 'framer-motion';
import { mockApi } from '@/services/mockApi';
import { ApiError } from '@/services/httpClient';
import type { CanvasProject, TemplateItem, TemplateTag } from '@/types';
import { RegisterWorkbenchHandlers } from '@/layouts/WorkbenchLayout';
import { AgentPromptInput, type AgentPromptInputHandle } from '@/components/workbench/AgentPromptInput';
import { CreateProjectCard } from '@/components/workbench/CreateProjectCard';
import { ECOMMERCE_TOOLS, EcommerceToolCard } from '@/components/workbench/EcommerceToolCard';
import {
  EcommerceGuideModal,
  shouldShowEcommerceGuide,
  type EcommerceGuideTarget,
} from '@/components/workbench/EcommerceGuideModal';
import { ProjectCard } from '@/components/workbench/ProjectCard';
import { ProjectsPanel } from '@/components/workbench/ProjectsPanel';
import { LibraryAssetsPanel } from '@/components/canvas/LibraryAssetsPanel';
import { UserTemplatesPanel } from '@/components/workbench/UserTemplatesPanel';
import { RecycleBinPanel } from '@/components/workbench/RecycleBinPanel';
import { WorkbenchNavModal } from '@/components/workbench/WorkbenchNavModal';
import { QuickStartCard } from '@/components/workbench/QuickStartCard';
import { TemplateCard } from '@/components/workbench/TemplateCard';
import { TemplateGuideTrigger } from '@/components/workbench/TemplateGuideTrigger';
import { TemplateMasonry } from '@/components/workbench/TemplateMasonry';
import { TemplatePreviewModal } from '@/components/workbench/TemplatePreviewModal';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useQuickStart } from '@/hooks/useQuickStart';

export default function WorkbenchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const promptAreaRef = useRef<AgentPromptInputHandle>(null);
  const templateDeepLinkRef = useRef<string | null>(null);
  const isMobile = useIsMobile();
  const { list: quickStart, loading: quickStartLoading, showSection: showQuickStart, getClickHandler } =
    useQuickStart(promptAreaRef);
  const [recentProjects, setRecentProjects] = useState<CanvasProject[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadingMoreTemplates, setLoadingMoreTemplates] = useState(false);
  const [hasMoreTemplates, setHasMoreTemplates] = useState(false);
  const [templatePage, setTemplatePage] = useState(1);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [applyingTemplateId, setApplyingTemplateId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<TemplateItem | null>(null);
  const [activeTag, setActiveTag] = useState('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const templateSearchRef = useRef<HTMLInputElement>(null);
  const [assetsModalOpen, setAssetsModalOpen] = useState(false);
  const [assetsModalView, setAssetsModalView] = useState<'project' | 'assets' | 'templates' | 'recycle'>('project');
  const [faqOpen, setFaqOpen] = useState(false);
  const [ecomGuideOpen, setEcomGuideOpen] = useState(false);
  const [guideTarget, setGuideTarget] = useState<EcommerceGuideTarget | null>(null);
  const [tags, setTags] = useState<TemplateTag[]>([{ id: 'all', name: '全部' }]);

  useEffect(() => {
    void mockApi.fetchTemplateTags().then(setTags);
  }, []);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    setTemplatePage(1);
    setActiveTemplateId(null);
    try {
      const res = await mockApi.listTemplates(activeTag, templateSearch, 1);
      setTemplates(res.data);
      setHasMoreTemplates(res.hasMore);
    } finally {
      setLoadingTemplates(false);
    }
  }, [activeTag, templateSearch]);

  const loadMoreTemplates = useCallback(async () => {
    if (loadingMoreTemplates || !hasMoreTemplates) return;
    setLoadingMoreTemplates(true);
    try {
      const nextPage = templatePage + 1;
      const res = await mockApi.listTemplates(activeTag, templateSearch, nextPage);
      setTemplates((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...res.data.filter((item) => !seen.has(item.id))];
      });
      setTemplatePage(nextPage);
      setHasMoreTemplates(res.hasMore);
    } finally {
      setLoadingMoreTemplates(false);
    }
  }, [activeTag, hasMoreTemplates, loadingMoreTemplates, templatePage, templateSearch]);

  const loadRecent = useCallback(async () => {
    setLoadingRecent(true);
    const maxAttempts = 3;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const res = await mockApi.listProjects(1, 5);
        setRecentProjects(res.data);
        setLoadingRecent(false);
        return;
      } catch (err) {
        if (err instanceof ApiError && (err.code === 100104 || err.code === 401)) break;
        if (attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
          continue;
        }
      }
    }
    // 失败时保留已有列表，避免刷新竞态把「最近项目」闪空
    setLoadingRecent(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoadingRecent(true);
      const maxAttempts = 3;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const res = await mockApi.listProjects(1, 5);
          if (!cancelled) {
            setRecentProjects(res.data);
            setLoadingRecent(false);
          }
          return;
        } catch (err) {
          if (err instanceof ApiError && (err.code === 100104 || err.code === 401)) break;
          if (attempt < maxAttempts - 1) {
            await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
            continue;
          }
        }
      }
      if (!cancelled) setLoadingRecent(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(loadTemplates, 300);
    return () => clearTimeout(t);
  }, [loadTemplates]);

  const createAndGo = async (name = '未命名', extra = '', description = '') => {
    setCreating(true);
    try {
      const p = await mockApi.createProject(name, description);
      navigate(`/canvas/${p.id}${extra ? `?${extra.replace(/^\?/, '')}` : ''}`, { state: { showGuide: true } });
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : '创建画布失败');
    } finally {
      setCreating(false);
    }
  };

  /** SOURCE: workbench prompt_send → Bs.create + state.initialPrompt/initialImageUrls */
  const handlePromptSend = async (prompt: string, imageUrls: string[]) => {
    setSending(true);
    try {
      const title = prompt.slice(0, 32) + (prompt.length > 32 ? '...' : '') || '新对话';
      const p = await mockApi.createProject(title);
      navigate(`/canvas/${p.id}`, {
        state: {
          initialPrompt: prompt,
          initialImageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        },
      });
    } finally {
      setSending(false);
    }
  };

  const startEcommerceCanvas = async (seed: string, title: string) => {
    try {
      const p = await mockApi.createProject(title);
      navigate(`/canvas/${p.id}?openEcommerce=true&seed=${seed}&openCanvas=true`);
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : '创建画布失败');
    }
  };

  const handleEcommerceClick = async (seed: string, title: string, guideImage: string) => {
    if (!shouldShowEcommerceGuide()) {
      await startEcommerceCanvas(seed, title);
      return;
    }
    setGuideTarget({ seed, title, image: guideImage });
    setEcomGuideOpen(true);
  };

  const handleGuideConfirm = async () => {
    if (!guideTarget) return;
    const { seed, title } = guideTarget;
    setEcomGuideOpen(false);
    setGuideTarget(null);
    await startEcommerceCanvas(seed, title);
  };

  const handleGuideCancel = () => {
    setEcomGuideOpen(false);
    setGuideTarget(null);
  };

  const showPcTip = useCallback(() => {
    Modal.info({
      title: '在PC端使用效果更佳',
      content: (
        <div className="text-left">
          <p>为获得最佳使用体验，建议您在桌面端浏览器使用。</p>
          <p className="text-[var(--theme-text-color-2)] mt-1">
            移动设备由于屏幕尺寸及功能支持的限制，请切换至电脑端以体验全面功能与流畅操作。
          </p>
        </div>
      ),
      okText: '我知道了',
      centered: true,
    });
  }, []);

  useEffect(() => {
    const tmplId = searchParams.get('templateId');
    if (!tmplId || templateDeepLinkRef.current === tmplId) return;

    templateDeepLinkRef.current = tmplId;

    const openDeepLink = async () => {
      try {
        let item = templates.find((t) => t.id === tmplId);
        if (!item) {
          const detail = await mockApi.getTemplatePublicDetail(tmplId);
          if (detail?.info) {
            item = {
              id: detail.info.id,
              name: detail.info.name,
              description: detail.info.description ?? '',
              coverUrl: '',
              coverUrls: [],
              categoryTagIds: [],
              userTags: [],
            };
          }
        }
        if (item) {
          if (isMobile) showPcTip();
          else setPreviewTemplate(item);
        }
      } finally {
        const next = new URLSearchParams(searchParams);
        next.delete('templateId');
        setSearchParams(next, { replace: true });
      }
    };

    void openDeepLink();
  }, [searchParams, setSearchParams, templates, isMobile, showPcTip]);

  const handleQuickStartClick = useCallback(
    (item: (typeof quickStart)[number]) => {
      if (isMobile && item.type === 1) {
        showPcTip();
        return;
      }
      getClickHandler(item)?.();
    },
    [getClickHandler, isMobile, showPcTip],
  );

  const openAssetsModal = (view: 'project' | 'assets' | 'templates' | 'recycle') => {
    setAssetsModalView(view);
    setAssetsModalOpen(true);
  };

  const closeAssetsModal = () => {
    setAssetsModalOpen(false);
    void loadRecent();
  };

  const assetsNavItems = useMemo(
    () => [
      {
        id: 'project',
        title: '我的项目',
        icon: <WorkbenchProjectNavIcon className="block text-lg" />,
      },
      {
        id: 'assets',
        title: '我的素材',
        icon: <WorkbenchAssetsNavIcon className="block text-lg" />,
      },
      {
        id: 'templates',
        title: '我的模板',
        icon: <WorkbenchTemplatesNavIcon className="block text-lg" />,
      },
      {
        id: 'recycle',
        title: '最近删除',
        icon: <WorkbenchRecycleNavIcon className="block text-lg" />,
        bottom: true,
      },
    ],
    [],
  );

  const renderAssetsModalContent = useCallback(
    (activeId: string): ReactNode => {
      if (activeId === 'project') return <ProjectsPanel open={assetsModalOpen} />;
      if (activeId === 'templates') return <UserTemplatesPanel open={assetsModalOpen} />;
      if (activeId === 'recycle') return <RecycleBinPanel open={assetsModalOpen} />;
      return <LibraryAssetsPanel previewOnly />;
    },
    [assetsModalOpen],
  );

  const handlers = useMemo(
    () => ({
      openAssets: () => openAssetsModal('assets'),
      openFaq: () => setFaqOpen(true),
      createCanvas: () => createAndGo(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const applyTemplate = useCallback(
    async (template: TemplateItem) => {
      if (isMobile) {
        showPcTip();
        return;
      }
      setApplyingTemplateId(template.id);
      try {
        await createAndGo(
          template.name,
          `templateId=${template.id}&openCanvas=true`,
          template.description,
        );
        setPreviewTemplate(null);
      } finally {
        setApplyingTemplateId(null);
      }
    },
    [createAndGo, isMobile, showPcTip],
  );

  const handleTemplateView = useCallback(
    (template: TemplateItem) => {
      if (isMobile) {
        showPcTip();
        return;
      }
      setPreviewTemplate(template);
    },
    [isMobile, showPcTip],
  );

  const handleTemplateApply = applyTemplate;

  const tagButtons = (
    <>
      <Button
        size="small"
        type="text"
        className={`rounded-full h-9 px-4 shrink-0 ${
          activeTag === 'all'
            ? 'bg-[var(--theme-bg-gray)] font-medium text-[var(--theme-text-color)]'
            : 'text-[var(--theme-text-color-2)]'
        }`}
        onClick={() => setActiveTag('all')}
      >
        全部
      </Button>
      {tags
        .filter((tag) => tag.id !== 'all')
        .map((tag) => (
          <Button
            key={tag.id}
            size="small"
            type="text"
            className={`rounded-full h-9 px-4 shrink-0 ${
              activeTag === tag.id
                ? 'bg-[var(--theme-bg-gray)] font-medium text-[var(--theme-text-color)]'
                : 'text-[var(--theme-text-color-2)]'
            }`}
            onClick={() => setActiveTag(tag.id)}
          >
            {tag.name}
          </Button>
        ))}
    </>
  );

  return (
    <>
      <RegisterWorkbenchHandlers handlers={handlers} />

      {/* SOURCE: 原站 Cfe 内容壳 max-w-392(=1568px) h-full */}
      <div className="max-w-392 mx-auto w-full h-full min-h-screen py-5 pb-20 sm:pb-5 flex flex-col gap-5 text-base px-4 sm:px-8 xl:px-16">
        <div className="welcome-chat">
          <div className="mb-2.5 text-xl sm:text-2xl md:text-[32px] text-[var(--theme-text-color)] text-center px-2">
            开启您的
            <span className="text-[var(--theme-light-green)] ml-2">Agent模式</span>
            ，从灵感到成品一步完成
          </div>
          <AgentPromptInput ref={promptAreaRef} onSend={handlePromptSend} loading={sending} />
          <div className="max-w-5xl w-full overflow-x-auto [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-3 min-w-max md:min-w-0">
              {ECOMMERCE_TOOLS.map((tool) => (
                <EcommerceToolCard
                  key={tool.seed}
                  tool={tool}
                  onClick={() => handleEcommerceClick(tool.seed, tool.title, tool.guideImage)}
                />
              ))}
            </div>
          </div>
        </div>

        {showQuickStart && (
          <AnimatePresence>
            <motion.section
              key="quick-start"
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-3"
            >
              <h2 className="font-medium text-[18px] text-[var(--theme-text-color)]">快速开始</h2>
              <div className="overflow-x-auto scrollbar-hide sm:overflow-hidden flex gap-3 sm:grid sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 sm:gap-x-3.5 sm:gap-y-0 sm:mb-12.5">
                <AnimatePresence mode="popLayout" initial={false}>
                  {quickStartLoading
                    ? Array.from({ length: 6 }).map((_, i) => (
                        <motion.div
                          key={`quick-start-skeleton-${i}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                          transition={{ duration: 0.25, delay: i * 0.05 }}
                          className="w-32 sm:w-full aspect-square shrink-0 sm:shrink rounded-[20px] bg-[var(--theme-bg-base)] animate-pulse"
                        />
                      ))
                    : quickStart.map((item, i) => {
                        const handler = getClickHandler(item);
                        return (
                          <motion.div
                            key={item.id}
                            layout
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                            transition={{ duration: 0.25, delay: Math.min(i * 0.04, 0.24) }}
                            className="w-32 sm:w-auto shrink-0 sm:shrink"
                          >
                            <QuickStartCard
                              title={item.title}
                              cover={item.cover}
                              coverType={item.coverType}
                              onClick={handler ? () => handleQuickStartClick(item) : undefined}
                            />
                          </motion.div>
                        );
                      })}
                </AnimatePresence>
              </div>
            </motion.section>
          </AnimatePresence>
        )}

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-[var(--theme-text-color)] text-base">
            <h2 className="font-medium text-[18px]">最近项目</h2>
            <Button
              type="text"
              className="hidden sm:flex items-center text-sm text-[var(--theme-text-color-2)] bg-transparent"
              disabled={loadingRecent}
              onClick={() => openAssetsModal('project')}
            >
              全部记录 <RightOutlined className="block text-base" />
            </Button>
          </div>
          <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden sm:overflow-hidden flex gap-3 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 sm:gap-x-3.5 sm:gap-y-0 sm:mb-7 sm:grid-rows-[auto] sm:auto-rows-[minmax(0,0px)] sm:*:min-h-0">
            <div className="w-32 h-32 sm:w-auto sm:h-auto aspect-square shrink-0 sm:shrink rounded-[20px] overflow-hidden">
              <CreateProjectCard onClick={() => createAndGo()} loading={creating} />
            </div>
            <AnimatePresence mode="popLayout" initial={false}>
              {loadingRecent
                ? Array.from({ length: 5 }).map((_, i) => (
                    <motion.div
                      key={`skeleton-${i}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                      transition={{ duration: 0.25, delay: i * 0.05 }}
                      className="w-32 sm:w-auto shrink-0 sm:shrink flex flex-col gap-2"
                    >
                      <div className="w-full aspect-square rounded-[20px] bg-[var(--theme-bg-base)] animate-pulse" />
                      <div className="h-4 w-2/3 mx-2.5 rounded bg-[var(--theme-bg-base)] animate-pulse" />
                      <div className="h-3 w-1/3 mx-2.5 rounded bg-[var(--theme-bg-base)] animate-pulse" />
                    </motion.div>
                  ))
                : recentProjects.map((p, i) => (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                      transition={{ duration: 0.25, delay: Math.min(i * 0.04, 0.24) }}
                      className="w-32 sm:w-auto shrink-0 sm:shrink"
                    >
                      <ProjectCard
                        id={p.id}
                        title={p.name}
                        coverUrls={p.coverUrls}
                        coverType={p.coverType}
                        updateAt={p.updatedAt}
                        variant="recent"
                        onClick={() => navigate(`/canvas/${p.id}?openCanvas=true`)}
                        onNameChange={(id, name) => mockApi.renameProject(id, name).then(loadRecent)}
                      />
                    </motion.div>
                  ))}
            </AnimatePresence>
          </div>
        </section>

        <section id="inspiration" className="inspiration-templates flex flex-col gap-3 relative">
          <div className="flex items-center justify-between text-[var(--theme-text-color)] text-base">
            <div className="flex items-center gap-1.5">
              <h2 className="font-medium text-[18px]">灵感广场</h2>
              <TemplateGuideTrigger />
            </div>
            <div className="flex items-center gap-1 min-w-0 overflow-hidden">
              {showSearch ? (
                <div className="flex items-center h-9 rounded-full bg-[var(--theme-bg-gray)] px-3 gap-2 w-52 shrink-0">
                  <input
                    ref={templateSearchRef}
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    onBlur={() => {
                      if (!templateSearch) setShowSearch(false);
                    }}
                    placeholder="搜索模板标题"
                    className="flex-1 min-w-0 bg-transparent outline-none text-sm text-[var(--theme-text-color)] placeholder:text-[var(--theme-text-color-2)]"
                  />
                  <CloseOutlined
                    className={`w-4 h-4 shrink-0 cursor-pointer ${
                      showSearch ? 'text-[var(--theme-text-base)]' : 'text-[var(--theme-text-color-2)]'
                    }`}
                    onClick={() => {
                      setTemplateSearch('');
                      setShowSearch(false);
                    }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-[var(--theme-bg-gray)] text-[var(--theme-text-color-2)] hover:text-[var(--theme-text-color)] transition-colors cursor-pointer shrink-0"
                  onClick={() => {
                    setShowSearch(true);
                    setTimeout(() => templateSearchRef.current?.focus(), 50);
                  }}
                >
                  <SearchOutlined className="w-4 h-4" />
                </button>
              )}
              <div className="hidden sm:flex gap-1 overflow-x-auto scrollbar-hide">{tagButtons}</div>
            </div>
          </div>
          <div className="flex sm:hidden gap-1 overflow-x-auto scrollbar-hide">{tagButtons}</div>
          <Spin spinning={loadingTemplates} wrapperClassName="inspiration-templates">
            <div className="min-h-[150px]">
              {templates.length === 0 ? (
                <div className="py-12">
                  <Empty description="暂无模板" />
                </div>
              ) : (
                <TemplateMasonry
                  templates={templates}
                  renderItem={(tpl) => (
                    <TemplateCard
                      template={tpl}
                      isMobile={isMobile}
                      activeItemId={activeTemplateId}
                      applyingId={applyingTemplateId}
                      onToggleActive={(id) => setActiveTemplateId((prev) => (prev === id ? null : id))}
                      onView={handleTemplateView}
                      onApply={handleTemplateApply}
                    />
                  )}
                />
              )}
            </div>
            {hasMoreTemplates && (
              <div className="flex justify-center mt-4">
                <Button loading={loadingMoreTemplates} onClick={loadMoreTemplates}>
                  加载更多
                </Button>
              </div>
            )}
          </Spin>
        </section>
      </div>

      <WorkbenchNavModal
        open={assetsModalOpen}
        onClose={closeAssetsModal}
        items={assetsNavItems}
        title="资产"
        activeId={assetsModalView}
        onActiveChange={(id) => setAssetsModalView(id as 'project' | 'assets' | 'templates' | 'recycle')}
        renderContent={renderAssetsModalContent}
      />

      <Modal title="常见问题" open={faqOpen} onCancel={() => setFaqOpen(false)} footer={null} centered>
        <div className="space-y-4 text-sm text-[var(--theme-text-color-2)]">
          <p><strong>如何创建项目？</strong> 点击侧栏「画布」或「新建项目」，或在 Agent 输入框发送需求。</p>
          <p><strong>画布 vs Agent？</strong> 画布负责节点工作流，Agent 负责对话式创意。</p>
        </div>
      </Modal>

      <EcommerceGuideModal
        open={ecomGuideOpen}
        title={guideTarget?.title ?? ''}
        image={guideTarget?.image ?? ''}
        onConfirm={handleGuideConfirm}
        onCancel={handleGuideCancel}
      />

      <TemplatePreviewModal
        open={!!previewTemplate}
        tmplId={previewTemplate?.id ?? null}
        applyLoading={applyingTemplateId === previewTemplate?.id}
        onClose={() => setPreviewTemplate(null)}
        onApply={() => {
          if (previewTemplate) void applyTemplate(previewTemplate);
        }}
      />
    </>
  );
}
