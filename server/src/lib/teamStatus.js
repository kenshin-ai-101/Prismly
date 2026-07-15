/**
 * [INPUT]: 依赖 db
 * [OUTPUT]: 对外提供团队订阅状态同步、active 断言、subscribe 视图（SOURCE: DO/RO/dC）
 * [POS]: 团队域横切：过期/禁用判定与 subscribe 元数据；getTeamStatusViewForUser 走 getDb+局部脏检（禁整库 stringify）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getDb, saveDb } from './db.js';

export const TEAM_STATUS_ERR = {
  SUB_EXPIRED: 30033,
};

/** 同步 team_status_view 与 subscribe.expire_at（package 到期 → expired） */
export function syncTeamSubscriptionStatus(teamId, db = getDb()) {
  const team = db.teams?.[teamId];
  if (!team) return null;

  const frozen = team.team_status_view === 'dissolved' || team.team_status_view === 'disabled';
  const packages = db.teamPackages?.[teamId] ?? [];
  const now = Date.now();

  const activePackages = packages.filter(
    (pkg) => new Date(pkg.effective_end_at ?? 0).getTime() > now,
  );

  if (!frozen) {
    if (packages.length > 0 && activePackages.length === 0) {
      team.team_status_view = 'expired';
    } else if (activePackages.length > 0) {
      team.team_status_view = 'active';
    }
  }

  if (!team.subscribe) {
    team.subscribe = { billing_cycle: 0, seats: team.seats ?? 0, expire_at: null };
  }

  if (activePackages.length > 0) {
    const latest = activePackages.reduce(
      (max, pkg) => Math.max(max, new Date(pkg.effective_end_at).getTime()),
      0,
    );
    team.subscribe.expire_at = new Date(latest).toISOString();
  } else if (packages[0]?.effective_end_at) {
    team.subscribe.expire_at = packages[0].effective_end_at;
  }

  team.subscribe.seats = team.seats ?? team.subscribe.seats ?? 0;
  return team;
}

export function buildTeamSubscribeView(team, packages) {
  const now = Date.now();
  const activeEnds = (packages ?? [])
    .filter((pkg) => new Date(pkg.effective_end_at ?? 0).getTime() > now)
    .map((pkg) => new Date(pkg.effective_end_at).getTime());

  const expireAt =
    activeEnds.length > 0
      ? new Date(Math.max(...activeEnds)).toISOString()
      : packages?.[0]?.effective_end_at ?? team?.subscribe?.expire_at ?? null;

  return {
    billing_cycle: team?.subscribe?.billing_cycle ?? 0,
    seats: team?.seats ?? team?.subscribe?.seats ?? 0,
    expire_at: expireAt,
  };
}

export function assertTeamActive(teamId, db = getDb()) {
  syncTeamSubscriptionStatus(teamId, db);
  const team = db.teams?.[teamId];
  if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });

  if (team.team_status_view === 'expired') {
    throw Object.assign(new Error('团队订阅已过期，请续费'), { code: TEAM_STATUS_ERR.SUB_EXPIRED });
  }
  if (team.team_status_view === 'disabled') {
    throw Object.assign(new Error('团队已禁用'), { code: 403 });
  }
  if (team.team_status_view === 'dissolved') {
    throw Object.assign(new Error('团队已解散'), { code: 404 });
  }
  return team;
}

/**
 * /user/info 热路径：禁止整库 mutateDb+JSON.stringify。
 * 仅对单团队对象做脏判定后落盘。
 */
export function getTeamStatusViewForUser(user) {
  if (!user?.teamId) return null;
  const db = getDb();
  const team = db.teams?.[user.teamId];
  if (!team) return null;
  const before = JSON.stringify(team);
  syncTeamSubscriptionStatus(user.teamId, db);
  if (JSON.stringify(team) !== before) saveDb(db);
  return team.team_status_view ?? null;
}

export function isTeamOperational(team) {
  return team?.team_status_view === 'active';
}

/** 仅统计未过期的 quota package（过期团队返回空数组） */
export function filterActiveTeamPackages(packages, now = Date.now()) {
  return (packages ?? []).filter((pkg) => new Date(pkg.effective_end_at ?? 0).getTime() > now);
}
