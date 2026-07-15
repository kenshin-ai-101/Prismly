/**
 * [INPUT]: 依赖 mockUserApi、useUserStore、useLogout、antd
 * [OUTPUT]: 对外提供 ProfilePanel 个人中心面板（SOURCE: s4 组件简化版）
 * [POS]: 账户居中弹窗「个人中心」Tab 内容，展示昵称/等级/会员信息
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { App, Avatar, Button, Input } from 'antd';
import { EditOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { mockUserApi } from '@/services/mockUserApi';
import { useUserStore } from '@/store/userStore';
import { useLogout } from '@/hooks/useLogout';

function formatDate(iso: string | null) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ProfilePanel() {
  const { message } = App.useApp();
  const user = useUserStore((s) => s.user);
  const refreshUser = useUserStore((s) => s.refreshUser);
  const openSubscribe = useUserStore((s) => s.openSubscribe);
  const { confirmLogout } = useLogout();
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [saving, setSaving] = useState(false);

  const saveNickname = async () => {
    if (!nickname.trim()) {
      message.warning('昵称不能为空');
      return;
    }
    setSaving(true);
    try {
      await mockUserApi.updateNickname(nickname);
      await refreshUser();
      message.success('保存成功');
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <h2 className="text-base text-[var(--theme-text-base)] px-1 py-2 m-0">账户信息</h2>
      <div className="bg-[var(--theme-bg-base)] rounded-3xl p-4 sm:p-5 flex items-center gap-4 flex-wrap shadow-sm">
        <Avatar size={64} src={user?.avatar || undefined} icon={<UserOutlined />} />
        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="flex items-center gap-2">
              <Input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onPressEnter={saveNickname}
                autoFocus
                className="max-w-xs"
              />
              <Button type="primary" size="small" loading={saving} onClick={saveNickname}>
                保存
              </Button>
              <Button
                size="small"
                onClick={() => {
                  setNickname(user?.nickname ?? '');
                  setEditing(false);
                }}
              >
                取消
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-lg font-medium">{user?.nickname ?? '—'}</span>
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => {
                  setNickname(user?.nickname ?? '');
                  setEditing(true);
                }}
              />
            </div>
          )}
          <div className="text-sm text-[var(--theme-text-color-3)] mt-1">{user?.username ?? '-'}</div>
        </div>
      </div>

      <div className="bg-[var(--theme-bg-base)] rounded-3xl p-4 sm:p-5 grid gap-4 sm:grid-cols-2 shadow-sm">
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">当前等级</div>
          <div className="text-base font-medium text-[var(--theme-light-green)]">{user?.levelName ?? '免费版'}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">会员到期</div>
          <div className="text-base">{formatDate(user?.memberExpireAt ?? null)}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">个人积分</div>
          <div className="text-base tabular-nums">{user?.personalScore ?? 0}</div>
        </div>
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">团队积分</div>
          <div className="text-base tabular-nums">{user?.teamScore ?? 0}</div>
        </div>
      </div>

      {user?.level === 0 && (
        <Button
          type="primary"
          className="w-fit rounded-full !bg-[var(--theme-brand)] !text-[var(--theme-text-base)]"
          onClick={openSubscribe}
        >
          升级会员
        </Button>
      )}

      <Button
        danger
        type="default"
        icon={<LogoutOutlined />}
        className="w-fit mt-auto"
        onClick={confirmLogout}
      >
        退出登录
      </Button>
    </div>
  );
}
