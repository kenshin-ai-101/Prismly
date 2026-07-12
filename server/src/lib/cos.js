/**
 * [INPUT]: 依赖 node:crypto、process.env（COS_SECRET_ID/COS_SECRET_KEY/COS_BUCKET/COS_REGION）
 * [OUTPUT]: 对外提供 createCosPostPolicy、getCosConfig、isCosConfigured
 * [POS]: server 腾讯云 COS 直传凭证生成，供 /assets/upload/prepare 签发 POST policy
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import crypto from 'crypto';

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
