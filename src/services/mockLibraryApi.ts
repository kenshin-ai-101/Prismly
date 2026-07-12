/**
 * [INPUT]: 依赖 ./libraryApi
 * [OUTPUT]: 重导出 libraryApi（兼容旧 import 路径）
 * [POS]: services 兼容层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export { libraryApi, mockLibraryApi } from '@/services/libraryApi';
