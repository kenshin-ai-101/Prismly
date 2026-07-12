/**
 * [INPUT]: 依赖 ./canvasElementsApi
 * [OUTPUT]: 重导出 canvasElementsApi（兼容旧 import 路径）
 * [POS]: services 兼容层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export {
  canvasElementsApi,
  mockCanvasElementsApi,
  type CanvasTaskResult,
} from '@/services/canvasElementsApi';
