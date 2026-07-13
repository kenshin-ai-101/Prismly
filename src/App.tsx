/**
 * [INPUT]: 依赖 react-router-dom、antd、布局与鉴权守卫
 * [OUTPUT]: 对外提供 App 根组件
 * [POS]: 应用入口路由树：未登录 / → landing，已登录 /workbench → 工作台
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { ReactFlowProvider } from '@xyflow/react';
import { GuestOnly, RequireAuth } from '@/components/auth/AuthGate';
import { LandingLayout } from '@/layouts/LandingLayout';
import { WorkbenchLayout } from '@/layouts/WorkbenchLayout';
import { CanvasLayout } from '@/layouts/CanvasLayout';
import LandingPage from '@/pages/landing/LandingPage';
import WorkbenchPage from '@/pages/workbench/WorkbenchPage';
import CanvasPage from '@/pages/canvas/CanvasPage';
import { TeamInviteUrlCapture } from '@/components/workbench/team/TeamInviteCoordinator';

const theme = {
  token: {
    colorPrimary: '#32e296',
    borderRadius: 10,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
};

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      <AntApp>
        <BrowserRouter>
          <TeamInviteUrlCapture />
          <Routes>
            <Route
              element={
                <GuestOnly>
                  <LandingLayout />
                </GuestOnly>
              }
            >
              <Route index element={<LandingPage />} />
            </Route>

            <Route
              element={
                <RequireAuth>
                  <WorkbenchLayout />
                </RequireAuth>
              }
            >
              <Route path="workbench" element={<WorkbenchPage />} />
            </Route>

            <Route
              path="/canvas/:id"
              element={
                <RequireAuth>
                  <CanvasLayout />
                </RequireAuth>
              }
            >
              <Route
                index
                element={
                  <ReactFlowProvider>
                    <CanvasPage />
                  </ReactFlowProvider>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}
