/**
 * [INPUT]: 依赖 react-router-dom、antd App、mockUserApi、useUserStore
 * [OUTPUT]: 对外提供 useLogout（确认登出 + mock API + 跳转 landing）
 * [POS]: 登录态退出统一入口，供顶栏头像菜单与个人中心复用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { App } from 'antd';
import { useUserStore } from '@/store/userStore';

export function useLogout() {
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const logout = useUserStore((s) => s.logout);

  const logoutNow = useCallback(async () => {
    await logout();
    message.success('已退出登录');
    navigate('/', { replace: true });
  }, [logout, message, navigate]);

  const confirmLogout = useCallback(() => {
    modal.confirm({
      centered: true,
      title: '确认登出',
      content: '确定要退出登录吗？',
      okText: '退出登录',
      okType: 'danger',
      cancelText: '取消',
      onOk: logoutNow,
    });
  }, [modal, logoutNow]);

  return { confirmLogout, logoutNow };
}
