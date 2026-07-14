/**
 * [INPUT]: 依赖 express、multer、envelope、auth、db、cos
 * [OUTPUT]: 对外提供 assetsRouter（upload、assets CRUD、team-shares、folders 全量对齐 Vn/Kl）
 * [POS]: server 素材上传路由，对齐原站 COS 三步链；proxy 模式经 local-upload 代传 COS，direct 需 bucket CORS
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { mutateDb } from '../lib/db.js';
import {
  createCosPostPolicy,
  isCosConfigured,
  shouldUseBrowserCosUpload,
  uploadFileToCos,
} from '../lib/cos.js';
import {
  batchCancelTeamShares,
  batchDeleteAssets,
  batchDeleteFolders,
  batchMoveAssets,
  batchShareAssetsToTeam,
  collectAssetToLibrary,
  createFolder,
  getAssetsOverview,
  importAssetToCanvas,
  listAssets,
  listFolderAssetsRecursive,
  listFolders,
  listFoldersWithLatestAssets,
  listTeamAssetShares,
  updateAsset,
  updateFolder,
} from '../lib/assetStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../../uploads');

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const upload = multer({ dest: UPLOADS_DIR });

export const assetsRouter = Router();

function getBaseUrl(req) {
  const port = process.env.PORT ?? 3001;
  return `http://127.0.0.1:${port}`;
}

/** 走 Vite proxy 的相对路径，避免浏览器跨端口 CORS 预检 */
function getProxyUploadHost() {
  return process.env.COS_UPLOAD_PROXY_HOST?.trim() || '/api/local-upload';
}

assetsRouter.post(
  '/assets/upload/prepare',
  authRequired,
  asyncHandler(async (req, res) => {
    const { fileName, fileSize, mimeType, folderID } = req.body ?? {};
    if (!fileName) return res.json(fail('缺少 fileName', 400));
    const folderId = folderID ?? req.user.defaultFolderId;
    if (!folderId) return res.json(fail('文件夹 ID 不存在', 400));

    const fileId = `file-${uuidv4()}`;
    const ext = path.extname(fileName) || '';
    const key = `uploads/${req.user.id}/${fileId}${ext}`;
    const baseUrl = getBaseUrl(req);
    const useCos = isCosConfigured();
    const browserDirect = shouldUseBrowserCosUpload();
    const cos = useCos ? createCosPostPolicy(key) : null;
    const fileUrl = cos?.fileUrl ?? `${baseUrl}/uploads/${req.user.id}/${fileId}${ext}`;
    const uploadHost = browserDirect ? cos.host : getProxyUploadHost();

    mutateDb((db) => {
      db.pendingUploads[fileId] = {
        fileId,
        userId: req.user.id,
        folderId,
        fileName,
        fileSize: fileSize ?? 0,
        mimeType: mimeType ?? 'application/octet-stream',
        key,
        fileUrl,
        storage: useCos ? 'cos' : 'local',
        createdAt: new Date().toISOString(),
      };
    });

    res.json(
      ok({
        fileId,
        fileUrl,
        key,
        policy: cos?.policy ?? 'mock-policy',
        qSignAlgorithm: cos?.qSignAlgorithm ?? 'sha1',
        qAk: cos?.qAk ?? 'mock-ak',
        qKeyTime: cos?.qKeyTime ?? String(Math.floor(Date.now() / 1000)),
        qSignature: cos?.qSignature ?? 'mock-signature',
        xCosSecurityToken: cos?.xCosSecurityToken ?? 'mock-token',
        host: uploadHost,
      }),
    );
  }),
);

/** 模拟 COS 直传端点 — 接收 prepare 后 FormData POST */
assetsRouter.post(
  '/local-upload',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const key = req.body?.key ?? '';
    const fileIdMatch = key.match(/(file-[a-f0-9-]+)/i);
    const fileId = fileIdMatch?.[1];
    if (!fileId || !req.file) {
      return res.status(400).send('invalid upload');
    }

    const pending = mutateDb((db) => db.pendingUploads[fileId]);
    if (!pending) return res.status(404).send('upload session not found');

    const userDir = path.join(UPLOADS_DIR, pending.userId);
    ensureUploadsDir();
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

    const ext = path.extname(pending.fileName) || path.extname(req.file.originalname) || '';
    const targetName = `${fileId}${ext}`;
    const targetPath = path.join(userDir, targetName);
    fs.renameSync(req.file.path, targetPath);

    if (pending.storage === 'cos') {
      try {
        await uploadFileToCos(targetPath, pending.mimeType, pending.key);
      } finally {
        if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
      }
    }

    res.status(200).send('');
  }),
);

assetsRouter.post(
  '/assets/upload/complete',
  authRequired,
  asyncHandler(async (req, res) => {
    const { fileId, fileName, fileSize, fileURL, folderID, mimeType, tag } = req.body ?? {};
    if (!fileId) return res.json(fail('缺少 fileId', 400));

    const pending = mutateDb((db) => db.pendingUploads[fileId]);
    if (!pending || pending.userId !== req.user.id) {
      return res.json(fail('上传会话不存在', 404));
    }

    const resolvedUrl = fileURL ?? pending.fileUrl;
    if (pending.storage === 'cos' && resolvedUrl?.startsWith('http')) {
      try {
        const head = await fetch(resolvedUrl, { method: 'HEAD' });
        const len = Number(head.headers.get('content-length') ?? 0);
        if (!head.ok || len < 128) {
          return res.json(
            fail(
              '素材上传不完整，请改用 COS_UPLOAD_MODE=proxy 后重新上传',
              400,
            ),
          );
        }
      } catch {
        return res.json(fail('素材上传校验失败，请稍后重试', 400));
      }
    }

    const assetId = `asset-${uuidv4().slice(0, 8)}`;
    const ext = path.extname(fileName ?? pending.fileName).replace('.', '') || 'bin';
    const asset = {
      id: assetId,
      userId: req.user.id,
      folderId: folderID ?? pending.folderId,
      fileName: fileName ?? pending.fileName,
      ossURL: fileURL ?? pending.fileUrl,
      fileSize: fileSize ?? pending.fileSize,
      fileExt: ext,
      mimeType: mimeType ?? pending.mimeType,
      tag: tag ?? 'other',
      type: (mimeType ?? pending.mimeType)?.startsWith('video/') ? 'video' : 'image',
      isTeamShared: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mutateDb((db) => {
      if (!db.assets[req.user.id]) db.assets[req.user.id] = [];
      db.assets[req.user.id].unshift(asset);
      delete db.pendingUploads[fileId];
    });

    res.json(
      ok({
        id: assetId,
        fileName: asset.fileName,
        ossURL: asset.ossURL,
        fileSize: asset.fileSize,
        fileExt: asset.fileExt,
      }),
    );
  }),
);

assetsRouter.get(
  '/assets/overview',
  authRequired,
  asyncHandler(async (req, res) => {
    const overview = mutateDb((db) => getAssetsOverview(db, req.user.id));
    res.json(ok(overview));
  }),
);

assetsRouter.get(
  '/assets/team-shares',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = mutateDb((db) => listTeamAssetShares(db, req.user.id, req.query));
    res.json(ok(result));
  }),
);

assetsRouter.post(
  '/assets/batch-delete',
  authRequired,
  asyncHandler(async (req, res) => {
    const assetIds = req.body?.assetIds ?? req.body?.ids ?? [];
    const result = mutateDb((db) => batchDeleteAssets(db, req.user.id, assetIds));
    res.json(ok(result));
  }),
);

assetsRouter.post(
  '/assets/batch-move',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) =>
        batchMoveAssets(db, req.user.id, {
          assetIds: req.body?.assetIds ?? req.body?.ids ?? [],
          folderId: req.body?.folderId,
        }),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '移动失败', 400));
    }
  }),
);

assetsRouter.post(
  '/assets/team-shares',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) =>
        batchShareAssetsToTeam(db, req.user.id, req.body?.assetIds ?? req.body?.ids ?? []),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '共享失败', 400));
    }
  }),
);

assetsRouter.post(
  '/assets/team-shares/batch-cancel',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) =>
        batchCancelTeamShares(db, req.user.id, req.body?.assetIds ?? req.body?.ids ?? []),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '取消共享失败', 400));
    }
  }),
);

assetsRouter.get(
  '/assets',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = mutateDb((db) => listAssets(db, req.user.id, req.query));
    res.json(ok(result));
  }),
);

assetsRouter.put(
  '/assets/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const updated = mutateDb((db) =>
        updateAsset(db, req.user.id, req.params.id, req.body ?? {}),
      );
      res.json(ok(updated));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '更新失败', 404));
    }
  }),
);

assetsRouter.post(
  '/assets/:id/import-to-canvas',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = mutateDb((db) =>
        importAssetToCanvas(db, req.user.id, req.params.id, req.body ?? {}),
      );
      res.json(ok(data));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '导入失败', 404));
    }
  }),
);

assetsRouter.post(
  '/assets/:id/collect-to-library',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = mutateDb((db) =>
        collectAssetToLibrary(db, req.user.id, req.params.id, req.body ?? {}),
      );
      res.json(ok(data));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '收藏失败', 400));
    }
  }),
);

assetsRouter.get(
  '/folders/with-latest-assets',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = mutateDb((db) => listFoldersWithLatestAssets(db, req.user.id, req.query));
    res.json(ok(result));
  }),
);

assetsRouter.get(
  '/folders',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = mutateDb((db) => listFolders(db, req.user.id, req.query));
    res.json(ok(result));
  }),
);

assetsRouter.post(
  '/folders',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const folder = mutateDb((db) => createFolder(db, req.user.id, req.body ?? {}));
      res.json(ok(folder));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '创建失败', 400));
    }
  }),
);

assetsRouter.post(
  '/folders/batch-delete',
  authRequired,
  asyncHandler(async (req, res) => {
    const folderIds = req.body?.folderIds ?? req.body?.ids ?? [];
    const result = mutateDb((db) => batchDeleteFolders(db, req.user.id, folderIds));
    res.json(ok(result));
  }),
);

assetsRouter.put(
  '/folders/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const folder = mutateDb((db) =>
        updateFolder(db, req.user.id, req.params.id, req.body ?? {}),
      );
      res.json(ok(folder));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '更新失败', 404));
    }
  }),
);

assetsRouter.get(
  '/folders/:id/assets-recursive',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = mutateDb((db) =>
        listFolderAssetsRecursive(db, req.user.id, req.params.id, req.query),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '文件夹不存在', 404));
    }
  }),
);

assetsRouter.post(
  '/assets/collect-from-url',
  authRequired,
  asyncHandler(async (req, res) => {
    const { ossUrl, tag, targetFolderId, fileName } = req.body ?? {};
    if (!ossUrl) return res.json(fail('缺少 ossUrl', 400));
    if (!tag) return res.json(fail('缺少 tag', 400));
    const folderId = targetFolderId ?? req.user.defaultFolderId;
    if (!folderId) return res.json(fail('文件夹 ID 不存在', 400));

    const assetId = `asset-${uuidv4().slice(0, 8)}`;
    const resolvedName = (fileName ?? '画布素材').trim() || '画布素材';
    const extMatch = String(ossUrl).match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    const fileExt = extMatch?.[1]?.toLowerCase() ?? 'png';
    const isVideo = ['mp4', 'mov', 'webm'].includes(fileExt);

    const asset = {
      id: assetId,
      userId: req.user.id,
      folderId,
      fileName: resolvedName.includes('.') ? resolvedName : `${resolvedName}.${fileExt}`,
      ossURL: ossUrl,
      fileSize: 0,
      fileExt,
      mimeType: isVideo ? 'video/mp4' : `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
      tag,
      type: isVideo ? 'video' : 'image',
      isTeamShared: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mutateDb((db) => {
      if (!db.assets[req.user.id]) db.assets[req.user.id] = [];
      const exists = db.assets[req.user.id].some((item) => item.ossURL === ossUrl);
      if (!exists) db.assets[req.user.id].unshift(asset);
    });

    res.json(
      ok({
        id: assetId,
        fileName: asset.fileName,
        ossURL: asset.ossURL,
      }),
    );
  }),
);
