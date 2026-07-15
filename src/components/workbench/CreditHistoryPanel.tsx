/**
 * [INPUT]: 依赖 mockUserApi、antd Table/Input
 * [OUTPUT]: 对外提供 CreditHistoryPanel 积分消耗记录面板（SOURCE: $P/bF 简化版）
 * [POS]: 账户居中弹窗「积分记录」Tab，展示个人消耗明细与搜索
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { Empty, Input, Spin, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { mockUserApi } from '@/services/mockUserApi';
import type { CreditConsumptionRecord } from '@/types';

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CreditHistoryPanel() {
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<CreditConsumptionRecord[]>([]);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await mockUserApi.listConsumption(q);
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
    { title: '时间', dataIndex: 'created_at', key: 'time', width: 150, render: (v: string) => formatTime(v) },
    { title: '成员', dataIndex: 'member_name', key: 'member', width: 96, ellipsis: true },
    { title: '角色', dataIndex: 'member_role', key: 'role', width: 72 },
    { title: '消费类型', dataIndex: 'consume_type', key: 'type', width: 96 },
    { title: '额度来源', dataIndex: 'credit_scope', key: 'scope', width: 72 },
    { title: '来源配额包', dataIndex: 'package_name', key: 'pkg', ellipsis: true },
    {
      title: '扣减额度',
      dataIndex: 'amount',
      key: 'amount',
      width: 90,
      render: (v: number) => <span className="text-[var(--theme-orange)]">-{v}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between gap-3 flex-wrap px-1">
        <h1 className="text-base text-[var(--theme-text-base)] m-0 font-medium">积分明细</h1>
        <Input
          allowClear
          placeholder="搜索消费类型"
          prefix={<SearchOutlined className="text-[var(--theme-text-color-3)]" />}
          className="h-8 w-full sm:w-52 rounded-full border-0 bg-[var(--theme-bg-gray)]"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 bg-[var(--theme-bg-base)] rounded-xl shadow-sm flex flex-col min-h-0">
        <Spin spinning={loading}>
          {records.length === 0 && !loading ? (
            <Empty description={search.trim() ? '暂无匹配记录' : '暂无消耗记录'} className="py-16" />
          ) : (
            <Table
              size="small"
              rowKey="id"
              columns={columns}
              dataSource={records}
              pagination={{ pageSize: 10, showSizeChanger: false }}
              scroll={{ x: 640 }}
            />
          )}
        </Spin>
      </div>
    </div>
  );
}
