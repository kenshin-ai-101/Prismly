/**
 * [INPUT]: 无外部依赖（浏览器 fetch / Blob / a[download]）
 * [OUTPUT]: 对外提供 sanitizeDownloadFileName、downloadMediaUrl
 * [POS]: 对齐原站 tC/Dh — 优先 fetch blob 落盘，失败再直链；分组批量下载复用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** SOURCE: Dh — 清洗文件名非法字符 */
export function sanitizeDownloadFileName(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/[\x00-\x1f]/g, '')
      .trim()
      .replace(/[.\s]+$/g, '') || `file-${Date.now()}`
  );
}

function guessNameFromUrl(url: string): string | null {
  if (!url || url.startsWith('data:')) return null;
  const path = url.split(/[?#]/, 1)[0];
  const base = path.substring(path.lastIndexOf('/') + 1);
  return base || null;
}

function ensureExtension(fileName: string, mime?: string): string {
  if (/\.[a-z0-9]{2,5}$/i.test(fileName)) return fileName;
  if (mime?.includes('png')) return `${fileName}.png`;
  if (mime?.includes('webp')) return `${fileName}.webp`;
  if (mime?.includes('gif')) return `${fileName}.gif`;
  if (mime?.includes('mp4')) return `${fileName}.mp4`;
  if (mime?.includes('webm')) return `${fileName}.webm`;
  if (mime?.includes('jpeg') || mime?.includes('jpg')) return `${fileName}.jpg`;
  return `${fileName}.png`;
}

function clickDownload(href: string, fileName: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** SOURCE: tC — fetch blob 下载；跨域失败时回退直链 */
export async function downloadMediaUrl(
  url: string,
  options?: { fileName?: string },
): Promise<boolean> {
  if (!url) return false;
  const rawName = options?.fileName?.trim() || guessNameFromUrl(url) || `download-${Date.now()}`;
  const safeBase = sanitizeDownloadFileName(rawName);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('download failed');
    const blob = await res.blob();
    const fileName = ensureExtension(safeBase, blob.type);
    const objectUrl = URL.createObjectURL(blob);
    clickDownload(objectUrl, fileName);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 100);
    return true;
  } catch {
    try {
      const fileName = ensureExtension(safeBase);
      clickDownload(url, fileName);
      return true;
    } catch {
      return false;
    }
  }
}
