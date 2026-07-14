/**
 * [INPUT]: 依赖 landing 子组件、mockApi、TemplateCard、TemplatePreviewModal、PricingPlans、useLoginModal
 * [OUTPUT]: 对外提供 LandingPage 未登录营销首页（模板区只读预览 + 登录深链）
 * [POS]: / 默认页，对齐原站 pne 落地页（Hero + 双模式 + 五大功能 + 模板 + 定价）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { Button, Spin } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { HeroCarousel } from '@/components/landing/HeroCarousel';
import { LandingVideo } from '@/components/landing/LandingVideo';
import { HERO_OTHER_ITEMS, ITERATION_VIDEO, LANDING_FEATURES } from '@/data/landingContent';
import { useLoginModal } from '@/contexts/LoginModalContext';
import { PricingPlans } from '@/components/workbench/PricingPlans';
import { TemplateCard } from '@/components/workbench/TemplateCard';
import { TemplateMasonry } from '@/components/workbench/TemplateMasonry';
import { TemplatePreviewModal } from '@/components/workbench/TemplatePreviewModal';
import { mockApi } from '@/services/mockApi';
import type { TemplateItem } from '@/types';
import { workbenchTemplateDeepLink } from '@/utils/templateDeepLink';

export default function LandingPage() {
  const { openLogin } = useLoginModal();
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [previewTemplate, setPreviewTemplate] = useState<TemplateItem | null>(null);

  const openLoginForTemplate = useCallback(
    (template: TemplateItem) => {
      setPreviewTemplate(null);
      openLogin(workbenchTemplateDeepLink(template.id));
    },
    [openLogin],
  );

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await mockApi.listTemplates('all', '', 1);
      setTemplates(res.data.slice(0, 20));
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  return (
    <div className="hm-page">
      {/* Hero */}
      <section className="hm-hero">
        <div className="hm-hero__inner">
          <div className="hm-hero__left">
            <h1 className="hm-hero__title">
              一站式 AI 设计平台，
              <br />
              为电商而生
            </h1>
            <p className="hm-hero__desc">画布 + Agent 双模式，零设计基础也能秒出专业电商图</p>
            <div className="hm-hero__upload">
              <button type="button" className="hm-hero__upload-zone" onClick={openLogin}>
                <span className="hm-hero__upload-btn">
                  <UploadOutlined className="hm-hero__upload-icon" />
                  <span className="hm-hero__upload-text">上传图片</span>
                </span>
              </button>
            </div>
            <div className="hm-hero__other">
              <p className="hm-hero__other-title">还可以试试以下功能 ↓</p>
              <div className="hm-hero__other-list">
                {HERO_OTHER_ITEMS.map((item) => (
                  <button key={item.src} type="button" className="hm-hero__other-item" onClick={openLogin}>
                    <img src={item.src} alt={item.alt} className="w-full h-full object-cover rounded-xl" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <HeroCarousel />
        </div>
      </section>

      {/* 双模式 */}
      <section className="hm-iteration">
        <h2 className="hm-iteration__title">灵感与精准并存，双模式随心切换</h2>
        <p className="hm-iteration__subtitle">画布模式负责工作流程掌控，Agent 模式负责爆发创意。</p>
        <div className="hm-iteration__compare">
          <LandingVideo src={ITERATION_VIDEO} />
        </div>
        <div className="hm-iteration__cta">
          <button type="button" className="hm-btn hm-btn--secondary" onClick={openLogin}>
            立即体验
          </button>
        </div>
      </section>

      {/* 五大功能 — SOURCE: une.map，header 与首条 feature 同容器 */}
      <section className="hm-features">
        {LANDING_FEATURES.map((feature, index) => (
          <div
            key={feature.id}
            className={`hm-features__item${index % 2 === 1 ? ' hm-features__item--reverse' : ''}`}
          >
            {index === 0 && (
              <div className="hm-features__header">
                <h2 className="hm-features__header-title">双模式核心</h2>
                <p className="hm-features__header-desc">五大核心功能展示</p>
              </div>
            )}
            <div className="hm-features__row">
              <div className="hm-features__text">
                <h3 className="hm-features__title">{feature.title}</h3>
                <p className="hm-features__desc">{feature.description}</p>
                <button type="button" className="hm-btn hm-btn--primary" onClick={openLogin}>
                  试一试
                </button>
              </div>
              <div className="hm-features__visual">
                {feature.mediaType === 'video' ? (
                  <LandingVideo src={feature.mediaUrl} className="hm-features__visual-video" />
                ) : (
                  <img src={feature.mediaUrl} alt="" />
                )}
                {feature.cornerImage && feature.cornerClassName && (
                  <img
                    src={feature.cornerImage}
                    alt=""
                    className={feature.cornerClassName}
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* 模板 */}
      <section className="hm-templates">
        <h2 className="hm-templates__header">海量模板，一键套用</h2>
        <div className="hm-templates__masonry">
          {loadingTemplates ? (
            <div className="flex justify-center py-16">
              <Spin />
            </div>
          ) : (
            <TemplateMasonry
              templates={templates}
              renderItem={(template) => (
                <TemplateCard
                  template={template}
                  isMobile={false}
                  activeItemId={null}
                  applyingId={null}
                  onToggleActive={() => openLogin()}
                  onView={() => setPreviewTemplate(template)}
                  onApply={() => openLoginForTemplate(template)}
                />
              )}
            />
          )}
        </div>
        <Button className="hm-templates__more hm-btn hm-btn--secondary" onClick={openLogin}>
          加载更多
        </Button>
      </section>

      {/* 定价 */}
      <section id="hm-pricing" className="hm-pricing">
        <PricingPlans showTitle guestMode onGuestSubscribe={openLogin} />
      </section>

      <TemplatePreviewModal
        open={!!previewTemplate}
        tmplId={previewTemplate?.id ?? null}
        onClose={() => setPreviewTemplate(null)}
        onApply={() => {
          if (previewTemplate) openLoginForTemplate(previewTemplate);
        }}
      />
    </div>
  );
}
