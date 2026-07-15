/**
 * 业务域 API 读写探针：登录 → 建队履约 → 覆盖用户/团队/会话/项目/素材/文件夹/订单/积分
 * 输出 JSON 到 stdout；副作用尽量落在 probe 账号，末尾清理临时产物。
 */
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const BASE = process.env.API_BASE ?? 'http://127.0.0.1:3001/api';
const ACCOUNT = process.env.PROBE_ACCOUNT ?? `probe_api_bench_${Date.now()}`;
/** 对齐原站 Pa()：客户端传 MD5 hex */
const PASSWORD = createHash('md5').update('probe-bench-pwd-123').digest('hex');

const results = [];
const ctx = {
  token: null,
  userId: null,
  nickname: null,
  defaultFolderId: null,
  canvasId: null,
  folderId: null,
  childFolderId: null,
  assetId: null,
  packageId: null,
  orderId: null,
  teamOrderId: null,
  memberId: null,
  inviteToken: null,
  inviteId: null,
};

async function call(domain, name, method, path, { body, query, auth = true, headers = {} } = {}) {
  const qs =
    query && Object.keys(query).length
      ? '?' +
        new URLSearchParams(
          Object.fromEntries(
            Object.entries(query).filter(([, v]) => v !== undefined && v !== null),
          ),
        ).toString()
      : '';
  const url = `${BASE}${path}${qs}`;
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (auth && ctx.token) h.Authorization = `Bearer ${ctx.token}`;

  const t0 = performance.now();
  let httpStatus = 0;
  let json = null;
  let errMsg = null;
  try {
    const res = await fetch(url, {
      method,
      headers: h,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    httpStatus = res.status;
    const text = await res.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { _raw: text.slice(0, 200) };
    }
  } catch (e) {
    errMsg = e instanceof Error ? e.message : String(e);
  }
  const ms = Math.round((performance.now() - t0) * 10) / 10;
  const code = json?.code ?? (errMsg ? -1 : httpStatus);
  const ok = !errMsg && httpStatus >= 200 && httpStatus < 300 && (code === 200 || code === 0);
  const row = {
    domain,
    name,
    method,
    path: path + qs,
    ms,
    httpStatus,
    code,
    ok,
    msg: errMsg ?? json?.msg ?? null,
  };
  results.push(row);
  return { row, json, data: json?.data };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function bootstrapAuth() {
  await call('登录会话', '发送验证码', 'POST', '/code', {
    auth: false,
    body: { account: ACCOUNT, type: 'login' },
  });
  const codeLogin = await call('登录会话', '验证码登录', 'POST', '/user/code/login', {
    auth: false,
    body: { account: ACCOUNT, code: '123456' },
  });
  ctx.token = codeLogin.data?.accessToken;
  if (!ctx.token) throw new Error('code login failed');

  // 密码登录用全新账号（验证码登录不会落密码哈希）
  const pwdAccount = `${ACCOUNT}_pwd`;
  await call('登录会话', '账号密码登录', 'POST', '/user/login', {
    auth: false,
    body: { username: pwdAccount, password: PASSWORD },
  });
  await call('登录会话', '微信登录(旁路账号)', 'POST', '/user/wechat/login', {
    auth: false,
    body: { code: `bench-${Date.now()}` },
  });
}

async function loadUser() {
  const info = await call('用户', '获取用户信息', 'GET', '/user/info');
  ctx.userId = info.data?.id;
  ctx.nickname = info.data?.nickname;
  ctx.defaultFolderId = info.data?.defaultFolderId;
  await call('用户', '更新昵称', 'PUT', '/user/update', {
    body: { nickname: `${ACCOUNT.slice(0, 18)}_n` },
  });
  await call('用户', '恢复昵称', 'PUT', '/user/update', {
    body: { nickname: ctx.nickname ?? ACCOUNT },
  });
}

async function creditsAndOrders() {
  await call('积分', '个人积分流水', 'GET', '/credit/transactions', {
    query: { page: 1, size: 20, scope: 'personal' },
  });
  await call('积分', '个人积分包', 'GET', '/credit/packages', {
    query: { page: 1, size: 8, scope: 'personal', status: 'all' },
  });
  await call('积分', '团队消耗记录', 'GET', '/team/credit/consumption', {
    query: { page: 1, page_size: 20 },
  });
  await call('积分', '积分偏好状态', 'GET', '/team/my/credit-status');
  await call('积分', '设置积分偏好', 'PUT', '/team/my/preference', {
    body: { credit_preference: 1 },
  });

  const pkgs = await call('订单', '个人套餐列表', 'GET', '/subscribe/package/client/list', {
    auth: false,
  });
  const list = Array.isArray(pkgs.data) ? pkgs.data : [];
  ctx.packageId = list[0]?.id;
  await call('订单', '个人订单列表', 'GET', '/subscribe/order/client/list');
  if (ctx.packageId) {
    const place = await call('订单', '个人下单', 'POST', '/subscribe/order/place', {
      query: { packageId: ctx.packageId },
      body: { packageId: ctx.packageId },
    });
    ctx.orderId = place.data?.orderId;
    await call('订单', '个人订单履约', 'POST', '/subscribe/order/complete', {
      body: { packageId: ctx.packageId },
    });
  }
  await call('积分', '扣费(演示)', 'POST', '/team/credit/deduct', {
    body: { amount: 1, consume_type: 'API探针' },
  });
}

async function ensureTeam() {
  await call('团队', '团队定价', 'GET', '/team/pricing');
  const place = await call('团队', '团队开通下单', 'POST', '/team/subscribe/order/place', {
    body: { billing_cycle: 0, seats: 3, team_name: `ProbeTeam-${Date.now()}`, payment: 'wechat' },
  });
  ctx.teamOrderId = place.data?.order_id;
  if (ctx.teamOrderId) {
    // mock 支付约 3s 后履约；先睡再探，减少轮询风暴
    await sleep(3200);
    for (let i = 0; i < 4; i++) {
      const st = await call('订单', '团队订单状态', 'GET', `/team/subscribe/order/${ctx.teamOrderId}/status`);
      if (Number(st.data?.status) === 1 || st.data?.team_id) break;
      if (!st.row.ok) {
        await sleep(800);
        continue;
      }
      await sleep(800);
    }
  }

  await call('用户', '刷新用户信息(入队后)', 'GET', '/user/info');
  await call('团队', '我的团队', 'GET', '/team/my');
  await call('团队', '团队总览', 'GET', '/team/overview');
  let members = await call('团队', '成员列表', 'GET', '/team/members', {
    query: { page: 1, page_size: 20 },
  });
  let memberList = members.data?.list ?? members.data?.data ?? members.data ?? [];
  const adminMember = Array.isArray(memberList)
    ? memberList.find((m) => m.role === 1) ?? memberList[0]
    : null;
  if (adminMember) ctx.memberId = adminMember.id;

  const pkgs = await call('团队', '团队套餐', 'GET', '/team/packages');
  const pkgList = pkgs.data?.packages ?? (Array.isArray(pkgs.data) ? pkgs.data : []);
  const teamPkgId = pkgList[0]?.package_id;

  if (ctx.memberId) {
    await call('团队', '成员配额', 'GET', `/team/members/${ctx.memberId}/package-quotas`);
  }
  await call('团队', '团队设置', 'GET', '/team/settings');
  await call('团队', '更新团队设置', 'PUT', '/team/settings', {
    body: { name: `ProbeTeam-renamed` },
  });
  await call('积分', '团队积分流水', 'GET', '/team/credit/transactions', {
    query: { record_type: 'all', page: 1, page_size: 20 },
  });

  // 第二账号入队，便于测分配/回收成功路径
  const memberAccount = `${ACCOUNT}_m`;
  await call('登录会话', '成员账号登录', 'POST', '/user/code/login', {
    auth: false,
    body: { account: memberAccount, code: '123456' },
  });
  const accInv = await call('团队', '账号邀请(成员)', 'POST', '/team/invitations/account', {
    body: { account: memberAccount, remark: 'bench-member' },
  });
  const memberInviteToken =
    accInv.data?.invite_code ?? accInv.data?.token ?? accInv.data?.code;
  // 成员侧接邀请
  const memberLogin = await call('登录会话', '成员切会话', 'POST', '/user/code/login', {
    auth: false,
    body: { account: memberAccount, code: '123456' },
  });
  const adminToken = ctx.token;
  if (memberLogin.data?.accessToken && memberInviteToken) {
    ctx.token = memberLogin.data.accessToken;
    await call('团队', '待处理账号邀请', 'GET', '/team/my/pending-invite');
    await call('团队', '接受邀请', 'POST', `/team/invite/${memberInviteToken}/accept`, {
      body: { real_name: '探针成员' },
    });
    ctx.token = adminToken;
  } else {
    ctx.token = adminToken;
  }

  const linkInv = await call('团队', '链接邀请', 'POST', '/team/invitations', {
    body: { remark: 'bench' },
  });
  ctx.inviteToken = linkInv.data?.invite_code ?? linkInv.data?.token ?? linkInv.data?.code;
  ctx.inviteId = linkInv.data?.id ?? linkInv.data?.invitation_id;
  await call('团队', '邀请列表', 'GET', '/team/invitations');
  if (ctx.inviteToken) {
    await call('团队', '邀请详情', 'GET', `/team/invite/${ctx.inviteToken}`);
  }

  // 续费下单（状态探针即可；不等第二次履约以免席位叠加干扰）
  const renew = await call('团队', '团队续费下单', 'POST', '/team/subscribe/order/renew', {
    body: { billing_cycle: 0, seats: 3, payment: 'wechat' },
  });
  const renewId = renew.data?.order_id;
  if (renewId) {
    await call('订单', '续费订单状态', 'GET', `/team/subscribe/order/${renewId}/status`);
  }

  members = await call('团队', '成员列表(含入队)', 'GET', '/team/members', {
    query: { page: 1, page_size: 20 },
  });
  memberList = members.data?.list ?? members.data?.data ?? members.data ?? [];
  const nonAdmin = Array.isArray(memberList) ? memberList.find((m) => m.role !== 1) : null;
  if (nonAdmin && teamPkgId) {
    await call('积分', '分配成员积分', 'POST', `/team/members/${nonAdmin.id}/credit/allocate`, {
      body: { amount: 10, package_id: teamPkgId },
    });
    await call('积分', '回收成员积分', 'POST', `/team/members/${nonAdmin.id}/credit/revoke`, {
      body: { amount: 1, package_id: teamPkgId },
    });
    await call('团队', '更新成员实名', 'PUT', `/team/members/${nonAdmin.id}/real-name`, {
      body: { real_name: '探针成员改名' },
    });
  }

  if (ctx.inviteId) {
    await call('团队', '撤销邀请', 'DELETE', `/team/invitations/${ctx.inviteId}`);
  }
}

async function projects() {
  const list = await call('项目', '项目列表', 'GET', '/canvas', {
    query: { page: 1, size: 20 },
  });
  const created = await call('项目', '创建项目', 'POST', '/canvas', {
    body: { name: `探针画布-${Date.now()}`, description: 'api bench' },
  });
  ctx.canvasId = created.data?.id ?? list.data?.data?.[0]?.id;
  if (ctx.canvasId) {
    await call('项目', '项目详情', 'GET', `/canvas/${ctx.canvasId}`);
    await call('项目', '更新项目', 'PUT', '/canvas', {
      body: { id: ctx.canvasId, name: `探针画布-更新`, description: 'updated' },
    });
    await call('项目', '画布绑定文件夹', 'GET', `/canvas/${ctx.canvasId}/folder`);
    await call('项目', '回收站列表', 'GET', '/canvas/recycle-bin', {
      query: { page: 1, size: 10 },
    });
  }
}

async function foldersAndAssets() {
  await call('文件夹', '文件夹列表', 'GET', '/folders');
  await call('文件夹', '带最新素材的文件夹', 'GET', '/folders/with-latest-assets');
  const folder = await call('文件夹', '创建文件夹', 'POST', '/folders', {
    body: { name: `探针文件夹-${Date.now()}`, parentId: ctx.defaultFolderId ?? '' },
  });
  ctx.folderId = folder.data?.id;
  if (ctx.folderId) {
    await call('文件夹', '更新文件夹', 'PUT', `/folders/${ctx.folderId}`, {
      body: { name: `探针文件夹-更新` },
    });
    await call('文件夹', '递归素材列表', 'GET', `/folders/${ctx.folderId}/assets-recursive`, {
      query: { page: 1, size: 20 },
    });
  }

  await call('素材', '素材概览', 'GET', '/assets/overview');
  await call('素材', '素材列表', 'GET', '/assets', {
    query: { page: 1, size: 20, folderId: ctx.defaultFolderId },
  });
  await call('素材', '团队共享素材', 'GET', '/assets/team-shares', {
    query: { page: 1, size: 20 },
  });

  const collect = await call('素材', 'URL收藏素材', 'POST', '/assets/collect-from-url', {
    body: {
      ossUrl: 'https://cdn.skildart.com/showcase/placeholder-bench.png',
      tag: '其它',
      targetFolderId: ctx.folderId ?? ctx.defaultFolderId,
      fileName: `bench-${Date.now()}.png`,
    },
  });
  ctx.assetId = collect.data?.id;

  const fileName = `bench-upload-${Date.now()}.txt`;
  const fileBytes = Buffer.from('hello probe\n');
  const prep = await call('素材', '上传prepare', 'POST', '/assets/upload/prepare', {
    body: {
      fileName,
      fileSize: fileBytes.length,
      mimeType: 'text/plain',
      folderID: ctx.folderId ?? ctx.defaultFolderId,
    },
  });
  const fileId = prep.data?.fileId;
  const uploadHost = prep.data?.host;
  const key = prep.data?.key;
  if (fileId && uploadHost && key) {
    // proxy 模式：POST host（/api/local-upload）带 COS policy 字段
    const uploadUrl = uploadHost.startsWith('http') ? uploadHost : `http://127.0.0.1:3001${uploadHost}`;
    const form = new FormData();
    form.append('key', key);
    form.append('policy', prep.data.policy ?? '');
    form.append('q-sign-algorithm', prep.data.qSignAlgorithm ?? '');
    form.append('q-ak', prep.data.qAk ?? '');
    form.append('q-key-time', prep.data.qKeyTime ?? '');
    form.append('q-signature', prep.data.qSignature ?? '');
    if (prep.data.xCosSecurityToken) form.append('x-cos-security-token', prep.data.xCosSecurityToken);
    form.append('file', new Blob([fileBytes], { type: 'text/plain' }), fileName);
    const t0 = performance.now();
    let httpStatus = 0;
    let errMsg = null;
    try {
      const res = await fetch(uploadUrl, { method: 'POST', body: form });
      httpStatus = res.status;
      if (!res.ok) errMsg = await res.text();
    } catch (e) {
      errMsg = e instanceof Error ? e.message : String(e);
    }
    results.push({
      domain: '素材',
      name: 'local-upload代传',
      method: 'POST',
      path: uploadHost,
      ms: Math.round((performance.now() - t0) * 10) / 10,
      httpStatus,
      code: errMsg ? httpStatus || -1 : 200,
      ok: !errMsg && httpStatus >= 200 && httpStatus < 300,
      msg: errMsg ? String(errMsg).slice(0, 120) : 'ok',
    });

    await call('素材', '上传complete', 'POST', '/assets/upload/complete', {
      body: {
        fileId,
        folderID: ctx.folderId ?? ctx.defaultFolderId,
        fileName,
        fileSize: fileBytes.length,
        mimeType: 'text/plain',
      },
    });
  }

  if (ctx.assetId) {
    await call('素材', '更新素材元数据', 'PUT', `/assets/${ctx.assetId}`, {
      body: { fileName: `bench-renamed-${Date.now()}.png`, tag: '其它' },
    });
    if (ctx.canvasId) {
      await call('素材', '导入画布', 'POST', `/assets/${ctx.assetId}/import-to-canvas`, {
        body: { canvasId: ctx.canvasId, x: 100, y: 100 },
      });
    }
    await call('素材', '收藏到素材库', 'POST', `/assets/${ctx.assetId}/collect-to-library`, {
      body: { targetFolderId: ctx.defaultFolderId },
    });
    await call('素材', '分享到团队', 'POST', '/assets/team-shares', {
      body: { assetIds: [ctx.assetId] },
    });
    await call('素材', '取消团队分享', 'POST', '/assets/team-shares/batch-cancel', {
      body: { assetIds: [ctx.assetId] },
    });
    if (ctx.folderId && ctx.defaultFolderId) {
      await call('素材', '批量移动', 'POST', '/assets/batch-move', {
        body: { assetIds: [ctx.assetId], folderId: ctx.defaultFolderId },
      });
    }
  }
}

async function cleanup() {
  if (ctx.assetId) {
    await call('素材', '批量删除素材', 'POST', '/assets/batch-delete', {
      body: { assetIds: [ctx.assetId] },
    });
  }
  if (ctx.folderId) {
    await call('文件夹', '批量删除文件夹', 'POST', '/folders/batch-delete', {
      body: { folderIds: [ctx.folderId] },
    });
  }
  if (ctx.canvasId) {
    await call('项目', '软删项目', 'DELETE', `/canvas/${ctx.canvasId}`);
    await call('项目', '彻底删除项目', 'DELETE', '/canvas/permanently', {
      body: { ids: [ctx.canvasId] },
    });
  }

  // 登录会话：另开 token 测 logout，避免废掉后续；最后才注销主会话
  const side = await call('登录会话', '侧路登录(测登出)', 'POST', '/user/code/login', {
    auth: false,
    body: { account: ACCOUNT, code: '123456' },
  });
  const sideToken = side.data?.accessToken;
  if (sideToken) {
    const prev = ctx.token;
    ctx.token = sideToken;
    await call('登录会话', '登出', 'POST', '/auth/logout');
    ctx.token = prev;
  }
  if (ctx.token) {
    await call('登录会话', '主会话登出', 'POST', '/auth/logout');
  }
}

function summarize() {
  const byDomain = {};
  for (const r of results) {
    if (!byDomain[r.domain]) {
      byDomain[r.domain] = { count: 0, ok: 0, fail: 0, totalMs: 0, maxMs: 0, minMs: Infinity };
    }
    const d = byDomain[r.domain];
    d.count += 1;
    if (r.ok) d.ok += 1;
    else d.fail += 1;
    d.totalMs += r.ms;
    d.maxMs = Math.max(d.maxMs, r.ms);
    d.minMs = Math.min(d.minMs, r.ms);
  }
  for (const d of Object.values(byDomain)) {
    d.avgMs = Math.round((d.totalMs / d.count) * 10) / 10;
    if (d.minMs === Infinity) d.minMs = 0;
    d.totalMs = Math.round(d.totalMs * 10) / 10;
  }
  const sorted = [...results].sort((a, b) => b.ms - a.ms);
  return {
    base: BASE,
    account: ACCOUNT,
    userId: ctx.userId,
    startedAt: new Date().toISOString(),
    totalCalls: results.length,
    okCount: results.filter((r) => r.ok).length,
    failCount: results.filter((r) => !r.ok).length,
    totalMs: Math.round(results.reduce((s, r) => s + r.ms, 0) * 10) / 10,
    byDomain,
    slowest: sorted.slice(0, 15),
    results,
  };
}

async function main() {
  await bootstrapAuth();
  await loadUser();
  await creditsAndOrders();
  await ensureTeam();
  await projects();
  await foldersAndAssets();
  await cleanup();
  const report = summarize();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(JSON.stringify({ fatal: String(e), results }, null, 2));
  process.exit(1);
});
