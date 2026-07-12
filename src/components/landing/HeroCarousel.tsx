/**
 * [INPUT]: 依赖 framer-motion、landingContent
 * [OUTPUT]: 对外提供 HeroCarousel 右侧轮播
 * [POS]: landing Hero 区右侧展示图轮播（SOURCE: fne/Bb）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { HERO_CAROUSEL } from '@/data/landingContent';

const INTERVAL_MS = 4000;

export function HeroCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % HERO_CAROUSEL.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="hm-hero__right">
      <div className="hm-hero__right-carousel" aria-hidden>
        {HERO_CAROUSEL.map((src, i) => (
          <motion.img
            key={src}
            src={src}
            alt=""
            className="hm-hero__right-img"
            animate={{ opacity: i === index ? 1 : 0 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
          />
        ))}
      </div>
      <div className="hm-hero__right-input">
        <img src="/images/logo-skildart.svg" alt="" className="hm-hero__right-logo" />
        开启您的 Agent 模式
      </div>
    </div>
  );
}
