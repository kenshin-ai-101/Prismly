/**
 * [INPUT]: 依赖 mockUserApi、antd Table
 * [OUTPUT]: 对外提供 OrdersPanel 我的订单面板（SOURCE: sO 组件简化版）
 * [POS]: 账户居中弹窗「我的订单」Tab，展示本地 mock 订阅订单
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Empty, Spin, Table } from 'antd';
import { mockUserApi } from '@/services/mockUserApi';

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function OrdersPanel() {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Array<{ id: string; packageName: string; price: number; paidAt: string }>>([]);

  useEffect(() => {
    mockUserApi.listOrders().then((list) => {
      setOrders(list);
      setLoading(false);
    });
  }, []);

  const columns = [
    { title: '套餐', dataIndex: 'packageName', key: 'name' },
    { title: '金额', dataIndex: 'price', key: 'price', width: 100, render: (v: number) => `￥${v}` },
    { title: '支付时间', dataIndex: 'paidAt', key: 'time', width: 170, render: (v: string) => formatTime(v) },
  ];

  return (
    <div className="flex flex-col gap-3 h-full">
      <h1 className="text-base text-[var(--theme-text-base)] m-0 font-medium px-1">我的订单</h1>
      <div className="flex-1 bg-[var(--theme-bg-base)] rounded-xl shadow-sm">
        <Spin spinning={loading}>
          {orders.length === 0 && !loading ? (
            <Empty description="暂无订单" className="py-16" />
          ) : (
            <Table size="small" rowKey="id" columns={columns} dataSource={orders} pagination={false} />
          )}
        </Spin>
      </div>
    </div>
  );
}
