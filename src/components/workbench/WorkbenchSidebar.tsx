/**
 * [INPUT]: 依赖 react-router-dom、antd Tooltip
 * [OUTPUT]: 对外提供 WorkbenchSidebar
 * [POS]: workbench 左侧固定导航：首页/资产/画布/FAQ（SOURCE: bundle sidebar items + 登录态截图）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useLocation, useNavigate } from 'react-router-dom';
import { Tooltip } from 'antd';
import {
  HomeOutlined,
  FolderOutlined,
  AppstoreOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';

const NAV = [
  { key: 'home', title: '首页', tooltip: '工作台首页', icon: HomeOutlined, path: '/' },
  { key: 'assets', title: '资产', tooltip: '我的素材', icon: FolderOutlined, action: 'assets' as const },
  { key: 'canvas', title: '画布', tooltip: '新建画布', icon: AppstoreOutlined, action: 'canvas' as const },
  { key: 'faq', title: 'FAQ', tooltip: '常见问题', icon: QuestionCircleOutlined, action: 'faq' as const },
];

interface WorkbenchSidebarProps {
  onAssets?: () => void;
  onCreateCanvas?: () => void;
  onFaq?: () => void;
}

export function WorkbenchSidebar({ onAssets, onCreateCanvas, onFaq }: WorkbenchSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = (item: (typeof NAV)[number]) => {
    if (item.path) {
      navigate(item.path);
      return;
    }
    if (item.action === 'assets') onAssets?.();
    if (item.action === 'canvas') onCreateCanvas?.();
    if (item.action === 'faq') onFaq?.();
  };

  return (
    <aside className="hidden sm:flex flex-col items-center w-[72px] shrink-0 py-4 gap-1 border-r border-[var(--theme-border-base)] bg-[var(--theme-bg-base)]">
      {NAV.map((item) => {
        const active = item.path
          ? location.pathname === item.path || (item.path === '/' && location.pathname === '/workbench')
          : false;
        const Icon = item.icon;
        return (
          <Tooltip key={item.key} title={item.tooltip} placement="right">
            <button
              type="button"
              onClick={() => handleClick(item)}
              className={`w-14 flex flex-col items-center justify-center gap-1 py-2 rounded-xl transition-colors
                ${active ? 'text-[var(--theme-text-color)] bg-[var(--theme-bg-gray)]' : 'text-[var(--theme-text-color-3)] hover:bg-[var(--theme-bg-gray)] hover:text-[var(--theme-text-color)]'}`}
            >
              <Icon className="text-xl" />
              <span className="text-[10px] leading-none">{item.title}</span>
            </button>
          </Tooltip>
        );
      })}
    </aside>
  );
}
