/**
 * [INPUT]: 依赖媒体 URL / objectURL 的天然宽高
 * [OUTPUT]: 对外提供 scaleNodeDisplaySize（原站 Ra）、readImageNaturalSize、readVideoNaturalSize、resolveMediaDisplaySize
 * [POS]: 画布媒体节点显示尺寸工具；短边贴 500，与 NODE_SIZE / 上传落点共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 原站 un.IMAGE.width / Ra 第三参默认值 */
export const NODE_DISPLAY_BASE = 500;

export interface NaturalSize {
  width: number;
  height: number;
}

export interface NodeDisplaySize extends NaturalSize {
  scaleRatio: number;
}

/**
 * 原站 Ra(e,t,n=500)：短边贴 n，长边按比例缩放。
 * 竖图 → 宽=n；横图 → 高=n；正方 → n×n。
 */
export function scaleNodeDisplaySize(
  originalWidth: number,
  originalHeight: number,
  base = NODE_DISPLAY_BASE,
): NodeDisplaySize {
  const ow = Math.max(1, originalWidth);
  const oh = Math.max(1, originalHeight);
  const portraitOrSquare = ow <= oh;
  if (portraitOrSquare) {
    const scaleRatio = base / ow;
    return {
      width: base,
      height: Math.round(oh * scaleRatio),
      scaleRatio,
    };
  }
  const scaleRatio = base / oh;
  return {
    width: Math.round(ow * scaleRatio),
    height: base,
    scaleRatio,
  };
}

/** 原站 Hd：读图片 naturalWidth/Height */
export function readImageNaturalSize(src: string): Promise<NaturalSize> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => reject(new Error('无法读取图片尺寸'));
    img.src = src;
  });
}

/** 原站 um：读视频 videoWidth/Height，失败回退 base 正方形 */
export function readVideoNaturalSize(src: string): Promise<NaturalSize> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      cleanup();
      if (width > 0 && height > 0) {
        resolve({ width, height });
      } else {
        resolve({ width: NODE_DISPLAY_BASE, height: NODE_DISPLAY_BASE });
      }
    };
    video.onerror = () => {
      cleanup();
      resolve({ width: NODE_DISPLAY_BASE, height: NODE_DISPLAY_BASE });
    };
    video.src = src;
  });
}

/** 量测 URL 并得到画布显示尺寸；失败时返回 base 正方形 */
export async function resolveMediaDisplaySize(
  kind: 'image' | 'video',
  src: string,
  base = NODE_DISPLAY_BASE,
): Promise<NodeDisplaySize & { originalWidth: number; originalHeight: number }> {
  try {
    const natural =
      kind === 'video' ? await readVideoNaturalSize(src) : await readImageNaturalSize(src);
    if (natural.width <= 0 || natural.height <= 0) {
      return {
        width: base,
        height: base,
        scaleRatio: 1,
        originalWidth: base,
        originalHeight: base,
      };
    }
    const display = scaleNodeDisplaySize(natural.width, natural.height, base);
    return {
      ...display,
      originalWidth: natural.width,
      originalHeight: natural.height,
    };
  } catch {
    return {
      width: base,
      height: base,
      scaleRatio: 1,
      originalWidth: base,
      originalHeight: base,
    };
  }
}
