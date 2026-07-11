/**
 * [INPUT]: 依赖 antd Button、fast-average-color、@/utils/mediaUrl
 * [OUTPUT]: 对外提供 TemplateCard（灵感广场模板大卡）
 * [POS]: 对齐原站 cne：Pn/en 封面、DOM 取色渐变、悬停展开描述与按钮
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import { FastAverageColor } from 'fast-average-color';
import type { TemplateItem } from '@/types';
import { thumbCoverUrl, videoPosterUrl } from '@/utils/mediaUrl';

const DEFAULT_OVERLAY_GRADIENT = 'linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, #fff 46%)';
const DEFAULT_EXPAND_BG = '#fff';
const EXPAND_OVERLAP = 30;

/** SOURCE: cne — flex-1 rounded-[12px] size=small（外框 32px，勿叠 padding-block） */
const TEMPLATE_BTN_STYLES = {
  root: {
    flex: '1 1 0%',
    minWidth: 0,
    height: 32,
    minHeight: 32,
    maxHeight: 32,
    paddingBlock: 0,
    paddingInline: 12,
    borderRadius: 12,
    fontSize: 14,
    lineHeight: '22px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
  },
} as const;

function isVideoCover(url: string) {
  return /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);
}

function buildOverlayGradient(r: number, g: number, b: number) {
  return `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0) 0%, rgba(${r}, ${g}, ${b}, 1) 46%)`;
}

function buildExpandGradient(r: number, g: number, b: number) {
  return `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0) 0px, rgba(${r}, ${g}, ${b}, 1) 20px, rgba(${r}, ${g}, ${b}, 1) 100%)`;
}

interface TemplateCardProps {
  template: TemplateItem;
  isMobile: boolean;
  activeItemId: string | null;
  applyingId: string | null;
  onToggleActive: (id: string) => void;
  onView: (template: TemplateItem) => void;
  onApply: (template: TemplateItem) => void;
}

export function TemplateCard({
  template,
  isMobile,
  activeItemId,
  applyingId,
  onToggleActive,
  onView,
  onApply,
}: TemplateCardProps) {
  const [overlayGradient, setOverlayGradient] = useState(DEFAULT_OVERLAY_GRADIENT);
  const [expandBackground, setExpandBackground] = useState(DEFAULT_EXPAND_BG);
  const colorTargetRef = useRef<HTMLImageElement>(null);
  const cover = template.coverUrls[0] ?? template.coverUrl;
  const isVideo = isVideoCover(cover);
  const displaySrc = isVideo ? cover : thumbCoverUrl(cover);
  const colorSampleSrc = isVideo ? videoPosterUrl(cover) : displaySrc;
  const isActive = isMobile && activeItemId === template.id;

  const applyCoverColor = useCallback((r: number, g: number, b: number) => {
    setOverlayGradient(buildOverlayGradient(r, g, b));
    setExpandBackground(buildExpandGradient(r, g, b));
  }, []);

  const sampleColor = useCallback(async () => {
    const fac = new FastAverageColor();
    try {
      const target = colorTargetRef.current;
      if (target?.complete && target.naturalWidth > 0) {
        const color = await fac.getColorAsync(target);
        applyCoverColor(color.value[0], color.value[1], color.value[2]);
        return;
      }
      if (colorSampleSrc) {
        const color = await fac.getColorAsync(colorSampleSrc, { crossOrigin: 'anonymous' });
        applyCoverColor(color.value[0], color.value[1], color.value[2]);
      }
    } catch {
      // 取色失败时保留默认白底，避免错误色偏
    } finally {
      fac.destroy();
    }
  }, [applyCoverColor, colorSampleSrc]);

  useEffect(() => {
    void sampleColor();
  }, [sampleColor]);

  const handleColorTargetLoad = () => {
    void sampleColor();
  };

  return (
    <div
      className={`template-card${isActive ? ' template-card--active' : ''}`}
      onClick={() => {
        if (isMobile) onToggleActive(template.id);
      }}
    >
      {/* 视频封面用离屏 poster 取样；静态图直接对可见 thumb 取色 */}
      {isVideo && (
        <img
          ref={colorTargetRef}
          src={colorSampleSrc}
          alt=""
          aria-hidden
          className="template-card__color-sample"
          crossOrigin="anonymous"
          onLoad={handleColorTargetLoad}
        />
      )}

      <div className="template-card__media">
        {isVideo ? (
          <video
            src={cover}
            autoPlay
            muted
            loop
            playsInline
            poster={videoPosterUrl(cover)}
            className="hm-templates__thumb template-card__thumb template-card__thumb--video"
          />
        ) : (
          <img
            ref={colorTargetRef}
            className="hm-templates__thumb template-card__thumb"
            src={displaySrc}
            alt={template.name}
            crossOrigin="anonymous"
            onLoad={handleColorTargetLoad}
          />
        )}

        <div className="template-card__overlay" style={{ background: overlayGradient }}>
          <span className="template-card__title">{template.name}</span>
          {((template.importCount ?? 0) > 0 || (template.userTags?.length ?? 0) > 0) && (
            <div className="template-card__meta">
              <div className="template-card__tags">
                {template.userTags?.slice(0, 2).map((tag) => (
                  <span key={tag.id} className="template-card__tag">
                    {tag.name}
                  </span>
                ))}
              </div>
              {(template.importCount ?? 0) > 0 && (
                <span className="template-card__count">应用：{template.importCount}</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        className="template-card__expand"
        style={{
          top: `calc(100% - ${EXPAND_OVERLAP}px)`,
          paddingTop: EXPAND_OVERLAP,
          background: expandBackground,
        }}
      >
        {template.description && (
          <span className="template-card__description">{template.description}</span>
        )}
        <div className="template-card__actions">
          <Button
            className="template-card__btn template-card__btn--view"
            size="small"
            styles={TEMPLATE_BTN_STYLES}
            onClick={(e) => {
              e.stopPropagation();
              onView(template);
            }}
          >
            查看
          </Button>
          <Button
            className="template-card__btn template-card__btn--apply"
            size="small"
            type="primary"
            styles={TEMPLATE_BTN_STYLES}
            loading={applyingId === template.id}
            disabled={!!applyingId && applyingId !== template.id}
            onClick={(e) => {
              e.stopPropagation();
              onApply(template);
            }}
          >
            应用
          </Button>
        </div>
      </div>
    </div>
  );
}
