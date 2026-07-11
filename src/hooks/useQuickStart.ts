/**
 * [INPUT]: 依赖 mockApi、AgentPromptInputHandle ref
 * [OUTPUT]: 对外提供 useQuickStart（列表加载、getClickHandler、aplus 创建）
 * [POS]: workbench 快速开始业务逻辑，SOURCE: bundle Y1e + quick-start/public API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { message } from 'antd';
import type { AgentPromptInputHandle } from '@/components/workbench/AgentPromptInput';
import { mockApi } from '@/services/mockApi';
import type { QuickStartItem } from '@/types';

const APLUS_CREATE_KEY = 'quick-start-aplus-create';

export function useQuickStart(promptAreaRef: RefObject<AgentPromptInputHandle | null>) {
  const navigate = useNavigate();
  const [list, setList] = useState<QuickStartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = await mockApi.getQuickStart();
        if (!cancelled) setList(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const createAPlus = useCallback(
    async (item: QuickStartItem) => {
      if (item.function !== 'aplus') return;
      setCreating(true);
      message.loading({ content: '正在创建项目...', key: APLUS_CREATE_KEY, duration: 0 });
      try {
        const project = await mockApi.createProject(item.title || 'A+ 套图');
        navigate(`/canvas/${project.id}?openAPlus=true&openCanvas=true`);
      } catch {
        message.error('创建画布失败');
      } finally {
        message.destroy(APLUS_CREATE_KEY);
        setCreating(false);
      }
    },
    [navigate],
  );

  const fillPrompt = useCallback(
    (item: QuickStartItem) => {
      promptAreaRef.current?.fillFromQuickStart({
        prompt: item.content || '',
        imageUrls: item.images ?? [],
      });
      document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [promptAreaRef],
  );

  const getClickHandler = useCallback(
    (item: QuickStartItem): (() => void) | undefined => {
      if (item.type === 1) {
        if (item.function !== 'aplus') return undefined;
        return () => {
          void createAPlus(item);
        };
      }
      const hasContent = Boolean(item.content?.trim());
      const hasImages = (item.images?.length ?? 0) > 0;
      if (hasContent || hasImages) {
        return () => fillPrompt(item);
      }
      return undefined;
    },
    [createAPlus, fillPrompt],
  );

  return {
    list,
    loading,
    creating,
    showSection: loading || list.length > 0,
    getClickHandler,
  };
}
