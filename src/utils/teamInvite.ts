/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供团队邀请 URL/session 常量与读写 helper（SOURCE: bundle Lh/Tc/lme）
 * [POS]: 邀请链接 ?team= 落地与登录后恢复 pending token 的薄工具层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const PENDING_TEAM_INVITE_KEY = 'skild_pending_team_invite_token';
export const TEAM_INVITE_FROM_URL_EVENT = 'skild:team-invite-from-url';

export function stashPendingTeamInvite(token: string) {
  sessionStorage.setItem(PENDING_TEAM_INVITE_KEY, token.trim());
}

export function takePendingTeamInvite(): string | null {
  const token = sessionStorage.getItem(PENDING_TEAM_INVITE_KEY)?.trim();
  if (!token) return null;
  sessionStorage.removeItem(PENDING_TEAM_INVITE_KEY);
  return token;
}

export function hasPendingTeamInvite() {
  return !!sessionStorage.getItem(PENDING_TEAM_INVITE_KEY)?.trim();
}

export function dispatchTeamInviteFromUrl(token: string) {
  window.dispatchEvent(new CustomEvent(TEAM_INVITE_FROM_URL_EVENT, { detail: token }));
}

export function buildTeamInviteLink(inviteCode: string) {
  return `${window.location.origin}?team=${encodeURIComponent(inviteCode)}`;
}

export function buildInviteRemark(teamName: string) {
  const name = teamName.trim() || '团队';
  return `${name}邀请您加入团队~`;
}

export function resolveInviterLabel(detail: {
  inviter_nickname?: string;
  admin_nickname?: string;
  inviterNickname?: string;
  adminNickname?: string;
  admin_email?: string;
}) {
  const label =
    [detail.inviter_nickname, detail.admin_nickname, detail.inviterNickname, detail.adminNickname].find(
      (v) => typeof v === 'string' && v.trim(),
    )?.trim() ?? '';
  return label || detail.admin_email || '邀请者';
}
