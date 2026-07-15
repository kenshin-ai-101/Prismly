/**
 * [INPUT]: 依赖 antd Modal/Tabs、ModalCloseButton、useIsMobile
 * [OUTPUT]: 对外提供 WorkbenchNavModal（SOURCE: bundle Th）
 * [POS]: workbench 居中弹窗壳（SOURCE: Th）：1268×782、左 nav + 右区；资产/账户管理共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, Modal, Tabs } from 'antd';
import { useIsMobile } from '@/hooks/useIsMobile';
import { ModalCloseButton } from './ModalCloseButton';
import type { WorkbenchNavItem } from './workbenchNavTypes';

export type { WorkbenchNavItem } from './workbenchNavTypes';

interface WorkbenchNavModalProps {
  open: boolean;
  onClose: () => void;
  items: WorkbenchNavItem[];
  renderContent: (activeId: string) => ReactNode;
  showNav?: boolean;
  title?: string;
  activeId?: string;
  onActiveChange?: (id: string) => void;
  defaultActiveId?: string;
}

function NavItemButton({
  item,
  active,
  onClick,
}: {
  item: WorkbenchNavItem;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="text"
      onClick={onClick}
      className={`workbench-nav-item h-9 w-full justify-start [&_svg]:block rounded-xl ${
        active
          ? 'bg-[var(--theme-bg-gray)] text-[var(--theme-text-base)]'
          : 'text-[var(--theme-text-color-2)]'
      }`}
      icon={
        item.icon ? (
          <div className="size-5 flex items-center justify-center">{item.icon}</div>
        ) : undefined
      }
    >
      <span className="text-xs">{item.title}</span>
      {item.badge != null && (
        <div
          className={`flex items-center justify-center ml-auto rounded-xl px-1.5 text-xs h-5 ${
            active
              ? 'bg-[var(--theme-bg-ui)] text-[var(--theme-text-base)]'
              : 'bg-[var(--theme-bg-gray)] text-[var(--theme-text-color-2)]'
          }`}
        >
          {item.badge}
        </div>
      )}
    </Button>
  );
}

function SideNavList({
  items,
  activeId,
  onNavClick,
}: {
  items: WorkbenchNavItem[];
  activeId: string;
  onNavClick: (id: string) => void;
}) {
  const topItems = items.filter((item) => !item.bottom);
  const bottomItems = items.filter((item) => item.bottom);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-1">
        {topItems.map((item) => (
          <NavItemButton
            key={item.id}
            item={item}
            active={activeId === item.id}
            onClick={() => onNavClick(item.id)}
          />
        ))}
      </div>
      {bottomItems.length > 0 && (
        <div className="mt-auto flex flex-col gap-1 pt-3">
          {bottomItems.map((item) => (
            <NavItemButton
              key={item.id}
              item={item}
              active={activeId === item.id}
              onClick={() => onNavClick(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function WorkbenchNavModal({
  open,
  onClose,
  items,
  renderContent,
  showNav = true,
  title = '导航',
  activeId: controlledActiveId,
  onActiveChange,
  defaultActiveId,
}: WorkbenchNavModalProps) {
  const isMobile = useIsMobile();
  const [internalActiveId, setInternalActiveId] = useState(
    () => defaultActiveId ?? items.find((item) => !item.bottom)?.id ?? items[0]?.id ?? '',
  );

  const isControlled = controlledActiveId !== undefined;
  const activeId = isControlled ? controlledActiveId : internalActiveId;

  useEffect(() => {
    if (!open || isControlled || !defaultActiveId) return;
    setInternalActiveId(defaultActiveId);
  }, [open, defaultActiveId, isControlled]);

  const handleNavClick = useCallback(
    (id: string) => {
      if (!isControlled) setInternalActiveId(id);
      onActiveChange?.(id);
    },
    [isControlled, onActiveChange],
  );

  const content = useMemo(() => renderContent(activeId), [renderContent, activeId]);

  const tabItems = items.map((item) => ({
    key: item.id,
    label: (
      <span className="flex items-center gap-1.5">
        {item.icon && <span className="flex">{item.icon}</span>}
        {item.title}
        {item.badge != null && (
          <span className="flex items-center justify-center rounded-sm px-1.5 text-xs h-4 min-w-4 bg-[var(--theme-bg-gray)] text-[var(--theme-text-color-2)]">
            {item.badge}
          </span>
        )}
      </span>
    ),
  }));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      mask={{ closable: false }}
      destroyOnHidden
      centered={!isMobile}
      width={isMobile ? '100vw' : 1268}
      rootClassName="workbench-assets-modal"
      className={isMobile ? '' : 'rounded-3xl'}
      style={
        isMobile
          ? { top: 0, margin: 0, padding: 0, maxWidth: '100%', height: '100%' }
          : { maxWidth: 'calc(100vw - 32px)' }
      }
      classNames={{
        container: isMobile
          ? 'rounded-none bg-[var(--theme-bg-canvas-1)] flex flex-col overflow-hidden px-0'
          : 'p-0 rounded-3xl bg-[var(--theme-bg-canvas-1)] overflow-hidden',
        body: isMobile ? 'flex-1 min-h-0 flex flex-col p-0' : 'relative h-auto p-0',
      }}
    >
      {isMobile ? (
        <div className="flex flex-col h-full min-h-[100dvh]">
          {showNav && (
            <div className="shrink-0 px-3 pt-5 pb-0">
              <div className="text-base text-[var(--theme-text-base)] mb-2 pl-1">{title}</div>
              <Tabs activeKey={activeId} onChange={handleNavClick} items={tabItems} size="small" />
            </div>
          )}
          <div className="relative flex-1 min-h-0 overflow-y-auto px-4">{content}</div>
        </div>
      ) : (
        <div className="flex workbench-assets-modal__body h-[782px] items-stretch">
          {showNav && (
            <div className="flex w-[198px] shrink-0 flex-col bg-[var(--theme-bg-base)] p-3 px-3 py-7.5 rounded-l-3xl">
              <div className="text-xs text-[var(--theme-text-color-3)] mb-2.5 pl-2.5">{title}</div>
              <SideNavList items={items} activeId={activeId} onNavClick={handleNavClick} />
            </div>
          )}
          <div className="relative flex min-h-0 min-w-[600px] flex-1 flex-col overflow-hidden">
            <ModalCloseButton onClick={onClose} />
            <div className="flex-1 min-h-0 overflow-hidden p-5 pt-5">{content}</div>
          </div>
        </div>
      )}
      {isMobile && <ModalCloseButton onClick={onClose} className="top-4 right-4" />}
    </Modal>
  );
}
