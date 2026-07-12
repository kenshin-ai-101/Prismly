/**
 * [INPUT]: 依赖 express、multer、envelope、auth、db、cos
 * [OUTPUT]: 对外提供 assetsRouter（prepare/local-upload/complete、assets、folders）
 * [POS]: server 素材上传路由，对齐原站 COS 三步链；已配置密钥时直传腾讯云，否则回退本地落盘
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
import { createCosPostPolicy, isCosConfigured } from '../lib/cos.js';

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
    const cos = useCos ? createCosPostPolicy(key) : null;
    const fileUrl = cos?.fileUrl ?? `${baseUrl}/uploads/${req.user.id}/${fileId}${ext}`;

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
        host: cos?.host ?? `${baseUrl}/api/local-upload`,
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
      createdAt: new Date().toISOString(),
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
  '/assets',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? req.query.pageSize ?? 15));
    const tag = String(req.query.tag ?? 'all');
    let list = mutateDb((db) => db.assets[req.user.id] ?? []);

    if (tag !== 'all') {
      if (tag === 'image' || tag === 'video') {
        list = list.filter((a) => a.type === tag);
      } else {
        list = list.filter((a) => a.tag === tag);
      }
    }

    const start = (page - 1) * size;
    const slice = list.slice(start, start + size).map((a) => ({
      id: a.id,
      name: a.fileName.replace(/\.[^.]+$/, '') || '未命名素材',
      type: a.type,
      url: a.ossURL,
      tag: a.tag,
      updatedAt: a.createdAt,
    }));

    res.json(ok({ data: slice, total: list.length, page, size }));
  }),
);

assetsRouter.get(
  '/folders',
  authRequired,
  asyncHandler(async (req, res) => {
    const folders = mutateDb((db) =>
      Object.values(db.folders).filter((f) => f.userId === req.user.id),
    );
    res.json(ok({ data: folders, total: folders.length }));
  }),
);

assetsRouter.get(
  '/folders/with-latest-assets',
  authRequired,
  asyncHandler(async (req, res) => {
    const assets = mutateDb((db) => (db.assets[req.user.id] ?? []).slice(0, 6));
    res.json(ok({ data: assets }));
  }),
);
