/**
 * [INPUT]: 依赖 @/types、RECON/fixtures 用户/订阅/积分快照
 * [OUTPUT]: 对外提供 mockUserApi（用户信息、积分状态、套餐、消耗记录、logout）
 * [POS]: services 层的用户域 mock，对齐 SOURCE: /user/info、/subscribe/*、/team/credit/*
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type {
  CreditConsumptionRecord,
  CreditStatus,
  SubscriptionPackage,
  UserInfo,
} from '@/types';
import { getToken, mockLogout } from '@/services/auth';
import userFixture from '../../RECON/fixtures/user-info.json';
import packagesFixture from '../../RECON/fixtures/subscription-packages.json';
import consumptionFixture from '../../RECON/fixtures/credit-consumption.json';

const USER_KEY = 'martskill_user';
const CREDIT_PREF_KEY = 'martskill_credit_pref';
const ORDERS_KEY = 'martskill_orders';
const delay = (ms = 280) => new Promise((r) => setTimeout(r, ms));

function loadUser(): UserInfo {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserInfo) : { ...userFixture, levelName: '免费版' };
  } catch {
    return { ...userFixture, levelName: '免费版' };
  }
}

function saveUser(user: UserInfo) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function loadCreditPref(): 1 | 2 {
  const v = localStorage.getItem(CREDIT_PREF_KEY);
  return v === '2' ? 2 : 1;
}

const LEVEL_NAMES: Record<number, string> = {
  0: '免费版',
  1: 'Starter',
  2: 'Basic',
  3: 'Pro',
  4: 'Ultimate',
};

export const mockUserApi = {
  async getUserInfo() {
    await delay();
    if (!getToken()) {
      throw new Error('UNAUTHORIZED');
    }
    const user = loadUser();
    user.levelName = LEVEL_NAMES[user.level] ?? '免费版';
    user.score = user.personalScore + user.teamScore;
    return user;
  },

  async updateNickname(nickname: string) {
    await delay(200);
    const user = loadUser();
    user.nickname = nickname.trim();
    saveUser(user);
    return user;
  },

  async getCreditStatus(): Promise<CreditStatus> {
    await delay(150);
    const user = loadUser();
    return {
      in_team: !!user.teamId,
      credit_preference: loadCreditPref(),
    };
  },

  async updateCreditPreference(pref: 1 | 2) {
    await delay(200);
    localStorage.setItem(CREDIT_PREF_KEY, String(pref));
    return pref;
  },

  async listPackages() {
    await delay();
    return packagesFixture.packages as SubscriptionPackage[];
  },

  async placeOrder(packageId: string) {
    await delay(400);
    const pkg = (packagesFixture.packages as SubscriptionPackage[]).find((p) => p.id === packageId);
    if (!pkg) throw new Error('套餐不存在');
    return {
      orderId: `order-${Date.now()}`,
      qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=martskill-mock-pay-${packageId}`,
      package: pkg,
    };
  },

  async completeOrder(packageId: string) {
    await delay(300);
    const pkg = (packagesFixture.packages as SubscriptionPackage[]).find((p) => p.id === packageId);
    if (!pkg) return loadUser();
    const user = loadUser();
    user.level = pkg.level;
    user.levelName = LEVEL_NAMES[pkg.level] ?? pkg.name;
    user.personalScore += pkg.monthly_credits;
    user.score = user.personalScore + user.teamScore;
    const expire = new Date();
    expire.setDate(expire.getDate() + pkg.duration_days);
    user.memberExpireAt = expire.toISOString();
    saveUser(user);

    const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? '[]') as Array<{
      id: string;
      packageName: string;
      price: number;
      paidAt: string;
    }>;
    orders.unshift({
      id: `order-${Date.now()}`,
      packageName: pkg.name,
      price: pkg.price,
      paidAt: new Date().toISOString(),
    });
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(0, 20)));
    return user;
  },

  async listOrders() {
    await delay();
    return JSON.parse(localStorage.getItem(ORDERS_KEY) ?? '[]') as Array<{
      id: string;
      packageName: string;
      price: number;
      paidAt: string;
    }>;
  },

  async listConsumption(search = '') {
    await delay();
    let list = consumptionFixture.records as CreditConsumptionRecord[];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.member_name.toLowerCase().includes(q) ||
          r.member_account.toLowerCase().includes(q) ||
          r.consume_type.toLowerCase().includes(q),
      );
    }
    return { list, total: list.length };
  },

  /** 模拟 POST /auth/logout — 清除本地会话，不擦除项目/画布等业务数据 */
  async logout() {
    await delay(200);
    mockLogout();
    return { ok: true as const };
  },
};
