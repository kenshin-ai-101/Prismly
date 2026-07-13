/**
 * [INPUT]: 依赖 teamApi、antd Modal/Input/Select
 * [OUTPUT]: 对外提供 TeamAllocateModal 配额分配/回收弹窗（SOURCE: mC）
 * [POS]: 团队管理成员配额操作，被 TeamMembersPanel 触发
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { App, InputNumber, Modal, Segmented, Select } from 'antd';
import { teamApi } from '@/services/teamApi';
import type { TeamMember } from '@/types';

interface PackageQuota {
  package_id: string;
  package_name: string;
  team_available_quota: number;
  member_available_quota: number;
}

interface TeamAllocateModalProps {
  open: boolean;
  member: TeamMember | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function TeamAllocateModal({ open, member, onClose, onSuccess }: TeamAllocateModalProps) {
  const { message } = App.useApp();
  const [mode, setMode] = useState<'allocate' | 'revoke'>('allocate');
  const [packages, setPackages] = useState<PackageQuota[]>([]);
  const [packageId, setPackageId] = useState<string>();
  const [amount, setAmount] = useState<number>(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !member) return;
    setMode('allocate');
    setAmount(1);
    teamApi.getMemberPackageQuotas(member.id).then((res) => {
      setPackages(res.packages);
      setPackageId(res.packages[0]?.package_id);
    });
  }, [open, member]);

  const selected = packages.find((p) => p.package_id === packageId);
  const maxAmount =
    mode === 'allocate' ? (selected?.team_available_quota ?? 0) : (selected?.member_available_quota ?? 0);

  const handleSubmit = async () => {
    if (!member || !packageId || !amount || amount <= 0) return;
    setLoading(true);
    try {
      if (mode === 'allocate') {
        await teamApi.allocateCredit(member.id, amount, packageId);
        message.success(`已向 ${member.real_name || member.nickname} 分配 ${amount} 配额`);
      } else {
        await teamApi.revokeCredit(member.id, amount, packageId);
        message.success(`已从 ${member.real_name || member.nickname} 回收 ${amount} 配额`);
      }
      onSuccess();
      onClose();
    } catch (e) {
      message.error(e instanceof Error ? e.message : '操作失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="管理配额"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={loading}
      okButtonProps={{ disabled: !packageId || !amount || amount > maxAmount }}
      destroyOnHidden
    >
      <div className="flex flex-col gap-4 pt-2">
        <div className="text-sm text-[var(--theme-text-color-2)]">
          成员：{member?.real_name || member?.nickname}
        </div>
        <Segmented
          block
          value={mode}
          onChange={(v) => {
            setMode(v as 'allocate' | 'revoke');
            setAmount(1);
          }}
          options={[
            { label: '分配配额', value: 'allocate' },
            { label: '回收配额', value: 'revoke' },
          ]}
        />
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">配额包</div>
          <Select
            className="w-full"
            value={packageId}
            onChange={setPackageId}
            options={packages.map((p) => ({
              value: p.package_id,
              label: `${p.package_name}（可${mode === 'allocate' ? '分配' : '回收'} ${mode === 'allocate' ? p.team_available_quota : p.member_available_quota}）`,
            }))}
          />
        </div>
        <div>
          <div className="text-xs text-[var(--theme-text-color-3)] mb-1">数量</div>
          <InputNumber
            className="w-full"
            min={1}
            max={maxAmount}
            value={amount}
            onChange={(v) => setAmount(v ?? 1)}
          />
        </div>
      </div>
    </Modal>
  );
}
