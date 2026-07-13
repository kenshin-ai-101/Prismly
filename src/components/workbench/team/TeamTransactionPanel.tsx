/**
 * [INPUT]: 依赖 teamApi、antd Table
 * [OUTPUT]: 对外提供 TeamTransactionPanel 分配与回收记录（SOURCE: fF）
 * [POS]: TeamManageDrawer「分配与回收记录」Tab
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Empty, Spin, Table } from 'antd';
import { teamApi } from '@/services/teamApi';
import type { TeamTransaction } from '@/types';

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TeamTransactionPanel() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<TeamTransaction[]>([]);

  useEffect(() => {
    setLoading(true);
    teamApi
      .listTransactions('all')
      .then((res) => setRecords(res.list))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { title: '时间', dataIndex: 'created_at', width: 150, render: formatTime },
    { title: '类型', dataIndex: 'record_type_name', width: 96 },
    { title: '成员', dataIndex: 'member_name', width: 100, ellipsis: true },
    { title: '配额包', dataIndex: 'package_name', ellipsis: true },
    {
      title: '数量',
      dataIndex: 'amount',
      width: 80,
      render: (v: number, row: TeamTransaction) => (
        <span className={row.record_type === 12 ? 'text-[var(--theme-orange)]' : 'text-[var(--theme-light-green)]'}>
          {row.record_type === 12 ? '-' : '+'}
          {v}
        </span>
      ),
    },
    { title: '操作人', dataIndex: 'operator_name', width: 100, ellipsis: true },
  ];

  return (
    <Spin spinning={loading}>
      {records.length === 0 && !loading ? (
        <Empty description="暂无分配记录" className="py-12" />
      ) : (
        <Table size="small" rowKey="id" columns={columns} dataSource={records} pagination={{ pageSize: 10 }} scroll={{ x: 680 }} />
      )}
    </Spin>
  );
}
