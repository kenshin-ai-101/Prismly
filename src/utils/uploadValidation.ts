/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 inferMediaKind、validateUploadFile、readVideoDuration
 * [POS]: 上传校验工具，对齐原站 mZ/Yb（图片 50MB、视频 500MB/120s）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const IMAGE_MAX_BYTES = 50 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
export const VIDEO_MAX_SECONDS = 120;

const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const VIDEO_MIME = new Set(['video/mp4', 'video/quicktime']);
const IMAGE_EXT = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'svg',
  'avif',
  'tif',
  'tiff',
  'heic',
  'heif',
  'ico',
]);
const VIDEO_EXT = new Set(['mp4', 'mov']);

export type MediaKind = 'image' | 'video';

function fileExtension(name: string) {
  const base = name.replace(/^.*[/\\]/, '');
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : '';
}

export function inferMediaKind(file: File): MediaKind | null {
  const mime = file.type.trim().toLowerCase();
  const ext = fileExtension(file.name);
  if (VIDEO_MIME.has(mime) || VIDEO_EXT.has(ext)) return 'video';
  if (IMAGE_MIME.has(mime) || mime.startsWith('image/') || IMAGE_EXT.has(ext)) return 'image';
  return null;
}

export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error(`读取视频信息超时：${file.name}`));
    }, 30_000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const duration = video.duration;
      cleanup();
      resolve(duration);
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error(`无法读取视频信息：${file.name}`));
    };

    video.src = objectUrl;
  });
}

export async function validateUploadFile(file: File): Promise<string | null> {
  const kind = inferMediaKind(file);
  if (!kind) {
    return '不支持的文件格式（图片请使用常见格式，视频仅支持 MP4/MOV）。';
  }
  if (kind === 'image') {
    if (file.size > IMAGE_MAX_BYTES) return `图片单文件不超过 50MB：${file.name}`;
    return null;
  }
  if (file.size > VIDEO_MAX_BYTES) return `视频单文件不超过 500MB：${file.name}`;
  try {
    const duration = await readVideoDuration(file);
    if (!Number.isFinite(duration) || duration <= 0) {
      return `无法验证视频时长：${file.name}`;
    }
    if (duration > VIDEO_MAX_SECONDS) {
      return `视频时长不超过 120 秒（当前约 ${Math.ceil(duration)} 秒）：${file.name}`;
    }
  } catch (err) {
    return err instanceof Error ? err.message : `无法验证视频时长：${file.name}`;
  }
  return null;
}
