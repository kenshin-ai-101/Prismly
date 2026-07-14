/**
 * [INPUT]: 依赖 db
 * [OUTPUT]: 对外提供 listSiteMessages、getUnreadCount、markAllRead
 * [POS]: 站内信域（/user/site-messages），对齐通知中心 timeline 字段
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getDb, mutateDb } from './db.js';

const SEED_MESSAGES = [
  {
    id: 'msg-welcome',
    messageType: 1,
    title: '欢迎使用 MartSkill',
    content: '完成账户设置后即可开始创作。订阅套餐可解锁更多模型与积分。',
    publishedAt: '2026-07-01T08:00:00.000Z',
    imageUrl: '',
    pageUrl: '/workbench',
  },
  {
    id: 'msg-update',
    messageType: 2,
    title: '画布能力更新',
    content: '素材库绑定画布文件夹、积分加购与兑换码已开放演示。',
    publishedAt: '2026-07-10T10:00:00.000Z',
    imageUrl: '',
    pageUrl: '',
  },
];

function ensureState(db, userId) {
  if (!db.siteMessages) db.siteMessages = {};
  if (!db.siteMessages[userId]) {
    db.siteMessages[userId] = {
      unread: true,
      items: SEED_MESSAGES.map((m) => ({ ...m })),
    };
  }
  return db.siteMessages[userId];
}

export function listSiteMessages(userId, page = 1, pageSize = 10) {
  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Math.min(50, Number(pageSize) || 10));

  return mutateDb((db) => {
    const state = ensureState(db, userId);
    const total = state.items.length;
    const start = (p - 1) * size;
    // 打开列表即视为已读（对齐原站 onMessageListReadAll）
    state.unread = false;
    return {
      data: state.items.slice(start, start + size),
      total,
      page: p,
      page_size: size,
    };
  });
}

export function getUnreadCount(userId) {
  const db = getDb();
  const state = ensureState(db, userId);
  return { count: state.unread ? state.items.length : 0 };
}

export function markAllRead(userId) {
  return mutateDb((db) => {
    const state = ensureState(db, userId);
    state.unread = false;
    return { ok: true };
  });
}
