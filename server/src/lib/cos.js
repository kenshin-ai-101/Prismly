/**
 * [INPUT]: 依赖 node:crypto、node:fs、process.env（COS_* / COS_UPLOAD_MODE）
 * [OUTPUT]: 对外提供 createCosPostPolicy、uploadFileToCos、getCosUploadMode、getCosConfig、isCosConfigured
 * [POS]: server 腾讯云 COS 凭证与上传；proxy 模式由服务端代传，规避浏览器 CORS 预检 403
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DEFAULT_BUCKET = 'martskill-1307094887';
const DEFAULT_REGION = 'ap-shanghai';
const POLICY_TTL_SECONDS = 600;

export function getCosConfig() {
  const bucket = process.env.COS_BUCKET?.trim() || DEFAULT_BUCKET;
  const region = process.env.COS_REGION?.trim() || DEFAULT_REGION;
  const secretId = process.env.COS_SECRET_ID?.trim() ?? '';
  const secretKey = process.env.COS_SECRET_KEY?.trim() ?? '';
  const host = `https://${bucket}.cos.${region}.myqcloud.com`;
  return { bucket, region, secretId, secretKey, host };
}

export function isCosConfigured() {
  const { secretId, secretKey } = getCosConfig();
  return Boolean(secretId && secretKey);
}

/** proxy=浏览器→本地 server→COS（默认）；direct=浏览器直传 COS（需存储桶 CORS） */
export function getCosUploadMode() {
  const mode = process.env.COS_UPLOAD_MODE?.trim().toLowerCase();
  if (mode === 'direct' || mode === 'proxy') return mode;
  return 'proxy';
}

export function shouldUseBrowserCosUpload() {
  return isCosConfigured() && getCosUploadMode() === 'direct';
}

function sha1Hex(input) {
  return crypto.createHash('sha1').update(input).digest('hex');
}

function hmacSha1Hex(key, input) {
  return crypto.createHmac('sha1', key).update(input).digest('hex');
}

/**
 * 生成 COS POST Object 表单直传凭证
 * @see https://cloud.tencent.com/document/product/436/14690
 */
export function createCosPostPolicy(key) {
  const { bucket, secretId, secretKey, host } = getCosConfig();
  if (!secretId || !secretKey) {
    throw new Error('COS 凭证未配置，请设置 COS_SECRET_ID 与 COS_SECRET_KEY');
  }

  const now = Math.floor(Date.now() / 1000);
  const expire = now + POLICY_TTL_SECONDS;
  const keyTime = `${now};${expire}`;

  const policy = {
    expiration: new Date(expire * 1000).toISOString(),
    conditions: [
      { bucket },
      { 'q-sign-algorithm': 'sha1' },
      { 'q-ak': secretId },
      { 'q-sign-time': keyTime },
      { key },
    ],
  };

  const policyStr = JSON.stringify(policy);
  const policyBase64 = Buffer.from(policyStr).toString('base64');
  const signKey = hmacSha1Hex(secretKey, keyTime);
  const stringToSign = sha1Hex(policyStr);
  const signature = hmacSha1Hex(signKey, stringToSign);

  return {
    host,
    fileUrl: `${host}/${key}`,
    policy: policyBase64,
    qSignAlgorithm: 'sha1',
    qAk: secretId,
    qKeyTime: keyTime,
    qSignature: signature,
    xCosSecurityToken: '',
  };
}

/** 服务端代传 COS（无浏览器 CORS 限制） */
export async function uploadFileToCos(localPath, contentType, key) {
  const policy = createCosPostPolicy(key);
  const form = new FormData();
  form.append('key', key);
  form.append('policy', policy.policy);
  form.append('q-sign-algorithm', policy.qSignAlgorithm);
  form.append('q-ak', policy.qAk);
  form.append('q-key-time', policy.qKeyTime);
  form.append('q-signature', policy.qSignature);
  if (policy.xCosSecurityToken) {
    form.append('x-cos-security-token', policy.xCosSecurityToken);
  }
  form.append('Content-Type', contentType || 'application/octet-stream');

  const buffer = fs.readFileSync(localPath);
  const fileName = path.basename(key);
  form.append('file', new Blob([buffer], { type: contentType || 'application/octet-stream' }), fileName);

  const res = await fetch(policy.host, { method: 'POST', body: form });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(
      `COS 服务端上传失败（${res.status}）${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    );
  }
}
