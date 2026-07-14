/**
 * [INPUT]: 依赖 react-router-dom、antd Tooltip/Button、WorkbenchSidebarIcons
 * [OUTPUT]: 对外提供 WorkbenchSidebar
 * [POS]: workbench 左侧固定导航 O1e/F1e：首页/资产/画布/FAQ，垂直居中浮层；
 *       尺寸靠 .workbench-sidebar-nav-btn 盖 Ant css-in-js（SOURCE live 64×64）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Tooltip } from 'antd';
import {
  SidebarAssetsActiveIcon,
  SidebarAssetsIcon,
  SidebarCanvasActiveIcon,
  SidebarCanvasIcon,
  SidebarFaqActiveIcon,
  SidebarFaqIcon,
  SidebarHomeActiveIcon,
  SidebarHomeIcon,
} from '@/components/workbench/WorkbenchSidebarIcons';

type NavValue = 'workbench' | 'project' | 'canvas' | 'faq';

const NAV: Array<{
  value: NavValue;
  title: string;
  tooltip: string;
  icon: ReactNode;
  hoverIcon: ReactNode;
}> = [
  {
    value: 'workbench',
    title: '首页',
    tooltip: '回到首页',
    icon: <SidebarHomeIcon className="text-2xl" />,
    hoverIcon: <SidebarHomeActiveIcon className="text-2xl" />,
  },
  {
    value: 'project',
    title: '资产',
    tooltip: '资产管理',
    icon: <SidebarAssetsIcon className="text-2xl" />,
    hoverIcon: <SidebarAssetsActiveIcon className="text-2xl" />,
  },
  {
    value: 'canvas',
    title: '画布',
    tooltip: '创建画布',
    icon: <SidebarCanvasIcon className="text-2xl" />,
    hoverIcon: <SidebarCanvasActiveIcon className="text-2xl" />,
  },
  {
    value: 'faq',
    title: 'FAQ',
    tooltip: '常见问题',
    icon: <SidebarFaqIcon className="text-2xl" />,
    hoverIcon: <SidebarFaqActiveIcon className="text-2xl" />,
  },
];

interface WorkbenchSidebarProps {
  onAssets?: () => void;
  onCreateCanvas?: () => void;
  onFaq?: () => void;
}

function SidebarNavItem({
  title,
  icon,
  hoverIcon,
  tooltip,
  active,
  onClick,
}: {
  title: string;
  icon: ReactNode;
  hoverIcon: ReactNode;
  tooltip: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip
      title={tooltip}
      placement="right"
      arrow={false}
      classNames={{
        container: 'px-4 -ml-2 rounded-full bg-[var(--theme-bg-base)] text-[var(--theme-text-base)]',
      }}
    >
      <Button
        type="text"
        onClick={onClick}
        className="workbench-sidebar-nav-btn size-16 bg-transparent rounded-full flex flex-col items-center justify-center transition-all duration-200 group text-xs gap-1"
        icon={
          <div>
            <span className="block group-hover:hidden">{active ? hoverIcon : icon}</span>
            <span className="hidden group-hover:block">{hoverIcon}</span>
          </div>
        }
      >
        {title}
      </Button>
    </Tooltip>
  );
}

export function WorkbenchSidebar({ onAssets, onCreateCanvas, onFaq }: WorkbenchSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleNav = (value: NavValue) => {
    if (value === 'workbench') {
      navigate('/workbench');
      return;
    }
    if (value === 'project') onAssets?.();
    if (value === 'canvas') onCreateCanvas?.();
    if (value === 'faq') onFaq?.();
  };

  return (
    <div className="fixed top-0 left-0 bottom-0 flex flex-col justify-center z-[2] pointer-events-none hidden sm:flex">
      <div className="flex flex-col p-2 pointer-events-auto">
        {NAV.map((item) => (
          <SidebarNavItem
            key={item.value}
            title={item.title}
            tooltip={item.tooltip}
            icon={item.icon}
            hoverIcon={item.hoverIcon}
            active={location.pathname.startsWith(`/${item.value}`) || (item.value === 'workbench' && location.pathname === '/workbench')}
            onClick={() => handleNav(item.value)}
          />
        ))}
      </div>
    </div>
  );
}
