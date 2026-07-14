/**
 * [INPUT]: 依赖 express、envelope、auth、subjects、cos 代理上传 host
 * [OUTPUT]: 对外提供 subjectsRouter（tags/list/create/tasks/upload prepare）
 * [POS]: server 主体域路由；「商标」无独立接口，合规文案见前端，主体资产走本路由
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import {
  listSubjectTags,
  listSubjects,
  createSubject,
  getSubjectTask,
  prepareSubjectUpload,
} from '../lib/subjects.js';

export const subjectsRouter = Router();

function proxyUploadHost() {
  return process.env.COS_UPLOAD_PROXY_HOST?.trim() || '/api/local-upload';
}

subjectsRouter.get(
  '/subjects/tags',
  authRequired,
  asyncHandler(async (_req, res) => {
    res.json(ok(listSubjectTags()));
  }),
);

subjectsRouter.get(
  '/subjects',
  authRequired,
  asyncHandler(async (req, res) => {
    res.json(
      ok(
        listSubjects(req.user.id, {
          page: req.query.page,
          pageSize: req.query.pageSize ?? req.query.page_size,
          referenceType: req.query.referenceType,
        }),
      ),
    );
  }),
);

subjectsRouter.post(
  '/subjects',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(createSubject(req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

subjectsRouter.get(
  '/subjects/tasks/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(getSubjectTask(req.params.id, req.user.id)));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

subjectsRouter.post(
  '/subjects/upload/prepare',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = prepareSubjectUpload(req.user.id, req.body ?? {}, {
        proxyHost: proxyUploadHost(),
      });
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);
