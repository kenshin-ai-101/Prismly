/**
 * [INPUT]: 依赖 mockApi、workbench 子组件、RegisterWorkbenchHandlers
 * [OUTPUT]: 对外提供 WorkbenchPage 默认导出
 * [POS]: pages/workbench 核心页，对齐 Cfe 布局与 B1e 电商引导弹窗
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Drawer, Empty, Modal, Spin, message } from 'antd';
import { QuestionCircleOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import { AnimatePresence, motion } from 'framer-motion';
import { mockApi } from '@/services/mockApi';
import type { CanvasProject, TemplateItem } from '@/types';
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
import { QuickStartCard } from '@/components/workbench/QuickStartCard';
import { TemplateCard } from '@/components/workbench/TemplateCard';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useQuickStart } from '@/hooks/useQuickStart';

export default function WorkbenchPage() {
  const navigate = useNavigate();
  const promptAreaRef = useRef<AgentPromptInputHandle>(null);
  const isMobile = useIsMobile();
  const { list: quickStart, loading: quickStartLoading, showSection: showQuickStart, getClickHandler } =
    useQuickStart(promptAreaRef);
  const [recentProjects, setRecentProjects] = useState<CanvasProject[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [activeTag, setActiveTag] = useState('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<'project' | 'assets'>('project');
  const [faqOpen, setFaqOpen] = useState(false);
  const [templateGuideOpen, setTemplateGuideOpen] = useState(false);
  const [ecomGuideOpen, setEcomGuideOpen] = useState(false);
  const [guideTarget, setGuideTarget] = useState<EcommerceGuideTarget | null>(null);
  const [visibleTemplateCount, setVisibleTemplateCount] = useState(8);
  const tags = mockApi.getTemplateTags();

  const loadRecent = useCallback(async () => {
    setLoadingRecent(true);
    try {
      const res = await mockApi.listProjects(1, 5);
      setRecentProjects(res.data);
    } finally {
      setLoadingRecent(false);
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      setTemplates(await mockApi.listTemplates(activeTag, templateSearch));
      setVisibleTemplateCount(8);
    } finally {
      setLoadingTemplates(false);
    }
  }, [activeTag, templateSearch]);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  useEffect(() => {
    const t = setTimeout(loadTemplates, 300);
    return () => clearTimeout(t);
  }, [loadTemplates]);

  const createAndGo = async (name = '未命名', extra = '') => {
    setCreating(true);
    try {
      const p = await mockApi.createProject(name);
      navigate(`/canvas/${p.id}?openCanvas=true${extra}`);
    } catch {
      message.error('创建画布失败');
    } finally {
      setCreating(false);
    }
  };

  const handlePromptSend = async (prompt: string, _images: string[]) => {
    setSending(true);
    try {
      const title = prompt.slice(0, 32) + (prompt.length > 32 ? '...' : '') || '新对话';
      const p = await mockApi.createProject(title);
      navigate(`/canvas/${p.id}`, { state: { initialPrompt: prompt } });
    } finally {
      setSending(false);
    }
  };

  const startEcommerceCanvas = async (seed: string, title: string) => {
    try {
      const p = await mockApi.createProject(title);
      navigate(`/canvas/${p.id}?openEcommerce=true&seed=${seed}&openCanvas=true`);
    } catch {
      message.error('创建画布失败');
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

  const openDrawer = (view: 'project' | 'assets') => {
    setDrawerView(view);
    setDrawerOpen(true);
  };

  const handlers = useMemo(
    () => ({
      openAssets: () => openDrawer('assets'),
      openFaq: () => setFaqOpen(true),
      createCanvas: () => createAndGo(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const visibleTemplates = templates.slice(0, visibleTemplateCount);

  return (
    <>
      <RegisterWorkbenchHandlers handlers={handlers} />

      <div className="max-w-[1568px] mx-auto w-full py-5 flex flex-col gap-8 px-4 sm:px-8 xl:px-10">
        <div className="welcome-chat">
          <div className="mb-2.5 text-xl sm:text-2xl md:text-[32px] text-[var(--theme-text-color)] text-center px-2 leading-snug">
            开启您的
            <span className="text-[var(--theme-light-green)]">Agent模式</span>
            ，从灵感到成品一步完成
          </div>
          <AgentPromptInput ref={promptAreaRef} onSend={handlePromptSend} loading={sending} />
          <div className="max-w-5xl w-full overflow-x-auto scrollbar-hide">
            <div className="flex gap-3 min-w-max pb-1">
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
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-[18px] text-[var(--theme-text-color)]">最近项目</h2>
            <Button type="text" className="hidden sm:flex items-center text-sm text-[var(--theme-text-color-2)]" onClick={() => openDrawer('project')}>
              全部记录 <RightOutlined />
            </Button>
          </div>
          <div className="overflow-x-auto scrollbar-hide flex gap-3 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            <div className="w-[140px] sm:w-auto aspect-square shrink-0 sm:shrink rounded-[20px] overflow-hidden">
              <CreateProjectCard onClick={() => createAndGo()} loading={creating} />
            </div>
            {loadingRecent
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="w-[140px] sm:w-auto shrink-0 animate-pulse aspect-square rounded-[20px] bg-[var(--theme-bg-base)]" />
                ))
              : recentProjects.map((p) => (
                  <ProjectCard
                    key={p.id}
                    id={p.id}
                    title={p.name}
                    coverUrls={p.coverUrls}
                    updateAt={p.updatedAt}
                    compact
                    onClick={() => navigate(`/canvas/${p.id}?openCanvas=true`)}
                    onNameChange={(id, name) => mockApi.renameProject(id, name).then(loadRecent)}
                  />
                ))}
          </div>
        </section>

        <section id="inspiration" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <h2 className="font-medium text-[18px] text-[var(--theme-text-color)]">灵感广场</h2>
              <button type="button" className="text-[var(--theme-text-color-3)] hover:text-[var(--theme-text-color)]" onClick={() => setTemplateGuideOpen(true)} aria-label="如何使用模板">
                <QuestionCircleOutlined />
              </button>
            </div>
            <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
              {showSearch ? (
                <div className="flex items-center h-9 rounded-full bg-[var(--theme-bg-gray)] px-3 gap-2 w-52">
                  <SearchOutlined className="text-[var(--theme-text-color-3)]" />
                  <input
                    autoFocus
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    onBlur={() => !templateSearch && setShowSearch(false)}
                    placeholder="搜索模板标题"
                    className="flex-1 min-w-0 bg-transparent outline-none text-sm"
                  />
                </div>
              ) : (
                <button type="button" className="w-8 h-8 rounded-full hover:bg-[var(--theme-bg-gray)] flex items-center justify-center text-[var(--theme-text-color-2)]" onClick={() => setShowSearch(true)}>
                  <SearchOutlined />
                </button>
              )}
              <div className="hidden sm:flex gap-1 overflow-x-auto scrollbar-hide max-w-[520px]">
                {tags.map((tag) => (
                  <Button
                    key={tag.id}
                    size="small"
                    type="text"
                    className={`rounded-full h-9 px-4 shrink-0 ${activeTag === tag.id ? 'bg-[var(--theme-bg-gray)] font-medium' : 'text-[var(--theme-text-color-2)]'}`}
                    onClick={() => setActiveTag(tag.id)}
                  >
                    {tag.name}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex sm:hidden gap-1 overflow-x-auto scrollbar-hide">
            {tags.map((tag) => (
              <Button key={tag.id} size="small" type="text" className={`rounded-full h-9 px-4 shrink-0 ${activeTag === tag.id ? 'bg-[var(--theme-bg-gray)] font-medium' : ''}`} onClick={() => setActiveTag(tag.id)}>
                {tag.name}
              </Button>
            ))}
          </div>
          <Spin spinning={loadingTemplates}>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {visibleTemplates.length === 0 ? (
                <div className="col-span-full py-12"><Empty description="暂无模板" /></div>
              ) : (
                visibleTemplates.map((tpl) => (
                  <TemplateCard
                    key={tpl.id}
                    name={tpl.name}
                    coverUrl={tpl.coverUrl}
                    tags={tpl.tags}
                    importCount={tpl.importCount}
                    onPreview={() => Modal.info({ title: tpl.name, content: tpl.description, centered: true, width: 480 })}
                    onApply={() => createAndGo(tpl.name, `&templateId=${tpl.id}`)}
                  />
                ))
              )}
            </div>
            {templates.length > visibleTemplateCount && (
              <div className="flex justify-center pt-4">
                <Button type="text" className="text-[var(--theme-text-color-2)]" onClick={() => setVisibleTemplateCount((n) => n + 8)}>
                  加载更多
                </Button>
              </div>
            )}
          </Spin>
        </section>
      </div>

      <Drawer title={drawerView === 'project' ? '我的项目' : '我的素材'} open={drawerOpen} onClose={() => setDrawerOpen(false)} width="80%" styles={{ body: { paddingTop: 16 } }}>
        {drawerView === 'project' ? <ProjectsPanel open={drawerOpen} /> : <Empty description="素材库功能演示占位" className="py-20" />}
      </Drawer>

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

      <Modal title="如何使用模板" open={templateGuideOpen} onCancel={() => setTemplateGuideOpen(false)} footer={null} centered>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-[var(--theme-text-color-2)]">
          <li>在灵感广场浏览模板，点击「查看」了解详情</li>
          <li>点击「应用」自动创建项目并导入模板节点</li>
          <li>在画布中调整参数后点击「立即生成」</li>
        </ol>
      </Modal>
    </>
  );
}
