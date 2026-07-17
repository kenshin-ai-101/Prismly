/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 TaskStatus、ElementTaskRef、ELEMENT_STATUS_*（含 Cancelled）、CanvasTask、提交响应类型
 * [POS]: types 层异步任务契约，对齐原站 ge 枚举 + M2 /task/batch；顶栏工具条门禁复用 Success|Cancelled
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 对齐原站 ge 枚举子集 */
export enum TaskStatus {
  Preparing = -1,
  InQueue = 0,
  /** SOURCE: ge.Initializing — Agent Dhe 展示条件包含此态 */
  Initializing = 1,
  Processing = 2,
  Success = 3,
  Failed = 4,
  Cancelled = 6,
}

/** 原站 element.status（ge 子集，D5 顶层字段） */
export const ELEMENT_STATUS_PROCESSING = 2;
export const ELEMENT_STATUS_SUCCESS = 3;
export const ELEMENT_STATUS_FAILED = 4;
/** SOURCE: ge.Cancelled=6 — 顶栏工具条与 Success 同门禁 */
export const ELEMENT_STATUS_CANCELLED = 6;
/** SOURCE: ge.Pending=99 —「返回修改」后清除 Failed 遮罩 */
export const ELEMENT_STATUS_PENDING = 99;

export interface CanvasTask {
  id: string;
  type?: number;
  status: TaskStatus;
  elementId?: string;
  error?: string;
  result?: {
    width?: number;
    height?: number;
    url?: string;
    error?: string;
  };
}

/** 原站 element.tasks 条目（D5 顶层字段；套图重试需保留 params） */
export interface ElementTaskRef {
  id?: string;
  type: number;
  status: TaskStatus;
  elementId?: string;
  params?: Record<string, unknown>;
  error?: string;
}

export interface ImageParseResponse {
  taskIds: string[];
  tasks?: ElementTaskRef[];
}

export interface CanvasTaskSubmitResult {
  taskIds: string[];
  tasks?: ElementTaskRef[];
}
