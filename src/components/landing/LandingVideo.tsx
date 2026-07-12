/**
 * [INPUT]: 依赖 react useRef/useEffect
 * [OUTPUT]: 对外提供 LandingVideo 视口内自动播放视频（SOURCE: bundle _b）
 * [POS]: landing 双模式与功能展示区的懒加载视频，对齐原站 IntersectionObserver 策略
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useMemo, useRef } from 'react';

interface LandingVideoProps {
  src: string;
  className?: string;
}

export function LandingVideo({ src, className }: LandingVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resolvedSrc = useMemo(() => {
    try {
      return new URL(src, window.location.origin).href;
    } catch {
      return src;
    }
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.defaultMuted = true;
    video.muted = true;

    let loaded = false;
    const play = () => {
      if (!loaded) {
        loaded = true;
        video.load();
      }
      video.play().catch(() => {});
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) play();
        else video.pause();
      },
      { threshold: 0.01, rootMargin: '24% 0px 24% 0px' },
    );

    observer.observe(video);

    const onVisible = () => {
      if (document.visibilityState === 'visible') video.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [resolvedSrc]);

  return (
    <video
      ref={videoRef}
      src={resolvedSrc}
      className={className}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      controls={false}
    />
  );
}
