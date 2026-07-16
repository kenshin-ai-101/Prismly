/**
 * [INPUT]: 依赖 express、envelope、auth、db.getDb/mutateDb
 * [OUTPUT]: 对外提供 complianceRouter（asset/check、asset/result/:jobId mock）
 * [POS]: server 素材合规校验 mock；jobs 经 Phase3d 写穿 ms_compliance_jobs；GET 只读+单次 mutate 写 polls
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { getDb, mutateDb } from '../lib/db.js';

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
    const existing = ensureComplianceJobs(getDb())[jobId];
    if (!existing || existing.userId !== req.user.id) {
      return res.json(fail('校验任务不存在', 404));
    }

    const job = mutateDb((db) => {
      const jobs = ensureComplianceJobs(db);
      const cur = jobs[jobId];
      if (!cur || cur.userId !== req.user.id) return null;
      cur.polls = (cur.polls ?? 0) + 1;
      jobs[jobId] = cur;
      return cur;
    });
    if (!job) return res.json(fail('校验任务不存在', 404));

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
