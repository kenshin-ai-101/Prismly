/**
 * [INPUT]: 依赖 teamApi、useUserStore、antd Drawer/Segmented
 * [OUTPUT]: 对外提供 TeamMyDrawer 成员「我的团队」抽屉（SOURCE: xC openType=member）
 * [POS]: 普通成员头像菜单入口，展示团队信息/消耗偏好/配额/退出
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { App, Avatar, Button, Drawer, Segmented, Spin } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { teamApi } from '@/services/teamApi';
import { useUserStore } from '@/store/userStore';
import type { MyTeamInfo } from '@/types';

const PREF_OPTIONS = [
  { value: 1, label: '仅消耗个人额度' },
  { value: 2, label: '仅团队分配额度' },
];

export function TeamMyDrawer() {
  const { message, modal } = App.useApp();
  const user = useUserStore((s) => s.user);
  const open = useUserStore((s) => s.teamMyOpen);
  const close = useUserStore((s) => s.closeTeamMy);
  const refreshUser = useUserStore((s) => s.refreshUser);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MyTeamInfo | null>(null);
  const [prefLoading, setPrefLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const info = await teamApi.getMyTeam();
      setData(info);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const handlePrefChange = async (val: 1 | 2) => {
    setPrefLoading(true);
    try {
      await teamApi.updateCreditPreference(val);
      message.success(`积分消耗顺序已更新为：${PREF_OPTIONS.find((o) => o.value === val)?.label}`);
      setData((d) => (d ? { ...d, credit_preference: val } : d));
      await refreshUser();
    } finally {
      setPrefLoading(false);
    }
  };

  const handleLeave = () => {
    modal.confirm({
      title: '退出团队',
      content: '确定要退出当前团队吗？未消耗的团队配额将被回收。',
      okType: 'danger',
      okText: '退出',
      onOk: async () => {
        await teamApi.leaveTeam();
        message.success('已退出团队');
        close();
        await refreshUser();
      },
    });
  };

  const showLowPersonalHint =
    data &&
    data.credit_preference === 1 &&
    (user?.personalScore ?? 0) <= 0 &&
    data.remaining_credit > 0;

  return (
    <Drawer title="我的团队" open={open} onClose={close} width="min(480px, 100vw)">
      <Spin spinning={loading}>
        {data && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Avatar size={48} src={data.team.avatar || undefined} icon={<UserOutlined />} />
              <div>
                <div className="text-lg font-medium">{data.team.name}</div>
                <div className="text-sm text-[var(--theme-text-color-3)]">
                  我的角色：{data.my_role === 1 ? '管理员' : '成员'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4">
              <div className="text-sm text-[var(--theme-text-color-2)]">团队管理员</div>
              <div className="flex items-center gap-2 mt-2">
                <Avatar size={32} src={data.admin_profile.avatar || undefined} icon={<UserOutlined />} />
                <div>
                  <div className="text-sm font-medium">{data.admin_profile.nickname}</div>
                  <div className="text-xs text-[var(--theme-text-color-3)]">{data.admin_profile.username}</div>
                </div>
              </div>
            </div>

            <div>
              <div className="text-sm text-[var(--theme-text-color-2)] mb-2">积分消耗顺序</div>
              <Segmented
                block
                size="large"
                className="p-1 rounded-xl"
                value={data.credit_preference}
                disabled={prefLoading}
                options={PREF_OPTIONS}
                onChange={(v) => handlePrefChange(v as 1 | 2)}
              />
            </div>

            {showLowPersonalHint && (
              <div className="rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] px-3 py-2 text-sm text-[var(--theme-orange)]">
                个人积分已耗尽，团队仍有 {data.remaining_credit} 配额可用。
                <Button type="link" className="p-0 h-auto ml-1" onClick={() => handlePrefChange(2)}>
                  切换为团队额度
                </Button>
              </div>
            )}

            <div className="rounded-xl bg-[var(--theme-bg-gray)] p-4">
              <div className="text-sm text-[var(--theme-text-color-2)]">我的团队配额</div>
              <div className="text-2xl font-semibold tabular-nums mt-1">{data.remaining_credit}</div>
              {data.my_packages.length > 0 && (
                <ul className="mt-3 text-xs text-[var(--theme-text-color-3)] space-y-1">
                  {data.my_packages.map((pkg) => (
                    <li key={pkg.package_id}>
                      {pkg.package_name}：{pkg.member_available_quota ?? 0}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {data.my_role === 2 && (
              <Button danger block onClick={handleLeave}>
                退出团队
              </Button>
            )}
          </div>
        )}
      </Spin>
    </Drawer>
  );
}
