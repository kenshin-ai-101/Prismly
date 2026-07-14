/**
 * [INPUT]: 依赖 express、multer、envelope、auth、teams、users
 * [OUTPUT]: 对外提供 teamRouter（/team/* 团队管理、配额、流水、邀请、订阅 API）
 * [POS]: server 团队域路由，对齐原站 st 对象契约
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
import { getUserById } from '../lib/userStore.js';
import {
  ensureTeamSeed,
  resolveTeamContext,
  getTeamOverview,
  getMyTeam,
  listTeamMembers,
  listTeamPackages,
  getMemberPackageQuotas,
  allocateMemberCredit,
  revokeMemberCredit,
  updateMemberRealName,
  removeTeamMember,
  leaveTeam,
  dissolveTeam,
  updateTeamSettings,
  listTeamConsumption,
  listTeamTransactions,
  deductCredits,
  sendLinkInvitation,
  sendAccountInvitation,
  listTeamInvitations,
  revokeTeamInvitation,
  getInviteDetail,
  acceptTeamInvite,
  findPendingAccountInviteForUser,
  transferTeamAdmin,
  listPackageMembers,
  listMemberCreditOperations,
  listMyTeamTransactions,
  listTeamPurchases,
  listTeamSubscribePackages,
  updateTeamAvatar,
} from '../lib/teams.js';
import {
  getTeamPricing,
  placeTeamOrder,
  renewTeamOrder,
  getTeamOrderStatus,
} from '../lib/teamSubscribe.js';
import { getUserCreditPref, setUserCreditPref, toUserInfo } from '../lib/users.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../../uploads');
const upload = multer({ dest: UPLOADS_DIR });

export const teamRouter = Router();

function requireTeam(req, res) {
  const ctx = resolveTeamContext(req.user);
  if (!ctx.inTeam) {
    res.json(fail('未加入团队', 403));
    return null;
  }
  return ctx;
}

function requireAdmin(ctx, res) {
  if (ctx.role !== 1) {
    res.json(fail('需要团队管理员权限', 403));
    return false;
  }
  return true;
}

teamRouter.get(
  '/team/overview',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    res.json(ok(getTeamOverview(ctx.teamId, req.user.id)));
  }),
);

teamRouter.get(
  '/team/my',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    res.json(ok(getMyTeam(ctx.teamId, req.user.id)));
  }),
);

teamRouter.get(
  '/team/members',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    const page = Math.max(1, Number(req.query.page) || 1);
    const page_size = Math.min(50, Math.max(1, Number(req.query.page_size) || 20));
    const search = String(req.query.search ?? req.query.keyword ?? '');
    res.json(ok(listTeamMembers(ctx.teamId, { page, page_size, search })));
  }),
);

teamRouter.get(
  '/team/packages',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    res.json(ok(listTeamPackages(ctx.teamId)));
  }),
);

teamRouter.get(
  '/team/members/:id/package-quotas',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    res.json(ok(getMemberPackageQuotas(ctx.teamId, req.params.id)));
  }),
);

teamRouter.post(
  '/team/members/:id/credit/allocate',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const result = allocateMemberCredit(ctx.teamId, req.params.id, req.body ?? {}, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/members/:id/credit/revoke',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const result = revokeMemberCredit(ctx.teamId, req.params.id, req.body ?? {}, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.put(
  '/team/members/:id/real-name',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const member = updateMemberRealName(ctx.teamId, req.params.id, req.body?.real_name ?? '');
      res.json(ok(member));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.delete(
  '/team/members/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const result = removeTeamMember(ctx.teamId, req.params.id, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.put(
  '/team/settings',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const team = updateTeamSettings(ctx.teamId, req.body ?? {});
      res.json(ok(team));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/dissolve',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const result = dissolveTeam(ctx.teamId, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/leave',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    try {
      const result = leaveTeam(ctx.teamId, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

/** 对齐 bundle leaveTeam → POST /team/my/leave */
teamRouter.post(
  '/team/my/leave',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    try {
      const result = leaveTeam(ctx.teamId, req.user.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/transfer',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      res.json(ok(transferTeamAdmin(ctx.teamId, req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/avatar',
  authRequired,
  upload.single('avatar'),
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    if (!req.file) return res.json(fail('请上传头像文件', 400));
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const teamDir = path.join(UPLOADS_DIR, `team-${ctx.teamId}`);
    if (!fs.existsSync(teamDir)) fs.mkdirSync(teamDir, { recursive: true });
    const ext = path.extname(req.file.originalname) || '.png';
    const name = `avatar-${uuidv4().slice(0, 8)}${ext}`;
    const target = path.join(teamDir, name);
    fs.renameSync(req.file.path, target);
    const port = process.env.PORT ?? 3001;
    const url = `http://127.0.0.1:${port}/uploads/team-${ctx.teamId}/${name}`;
    const team = updateTeamAvatar(ctx.teamId, url);
    res.json(ok(team));
  }),
);

teamRouter.get(
  '/team/packages/:id/members',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    try {
      res.json(ok(listPackageMembers(ctx.teamId, req.params.id)));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/members/:id/credit/operations',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      res.json(
        ok(
          listMemberCreditOperations(ctx.teamId, req.params.id, {
            type: req.query.type,
            page: req.query.page,
            page_size: req.query.page_size,
          }),
        ),
      );
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/my/transactions',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx) return;
    try {
      res.json(ok(listMyTeamTransactions(ctx.teamId, req.user.id, req.query ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/purchases',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    res.json(
      ok(
        listTeamPurchases(ctx.teamId, {
          page: req.query.page,
          page_size: req.query.page_size ?? req.query.size,
        }),
      ),
    );
  }),
);

teamRouter.get(
  '/team/subscribe/packages',
  authRequired,
  asyncHandler(async (_req, res) => {
    res.json(ok(listTeamSubscribePackages()));
  }),
);

teamRouter.get(
  '/team/my/credit-status',
  authRequired,
  asyncHandler(async (req, res) => {
    ensureTeamSeed();
    const ctx = resolveTeamContext(req.user);
    res.json(
      ok({
        in_team: ctx.inTeam,
        credit_preference: getUserCreditPref(req.user.id),
      }),
    );
  }),
);

teamRouter.put(
  '/team/my/preference',
  authRequired,
  asyncHandler(async (req, res) => {
    const pref = Number(req.body?.credit_preference ?? req.body?.preference);
    if (pref !== 1 && pref !== 2) return res.json(fail('无效的积分偏好', 400));
    setUserCreditPref(req.user.id, pref);
    res.json(ok({ credit_preference: pref }));
  }),
);

teamRouter.get(
  '/team/credit/consumption',
  authRequired,
  asyncHandler(async (req, res) => {
    ensureTeamSeed();
    const ctx = resolveTeamContext(req.user);
    const search = String(req.query.search ?? '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const page_size = Math.min(50, Math.max(1, Number(req.query.page_size) || 20));

    if (ctx.inTeam) {
      const data = listTeamConsumption(ctx.teamId, { search, page, page_size });
      return res.json(ok({ data: data.list, total: data.total, page: data.page, page_size: data.page_size }));
    }

    const { loadFixture } = await import('../lib/seeds.js');
    let records = loadFixture('credit-consumption.json').records ?? [];
    if (search) {
      const q = search.toLowerCase();
      records = records.filter(
        (r) =>
          r.member_name?.toLowerCase().includes(q) ||
          r.member_account?.toLowerCase().includes(q) ||
          r.consume_type?.toLowerCase().includes(q),
      );
    }
    res.json(ok({ data: records, total: records.length }));
  }),
);

teamRouter.get(
  '/team/credit/transactions',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    const record_type = String(req.query.record_type ?? 'all');
    const page = Math.max(1, Number(req.query.page) || 1);
    const page_size = Math.min(50, Math.max(1, Number(req.query.page_size) || 20));
    res.json(ok(listTeamTransactions(ctx.teamId, { record_type, page, page_size })));
  }),
);

/** 演示用：手动触发扣费并刷新用户信息 */
teamRouter.post(
  '/team/credit/deduct',
  authRequired,
  asyncHandler(async (req, res) => {
    const amount = Number(req.body?.amount ?? 1);
    const consumeType = String(req.body?.consume_type ?? '图片生成');
    try {
      const result = deductCredits(req.user, amount, consumeType);
      res.json(ok({ ...result, user: toUserInfo(getUserById(req.user.id) ?? req.user) }));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400, { scope: e.scope, suggestTeam: e.suggestTeam }));
    }
  }),
);

// ── 团队邀请 ─────────────────────────────────────────────

teamRouter.post(
  '/team/invitations',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const data = sendLinkInvitation(ctx.teamId, req.user.id, req.body?.remark ?? '');
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/invitations/account',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const data = sendAccountInvitation(
        ctx.teamId,
        req.user.id,
        req.body?.account ?? '',
        req.body?.remark ?? '',
      );
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/invitations',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    res.json(ok(listTeamInvitations(ctx.teamId)));
  }),
);

teamRouter.delete(
  '/team/invitations/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const ctx = requireTeam(req, res);
    if (!ctx || !requireAdmin(ctx, res)) return;
    try {
      const result = revokeTeamInvitation(ctx.teamId, req.params.id);
      res.json(ok(result));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/invite/:token',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const detail = getInviteDetail(req.params.token);
      res.json(ok(detail));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/invite/:token/accept',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const result = acceptTeamInvite(req.params.token, req.user.id, req.body?.real_name ?? '');
      res.json(ok({ ...result, user: toUserInfo(getUserById(req.user.id) ?? req.user) }));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/my/pending-invite',
  authRequired,
  asyncHandler(async (req, res) => {
    ensureTeamSeed();
    const ctx = resolveTeamContext(req.user);
    if (ctx.inTeam) return res.json(ok(null));
    const pending = findPendingAccountInviteForUser(req.user.id);
    res.json(ok(pending));
  }),
);

// ── 团队版开通/续费（SOURCE: Jg） ────────────────────────

teamRouter.get(
  '/team/pricing',
  authRequired,
  asyncHandler(async (_req, res) => {
    res.json(ok(getTeamPricing()));
  }),
);

teamRouter.post(
  '/team/subscribe/order/place',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = placeTeamOrder(req.user, req.body ?? {});
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.post(
  '/team/subscribe/order/renew',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = renewTeamOrder(req.user, req.body ?? {});
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

teamRouter.get(
  '/team/subscribe/order/:id/status',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      const data = getTeamOrderStatus(req.params.id, req.user.id);
      res.json(ok(data));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);
