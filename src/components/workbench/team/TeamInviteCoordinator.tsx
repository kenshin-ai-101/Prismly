/**
 * [INPUT]: 依赖 react-router、teamApi、TeamInviteAcceptModal、teamInvite utils、useUserStore
 * [OUTPUT]: 对外提供 TeamInviteCoordinator（URL ?team= 捕获 + 接受邀请弹窗 orchestrator）
 * [POS]: Workbench/Canvas 全局层，对齐原站 lme + hme + session pending token 流程
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { App } from 'antd';
import { TeamInviteAcceptModal } from '@/components/workbench/team/TeamInviteAcceptModal';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';
import {
  dispatchTeamInviteFromUrl,
  resolveInviterLabel,
  stashPendingTeamInvite,
  takePendingTeamInvite,
  TEAM_INVITE_FROM_URL_EVENT,
} from '@/utils/teamInvite';

interface PendingInviteState {
  token: string;
  inviterLabel: string;
  teamName: string;
}

/** 捕获 ?team= 并写入 session（SOURCE: lme） */
export function TeamInviteUrlCapture() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const token = searchParams.get('team')?.trim();
    if (!token) return;

    const next = new URLSearchParams(searchParams);
    next.delete('team');
    const qs = next.toString();
    navigate(
      { pathname: location.pathname, search: qs ? `?${qs}` : '', hash: location.hash },
      { replace: true },
    );

    stashPendingTeamInvite(token);
    queueMicrotask(() => dispatchTeamInviteFromUrl(token));
  }, [searchParams, navigate, location.pathname, location.hash]);

  return null;
}

export function TeamInviteCoordinator() {
  const { message } = App.useApp();
  const refreshUser = useUserStore((s) => s.refreshUser);
  const user = useUserStore((s) => s.user);
  const [pending, setPending] = useState<PendingInviteState | null>(null);

  const loadInvite = useCallback(
    async (token: string) => {
      const trimmed = token.trim();
      if (!trimmed) return;

      message.loading({ key: 'team-invite-loading', content: '团队邀请加载中...', duration: 0 });
      try {
        const detail = await teamApi.getInviteDetail(trimmed);
        message.destroy('team-invite-loading');
        setPending({
          token: trimmed,
          inviterLabel: resolveInviterLabel(detail),
          teamName: (detail.team_name || '').trim() || '团队',
        });
      } catch (e) {
        message.destroy('team-invite-loading');
        const err = e as { message?: string };
        message.error(err.message || '邀请无效或已过期');
      }
    },
    [message],
  );

  const consumePendingFromSession = useCallback(() => {
    const token = takePendingTeamInvite();
    if (token) loadInvite(token);
  }, [loadInvite]);

  const checkAccountPendingInvite = useCallback(async () => {
    if (user?.teamId) return;
    try {
      const detail = await teamApi.getPendingAccountInvite();
      if (!detail?.invite_code) return;
      setPending({
        token: detail.invite_code,
        inviterLabel: resolveInviterLabel(detail),
        teamName: (detail.team_name || '').trim() || '团队',
      });
    } catch {
      // 静默忽略
    }
  }, [user?.teamId]);

  useEffect(() => {
    consumePendingFromSession();
  }, [consumePendingFromSession]);

  useEffect(() => {
    const onFromUrl = (event: Event) => {
      const token = (event as CustomEvent<string>).detail;
      if (token) loadInvite(token);
    };
    window.addEventListener(TEAM_INVITE_FROM_URL_EVENT, onFromUrl);
    return () => window.removeEventListener(TEAM_INVITE_FROM_URL_EVENT, onFromUrl);
  }, [loadInvite]);

  useEffect(() => {
    if (!user || user.teamId) return;
    void checkAccountPendingInvite();
  }, [user, checkAccountPendingInvite]);

  const handleAccepted = async () => {
    setPending(null);
    await refreshUser();
  };

  return (
    <>
      <TeamInviteAcceptModal
        open={!!pending}
        token={pending?.token ?? ''}
        inviterLabel={pending?.inviterLabel ?? ''}
        teamName={pending?.teamName ?? ''}
        onCancel={() => setPending(null)}
        onAccepted={handleAccepted}
      />
    </>
  );
}
