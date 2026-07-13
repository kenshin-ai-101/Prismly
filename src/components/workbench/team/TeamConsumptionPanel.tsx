/**
 * [INPUT]: 依赖 teamApi、antd Table/Input
 * [OUTPUT]: 对外提供 TeamConsumptionPanel 团队消耗记录（SOURCE: bF）
 * [POS]: TeamManageDrawer「消费记录」Tab
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { Empty, Input, Spin, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { teamApi } from '@/services/teamApi';
import type { CreditConsumptionRecord } from '@/types';

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TeamConsumptionPanel() {
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<CreditConsumptionRecord[]>([]);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await teamApi.listConsumption(q);
      setRecords(res.list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  const columns = [
    { title: '时间', dataIndex: 'created_at', width: 150, render: formatTime },
    { title: '成员', dataIndex: 'member_name', width: 100, ellipsis: true },
    { title: '角色', dataIndex: 'member_role', width: 72 },
    { title: '消费类型', dataIndex: 'consume_type', width: 96 },
    { title: '额度来源', dataIndex: 'credit_scope', width: 72 },
    { title: '配额包', dataIndex: 'package_name', ellipsis: true },
    {
      title: '扣减',
      dataIndex: 'amount',
      width: 72,
      render: (v: number) => <span className="text-[var(--theme-orange)]">-{v}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-3 h-full">
      <Input
        allowClear
        placeholder="搜索成员或消费类型"
        prefix={<SearchOutlined className="text-[var(--theme-text-color-3)]" />}
        className="h-8 w-full sm:w-64 rounded-full border-0 bg-[var(--theme-bg-gray)]"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <Spin spinning={loading}>
        {records.length === 0 && !loading ? (
          <Empty description="暂无消耗记录" className="py-12" />
        ) : (
          <Table size="small" rowKey="id" columns={columns} dataSource={records} pagination={{ pageSize: 10 }} scroll={{ x: 720 }} />
        )}
      </Spin>
    </div>
  );
}
