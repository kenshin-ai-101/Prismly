/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 TaskStatus、CanvasTask、ImageParseResult 类型
 * [POS]: types 层异步任务契约，对齐原站 ge 枚举 + M2 /task/batch
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 对齐原站 ge 枚举子集 */
export enum TaskStatus {
  InQueue = 0,
  Processing = 2,
  Success = 3,
  Failed = 4,
}

export interface CanvasTask {
  id: string;
  type?: number;
  status: TaskStatus;
  elementId?: string;
  result?: {
    width?: number;
    height?: number;
    url?: string;
  };
}

export interface ImageParseResponse {
  taskIds: string[];
}
