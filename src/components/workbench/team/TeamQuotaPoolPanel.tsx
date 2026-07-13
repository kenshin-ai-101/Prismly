/**
 * [INPUT]: 依赖 teamApi、antd Table
 * [OUTPUT]: 对外提供 TeamQuotaPoolPanel 团队配额池面板（SOURCE: YF）
 * [POS]: TeamManageDrawer「团队配额池」Tab
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Spin, Table } from 'antd';
import { teamApi } from '@/services/teamApi';
import type { TeamCreditPackage } from '@/types';

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('zh-CN');
}

export function TeamQuotaPoolPanel() {
  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<TeamCreditPackage[]>([]);

  useEffect(() => {
    setLoading(true);
    teamApi
      .listPackages()
      .then((res) => setPackages(res.packages))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { title: '配额包', dataIndex: 'package_name', key: 'name', ellipsis: true },
    { title: '购买时间', dataIndex: 'purchased_at', key: 'purchased', width: 110, render: formatTime },
    { title: '到期时间', dataIndex: 'effective_end_at', key: 'expire', width: 110, render: formatTime },
    { title: '总额', dataIndex: 'total_quota', key: 'total', width: 80, render: (v: number) => v.toLocaleString() },
    {
      title: '未分配',
      dataIndex: 'team_available_quota',
      key: 'avail',
      width: 80,
      render: (v: number) => <span className="text-[var(--theme-light-green)]">{v.toLocaleString()}</span>,
    },
    {
      title: '已分配',
      dataIndex: 'member_allocated_quota',
      key: 'alloc',
      width: 80,
      render: (v: number) => v.toLocaleString(),
    },
  ];

  return (
    <Spin spinning={loading}>
      <Table size="small" rowKey="package_id" columns={columns} dataSource={packages} pagination={false} />
    </Spin>
  );
}
