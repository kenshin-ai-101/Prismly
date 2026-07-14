/**
 * [INPUT]: 依赖 db、cos、uuid
 * [OUTPUT]: 对外提供 listSubjectTags、listSubjects、createSubject、getSubjectTask、prepareSubjectUpload
 * [POS]: 主体（Subjects）域；原站「商标」无独立 API——主体参考图/视频即创作资产管理面
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import {
  createCosPostPolicy,
  isCosConfigured,
  shouldUseBrowserCosUpload,
  getCosConfig,
} from './cos.js';

const MOCK_TASK_MS = 2000;

const SUBJECT_TAGS = [
  { id: 'tag-fashion', tagNameZh: '服饰', tagNameEn: 'fashion' },
  { id: 'tag-beauty', tagNameZh: '美妆', tagNameEn: 'beauty' },
  { id: 'tag-home', tagNameZh: '家居', tagNameEn: 'home' },
  { id: 'tag-food', tagNameZh: '食品', tagNameEn: 'food' },
  { id: 'tag-digital', tagNameZh: '数码', tagNameEn: 'digital' },
  { id: 'tag-other', tagNameZh: '其他', tagNameEn: 'other' },
];

function ensureSubjects(db, userId) {
  if (!db.subjects) db.subjects = {};
  if (!Array.isArray(db.subjects[userId])) db.subjects[userId] = [];
  return db.subjects[userId];
}

function ensureTasks(db) {
  if (!db.subjectTasks) db.subjectTasks = {};
  return db.subjectTasks;
}

function seedDemoSubjects(userId, list) {
  if (list.length > 0) return list;
  const now = new Date().toISOString();
  list.push({
    id: `subj-demo-${userId.slice(-4)}`,
    name: '示例主体',
    description: '演示用商品主体',
    fileSize: '1024',
    ossUrl: 'https://cdn-static.skildart.cn/demo/subject-cover.png',
    referOssUrls: [],
    referenceType: 'image_refer',
    tagIds: ['tag-other'],
    createdAt: now,
    status: 'ready',
  });
  return list;
}

export function listSubjectTags() {
  return { items: SUBJECT_TAGS };
}

export function listSubjects(userId, { page = 1, pageSize = 20, referenceType } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Math.min(50, Number(pageSize) || 20));

  return mutateDb((db) => {
    let list = ensureSubjects(db, userId);
    list = seedDemoSubjects(userId, list);
    db.subjects[userId] = list;

    let filtered = list;
    if (referenceType) {
      filtered = filtered.filter((s) => s.referenceType === referenceType);
    }

    const total = filtered.length;
    const start = (p - 1) * size;
    return {
      items: filtered.slice(start, start + size),
      total,
      page: p,
      pageSize: size,
    };
  });
}

export function createSubject(userId, body = {}) {
  const name = String(body.name ?? '').trim();
  const description = String(body.description ?? '').trim();
  const ossUrl = String(body.ossUrl ?? '').trim();
  const referenceType = body.referenceType === 'video_refer' ? 'video_refer' : 'image_refer';
  const referOssUrls = Array.isArray(body.referOssUrls) ? body.referOssUrls.filter(Boolean) : [];
  const tagIds = Array.isArray(body.tagIds) ? body.tagIds : [];

  if (!name || !description) throw Object.assign(new Error('请填写主体名称与描述'), { code: 400 });
  if (!ossUrl) throw Object.assign(new Error('请上传主体素材'), { code: 400 });

  const taskId = `stask-${uuidv4().slice(0, 8)}`;
  const now = Date.now();

  mutateDb((db) => {
    ensureTasks(db)[taskId] = {
      id: taskId,
      userId,
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      autoCompleteAt: new Date(now + MOCK_TASK_MS).toISOString(),
      payload: {
        name,
        description,
        fileSize: String(body.fileSize ?? '1024'),
        ossUrl,
        referOssUrls,
        referenceType,
        tagIds,
      },
      errMessage: null,
      errCode: null,
    };
  });

  return { id: taskId };
}

function fulfillTask(db, task) {
  if (!task || task.status === 'succeeded' || task.status === 'failed') return task;
  if (Date.now() < new Date(task.autoCompleteAt).getTime()) return task;

  const list = ensureSubjects(db, task.userId);
  const subject = {
    id: `subj-${uuidv4().slice(0, 8)}`,
    ...task.payload,
    createdAt: new Date().toISOString(),
    status: 'ready',
  };
  list.unshift(subject);
  db.subjects[task.userId] = list.slice(0, 200);

  task.status = 'succeeded';
  task.subjectId = subject.id;
  task.completedAt = new Date().toISOString();
  return task;
}

export function getSubjectTask(taskId, userId) {
  return mutateDb((db) => {
    const task = ensureTasks(db)[taskId];
    if (!task) throw Object.assign(new Error('任务不存在'), { code: 404 });
    if (task.userId !== userId) throw Object.assign(new Error('无权查看任务'), { code: 403 });

    fulfillTask(db, task);
    return {
      id: task.id,
      status: task.status,
      subjectId: task.subjectId ?? null,
      errMessage: task.errMessage,
      errCode: task.errCode,
    };
  });
}

export function prepareSubjectUpload(userId, body = {}, { proxyHost } = {}) {
  const fileName = String(body.fileName ?? body.filename ?? '').trim();
  if (!fileName) throw Object.assign(new Error('缺少 fileName'), { code: 400 });

  const fileId = `subjfile-${uuidv4().slice(0, 8)}`;
  const ext = path.extname(fileName) || '';
  const key = `subjects/${userId}/${fileId}${ext}`;
  const useCos = isCosConfigured();
  const browserDirect = shouldUseBrowserCosUpload();
  const cos = useCos ? createCosPostPolicy(key) : null;
  const hostCfg = getCosConfig().host;
  const fileUrl = cos?.fileUrl ?? `${hostCfg}/${key}`;
  const uploadHost = browserDirect ? cos?.host : proxyHost || '/api/local-upload';

  mutateDb((db) => {
    if (!db.pendingUploads) db.pendingUploads = {};
    db.pendingUploads[fileId] = {
      fileId,
      userId,
      folderId: null,
      fileName,
      fileSize: body.filesize ?? body.fileSize ?? 0,
      mimeType: body.mimeType ?? 'application/octet-stream',
      key,
      fileUrl,
      storage: useCos ? 'cos' : 'local',
      kind: 'subject',
      referenceType: body.referenceType,
      createdAt: new Date().toISOString(),
    };
  });

  return {
    fileId,
    key,
    policy: cos?.policy ?? 'mock-policy',
    qSignAlgorithm: cos?.qSignAlgorithm ?? 'sha1',
    qAk: cos?.qAk ?? 'mock-ak',
    qKeyTime: cos?.qKeyTime ?? String(Math.floor(Date.now() / 1000)),
    qSignature: cos?.qSignature ?? 'mock-signature',
    xCosSecurityToken: cos?.xCosSecurityToken ?? 'mock-token',
    host: uploadHost,
    ossUrl: fileUrl,
  };
}
