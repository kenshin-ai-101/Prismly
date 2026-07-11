/**
 * [INPUT]: 依赖 react-router-dom、antd、WorkbenchLayout
 * [OUTPUT]: 对外提供 App 根组件
 * [POS]: 应用入口路由树
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { ReactFlowProvider } from '@xyflow/react';
import { WorkbenchLayout } from '@/layouts/WorkbenchLayout';
import { CanvasLayout } from '@/layouts/CanvasLayout';
import WorkbenchPage from '@/pages/workbench/WorkbenchPage';
import CanvasPage from '@/pages/canvas/CanvasPage';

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
          <Routes>
            <Route path="/" element={<WorkbenchLayout />}>
              <Route index element={<Navigate to="/workbench" replace />} />
              <Route path="workbench" element={<WorkbenchPage />} />
              <Route path="*" element={<Navigate to="/workbench" replace />} />
            </Route>
            <Route path="/canvas/:id" element={<CanvasLayout />}>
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
