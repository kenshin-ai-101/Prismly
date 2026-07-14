/**
 * [INPUT]: 依赖 db.assets/folders/teamAssetShares、resolveMediaUrl、uuid、userStore
 * [OUTPUT]: 对外提供素材/文件夹 CRUD、import/collect、ensureBoundFolderForCanvas、purgeCanvasBoundFolder
 * [POS]: server 素材域 store，对齐原站 Vn + Kl；画布绑定夹创建/永久删除级联销毁成对
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { resolveMediaUrl } from './mediaUrl.js';
import { getUserById } from './userStore.js';

/** 对齐原站 overview.tags */
export const ASSET_TAG_OPTIONS = [
  { label: '全部', value: 'all' },
  { label: '图片', value: 'image' },
  { label: '视频', value: 'video' },
  { label: '商品', value: 'product' },
  { label: '其他', value: 'other' },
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
  return {
    id: asset.id,
    fileName: asset.fileName,
    mimeType: asset.mimeType ?? 'application/octet-stream',
    fileSize: asset.fileSize ?? 0,
    ossURL: resolveMediaUrl(asset.ossURL),
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt ?? asset.createdAt,
    tag: asset.tag ?? 'unknown',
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

function filterAssets(list, { tag, folderId } = {}) {
  let out = [...list];
  if (folderId) out = out.filter((a) => a.folderId === String(folderId));
  if (tag && tag !== 'all') {
    if (tag === 'image' || tag === 'video') {
      out = out.filter((a) => a.type === tag);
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

/** GET /assets */
export function listAssets(db, userId, query = {}) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? query.size ?? 15));
  const tag = String(query.tag ?? 'all');
  const folderId = query.folderId ? String(query.folderId) : undefined;
  const filtered = filterAssets(ensureUserAssets(db, userId), { tag, folderId });
  const paged = paginate(filtered, page, pageSize);
  return {
    ...paged,
    items: paged.items.map(toAssetRecord),
    data: paged.items.map(toLegacyListItem),
  };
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

function toImportCanvasPayload(record) {
  return {
    id: record.id ?? record.assetId,
    fileName: record.fileName,
    ossURL: resolveMediaUrl(record.ossURL),
    mimeType: record.mimeType,
    fileSize: record.fileSize ?? 0,
  };
}

/**
 * POST /assets/:id/import-to-canvas — SOURCE: Vn.importToCanvas
 * 传入 canvasFolderId 时 clone 入画布绑定夹；源已在该夹则直接返回，避免重复副本。
 */
export function importAssetToCanvas(
  db,
  userId,
  assetId,
  { canvasFolderId, fromTeam } = {},
) {
  const targetFolderId = String(canvasFolderId ?? '').trim();
  if (!targetFolderId) {
    throw new Error('缺少 canvasFolderId');
  }
  const folder = db.folders?.[targetFolderId];
  if (!folder || folder.userId !== userId) {
    throw new Error('画布素材文件夹无效');
  }

  let source;
  if (fromTeam) {
    source = ensureTeamShares(db).find((s) => s.assetId === String(assetId));
    if (!source) throw new Error('团队素材不存在');
  } else {
    source = findUserAsset(db, userId, assetId);
    if (!source) throw new Error('素材不存在');
  }

  // 已在绑定夹内的个人素材：直接复用，无需再 clone
  if (
    !fromTeam &&
    source.userId === userId &&
    String(source.folderId ?? '') === targetFolderId
  ) {
    return toImportCanvasPayload(source);
  }

  const cloned = cloneAssetRecord(source, userId, targetFolderId, {
    fileName: source.fileName,
    tag: source.tag ?? 'other',
    // 保留来源线索，便于排查；不对前端契约暴露必需字段
    importedFrom: String(source.id ?? source.assetId ?? assetId),
    importedFromTeam: !!fromTeam,
  });
  ensureUserAssets(db, userId).unshift(cloned);
  return toImportCanvasPayload(cloned);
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
export function createFolder(db, userId, { name, parentId, canvasId } = {}) {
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
  if (canvasId) folder.canvasId = String(canvasId);
  if (!db.folders) db.folders = {};
  db.folders[id] = folder;
  return folder;
}

/**
 * GET /canvas/:id/folder — 懒创建并绑定画布素材文件夹（SOURCE: Bs.getBoundFolder）
 * data 至少含 id，供前端注入 canvasFolderId。
 * @param {Record<string, unknown>} db
 * @param {string} userId
 * @param {{ id: string, name?: string, folderId?: string }} project 会就地写入 folderId
 */
export function ensureBoundFolderForCanvas(db, userId, project) {
  if (!db.folders) db.folders = {};

  const toRecord = (folder) => ({
    ...folder,
    parentId: String(folder.parentId ?? ''),
  });

  const boundId = project.folderId ? String(project.folderId) : '';
  if (boundId && db.folders[boundId]?.userId === userId) {
    return toRecord(db.folders[boundId]);
  }

  const byCanvas = Object.values(db.folders).find(
    (f) => f.userId === userId && String(f.canvasId ?? '') === String(project.id),
  );
  if (byCanvas) {
    project.folderId = byCanvas.id;
    return toRecord(byCanvas);
  }

  const folder = createFolder(db, userId, {
    name: String(project.name ?? '').trim() || '画布素材',
    canvasId: project.id,
  });
  project.folderId = folder.id;
  return toRecord(folder);
}

/**
 * 永久删除画布时级联清理绑定夹及其素材副本（软删/恢复不触发）
 * 绝不触碰用户 defaultFolderId。
 * @returns {{ folderId: string | null, deletedAssets: number }}
 */
export function purgeCanvasBoundFolder(db, userId, project) {
  if (!project?.id) return { folderId: null, deletedAssets: 0 };
  if (!db.folders) db.folders = {};

  const user = getUserById(userId);
  const defaultFolderId = user?.defaultFolderId ? String(user.defaultFolderId) : '';

  let folderId = project.folderId ? String(project.folderId) : '';
  let folder = folderId ? db.folders[folderId] : null;

  if (!folder || folder.userId !== userId) {
    folder = Object.values(db.folders).find(
      (f) => f.userId === userId && String(f.canvasId ?? '') === String(project.id),
    );
    folderId = folder?.id ? String(folder.id) : '';
  }

  if (!folder || folder.userId !== userId || !folderId) {
    return { folderId: null, deletedAssets: 0 };
  }
  // 安全阀：禁止误删个人默认素材夹
  if (defaultFolderId && folderId === defaultFolderId) {
    return { folderId: null, deletedAssets: 0 };
  }

  const assets = ensureUserAssets(db, userId);
  let deletedAssets = 0;
  for (let i = assets.length - 1; i >= 0; i -= 1) {
    if (String(assets[i].folderId ?? '') === folderId) {
      assets.splice(i, 1);
      deletedAssets += 1;
    }
  }
  delete db.folders[folderId];
  return { folderId, deletedAssets };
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

/** GET /folders/:id/assets-recursive */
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
  const list = filterAssets(ensureUserAssets(db, userId), { tag }).filter((a) =>
    childFolderIds.has(a.folderId),
  );
  const paged = paginate(list, page, pageSize);
  return { ...paged, items: paged.items.map(toAssetRecord) };
}
