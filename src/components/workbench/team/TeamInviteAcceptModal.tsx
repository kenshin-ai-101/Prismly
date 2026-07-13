/**
 * [INPUT]: 依赖 teamApi、antd Modal/Input
 * [OUTPUT]: 对外提供 TeamInviteAcceptModal 接受团队邀请弹窗（SOURCE: hme）
 * [POS]: 用户通过 ?team= 链接或账号邀请登录后填写团队昵称并加入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { App, Input, Modal } from 'antd';
import { teamApi } from '@/services/teamApi';

interface TeamInviteAcceptModalProps {
  open: boolean;
  token: string;
  inviterLabel: string;
  teamName: string;
  onCancel: () => void;
  onAccepted: () => void | Promise<void>;
}

export function TeamInviteAcceptModal({
  open,
  token,
  inviterLabel,
  teamName,
  onCancel,
  onAccepted,
}: TeamInviteAcceptModalProps) {
  const { message } = App.useApp();
  const [realName, setRealName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAccept = async () => {
    const name = realName.trim();
    if (!name) {
      message.warning('请输入团队昵称');
      return;
    }
    setLoading(true);
    try {
      await teamApi.acceptInvite(token, name);
      message.success(`欢迎加入团队「${teamName}」`);
      setRealName('');
      await onAccepted();
    } catch {
      message.error('加入失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (loading) return;
    setRealName('');
    onCancel();
  };

  return (
    <Modal
      className="custom-modal"
      open={open}
      title="团队邀请"
      okText="加入团队"
      cancelText="取消"
      centered
      closable={false}
      keyboard={!loading}
      destroyOnHidden
      confirmLoading={loading}
      cancelButtonProps={{ disabled: loading }}
      onOk={handleAccept}
      onCancel={handleCancel}
      zIndex={1201}
      width={400}
    >
      <div className="flex flex-col gap-5">
        <div>
          {inviterLabel} 邀请您加入团队「{teamName}」
        </div>
        <Input
          value={realName}
          variant="borderless"
          placeholder="给自己起一个团队昵称吧"
          className="bg-[var(--theme-bg-gray)] h-10 rounded-[10px] text-sm"
          autoFocus
          onChange={(e) => setRealName(e.target.value)}
          onPressEnter={handleAccept}
        />
      </div>
    </Modal>
  );
}
