/**
 * [INPUT]: 依赖 teamApi、TeamAllocateModal、TeamInviteModal、antd Table/Input/Button
 * [OUTPUT]: 对外提供 TeamMembersPanel 成员管理面板（SOURCE: BF + Jg Phase B 过期门禁）
 * [POS]: TeamManageDrawer「成员管理」Tab；过期/禁用时禁用邀请与配额分配
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Alert, Button, Input, Spin, Table } from 'antd';
import { SearchOutlined, UserAddOutlined } from '@ant-design/icons';
import { TeamAllocateModal } from '@/components/workbench/TeamAllocateModal';
import { TeamInviteModal } from '@/components/workbench/team/TeamInviteModal';
import { useTeamContext } from '@/hooks/useTeamContext';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';
import type { TeamMember } from '@/types';

export function TeamMembersPanel() {
  const { message, modal } = App.useApp();
  const openTeamSubscribe = useUserStore((s) => s.openTeamSubscribe);
  const { isAdmin, isTeamOperational, isTeamExpired, isTeamDisabled } = useTeamContext();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [allocateMember, setAllocateMember] = useState<TeamMember | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [atMemberLimit, setAtMemberLimit] = useState(false);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const [res, overview] = await Promise.all([
        teamApi.listMembers({ search: q, page_size: 50 }),
        teamApi.getOverview(),
      ]);
      setMembers(res.members);
      const max = overview.team.max_members ?? overview.team.seats ?? 10;
      setAtMemberLimit((overview.member_summary?.total_members ?? res.members.length) >= max);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  const handleRemove = (member: TeamMember) => {
    modal.confirm({
      title: '移除成员',
      content: `确定移除「${member.real_name || member.nickname}」？其未消耗配额 ${member.remaining_credit} 将自动回收至团队池。`,
      okType: 'danger',
      okText: '移除',
      onOk: async () => {
        await teamApi.removeMember(member.id);
        message.success('成员已移除');
        load(search);
      },
    });
  };

  const columns = [
    {
      title: '成员',
      key: 'name',
      render: (_: unknown, row: TeamMember) => (
        <div>
          <div className="font-medium">{row.real_name || row.nickname}</div>
          <div className="text-xs text-[var(--theme-text-color-3)]">{row.username}</div>
        </div>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 80,
      render: (role: number) => (role === 1 ? '管理员' : '成员'),
    },
    {
      title: '持有配额',
      dataIndex: 'remaining_credit',
      width: 100,
      render: (v: number) => <span className="tabular-nums">{v}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_: unknown, row: TeamMember) =>
        row.role === 1 ? (
          <span className="text-[var(--theme-text-color-3)]">—</span>
        ) : (
          <div className="flex gap-2">
            <Button
              type="link"
              size="small"
              className="p-0"
              disabled={!isTeamOperational}
              onClick={() => setAllocateMember(row)}
            >
              管理配额
            </Button>
            <Button type="link" size="small" danger className="p-0" onClick={() => handleRemove(row)}>
              移除
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-3 h-full">
      {isAdmin && !isTeamOperational && (
        <Alert
          type={isTeamDisabled ? 'error' : 'warning'}
          showIcon
          message={isTeamDisabled ? '团队已禁用，成员管理功能不可用' : '团队订阅已过期'}
          description={
            isTeamDisabled
              ? '请联系平台客服处理。'
              : '邀请成员与配额分配已暂停，续费后恢复。'
          }
          action={
            isTeamExpired ? (
              <Button size="small" type="link" onClick={() => openTeamSubscribe()}>
                去续费
              </Button>
            ) : undefined
          }
        />
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          allowClear
          placeholder="搜索成员昵称或账号"
          prefix={<SearchOutlined className="text-[var(--theme-text-color-3)]" />}
          className="h-8 w-full sm:w-64 rounded-full border-0 bg-[var(--theme-bg-gray)]"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {isAdmin && (
          <Button
            type="text"
            icon={<UserAddOutlined className="text-base" />}
            disabled={atMemberLimit || !isTeamOperational}
            title={
              !isTeamOperational
                ? isTeamExpired
                  ? '团队订阅已过期，请先续费'
                  : '团队当前不可用'
                : atMemberLimit
                  ? '已达团队人数上限'
                  : undefined
            }
            className="h-8 shrink-0 rounded-full border border-current bg-[var(--theme-light-green)]/20 text-xs text-[var(--theme-green)]"
            onClick={() => setInviteOpen(true)}
          >
            邀请成员
          </Button>
        )}
      </div>
      <Spin spinning={loading}>
        <Table size="small" rowKey="id" columns={columns} dataSource={members} pagination={false} />
      </Spin>
      <TeamAllocateModal
        open={!!allocateMember}
        member={allocateMember}
        onClose={() => setAllocateMember(null)}
        onSuccess={() => load(search)}
      />
      <TeamInviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSuccess={() => load(search)}
      />
    </div>
  );
}
