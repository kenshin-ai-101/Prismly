/**
 * [INPUT]: 依赖 ./userApi
 * [OUTPUT]: 重导出 userApi（兼容旧 import 路径）
 * [POS]: services 兼容层，迁移至 userApi.ts 后保留此文件避免大面积改 import
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export { userApi, mockUserApi } from '@/services/userApi';
export { teamApi } from '@/services/teamApi';
