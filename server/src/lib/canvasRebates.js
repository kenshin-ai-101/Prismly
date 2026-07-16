/**
 * [INPUT]: 依赖 db.canvasRebates
 * [OUTPUT]: 对外提供 listRebates、getRebateTotal、applyWithdrawal
 * [POS]: 画布返利/提现 mock；Phase3d 写穿 ms_canvas_rebates；对齐 billingHistory + billingTotal + applyWithdraw
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

function ensureRebateStore(db, userId) {
  if (!db.canvasRebates || typeof db.canvasRebates !== 'object') {
    db.canvasRebates = {};
  }
  if (!db.canvasRebates[userId]) {
    db.canvasRebates[userId] = {
      totalAmount: 0,
      availableAmount: 0,
      withdrawnAmount: 0,
      records: [],
    };
  }
  return db.canvasRebates[userId];
}

/** GET /canvas/rebates?page=&size= */
export function listRebates(db, userId, { page = 1, size = 10 } = {}) {
  const store = ensureRebateStore(db, userId);
  const list = [...(store.records ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const start = (page - 1) * size;
  return {
    data: list.slice(start, start + size),
    total: list.length,
    page,
    size,
  };
}

/** GET /canvas/rebates/total */
export function getRebateTotal(db, userId) {
  const store = ensureRebateStore(db, userId);
  return {
    totalAmount: store.totalAmount ?? 0,
    availableAmount: store.availableAmount ?? 0,
    withdrawnAmount: store.withdrawnAmount ?? 0,
  };
}

/** POST /canvas/withdrawals/apply */
export function applyWithdrawal(db, userId) {
  const store = ensureRebateStore(db, userId);
  const amount = store.availableAmount ?? 0;
  if (amount <= 0) {
    throw new Error('暂无可提现金额');
  }

  const now = new Date().toISOString();
  store.records = store.records ?? [];
  store.records.unshift({
    id: `reb-${Date.now()}`,
    type: 'withdraw',
    amount,
    status: 0,
    createdAt: now,
  });
  store.withdrawnAmount = (store.withdrawnAmount ?? 0) + amount;
  store.availableAmount = 0;

  return { applied: true, amount };
}
