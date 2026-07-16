/**
 * [INPUT]: 依赖 db、userStore.mutateUsers、seeds.loadNetworkFixture
 * [OUTPUT]: 对外提供活动详情/统计、activitie-tasks、share-codes 领域逻辑
 * [POS]: server 活动运营 mock，对齐原站 Wn client（activities + activitie-tasks）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { mutateUsers } from './userStore.js';
import { loadNetworkFixture } from './seeds.js';

const DAILY_CREDIT_DAYS = 9;
const DAILY_CREDIT_POINTS = 20;
const INIT_ALREADY_CODE = 30004;

function ensureParticipations(db) {
  if (!db.activityParticipations) db.activityParticipations = {};
  return db.activityParticipations;
}

function getParticipation(db, userId) {
  const all = ensureParticipations(db);
  if (!all[userId]) {
    all[userId] = {
      joinedAt: null,
      claims: [],
      shareCodes: {},
      templateUseCount: 0,
      firstGenerateDone: false,
    };
  }
  return all[userId];
}

function formatDayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function loadActivitiesFromFixture() {
  const fixture = loadNetworkFixture('api-activities-96213f897c.json');
  const payload = fixture?.data ?? fixture;
  const list = payload?.data ?? payload?.items ?? [];
  return Array.isArray(list) ? list : [];
}

function patchActivityForDemo(activity) {
  if (!activity) return null;
  const now = Date.now();
  const start = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const end = new Date(now + 60 * 24 * 60 * 60 * 1000).toISOString();
  return {
    ...activity,
    startTime: activity.startTime ?? start,
    endTime: activity.endTime && new Date(activity.endTime).getTime() > now ? activity.endTime : end,
    dailyCreditTaskGiftAmount: DAILY_CREDIT_POINTS,
  };
}

/** GET /activities/:id */
export function getActivityDetail(_db, activityId) {
  const list = loadActivitiesFromFixture();
  const found = list.find((a) => String(a.id) === String(activityId)) ?? list[0];
  if (!found) throw new Error('活动不存在');
  return patchActivityForDemo(found);
}

/** GET /activities/stats */
export function getActivityStats() {
  const fixture = loadNetworkFixture('api-activities-stats-mock.json');
  const payload = fixture?.data ?? fixture;
  if (payload && typeof payload === 'object') {
    return {
      totalPrize: payload.totalPrize ?? 500000,
      participantCount: payload.participantCount ?? 12840,
      workCount: payload.workCount ?? 5620,
    };
  }
  return {
    totalPrize: 500000,
    participantCount: 12840,
    workCount: 5620,
  };
}

function buildTaskProgress(participation) {
  if (!participation?.joinedAt) return [];
  const claimCount = Array.isArray(participation.claims) ? participation.claims.length : 0;
  return [
    {
      type: 1,
      name: 'daily-credit',
      total_tasks: DAILY_CREDIT_DAYS,
      completed_tasks: Math.min(claimCount, DAILY_CREDIT_DAYS),
    },
    {
      type: 2,
      name: 'first-generate',
      total_tasks: 1,
      completed_tasks: participation.firstGenerateDone ? 1 : 0,
    },
    {
      type: 3,
      name: 'template-use',
      total_tasks: 3,
      completed_tasks: Math.min(participation.templateUseCount ?? 0, 3),
    },
  ];
}

/** GET /activitie-tasks */
export function listActivitieTasks(db, userId) {
  const participation = getParticipation(db, userId);
  return buildTaskProgress(participation);
}

/** POST /activitie-tasks/init */
export function initActivitieTasks(db, userId) {
  const participation = getParticipation(db, userId);
  if (participation.joinedAt) {
    const err = new Error('已参与活动');
    err.code = INIT_ALREADY_CODE;
    throw err;
  }
  participation.joinedAt = new Date().toISOString();
  return { initialized: true, joinedAt: participation.joinedAt };
}

function assertJoined(participation) {
  if (!participation.joinedAt) throw new Error('请先参与活动');
}

function assertWithinDailyWindow(participation) {
  const joined = new Date(participation.joinedAt);
  if (Number.isNaN(joined.getTime())) throw new Error('参与记录无效');
  const dayIndex = Math.floor((Date.now() - joined.getTime()) / (24 * 60 * 60 * 1000));
  if (dayIndex >= DAILY_CREDIT_DAYS) {
    throw new Error('新手权益期已结束');
  }
}

/** POST /activitie-tasks/daily-credit-reward */
export function claimDailyCreditReward(db, userId) {
  const participation = getParticipation(db, userId);
  assertJoined(participation);
  assertWithinDailyWindow(participation);

  const today = formatDayKey(new Date());
  const already = (participation.claims ?? []).some(
    (c) => formatDayKey(c.createdAt) === today,
  );
  if (already) throw new Error('今日积分已领取');

  const points = DAILY_CREDIT_POINTS;
  const claim = { createdAt: new Date().toISOString(), points };
  participation.claims.push(claim);

  mutateUsers((store) => {
    const user = store.users[userId];
    if (user) user.personalScore = (user.personalScore ?? 0) + points;
  });

  return { points, claim };
}

/** GET /activitie-tasks/daily-score-claims */
export function getDailyScoreClaims(db, userId) {
  const participation = getParticipation(db, userId);
  if (!participation.joinedAt) return null;
  return {
    joinedAt: participation.joinedAt,
    claims: participation.claims ?? [],
  };
}

function buildShareCode() {
  return `VF-${uuidv4().slice(0, 8).toUpperCase()}`;
}

/** POST /share-codes */
export function createShareCode(db, userId, activitieId) {
  const id = String(activitieId ?? '').trim();
  if (!id) throw new Error('缺少活动 ID');
  const participation = getParticipation(db, userId);
  assertJoined(participation);

  if (!participation.shareCodes[id]) {
    participation.shareCodes[id] = buildShareCode();
  }
  return { code: participation.shareCodes[id] };
}

/** GET /share-codes?activitieId= */
export function getShareCode(db, userId, activitieId) {
  const id = String(activitieId ?? '').trim();
  if (!id) throw new Error('缺少活动 ID');
  const participation = getParticipation(db, userId);
  const shareCode = participation.shareCodes[id] ?? '';
  return { shareCode };
}

export { INIT_ALREADY_CODE };
