/**
 * [INPUT]: 依赖 canvasTopology.listVisibleElements
 * [OUTPUT]: 对外提供 pickCoverFromElements、syncProjectCoverFromCanvas、enrichProjectsWithCovers
 * [POS]: 项目封面派生——画布有媒体却 coverType=0 时从 element 回填（原站服务端侧效应）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { listVisibleElements } from './canvasTopology.js';

/**
 * 从可见 element 挑封面。优先图片，其次视频；跳过 group/text。
 * coverType：0 空 / 1 图 / 2 视频（对齐 ProjectCard）
 */
export function pickCoverFromElements(elements) {
  let videoCover = null;
  for (const el of elements ?? []) {
    if (!el || el.type === 'group' || el.type === 'text') continue;
    const imageUrl = el.data?.images?.[0]?.url;
    if (typeof imageUrl === 'string' && imageUrl.trim()) {
      return { coverUrls: [imageUrl.trim()], coverType: 1 };
    }
    const videoUrl = el.data?.videos?.[0]?.url;
    if (!videoCover && typeof videoUrl === 'string' && videoUrl.trim()) {
      videoCover = { coverUrls: [videoUrl.trim()], coverType: 2 };
    }
  }
  return videoCover ?? { coverUrls: [], coverType: 0 };
}

/** 就地回写 project 封面；有变更返回 true */
export function syncProjectCoverFromCanvas(db, project) {
  if (!project?.id) return false;
  const cover = pickCoverFromElements(listVisibleElements(db, project.id));
  if (!cover.coverUrls.length) return false;

  const prevUrl = project.coverUrls?.[0] ?? '';
  const prevType = project.coverType ?? 0;
  if (prevUrl === cover.coverUrls[0] && prevType === cover.coverType) return false;

  project.coverUrls = cover.coverUrls;
  project.coverType = cover.coverType;
  return true;
}

/**
 * 列表/回收站展示：无封面则从拓扑派生；changed 时调用方负责 mutateDb 落盘。
 * 返回 { list, dirty }。
 */
export function enrichProjectsWithCovers(db, projects) {
  let dirty = false;
  const list = (projects ?? []).map((p) => {
    if ((p.coverUrls?.[0] && (p.coverType === 1 || p.coverType === 2))) return p;
    if (syncProjectCoverFromCanvas(db, p)) dirty = true;
    return p;
  });
  return { list, dirty };
}
