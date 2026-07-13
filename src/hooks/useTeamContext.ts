/**
 * [INPUT]: 依赖 useUserStore、@/types
 * [OUTPUT]: 对外提供 useTeamContext（inTeam/isAdmin/isMember/teamRole/teamStatus）
 * [POS]: 团队上下文 hook，统一判定逻辑（SOURCE: $a/LP/dC/DO/RO）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useMemo } from 'react';
import { useUserStore } from '@/store/userStore';

export function useTeamContext() {
  const user = useUserStore((s) => s.user);

  return useMemo(() => {
    const inTeam = !!user?.teamId;
    const teamRole = user?.teamRole;
    const teamStatusView = user?.teamStatusView ?? null;
    const isAdmin = inTeam && teamRole === 1;
    const isMember = inTeam && teamRole === 2;
    const isTeamActive = teamStatusView === 'active';
    const isTeamExpired = teamStatusView === 'expired';
    const isTeamDisabled = teamStatusView === 'disabled';
    const isTeamOperational = !teamStatusView || teamStatusView === 'active';

    return {
      inTeam,
      teamRole,
      teamStatusView,
      isAdmin,
      isMember,
      isTeamActive,
      isTeamExpired,
      isTeamDisabled,
      isTeamOperational,
      teamId: user?.teamId ?? null,
    };
  }, [user?.teamId, user?.teamRole, user?.teamStatusView]);
}
