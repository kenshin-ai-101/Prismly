/**
 * [INPUT]: 依赖 db.assets/folders/teamAssetShares/projects、resolveMediaUrl、uuid、users.ensureUserProject
 * [OUTPUT]: 对外提供素材/文件夹 CRUD、overview、team-shares、import/collect（含 collectAssetFromUrl）、
 *           ensureCanvasBoundFolder、indexGeneratedImageToCanvasHistory、listCanvasHistoryAssets
 * [POS]: server 素材域 store；画布历史上传进 canvas folder（禁与 defaultFolder 混用）；历史列表可跨画布聚合
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { resolveMediaUrl } from './mediaUrl.js';
import { getUserById } from './userStore.js';
import { ensureUserProject } from './users.js';

/** 对齐原站 overview.tags（SOURCE: _3 标签行） */
export const ASSET_TAG_OPTIONS = [
  { label: '全部', value: 'all' },
  { label: '场景', value: 'scene' },
  { label: '人物', value: 'person' },
  { label: '产品', value: 'product' },
  { label: '画风', value: 'style' },
  { label: '其它', value: 'other' },
];

const QUOTA_BYTES = 5 * 1024 * 1024 * 1024;

export function ensureUserAssets(db, userId) {
  if (!db.assets[userId]) db.assets[userId] = [];
  return db.assets[userId];
}

export function ensureTeamShares(db) {
  if (!Array.isArray(db.teamAssetShares)) db.teamAssetShares = [];
  return db.teamAssetShares;
}

export function findUserAsset(db, userId, assetId) {
  return ensureUserAssets(db, userId).find((a) => a.id === String(assetId));
}

export function toAssetRecord(asset) {
  const type = assetMediaType(asset);
  return {
    id: asset.id,
    fileName: asset.fileName,
    mimeType: asset.mimeType ?? 'application/octet-stream',
    fileSize: asset.fileSize ?? 0,
    ossURL: resolveMediaUrl(asset.ossURL),
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt ?? asset.createdAt,
    tag: asset.tag ?? 'unknown',
    type,
    isTeamShared: !!asset.isTeamShared,
    folderId: asset.folderId,
  };
}

export function toLegacyListItem(asset) {
  return {
    id: asset.id,
    name: asset.fileName.replace(/\.[^.]+$/, '') || '未命名素材',
    type: asset.type ?? (asset.mimeType?.startsWith('video/') ? 'video' : 'image'),
    url: resolveMediaUrl(asset.ossURL),
    tag: asset.tag,
    updatedAt: asset.updatedAt ?? asset.createdAt,
  };
}

function assetMediaType(asset) {
  if (asset?.type === 'image' || asset?.type === 'video') return asset.type;
  return asset?.mimeType?.startsWith('video/') ? 'video' : 'image';
}

/**
 * type（媒体类型）与 tag（分类标签）可叠加（AND）。
 * tag 为场景/人物/产品/画风/其它等分类；兼容旧值 image/video 作媒体类型过滤。
 */
function filterAssets(list, { tag, folderId, type } = {}) {
  let out = [...list];
  if (folderId) out = out.filter((a) => a.folderId === String(folderId));
  const mediaType = type && type !== 'all' ? String(type) : undefined;
  if (mediaType === 'image' || mediaType === 'video') {
    out = out.filter((a) => assetMediaType(a) === mediaType);
  }
  if (tag && tag !== 'all') {
    if (tag === 'image' || tag === 'video') {
      out = out.filter((a) => assetMediaType(a) === tag);
    } else {
      out = out.filter((a) => a.tag === tag);
    }
  }
  out.sort(
    (a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() -
      new Date(a.updatedAt ?? a.createdAt).getTime(),
  );
  return out;
}

function paginate(list, page, pageSize) {
  const start = (page - 1) * pageSize;
  return {
    items: list.slice(start, start + pageSize),
    total: list.length,
    page,
    pageSize,
  };
}

/** GET /assets — 兼容 tag 与 type（历史面板 SOURCE: _j 用 type=image|video） */
export function listAssets(db, userId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 15));
  const tag = String(query.tag ?? 'all');
  const type = query.type ? String(query.type) : undefined;
  const folderId = query.folderId ? String(query.folderId) : undefined;
  const filtered = filterAssets(ensureUserAssets(db, userId), { tag, folderId, type });
  const paged = paginate(filtered, page, pageSize);
  return {
    ...paged,
    items: paged.items.map(toAssetRecord),
    data: paged.items.map(toLegacyListItem),
  };
}

/**
 * GET /canvas/:id/folder — 画布绑定素材文件夹（SOURCE: Bs.getBoundFolder）
 * 懒创建：首次访问时按 canvasId 建 folder 并写回 project.folderId
 */
export function ensureCanvasBoundFolder(db, userId, canvasId) {
  const id = String(canvasId ?? '').trim();
  if (!id) throw Object.assign(new Error('缺少画布 ID'), { code: 400 });

  const project = ensureUserProject(db, userId, id);

  if (!db.folders) db.folders = {};

  if (project.folderId && db.folders[project.folderId]?.userId === userId) {
    migrateMisfiledUploadsToCanvasHistory(db, userId, project.folderId);
    return {
      id: db.folders[project.folderId].id,
      name: db.folders[project.folderId].name,
      canvasId: id,
    };
  }

  // 已有按 canvasId 绑定的历史 folder（reclaim / 旧数据可能未回写 project.folderId）
  const existing = Object.values(db.folders).find(
    (f) => f?.userId === userId && (f.canvasId === id || f.id === `folder-canvas-${id}`),
  );
  if (existing) {
    project.folderId = existing.id;
    existing.canvasId = existing.canvasId || id;
    migrateMisfiledUploadsToCanvasHistory(db, userId, existing.id);
    return { id: existing.id, name: existing.name, canvasId: id };
  }

  const folderId = `folder-canvas-${id}`;
  const now = new Date().toISOString();
  const folder = {
    id: folderId,
    userId,
    name: `${project.name || '画布'} · 历史`,
    parentId: '',
    canvasId: id,
    createdAt: now,
    updatedAt: now,
  };
  db.folders[folderId] = folder;
  project.folderId = folderId;
  project.updatedAt = now;
  migrateMisfiledUploadsToCanvasHistory(db, userId, folderId);
  return { id: folder.id, name: folder.name, canvasId: id };
}

/** 画布历史上传误写入 defaultFolder（tag=image|video）→ 迁回目标历史 folder */
function migrateMisfiledUploadsToCanvasHistory(db, userId, targetFolderId) {
  const target = String(targetFolderId ?? '').trim();
  if (!target || !db.folders?.[target]) return 0;

  const user = getUserById(userId);
  const defaultFolderId = String(user?.defaultFolderId ?? '').trim();
  if (!defaultFolderId) return 0;

  let moved = 0;
  for (const asset of ensureUserAssets(db, userId)) {
    if (asset.folderId !== defaultFolderId) continue;
    if (asset.tag !== 'image' && asset.tag !== 'video') continue;
    asset.folderId = target;
    moved += 1;
  }
  return moved;
}

function collectCanvasHistoryFolderIds(db, userId) {
  const ids = new Set();
  for (const folder of Object.values(db.folders ?? {})) {
    if (!folder || folder.userId !== userId) continue;
    if (folder.canvasId || String(folder.id).startsWith('folder-canvas-')) {
      ids.add(String(folder.id));
    }
  }
  return ids;
}

/**
 * GET /assets?canvasHistory=1 — 跨画布聚合历史素材（SOURCE: _j 扩展：当前 folder 优先，含全部 canvas folder）
 * 附带：把误入 defaultFolder 的 image/video 上传迁入 prefer folder / 任一历史 folder
 */
export function listCanvasHistoryAssets(db, userId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 15));
  const type = query.type ? String(query.type) : undefined;
  const preferFolderId = query.folderId ? String(query.folderId) : '';

  if (preferFolderId) {
    migrateMisfiledUploadsToCanvasHistory(db, userId, preferFolderId);
  } else {
    const any = [...collectCanvasHistoryFolderIds(db, userId)][0];
    if (any) migrateMisfiledUploadsToCanvasHistory(db, userId, any);
  }

  const folderIds = collectCanvasHistoryFolderIds(db, userId);
  let list = ensureUserAssets(db, userId).filter((a) => folderIds.has(String(a.folderId)));
  list = filterAssets(list, { tag: 'all', type });

  if (preferFolderId) {
    list.sort((a, b) => {
      const ap = a.folderId === preferFolderId ? 0 : 1;
      const bp = b.folderId === preferFolderId ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return (
        new Date(b.updatedAt ?? b.createdAt).getTime() -
        new Date(a.updatedAt ?? a.createdAt).getTime()
      );
    });
  }

  const paged = paginate(list, page, pageSize);
  return {
    ...paged,
    items: paged.items.map(toAssetRecord),
    data: paged.items.map(toLegacyListItem),
  };
}

/** 由 elementId 反查所属画布（生成任务写历史时用） */
export function findCanvasIdByElementId(db, elementId) {
  const id = String(elementId ?? '').trim();
  if (!id) return '';
  for (const [canvasId, els] of Object.entries(db.canvasElements ?? {})) {
    if (!Array.isArray(els)) continue;
    if (els.some((el) => String(el?.id) === id)) return String(canvasId);
  }
  return '';
}

/**
 * 生成图同步进画布「历史记录」folder（SOURCE: _j 列出 canvas folder 资产）
 * 同 folder 同 url 幂等更新，避免重复。
 */
export function indexGeneratedImageToCanvasHistory(
  db,
  userId,
  {
    canvasId,
    elementId,
    url,
    fileName,
    mimeType = 'image/png',
    fileSize = 0,
    tag = 'product',
  } = {},
) {
  const ossURL = resolveMediaUrl(String(url ?? '').trim());
  if (!userId || !ossURL || ossURL.startsWith('blob:')) return null;

  let resolvedCanvasId = String(canvasId ?? '').trim();
  if (!resolvedCanvasId && elementId) {
    resolvedCanvasId = findCanvasIdByElementId(db, elementId);
  }
  if (!resolvedCanvasId) return null;

  const folder = ensureCanvasBoundFolder(db, userId, resolvedCanvasId);
  const list = ensureUserAssets(db, userId);
  const existing = list.find(
    (a) => a.folderId === folder.id && resolveMediaUrl(a.ossURL) === ossURL,
  );
  const now = new Date().toISOString();
  if (existing) {
    existing.updatedAt = now;
    return existing;
  }

  const ext =
    (mimeType && mimeType.includes('/') ? mimeType.split('/')[1] : '') ||
    (ossURL.match(/\.([a-z0-9]+)(?:\?|$)/i)?.[1] ?? 'png');
  const asset = {
    id: `asset-${uuidv4().slice(0, 8)}`,
    userId,
    folderId: folder.id,
    fileName: String(fileName || `generated-${Date.now()}.${ext}`).trim(),
    ossURL,
    fileSize: Number(fileSize) || 0,
    fileExt: ext,
    mimeType: mimeType || 'image/png',
    tag: tag || 'product',
    type: 'image',
    isTeamShared: false,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(asset);
  return asset;
}

/** GET /assets/overview */
export function getAssetsOverview(db, userId) {
  const list = ensureUserAssets(db, userId);
  const used = list.reduce((sum, a) => sum + (Number(a.fileSize) || 0), 0);
  return {
    quota: {
      used,
      total: QUOTA_BYTES,
      count: list.length,
    },
    tags: ASSET_TAG_OPTIONS.filter((t) => t.value !== 'all'),
  };
}

/** POST /assets/batch-delete */
export function batchDeleteAssets(db, userId, assetIds = []) {
  const ids = new Set((assetIds ?? []).map(String));
  const list = ensureUserAssets(db, userId);
  const before = list.length;
  db.assets[userId] = list.filter((a) => !ids.has(a.id));
  ensureTeamShares(db);
  db.teamAssetShares = db.teamAssetShares.filter(
    (s) => !(s.sharedByUserId === userId && ids.has(s.assetId)),
  );
  return { deleted: before - db.assets[userId].length, assetIds: [...ids] };
}

/** POST /assets/batch-move */
export function batchMoveAssets(db, userId, { assetIds = [], folderId } = {}) {
  const target = String(folderId ?? '').trim();
  if (!target) throw new Error('目标文件夹无效');
  if (!db.folders[target] || db.folders[target].userId !== userId) {
    throw new Error('文件夹不存在');
  }
  const ids = new Set((assetIds ?? []).map(String));
  const now = new Date().toISOString();
  let moved = 0;
  for (const asset of ensureUserAssets(db, userId)) {
    if (!ids.has(asset.id)) continue;
    asset.folderId = target;
    asset.updatedAt = now;
    moved += 1;
  }
  return { moved, folderId: target };
}

/** PUT /assets/:id */
export function updateAsset(db, userId, assetId, patch = {}) {
  const asset = findUserAsset(db, userId, assetId);
  if (!asset) throw new Error('素材不存在');
  if (patch.fileName !== undefined) {
    asset.fileName = String(patch.fileName).trim() || asset.fileName;
  }
  if (patch.tag !== undefined) asset.tag = String(patch.tag);
  asset.updatedAt = new Date().toISOString();
  return toAssetRecord(asset);
}

function cloneAssetRecord(source, userId, folderId, overrides = {}) {
  const now = new Date().toISOString();
  const id = `asset-${uuidv4().slice(0, 8)}`;
  return {
    id,
    userId,
    folderId,
    fileName: source.fileName,
    ossURL: source.ossURL,
    fileSize: source.fileSize ?? 0,
    fileExt: source.fileExt ?? 'png',
    mimeType: source.mimeType ?? 'image/png',
    tag: source.tag ?? 'other',
    type: source.type ?? (source.mimeType?.startsWith('video/') ? 'video' : 'image'),
    isTeamShared: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/** POST /assets/:id/collect-to-library */
export function collectAssetToLibrary(db, userId, assetId, { targetFolderId, tag, fromTeam } = {}) {
  const folderId = String(targetFolderId ?? '').trim();
  if (!folderId || !db.folders[folderId] || db.folders[folderId].userId !== userId) {
    throw new Error('目标文件夹无效');
  }

  let source;
  if (fromTeam) {
    const share = ensureTeamShares(db).find((s) => s.assetId === String(assetId));
    if (!share) throw new Error('团队素材不存在');
    source = share;
  } else {
    source = findUserAsset(db, userId, assetId);
    if (!source) throw new Error('素材不存在');
  }

  const asset = cloneAssetRecord(source, userId, folderId, {
    tag: tag ?? source.tag ?? 'other',
    fileName: source.fileName,
  });
  ensureUserAssets(db, userId).unshift(asset);
  return toAssetRecord(asset);
}

/**
 * POST /assets/collect-from-url
 * 库 ≠ 历史：全局 ossURL 去重会吞掉入库；仅对「同目标 folder + 同 URL」幂等更新 tag。
 */
export function collectAssetFromUrl(
  db,
  userId,
  { ossUrl, tag, targetFolderId, fileName } = {},
) {
  const url = String(ossUrl ?? '').trim();
  const resolvedTag = String(tag ?? '').trim();
  const folderId = String(targetFolderId ?? '').trim();
  if (!url) throw new Error('缺少 ossUrl');
  if (!resolvedTag) throw new Error('缺少 tag');
  if (!folderId || !db.folders[folderId] || db.folders[folderId].userId !== userId) {
    throw new Error('目标文件夹无效');
  }

  const list = ensureUserAssets(db, userId);
  const existing = list.find(
    (item) => item.folderId === folderId && resolveMediaUrl(item.ossURL) === resolveMediaUrl(url),
  );
  if (existing) {
    existing.tag = resolvedTag;
    if (fileName) {
      const name = String(fileName).trim();
      if (name) {
        existing.fileName = name.includes('.') ? name : `${name}.${existing.fileExt ?? 'png'}`;
      }
    }
    existing.updatedAt = new Date().toISOString();
    return toAssetRecord(existing);
  }

  const resolvedName = (String(fileName ?? '').trim() || '画布素材');
  const extMatch = url.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  const fileExt = extMatch?.[1]?.toLowerCase() ?? 'png';
  const isVideo = ['mp4', 'mov', 'webm'].includes(fileExt);
  const asset = {
    id: `asset-${uuidv4().slice(0, 8)}`,
    userId,
    folderId,
    fileName: resolvedName.includes('.') ? resolvedName : `${resolvedName}.${fileExt}`,
    ossURL: url,
    fileSize: 0,
    fileExt,
    mimeType: isVideo ? 'video/mp4' : `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
    tag: resolvedTag,
    type: isVideo ? 'video' : 'image',
    isTeamShared: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  list.unshift(asset);
  return toAssetRecord(asset);
}

/** POST /assets/:id/import-to-canvas */
export function importAssetToCanvas(db, userId, assetId, { fromTeam } = {}) {
  let record;
  if (fromTeam) {
    record = ensureTeamShares(db).find((s) => s.assetId === String(assetId));
  } else {
    record = findUserAsset(db, userId, assetId);
  }
  if (!record) throw new Error('素材不存在');
  return {
    id: record.id ?? record.assetId,
    fileName: record.fileName,
    ossURL: resolveMediaUrl(record.ossURL),
    mimeType: record.mimeType,
    fileSize: record.fileSize ?? 0,
  };
}

/** GET /assets/team-shares */
export function listTeamAssetShares(db, userId, query = {}) {
  const user = getUserById(userId);
  const teamId = user?.teamId;
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 15));
  if (!teamId) return { items: [], total: 0, page, pageSize };

  const tag = String(query.tag ?? 'all');
  let list = ensureTeamShares(db).filter((s) => s.teamId === teamId);
  if (tag !== 'all') {
    if (tag === 'image' || tag === 'video') {
      list = list.filter((s) =>
        tag === 'video' ? s.mimeType?.startsWith('video/') : !s.mimeType?.startsWith('video/'),
      );
    } else {
      list = list.filter((s) => s.tag === tag);
    }
  }
  list.sort(
    (a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() -
      new Date(a.updatedAt ?? a.createdAt).getTime(),
  );
  const paged = paginate(list, page, pageSize);
  return {
    ...paged,
    items: paged.items.map((s) => ({
      assetId: s.assetId,
      fileName: s.fileName,
      mimeType: s.mimeType,
      fileSize: s.fileSize ?? 0,
      ossURL: resolveMediaUrl(s.ossURL),
      createdAt: s.createdAt,
      updatedAt: s.updatedAt ?? s.createdAt,
      tag: s.tag ?? 'unknown',
      ownerNickname: s.ownerNickname ?? s.ownerName ?? '团队成员',
      ownerAvatar: s.ownerAvatar ?? '',
      isMine: s.sharedByUserId === userId,
    })),
  };
}

/** POST /assets/team-shares */
export function batchShareAssetsToTeam(db, userId, assetIds = []) {
  const user = getUserById(userId);
  const teamId = user?.teamId;
  if (!teamId) throw new Error('未加入团队');

  const ids = (assetIds ?? []).map(String).filter(Boolean);
  const shares = ensureTeamShares(db);
  const now = new Date().toISOString();
  let shared = 0;

  for (const id of ids) {
    const asset = findUserAsset(db, userId, id);
    if (!asset) continue;
    asset.isTeamShared = true;
    asset.updatedAt = now;
    if (shares.some((s) => s.teamId === teamId && s.assetId === id)) continue;
    shares.unshift({
      id: `tshare-${uuidv4().slice(0, 8)}`,
      teamId,
      assetId: id,
      sharedByUserId: userId,
      fileName: asset.fileName,
      ossURL: asset.ossURL,
      mimeType: asset.mimeType,
      fileSize: asset.fileSize ?? 0,
      tag: asset.tag,
      ownerNickname: user?.nickname ?? user?.username ?? '我',
      ownerAvatar: user?.avatar ?? '',
      createdAt: now,
      updatedAt: now,
    });
    shared += 1;
  }
  return { shared, assetIds: ids };
}

/** POST /assets/team-shares/batch-cancel */
export function batchCancelTeamShares(db, userId, assetIds = []) {
  const user = getUserById(userId);
  const teamId = user?.teamId;
  if (!teamId) throw new Error('未加入团队');

  const ids = new Set((assetIds ?? []).map(String));
  const before = ensureTeamShares(db).length;
  db.teamAssetShares = db.teamAssetShares.filter(
    (s) => !(s.teamId === teamId && s.sharedByUserId === userId && ids.has(s.assetId)),
  );
  for (const asset of ensureUserAssets(db, userId)) {
    if (ids.has(asset.id)) {
      asset.isTeamShared = false;
      asset.updatedAt = new Date().toISOString();
    }
  }
  return { cancelled: before - db.teamAssetShares.length, assetIds: [...ids] };
}

/** GET /folders */
export function listFolders(db, userId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 20));
  const parentId = query.parentId !== undefined ? String(query.parentId) : undefined;

  let folders = Object.values(db.folders ?? {}).filter((f) => f.userId === userId);
  if (parentId !== undefined) {
    folders = folders.filter((f) => String(f.parentId ?? '') === parentId);
  }
  folders.sort(
    (a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() -
      new Date(a.updatedAt ?? a.createdAt).getTime(),
  );
  const paged = paginate(folders, page, pageSize);
  return {
    ...paged,
    items: paged.items.map((f) => ({ ...f, parentId: String(f.parentId ?? '') })),
  };
}

/** GET /folders/with-latest-assets */
export function listFoldersWithLatestAssets(db, userId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 20));
  const latestLimit = Math.max(1, Number(query.latestLimit ?? 4));
  const parentId = query.parentId !== undefined ? String(query.parentId) : '';

  let folders = Object.values(db.folders ?? {}).filter((f) => f.userId === userId);
  folders = folders.filter((f) => String(f.parentId ?? '') === parentId);
  folders.sort(
    (a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() -
      new Date(a.updatedAt ?? a.createdAt).getTime(),
  );

  const assets = ensureUserAssets(db, userId);
  const mapped = folders.map((folder) => ({
    folder: { ...folder, parentId: String(folder.parentId ?? '') },
    latestAssets: filterAssets(assets, { folderId: folder.id })
      .slice(0, latestLimit)
      .map(toAssetRecord),
  }));

  const paged = paginate(mapped, page, pageSize);
  return { ...paged, items: paged.items };
}

/** POST /folders */
export function createFolder(db, userId, { name, parentId } = {}) {
  const folderName = String(name ?? '').trim();
  if (!folderName) throw new Error('文件夹名称不能为空');

  const id = `folder-${uuidv4().slice(0, 8)}`;
  const now = new Date().toISOString();
  const folder = {
    id,
    userId,
    name: folderName,
    parentId: parentId ? String(parentId) : '',
    createdAt: now,
    updatedAt: now,
  };
  if (!db.folders) db.folders = {};
  db.folders[id] = folder;
  return folder;
}

/** PUT /folders/:id */
export function updateFolder(db, userId, folderId, patch = {}) {
  const folder = db.folders?.[String(folderId)];
  if (!folder || folder.userId !== userId) throw new Error('文件夹不存在');
  if (patch.name !== undefined) folder.name = String(patch.name).trim() || folder.name;
  if (patch.parentId !== undefined) folder.parentId = String(patch.parentId ?? '');
  folder.updatedAt = new Date().toISOString();
  return { ...folder, parentId: String(folder.parentId ?? '') };
}

/** POST /folders/batch-delete */
export function batchDeleteFolders(db, userId, folderIds = []) {
  const ids = new Set((folderIds ?? []).map(String));
  const assets = ensureUserAssets(db, userId);
  const defaultFolder = Object.values(db.folders ?? {}).find((f) => f.userId === userId);

  for (const asset of assets) {
    if (ids.has(asset.folderId) && defaultFolder && asset.folderId !== defaultFolder.id) {
      asset.folderId = defaultFolder.id;
    }
  }

  let deleted = 0;
  for (const id of ids) {
    const folder = db.folders?.[id];
    if (!folder || folder.userId !== userId) continue;
    delete db.folders[id];
    deleted += 1;
  }
  return { deleted, folderIds: [...ids] };
}

/** GET /folders/:id/assets-recursive — SOURCE: Kl.listAssetsRecursive（素材库 _3） */
export function listFolderAssetsRecursive(db, userId, folderId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 15));
  const folder = db.folders?.[String(folderId)];
  if (!folder || folder.userId !== userId) throw new Error('文件夹不存在');

  const childFolderIds = new Set([String(folderId)]);
  const allFolders = Object.values(db.folders ?? {}).filter((f) => f.userId === userId);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const f of allFolders) {
      if (childFolderIds.has(String(f.parentId ?? '')) && !childFolderIds.has(f.id)) {
        childFolderIds.add(f.id);
        expanded = true;
      }
    }
  }

  const tag = String(query.tag ?? 'all');
  const type = query.type ? String(query.type) : undefined;
  const list = filterAssets(ensureUserAssets(db, userId), { tag, type }).filter((a) =>
    childFolderIds.has(String(a.folderId)),
  );
  const paged = paginate(list, page, pageSize);
  return {
    ...paged,
    items: paged.items.map(toAssetRecord),
    data: paged.items.map(toLegacyListItem),
  };
}
