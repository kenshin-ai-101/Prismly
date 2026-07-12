/**
 * [INPUT]: 依赖 ./canvasApi
 * [OUTPUT]: 重导出 canvasApi（兼容旧 import 路径）
 * [POS]: services 兼容层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export { canvasApi, mockApi } from '@/services/canvasApi';
