/**
 * [INPUT]: 依赖 db、userStore、users、uuid
 * [OUTPUT]: 对外提供团队种子、成员/配额/流水/邀请/转让/购买记录等业务逻辑（SOURCE: st API）
 * [POS]: server 团队域核心，支撑 /team/* 路由与创作积分扣减；依赖 teamStatus 做过期门禁
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, findUserByAccount, mutateUsers } from './userStore.js';
import { getUserCreditPref } from './users.js';
import { loadFixture } from './seeds.js';
import {
  assertTeamActive,
  buildTeamSubscribeView,
  filterActiveTeamPackages,
  syncTeamSubscriptionStatus,
  TEAM_STATUS_ERR,
} from './teamStatus.js';

export { TEAM_STATUS_ERR, syncTeamSubscriptionStatus, assertTeamActive };

const DEMO_TEAM_ID = 'team-demo';
const DEMO_ADMIN_ID = 'user-871f0b82';
const DEMO_MEMBER_ID = 'user-a87949ec';

const TX_TYPE = {
  ALLOCATE: 11,
  REVOKE: 12,
  CONSUME: 20,
};

const INVITE_ERR = {
  DUPLICATE: 30011,
  ALREADY_MEMBER: 30012,
  MEMBER_LIMIT: 30013,
  EXPIRED: 30014,
  REVOKED: 30015,
  USED: 30016,
  NOT_FOUND: 30017,
};

const INVITE_TTL_DAYS = 7;

function emptyTeamDb() {
  return {
    teams: {},
    teamMembers: {},
    teamPackages: {},
    memberQuotas: {},
    teamTransactions: [],
    teamConsumption: [],
    teamInvitations: [],
    teamOrders: [],
  };
}

function ensureTeamCollections(db) {
  const base = emptyTeamDb();
  for (const key of Object.keys(base)) {
    if (db[key] === undefined) db[key] = base[key];
  }
  return db;
}

/** 首次访问时播种演示团队（管理员 demo + 成员 demo@skildart.cn） */
export function ensureTeamSeed() {
  return mutateDb((db) => {
    ensureTeamCollections(db);
    if (db.teams[DEMO_TEAM_ID]) return db.teams[DEMO_TEAM_ID];

    const now = new Date().toISOString();
    const expire = new Date();
    expire.setMonth(expire.getMonth() + 1);

    db.teams[DEMO_TEAM_ID] = {
      id: DEMO_TEAM_ID,
      name: 'MartSkill 演示团队',
      avatar: '',
      adminUserId: DEMO_ADMIN_ID,
      max_members: 10,
      seats: 5,
      team_status_view: 'active',
      createdAt: now,
      subscribe: {
        billing_cycle: 0,
        seats: 5,
        expire_at: expire.toISOString(),
      },
    };

    db.teamPackages[DEMO_TEAM_ID] = [
      {
        package_id: 'pkg-team-001',
        credit_scope: 'team',
        credit_scope_name: '团队订阅',
        package_name: '团队版月度积分包',
        total_quota: 5000,
        team_available_quota: 4950,
        member_allocated_quota: 50,
        effective_end_at: expire.toISOString(),
        purchased_at: now,
      },
    ];

    db.teamMembers[DEMO_TEAM_ID] = [
      {
        id: 'tm-admin',
        user_id: DEMO_ADMIN_ID,
        role: 1,
        real_name: '团队管理员',
        remaining_credit: 0,
        quota_detail_count: 0,
        joinedAt: now,
      },
      {
        id: 'tm-member',
        user_id: DEMO_MEMBER_ID,
        role: 2,
        real_name: '设计师小王',
        remaining_credit: 50,
        quota_detail_count: 1,
        joinedAt: now,
      },
    ];

    db.memberQuotas['tm-member'] = {
      'pkg-team-001': { member_available_quota: 50 },
    };

    db.teamTransactions.push({
      id: 'tx-seed-001',
      team_id: DEMO_TEAM_ID,
      record_type: TX_TYPE.ALLOCATE,
      record_type_name: '团队分配',
      member_id: 'tm-member',
      member_name: '设计师小王',
      package_id: 'pkg-team-001',
      package_name: '团队版月度积分包',
      amount: 50,
      operator_name: '团队管理员',
      created_at: now,
    });

    db.teamConsumption.push(
      {
        id: 'cons-team-001',
        team_id: DEMO_TEAM_ID,
        member_id: 'tm-member',
        member_name: '设计师小王',
        member_account: 'demo@skildart.cn',
        created_at: '2026-07-11T14:32:00+08:00',
        member_role: '成员',
        consume_type: '图片生成',
        credit_scope: '团队',
        package_name: '团队版月度积分包',
        amount: 2,
      },
      {
        id: 'cons-team-002',
        team_id: DEMO_TEAM_ID,
        member_id: 'tm-admin',
        member_name: '团队管理员',
        member_account: 'demo',
        created_at: '2026-07-10T10:15:00+08:00',
        member_role: '管理员',
        consume_type: '图片生成',
        credit_scope: '个人',
        package_name: '新手赠送积分',
        amount: 2,
      },
    );

    mutateUsers((store) => {
      const admin = store.users[DEMO_ADMIN_ID];
      const member = store.users[DEMO_MEMBER_ID];
      if (admin) {
        admin.teamId = DEMO_TEAM_ID;
        admin.teamRole = 1;
        admin.teamScore = 0;
      }
      if (member) {
        member.teamId = DEMO_TEAM_ID;
        member.teamRole = 2;
        member.teamScore = 50;
      }
      for (const [id, user] of Object.entries(store.users)) {
        if (id !== DEMO_ADMIN_ID && id !== DEMO_MEMBER_ID && user.teamId === DEMO_TEAM_ID) {
          user.teamId = null;
          user.teamRole = undefined;
          user.teamScore = 0;
        }
      }
    });

    return db.teams[DEMO_TEAM_ID];
  });
}

export function resolveTeamContext(user) {
  ensureTeamSeed();
  if (!user?.teamId) return { inTeam: false, role: undefined, teamId: null };
  const db = getDb();
  const members = db.teamMembers[user.teamId] ?? [];
  const member = members.find((m) => m.user_id === user.id);
  const role = member?.role ?? user.teamRole;
  return {
    inTeam: true,
    role: role === 1 || role === 2 ? role : undefined,
    teamId: user.teamId,
    member,
  };
}

export function getTeamRole(userId, teamId) {
  const db = getDb();
  const member = (db.teamMembers[teamId] ?? []).find((m) => m.user_id === userId);
  return member?.role;
}

function findMember(teamId, memberId) {
  const db = getDb();
  return (db.teamMembers[teamId] ?? []).find((m) => m.id === memberId) ?? null;
}

function syncMemberCreditToUser(member) {
  const user = getUserById(member.user_id);
  if (!user) return;
  mutateUsers((store) => {
    const u = store.users[member.user_id];
    if (u) u.teamScore = member.remaining_credit ?? 0;
  });
}

function enrichMember(member) {
  const user = getUserById(member.user_id);
  return {
    ...member,
    nickname: user?.nickname ?? '—',
    avatar: user?.avatar ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
    username: user?.username ?? '',
  };
}

export function getTeamOverview(teamId, adminUserId) {
  ensureTeamSeed();
  const db = getDb();
  syncTeamSubscriptionStatus(teamId, db);
  const team = db.teams[teamId];
  if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });

  const members = db.teamMembers[teamId] ?? [];
  const allPackages = db.teamPackages[teamId] ?? [];
  const packages = filterActiveTeamPackages(allPackages);
  const admin = getUserById(adminUserId);

  const balance = packages.reduce((s, p) => s + (p.total_quota ?? 0), 0);
  const available = packages.reduce((s, p) => s + (p.team_available_quota ?? 0), 0);
  const allocated = packages.reduce((s, p) => s + (p.member_allocated_quota ?? 0), 0);

  return {
    team: {
      name: team.name,
      avatar: team.avatar,
      max_members: team.max_members,
      seats: team.seats,
      team_status_view: team.team_status_view,
    },
    subscribe: buildTeamSubscribeView(team, allPackages),
    admin_profile: {
      avatar: admin?.avatar ?? '',
      nickname: admin?.nickname ?? '',
      username: admin?.username ?? '',
    },
    admin_self_preference: getUserCreditPref(adminUserId),
    credit_summary: {
      balance,
      available_quota: available,
      member_allocated_quota: allocated,
      packages,
    },
    member_summary: { total_members: members.length },
  };
}

export function getMyTeam(teamId, userId) {
  ensureTeamSeed();
  const db = getDb();
  syncTeamSubscriptionStatus(teamId, db);
  const team = db.teams[teamId];
  if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });

  const members = db.teamMembers[teamId] ?? [];
  const me = members.find((m) => m.user_id === userId);
  const adminMember = members.find((m) => m.role === 1);
  const adminUser = adminMember ? getUserById(adminMember.user_id) : null;
  const packages = db.teamPackages[teamId] ?? [];

  const myPackages = me
    ? packages
        .map((pkg) => {
          const quota = db.memberQuotas[me.id]?.[pkg.package_id];
          if (!quota?.member_available_quota) return null;
          return {
            ...pkg,
            member_available_quota: quota.member_available_quota,
          };
        })
        .filter(Boolean)
    : [];

  return {
    team: {
      name: team.name,
      avatar: team.avatar,
      team_status_view: team.team_status_view,
      max_members: team.max_members,
      seats: team.seats,
    },
    admin_profile: {
      avatar: adminUser?.avatar ?? '',
      nickname: adminUser?.nickname ?? '',
      username: adminUser?.username ?? '',
    },
    my_role: me?.role ?? 2,
    credit_preference: getUserCreditPref(userId),
    my_packages: myPackages,
    remaining_credit: me?.remaining_credit ?? 0,
    subscribe: buildTeamSubscribeView(team, packages),
  };
}

export function listTeamMembers(teamId, { page = 1, page_size = 20, search = '' } = {}) {
  ensureTeamSeed();
  const db = getDb();
  let members = (db.teamMembers[teamId] ?? []).map(enrichMember);
  const q = search.trim().toLowerCase();
  if (q) {
    members = members.filter(
      (m) =>
        m.nickname?.toLowerCase().includes(q) ||
        m.real_name?.toLowerCase().includes(q) ||
        m.username?.toLowerCase().includes(q) ||
        m.phone?.includes(q) ||
        m.email?.toLowerCase().includes(q),
    );
  }
  const total = members.length;
  const start = (page - 1) * page_size;
  return {
    members: members.slice(start, start + page_size),
    total,
    team_balance: (db.teamPackages[teamId] ?? []).reduce((s, p) => s + p.total_quota, 0),
    available_quota: (db.teamPackages[teamId] ?? []).reduce((s, p) => s + p.team_available_quota, 0),
  };
}

export function listTeamPackages(teamId) {
  ensureTeamSeed();
  const db = getDb();
  return { packages: db.teamPackages[teamId] ?? [], total: (db.teamPackages[teamId] ?? []).length };
}

export function getMemberPackageQuotas(teamId, memberId) {
  ensureTeamSeed();
  const db = getDb();
  const member = findMember(teamId, memberId);
  if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });

  const packages = (db.teamPackages[teamId] ?? []).map((pkg) => ({
    package_id: pkg.package_id,
    package_name: pkg.package_name,
    credit_scope: pkg.credit_scope,
    credit_scope_name: pkg.credit_scope_name,
    team_available_quota: pkg.team_available_quota,
    member_available_quota: db.memberQuotas[memberId]?.[pkg.package_id]?.member_available_quota ?? 0,
  }));

  return { member_id: memberId, packages };
}

export function allocateMemberCredit(teamId, memberId, { amount, package_id }, operatorId) {
  const amt = Math.floor(Number(amount));
  if (!amt || amt <= 0) throw Object.assign(new Error('分配数量无效'), { code: 400 });

  return mutateDb((db) => {
    assertTeamActive(teamId, db);
    const member = findMember(teamId, memberId);
    if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });
    if (member.role === 1) throw Object.assign(new Error('无法向管理员分配配额'), { code: 400 });

    const pkg = (db.teamPackages[teamId] ?? []).find((p) => p.package_id === package_id);
    if (!pkg) throw Object.assign(new Error('配额包不存在'), { code: 404 });
    if (pkg.team_available_quota < amt) {
      throw Object.assign(new Error('团队可分配额度不足'), { code: 30020 });
    }

    pkg.team_available_quota -= amt;
    pkg.member_allocated_quota = (pkg.member_allocated_quota ?? 0) + amt;
    member.remaining_credit = (member.remaining_credit ?? 0) + amt;
    member.quota_detail_count = Object.keys(db.memberQuotas[memberId] ?? {}).filter(
      (k) => (db.memberQuotas[memberId][k]?.member_available_quota ?? 0) > 0,
    ).length + (db.memberQuotas[memberId]?.[package_id] ? 0 : 1);

    if (!db.memberQuotas[memberId]) db.memberQuotas[memberId] = {};
    if (!db.memberQuotas[memberId][package_id]) {
      db.memberQuotas[memberId][package_id] = { member_available_quota: 0 };
    }
    db.memberQuotas[memberId][package_id].member_available_quota += amt;

    const operator = getUserById(operatorId);
    db.teamTransactions.unshift({
      id: `tx-${uuidv4().slice(0, 8)}`,
      team_id: teamId,
      record_type: TX_TYPE.ALLOCATE,
      record_type_name: '团队分配',
      member_id: memberId,
      member_name: member.real_name || enrichMember(member).nickname,
      package_id,
      package_name: pkg.package_name,
      amount: amt,
      operator_name: operator?.nickname ?? '管理员',
      created_at: new Date().toISOString(),
    });
    db.teamTransactions = db.teamTransactions.slice(0, 200);

    syncMemberCreditToUser(member);
    return { ok: true, member: enrichMember(member) };
  });
}

export function revokeMemberCredit(teamId, memberId, { amount, package_id }, operatorId) {
  const amt = Math.floor(Number(amount));
  if (!amt || amt <= 0) throw Object.assign(new Error('回收数量无效'), { code: 400 });

  return mutateDb((db) => {
    const member = findMember(teamId, memberId);
    if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });

    const memberQuota = db.memberQuotas[memberId]?.[package_id]?.member_available_quota ?? 0;
    if (memberQuota < amt) throw Object.assign(new Error('成员可回收额度不足'), { code: 30021 });

    const pkg = (db.teamPackages[teamId] ?? []).find((p) => p.package_id === package_id);
    if (!pkg) throw Object.assign(new Error('配额包不存在'), { code: 404 });

    db.memberQuotas[memberId][package_id].member_available_quota -= amt;
    pkg.team_available_quota += amt;
    pkg.member_allocated_quota = Math.max(0, (pkg.member_allocated_quota ?? 0) - amt);
    member.remaining_credit = Math.max(0, (member.remaining_credit ?? 0) - amt);

    if (db.memberQuotas[memberId][package_id].member_available_quota <= 0) {
      delete db.memberQuotas[memberId][package_id];
      member.quota_detail_count = Object.keys(db.memberQuotas[memberId] ?? {}).length;
    }

    const operator = getUserById(operatorId);
    db.teamTransactions.unshift({
      id: `tx-${uuidv4().slice(0, 8)}`,
      team_id: teamId,
      record_type: TX_TYPE.REVOKE,
      record_type_name: '团队回收',
      member_id: memberId,
      member_name: member.real_name || enrichMember(member).nickname,
      package_id,
      package_name: pkg.package_name,
      amount: amt,
      operator_name: operator?.nickname ?? '管理员',
      created_at: new Date().toISOString(),
    });
    db.teamTransactions = db.teamTransactions.slice(0, 200);

    syncMemberCreditToUser(member);
    return { ok: true, member: enrichMember(member) };
  });
}

export function updateMemberRealName(teamId, memberId, realName) {
  return mutateDb((db) => {
    const member = findMember(teamId, memberId);
    if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });
    member.real_name = realName.trim();
    return enrichMember(member);
  });
}

export function removeTeamMember(teamId, memberId, adminUserId) {
  return mutateDb((db) => {
    const member = findMember(teamId, memberId);
    if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });
    if (member.role === 1) throw Object.assign(new Error('无法移除管理员'), { code: 400 });
    if (member.user_id === adminUserId) throw Object.assign(new Error('无法移除自己'), { code: 400 });

    const revokeAmount = member.remaining_credit ?? 0;
    if (revokeAmount > 0) {
      for (const [pkgId, quota] of Object.entries(db.memberQuotas[memberId] ?? {})) {
        const pkg = (db.teamPackages[teamId] ?? []).find((p) => p.package_id === pkgId);
        if (pkg && quota.member_available_quota > 0) {
          pkg.team_available_quota += quota.member_available_quota;
          pkg.member_allocated_quota = Math.max(
            0,
            (pkg.member_allocated_quota ?? 0) - quota.member_available_quota,
          );
        }
      }
    }

    db.teamMembers[teamId] = (db.teamMembers[teamId] ?? []).filter((m) => m.id !== memberId);
    delete db.memberQuotas[memberId];

    mutateUsers((store) => {
      const u = store.users[member.user_id];
      if (u) {
        u.teamId = null;
        u.teamRole = undefined;
        u.teamScore = 0;
      }
    });

    return { ok: true, revoked: revokeAmount };
  });
}

export function leaveTeam(teamId, userId) {
  const role = getTeamRole(userId, teamId);
  if (role === 1) throw Object.assign(new Error('管理员请转让权限或解散团队后再退出'), { code: 30040 });

  const db = getDb();
  const member = (db.teamMembers[teamId] ?? []).find((m) => m.user_id === userId);
  if (!member) throw Object.assign(new Error('不在该团队中'), { code: 404 });

  return removeTeamMember(teamId, member.id, userId);
}

export function dissolveTeam(teamId, adminUserId) {
  return mutateDb((db) => {
    const team = db.teams[teamId];
    if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });
    if (team.adminUserId !== adminUserId) {
      throw Object.assign(new Error('仅管理员可解散团队'), { code: 403 });
    }

    const members = db.teamMembers[teamId] ?? [];
    for (const member of members) {
      mutateUsers((store) => {
        const u = store.users[member.user_id];
        if (u) {
          u.teamId = null;
          u.teamRole = undefined;
          u.teamScore = 0;
        }
      });
      delete db.memberQuotas[member.id];
    }

    team.team_status_view = 'dissolved';
    db.teamMembers[teamId] = [];
    return { ok: true };
  });
}

export function updateTeamSettings(teamId, { name }) {
  return mutateDb((db) => {
    const team = db.teams[teamId];
    if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });
    if (name?.trim()) team.name = name.trim();
    return team;
  });
}

export function listTeamConsumption(teamId, { search = '', page = 1, page_size = 20 } = {}) {
  ensureTeamSeed();
  const db = getDb();
  let records = (db.teamConsumption ?? []).filter((r) => r.team_id === teamId);
  const q = search.trim().toLowerCase();
  if (q) {
    records = records.filter(
      (r) =>
        r.member_name?.toLowerCase().includes(q) ||
        r.member_account?.toLowerCase().includes(q) ||
        r.consume_type?.toLowerCase().includes(q),
    );
  }
  const total = records.length;
  const start = (page - 1) * page_size;
  return { list: records.slice(start, start + page_size), total, page, page_size };
}

export function listTeamTransactions(teamId, { record_type = 'all', page = 1, page_size = 20 } = {}) {
  ensureTeamSeed();
  const db = getDb();
  let records = (db.teamTransactions ?? []).filter((r) => r.team_id === teamId);
  if (record_type === 'allocate') records = records.filter((r) => r.record_type === TX_TYPE.ALLOCATE);
  if (record_type === 'revoke') records = records.filter((r) => r.record_type === TX_TYPE.REVOKE);
  const total = records.length;
  const start = (page - 1) * page_size;
  return { list: records.slice(start, start + page_size), total, page, page_size };
}

/** 创作扣费：按 credit_preference 扣个人或团队额度 */
export function deductCredits(user, amount, consumeType = '图片生成') {
  const cost = Math.max(1, Math.floor(Number(amount) || 1));
  const pref = getUserCreditPref(user.id);
  const ctx = resolveTeamContext(user);
  const useTeam = ctx.inTeam && pref === 2;

  if (useTeam) {
    if ((user.teamScore ?? 0) < cost) {
      throw Object.assign(new Error('团队分配额度不足'), { code: 500032, scope: 'team' });
    }
    return mutateDb((db) => {
      assertTeamActive(user.teamId, db);
      const member = ctx.member;
      if (!member) throw Object.assign(new Error('团队成员不存在'), { code: 404 });

      member.remaining_credit -= cost;
      let left = cost;
      for (const [pkgId, quota] of Object.entries(db.memberQuotas[member.id] ?? {})) {
        if (left <= 0) break;
        const deduct = Math.min(quota.member_available_quota, left);
        quota.member_available_quota -= deduct;
        left -= deduct;
        if (quota.member_available_quota <= 0) delete db.memberQuotas[member.id][pkgId];
      }

      mutateUsers((store) => {
        const u = store.users[user.id];
        if (u) u.teamScore = member.remaining_credit;
      });

      db.teamConsumption.unshift({
        id: `cons-${uuidv4().slice(0, 8)}`,
        team_id: user.teamId,
        member_id: member.id,
        member_name: member.real_name || user.nickname,
        member_account: user.username,
        created_at: new Date().toISOString(),
        member_role: member.role === 1 ? '管理员' : '成员',
        consume_type: consumeType,
        credit_scope: '团队',
        package_name: '团队分配额度',
        amount: cost,
      });
      db.teamConsumption = db.teamConsumption.slice(0, 500);

      return { scope: 'team', amount: cost, remaining: member.remaining_credit };
    });
  }

  if ((user.personalScore ?? 0) < cost) {
    const err = Object.assign(new Error('个人额度不足'), { code: 500031, scope: 'personal' });
    if (ctx.inTeam && (user.teamScore ?? 0) > 0) err.suggestTeam = true;
    throw err;
  }

  return mutateUsers((store) => {
    const u = store.users[user.id];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.personalScore = Math.max(0, (u.personalScore ?? 0) - cost);

    mutateDb((db) => {
      ensureTeamCollections(db);
      if (ctx.inTeam) {
        db.teamConsumption.unshift({
          id: `cons-${uuidv4().slice(0, 8)}`,
          team_id: user.teamId,
          member_id: ctx.member?.id,
          member_name: u.nickname,
          member_account: u.username,
          created_at: new Date().toISOString(),
          member_role: ctx.member?.role === 1 ? '管理员' : '个人',
          consume_type: consumeType,
          credit_scope: '个人',
          package_name: '个人积分',
          amount: cost,
        });
        db.teamConsumption = db.teamConsumption.slice(0, 500);
      }
    });

    return { scope: 'personal', amount: cost, remaining: u.personalScore };
  });
}

// ── 团队邀请 ─────────────────────────────────────────────

function inviteExpiresAt(from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + INVITE_TTL_DAYS);
  return d.toISOString();
}

function generateInviteCode() {
  return uuidv4().replace(/-/g, '').slice(0, 16);
}

function getTeamInvitations(db) {
  if (!Array.isArray(db.teamInvitations)) db.teamInvitations = [];
  return db.teamInvitations;
}

function findInvitationByCode(db, code) {
  const token = String(code ?? '').trim();
  if (!token) return null;
  return getTeamInvitations(db).find((inv) => inv.invite_code === token) ?? null;
}

function assertTeamHasCapacity(db, teamId) {
  const team = db.teams[teamId];
  if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });
  const members = db.teamMembers[teamId] ?? [];
  const max = team.max_members ?? team.seats ?? 10;
  if (members.length >= max) {
    throw Object.assign(new Error('已达团队人数上限'), { code: INVITE_ERR.MEMBER_LIMIT });
  }
}

function assertUserNotInTeam(user) {
  if (user?.teamId) {
    throw Object.assign(new Error('操作无法完成'), { code: INVITE_ERR.ALREADY_MEMBER });
  }
}

function validateInvitation(inv) {
  if (!inv) throw Object.assign(new Error('邀请无效或已过期'), { code: INVITE_ERR.NOT_FOUND });
  if (inv.status === 'revoked') throw Object.assign(new Error('邀请已撤销'), { code: INVITE_ERR.REVOKED });
  if (inv.status === 'accepted') throw Object.assign(new Error('邀请已使用'), { code: INVITE_ERR.USED });
  if (inv.status === 'expired' || new Date(inv.expires_at).getTime() < Date.now()) {
    throw Object.assign(new Error('邀请已过期'), { code: INVITE_ERR.EXPIRED });
  }
}

function formatInviteDetail(inv, db) {
  const team = db.teams[inv.team_id];
  const inviter = getUserById(inv.inviter_user_id);
  const adminMember = (db.teamMembers[inv.team_id] ?? []).find((m) => m.role === 1);
  const adminUser = adminMember ? getUserById(adminMember.user_id) : null;
  return {
    invite_code: inv.invite_code,
    team_name: team?.name ?? '团队',
    inviter_nickname: inviter?.nickname ?? '',
    admin_nickname: adminUser?.nickname ?? '',
    inviterNickname: inviter?.nickname ?? '',
    adminNickname: adminUser?.nickname ?? '',
    admin_email: adminUser?.email ?? adminUser?.username ?? '',
    remark: inv.remark ?? '',
    expires_at: inv.expires_at,
    type: inv.type,
  };
}

function buildInviteRemark(teamName) {
  const name = String(teamName ?? '').trim() || '团队';
  return `${name}邀请您加入团队~`;
}

/** 链接邀请：替换旧 pending 链接邀请并生成新 invite_code */
export function sendLinkInvitation(teamId, adminUserId, remark = '') {
  return mutateDb((db) => {
    assertTeamActive(teamId, db);
    assertTeamHasCapacity(db, teamId);
    const now = new Date().toISOString();
    const invitations = getTeamInvitations(db);

    for (const inv of invitations) {
      if (inv.team_id === teamId && inv.type === 'link' && inv.status === 'pending') {
        inv.status = 'revoked';
        inv.revoked_at = now;
      }
    }

    const invite = {
      id: `inv-${uuidv4().slice(0, 8)}`,
      team_id: teamId,
      invite_code: generateInviteCode(),
      type: 'link',
      remark: remark.trim() || buildInviteRemark(db.teams[teamId]?.name),
      target_account: null,
      target_user_id: null,
      inviter_user_id: adminUserId,
      status: 'pending',
      created_at: now,
      expires_at: inviteExpiresAt(),
      accepted_at: null,
      accepted_user_id: null,
    };
    invitations.unshift(invite);
    db.teamInvitations = invitations.slice(0, 500);
    return { invite_code: invite.invite_code, id: invite.id, expires_at: invite.expires_at };
  });
}

/** 账号邀请：向已注册用户发送团队邀请 */
export function sendAccountInvitation(teamId, adminUserId, account, remark = '') {
  const acct = String(account ?? '').trim();
  if (!acct) throw Object.assign(new Error('请输入成员账号'), { code: 400 });

  const targetUser = findUserByAccount(acct);
  if (!targetUser) throw Object.assign(new Error('账号不存在'), { code: 404 });

  if (targetUser.teamId === teamId) {
    throw Object.assign(new Error('操作无法完成'), { code: INVITE_ERR.ALREADY_MEMBER });
  }
  if (targetUser.teamId) {
    throw Object.assign(new Error('对方已在其他团队中'), { code: INVITE_ERR.ALREADY_MEMBER });
  }

  return mutateDb((db) => {
    assertTeamActive(teamId, db);
    assertTeamHasCapacity(db, teamId);
    const invitations = getTeamInvitations(db);
    const pending = invitations.find(
      (inv) =>
        inv.team_id === teamId &&
        inv.type === 'account' &&
        inv.status === 'pending' &&
        inv.target_user_id === targetUser.id,
    );
    if (pending) {
      throw Object.assign(new Error('已有进行中的邀请'), { code: INVITE_ERR.DUPLICATE });
    }

    const now = new Date().toISOString();
    const invite = {
      id: `inv-${uuidv4().slice(0, 8)}`,
      team_id: teamId,
      invite_code: generateInviteCode(),
      type: 'account',
      remark: remark.trim() || buildInviteRemark(db.teams[teamId]?.name),
      target_account: acct,
      target_user_id: targetUser.id,
      inviter_user_id: adminUserId,
      status: 'pending',
      created_at: now,
      expires_at: inviteExpiresAt(),
      accepted_at: null,
      accepted_user_id: null,
    };
    invitations.unshift(invite);
    db.teamInvitations = invitations.slice(0, 500);
    return { ok: true, invite_code: invite.invite_code };
  });
}

export function listTeamInvitations(teamId) {
  ensureTeamSeed();
  const db = getDb();
  const list = getTeamInvitations(db)
    .filter((inv) => inv.team_id === teamId)
    .map((inv) => {
      const target = inv.target_user_id ? getUserById(inv.target_user_id) : null;
      return {
        id: inv.id,
        invite_code: inv.invite_code,
        type: inv.type,
        remark: inv.remark,
        status: inv.status,
        target_account: inv.target_account,
        target_nickname: target?.nickname ?? '',
        created_at: inv.created_at,
        expires_at: inv.expires_at,
      };
    });
  return { list, total: list.length };
}

export function revokeTeamInvitation(teamId, invitationId) {
  return mutateDb((db) => {
    const inv = getTeamInvitations(db).find((i) => i.id === invitationId && i.team_id === teamId);
    if (!inv) throw Object.assign(new Error('邀请不存在'), { code: 404 });
    if (inv.status !== 'pending') throw Object.assign(new Error('邀请无法撤销'), { code: 400 });
    inv.status = 'revoked';
    inv.revoked_at = new Date().toISOString();
    return { ok: true };
  });
}

export function getInviteDetail(token) {
  ensureTeamSeed();
  const db = getDb();
  const inv = findInvitationByCode(db, token);
  try {
    validateInvitation(inv);
  } catch (e) {
    throw e;
  }
  return formatInviteDetail(inv, db);
}

/** 登录用户接受邀请 */
export function acceptTeamInvite(token, userId, realName) {
  const name = String(realName ?? '').trim();
  if (!name) throw Object.assign(new Error('请输入团队昵称'), { code: 400 });

  const user = getUserById(userId);
  if (!user) throw Object.assign(new Error('用户不存在'), { code: 404 });
  assertUserNotInTeam(user);

  return mutateDb((db) => {
    const inv = findInvitationByCode(db, token);
    validateInvitation(inv);

    if (inv.type === 'account' && inv.target_user_id && inv.target_user_id !== userId) {
      throw Object.assign(new Error('该邀请不属于当前账号'), { code: 403 });
    }

    const teamId = inv.team_id;
    assertTeamHasCapacity(db, teamId);
    assertTeamActive(teamId, db);

    const now = new Date().toISOString();
    const memberId = `tm-${uuidv4().slice(0, 8)}`;
    const member = {
      id: memberId,
      user_id: userId,
      role: 2,
      real_name: name,
      remaining_credit: 0,
      quota_detail_count: 0,
      joinedAt: now,
    };

    if (!db.teamMembers[teamId]) db.teamMembers[teamId] = [];
    db.teamMembers[teamId].push(member);
    db.memberQuotas[memberId] = {};

    inv.status = 'accepted';
    inv.accepted_at = now;
    inv.accepted_user_id = userId;

    mutateUsers((store) => {
      const u = store.users[userId];
      if (u) {
        u.teamId = teamId;
        u.teamRole = 2;
        u.teamScore = 0;
      }
    });

    return {
      team_id: teamId,
      team_name: db.teams[teamId]?.name ?? '',
      member: enrichMember(member),
      role: 2,
    };
  });
}

/** 账号邀请：登录后检测待处理邀请（无 URL 时自动弹窗） */
export function findPendingAccountInviteForUser(userId) {
  ensureTeamSeed();
  const db = getDb();
  const inv = getTeamInvitations(db).find(
    (i) =>
      i.type === 'account' &&
      i.status === 'pending' &&
      i.target_user_id === userId &&
      new Date(i.expires_at).getTime() >= Date.now(),
  );
  if (!inv) return null;
  return formatInviteDetail(inv, db);
}

/** 转让管理员：body { member_id | user_id } */
export function transferTeamAdmin(teamId, adminUserId, body = {}) {
  const targetMemberId = String(body.member_id ?? body.memberId ?? '').trim();
  const targetUserId = String(body.user_id ?? body.userId ?? '').trim();

  return mutateDb((db) => {
    assertTeamActive(teamId, db);
    const team = db.teams[teamId];
    if (!team || team.adminUserId !== adminUserId) {
      throw Object.assign(new Error('仅管理员可转让权限'), { code: 403 });
    }

    const members = db.teamMembers[teamId] ?? [];
    const adminMember = members.find((m) => m.user_id === adminUserId);
    const target = members.find(
      (m) =>
        (targetMemberId && m.id === targetMemberId) ||
        (targetUserId && m.user_id === targetUserId),
    );
    if (!target) throw Object.assign(new Error('目标成员不存在'), { code: 404 });
    if (target.user_id === adminUserId) {
      throw Object.assign(new Error('不能转让给自己'), { code: 400 });
    }

    if (adminMember) adminMember.role = 2;
    target.role = 1;
    team.adminUserId = target.user_id;

    mutateUsers((store) => {
      const from = store.users[adminUserId];
      const to = store.users[target.user_id];
      if (from) from.teamRole = 2;
      if (to) to.teamRole = 1;
    });

    return { ok: true, admin_user_id: target.user_id };
  });
}

/** GET /team/packages/:id/members → { members: [{ user_id, nickname, avatar, consumed_quota }] } */
export function listPackageMembers(teamId, packageId) {
  ensureTeamSeed();
  const db = getDb();
  const pkg = (db.teamPackages[teamId] ?? []).find((p) => p.package_id === packageId);
  if (!pkg) throw Object.assign(new Error('配额包不存在'), { code: 404 });

  const members = (db.teamMembers[teamId] ?? [])
    .filter((m) => (db.memberQuotas[m.id]?.[packageId]?.member_available_quota ?? 0) >= 0)
    .map((m) => {
      const enriched = enrichMember(m);
      const available = db.memberQuotas[m.id]?.[packageId]?.member_available_quota ?? 0;
      return {
        user_id: m.user_id,
        member_id: m.id,
        nickname: enriched.nickname || m.real_name || m.user_id,
        avatar: enriched.avatar ?? '',
        consumed_quota: Math.max(0, (m.remaining_credit ?? 0) === available ? 0 : Math.max(0, 50 - available)),
        remaining_quota: available,
      };
    });

  return { members, package_id: packageId, package_name: pkg.package_name };
}

/** GET /team/members/:id/credit/operations */
export function listMemberCreditOperations(teamId, memberId, { type = 'all', page = 1, page_size = 20 } = {}) {
  ensureTeamSeed();
  const db = getDb();
  const member = findMember(teamId, memberId);
  if (!member) throw Object.assign(new Error('成员不存在'), { code: 404 });

  let records = (db.teamTransactions ?? []).filter(
    (r) => r.team_id === teamId && r.member_id === memberId,
  );
  if (type === 'allocate') records = records.filter((r) => r.record_type === TX_TYPE.ALLOCATE);
  if (type === 'revoke') records = records.filter((r) => r.record_type === TX_TYPE.REVOKE);

  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Math.min(50, Number(page_size) || 20));
  const total = records.length;
  const start = (p - 1) * size;

  return { list: records.slice(start, start + size), total, page: p, page_size: size };
}

/** GET /team/my/transactions — 当前成员视角流水 */
export function listMyTeamTransactions(teamId, userId, query = {}) {
  ensureTeamSeed();
  const db = getDb();
  const member = (db.teamMembers[teamId] ?? []).find((m) => m.user_id === userId);
  if (!member) throw Object.assign(new Error('不在该团队中'), { code: 404 });

  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.max(1, Math.min(50, Number(query.size ?? query.page_size) || 20));

  let records = (db.teamTransactions ?? []).filter(
    (r) => r.team_id === teamId && r.member_id === member.id,
  );

  if (query.inflow === 'true' || query.inflow === true) {
    records = records.filter((r) => Number(r.amount) > 0 && r.record_type === TX_TYPE.ALLOCATE);
  } else if (query.inflow === 'false' || query.inflow === false) {
    records = records.filter((r) => r.record_type !== TX_TYPE.ALLOCATE);
  }

  const total = records.length;
  const start = (page - 1) * size;
  return { list: records.slice(start, start + size), total, page, size };
}

/** GET /team/purchases — 订阅订单购买记录 */
export function listTeamPurchases(teamId, { page = 1, page_size = 20 } = {}) {
  ensureTeamSeed();
  const db = getDb();
  const orders = (db.teamOrders ?? []).filter(
    (o) => o.team_id === teamId || (o.kind === 'place' && o.status === 1),
  );
  // 宽松：当前团队相关 + 历史 place（模拟）
  const related = (db.teamOrders ?? []).filter((o) => o.team_id === teamId);
  const list = (related.length ? related : orders).map((o) => ({
    id: o.id,
    kind: o.kind,
    status: o.status,
    seats: o.seats,
    billing_cycle: o.billing_cycle,
    total_price: o.total_price,
    payment: o.payment,
    created_at: o.created_at,
    paid_at: o.paid_at ?? null,
  }));

  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Math.min(50, Number(page_size) || 20));
  const total = list.length;
  const start = (p - 1) * size;
  return { list: list.slice(start, start + size), total, page: p, page_size: size };
}

/** GET /team/subscribe/packages — 可购团队订阅套餐（与定价同源视图） */
export function listTeamSubscribePackages() {
  const pricing = loadFixture('team-pricing.json');
  return {
    packages: [
      {
        id: 'team-monthly',
        name: '团队版 · 月付',
        billing_cycle: 0,
        price_per_seat: pricing.monthly?.price_per_seat ?? 0,
        credits_per_seat: pricing.monthly?.credits_per_seat ?? 1000,
        duration_days: 30,
      },
      {
        id: 'team-annual',
        name: '团队版 · 年付',
        billing_cycle: 1,
        price_per_seat: pricing.annual?.price_per_seat ?? 0,
        credits_per_seat: pricing.annual?.credits_per_seat ?? 12000,
        duration_days: 365,
      },
    ],
  };
}

export function updateTeamAvatar(teamId, avatarUrl) {
  return mutateDb((db) => {
    const team = db.teams[teamId];
    if (!team) throw Object.assign(new Error('团队不存在'), { code: 404 });
    team.avatar = avatarUrl;
    return team;
  });
}
