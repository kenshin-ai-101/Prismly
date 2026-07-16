/**
 * [INPUT]: 依赖 react-router-dom、antd Input、CreditsPopover、UserMenuPopover、useIsMobile
 * [OUTPUT]: 对外提供 CanvasHeader 画布顶栏
 * [POS]: canvas 页顶部导航，对应原站 zie（返回+可编辑名称+积分+Agent 切换+个人资料）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Button, Input } from 'antd';
import { AppstoreOutlined } from '@ant-design/icons';
import { mockApi } from '@/services/mockApi';
import { CanvasCreditsIndicator } from '@/components/canvas/CanvasCreditsIndicator';
import { UserMenuPopover } from '@/components/workbench/UserMenuPopover';
import { useIsMobile } from '@/hooks/useIsMobile';

interface CanvasHeaderProps {
  canvasId: string;
  agentFullscreen: boolean;
  onToggleAgentFullscreen: () => void;
}

export function CanvasHeader({
  canvasId,
  agentFullscreen,
  onToggleAgentFullscreen,
}: CanvasHeaderProps) {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const isMobile = useIsMobile();
  const [name, setName] = useState('加载中...');
  const savedName = useRef('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canvasId) return;
    mockApi.getProject(canvasId).then((p) => {
      const n = p?.name ?? '未命名';
      setName(n);
      savedName.current = n;
    });
  }, [canvasId]);

  const commitName = useCallback(async () => {
    if (!canvasId) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setName(savedName.current);
      message.error('名称不能为空');
      return;
    }
    if (trimmed === savedName.current) return;
    setSaving(true);
    try {
      await mockApi.renameProject(canvasId, trimmed);
      savedName.current = trimmed;
      message.success(`画布已重命名为「${trimmed}」`);
    } catch {
      setName(savedName.current);
      message.error('画布重命名失败');
    } finally {
      setSaving(false);
    }
  }, [canvasId, message, name]);

  return (
    <div className="canvas-header flex items-center justify-between px-3 h-12 z-10 sm:px-5">
      <div className="flex items-center">
        <button
          type="button"
          className="flex items-center justify-center w-8 h-10 cursor-pointer border-none bg-transparent"
          onClick={() => navigate('/')}
          aria-label="返回工作台"
        >
          <img
            src="/images/back-chevron.svg"
            alt="返回"
            className="h-4 select-none text-[var(--theme-text-base)]"
            draggable={false}
          />
        </button>
        <div className="flex items-center h-10">
          <img
            src="/images/logo.svg"
            alt=""
            className="size-6 shrink-0"
            draggable={false}
          />
          <div className="relative mx-2 max-w-[min(50vw,24rem)] text-sm text-[var(--theme-text-base)] transition-all">
            {/* 隐形测量条：用实际文案撑开容器宽度，Input 绝对铺满 */}
            <span className="invisible block min-w-[4rem] whitespace-pre">{name || ' '}</span>
            <Input
              variant="borderless"
              className="canvas-name-input absolute inset-0 h-full w-full p-0 text-inherit"
              title="画布名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitName}
              onPressEnter={commitName}
              disabled={saving}
              maxLength={100}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <CanvasCreditsIndicator />
        {!isMobile && (
          <Button
            type="primary"
            className="!bg-[var(--theme-text-base)] !rounded-lg !px-2 !ml-2"
            icon={<AppstoreOutlined className="flex" />}
            onClick={onToggleAgentFullscreen}
          >
            {agentFullscreen ? '打开画布' : '关闭画布'}
          </Button>
        )}
        <UserMenuPopover />
      </div>
    </div>
  );
}
