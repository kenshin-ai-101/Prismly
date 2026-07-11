/**
 * [INPUT]: 依赖 @/components/shared/Logo、antd Layout/Dropdown
 * [OUTPUT]: 对外提供 AppShell 应用壳层布局
 * [POS]: layouts 层的主框架，包裹 workbench 与 canvas 路由
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Outlet, useNavigate } from 'react-router-dom';
import { Avatar, Button, Dropdown, Layout } from 'antd';
import { UserOutlined, FolderOutlined, PictureOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Logo } from '@/components/shared/Logo';

const { Header, Content } = Layout;

interface AppShellProps {
  onOpenProjects?: () => void;
  onOpenAssets?: () => void;
  onOpenFaq?: () => void;
}

export function AppShell({ onOpenProjects, onOpenAssets, onOpenFaq }: AppShellProps) {
  const navigate = useNavigate();

  const sideMenu = [
    { key: 'projects', label: '我的项目', icon: <FolderOutlined />, onClick: onOpenProjects },
    { key: 'assets', label: '我的素材', icon: <PictureOutlined />, onClick: onOpenAssets },
    { key: 'faq', label: '常见问题', icon: <QuestionCircleOutlined />, onClick: onOpenFaq },
  ];

  return (
    <Layout className="min-h-screen !bg-[var(--theme-bg-ui)]">
      <Header
        className="!bg-[var(--theme-bg-base)] !px-4 sm:!px-8 flex items-center justify-between
          border-b border-[var(--theme-border-base)] h-14 sticky top-0 z-50"
      >
        <Logo />
        <nav className="hidden md:flex items-center gap-1">
          {sideMenu.map((item) => (
            <Button
              key={item.key}
              type="text"
              icon={item.icon}
              onClick={item.onClick}
              className="text-[var(--theme-text-color-2)] hover:!text-[var(--theme-text-color)]"
            >
              {item.label}
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Button
            type="primary"
            size="small"
            className="!bg-[var(--theme-light-green)] !text-[#0e1b10] !border-none rounded-full px-4"
            onClick={() => navigate('/workbench')}
          >
            工作台
          </Button>
          <Dropdown
            menu={{
              items: sideMenu.map((m) => ({
                key: m.key,
                label: m.label,
                icon: m.icon,
                onClick: m.onClick,
              })),
            }}
          >
            <Avatar size={32} icon={<UserOutlined />} className="cursor-pointer bg-[var(--theme-bg-gray)]" />
          </Dropdown>
        </div>
      </Header>
      <Content className="flex-1">
        <Outlet />
      </Content>
    </Layout>
  );
}
