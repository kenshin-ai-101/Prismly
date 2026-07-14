/**
 * [INPUT]: 依赖 express、envelope、auth
 * [OUTPUT]: 对外提供 complianceRouter（asset/check、asset/result/:jobId mock）
 * [POS]: server 素材合规校验 mock，对齐原站 Seedance2.0 合规链路
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { mutateDb } from '../lib/db.js';

export const complianceRouter = Router();

function ensureComplianceJobs(db) {
  if (!db.complianceJobs) db.complianceJobs = {};
  return db.complianceJobs;
}

complianceRouter.post(
  '/compliance/asset/check',
  authRequired,
  asyncHandler(async (req, res) => {
    const { url, name, assetType } = req.body ?? {};
    if (!url) return res.json(fail('缺少素材地址', 400));

    const jobId = `job-${uuidv4().slice(0, 8)}`;
    mutateDb((db) => {
      const jobs = ensureComplianceJobs(db);
      jobs[jobId] = {
        jobId,
        userId: req.user.id,
        url,
        name: name ?? '未命名素材',
        assetType: assetType ?? 'image',
        createdAt: Date.now(),
        polls: 0,
      };
    });

    res.json(ok({ jobId }));
  }),
);

complianceRouter.get(
  '/compliance/asset/result/:jobId',
  authRequired,
  asyncHandler(async (req, res) => {
    const jobId = req.params.jobId;
    const job = mutateDb((db) => ensureComplianceJobs(db)[jobId]);
    if (!job || job.userId !== req.user.id) {
      return res.json(fail('校验任务不存在', 404));
    }

    job.polls += 1;
    mutateDb((db) => {
      ensureComplianceJobs(db)[jobId] = job;
    });

    // 前两次轮询 checking；URL/name 含 compliance-reject 时 mock 失败
    const shouldFail =
      /compliance-reject/i.test(job.url ?? '') || /compliance-reject/i.test(job.name ?? '');
    let status = 'checking';
    if (job.polls >= 2) {
      status = shouldFail ? 'failed' : 'succeeded';
    }
    const assetId = `asset-${jobId.slice(4)}`;

    res.json(
      ok({
        assetId,
        status,
        errorCode: status === 'failed' ? 'COMPLIANCE_REJECTED' : '',
        errorMessage: status === 'failed' ? '素材校验失败，请重新检查上传素材' : '',
      }),
    );
  }),
);
