/**
 * [INPUT]: 依赖 teamApi、ModalCloseButton、antd Modal/Segmented/Input/Button
 * [OUTPUT]: 对外提供 TeamInviteModal 邀请成员弹窗（SOURCE: fC）
 * [POS]: 团队管理员发起链接/账号邀请，被 TeamMembersPanel 触发
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Input, Modal, Segmented } from 'antd';
import { CloseCircleFilled } from '@ant-design/icons';
import { ModalCloseButton } from '@/components/workbench/ModalCloseButton';
import { teamApi } from '@/services/teamApi';
import type { TeamInvitationResult } from '@/types';
import { buildInviteRemark, buildTeamInviteLink } from '@/utils/teamInvite';

type InviteTab = 'link' | 'account';

interface TeamInviteModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

function mapLinkInviteError(code?: number, msg?: string) {
  if (code === 30011) return msg || '已有进行中的邀请';
  if (code === 30012) return msg || '操作无法完成';
  if (code === 30013) return msg || '已达团队人数上限';
  if (code === 30033) return msg || '团队订阅已过期，请续费';
  return msg || '生成链接邀请失败';
}

function mapAccountInviteError(code?: number, msg?: string) {
  if (code === 30011) return msg || '已有进行中的邀请';
  if (code === 30012) return msg || '操作无法完成';
  if (code === 30013) return msg || '已达团队人数上限';
  if (code === 30033) return msg || '团队订阅已过期，请续费';
  return msg || '发送邀请失败';
}

export function TeamInviteModal({ open, onClose, onSuccess }: TeamInviteModalProps) {
  const { message } = App.useApp();
  const onSuccessRef = useRef(onSuccess);
  const openedRef = useRef(false);

  const [tab, setTab] = useState<InviteTab>('link');
  const [linkLoading, setLinkLoading] = useState(false);
  const [invite, setInvite] = useState<TeamInvitationResult | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [account, setAccount] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const inviteLink = useMemo(
    () => (invite?.invite_code ? buildTeamInviteLink(invite.invite_code) : linkError ? '' : ''),
    [invite, linkError],
  );

  const loadRemark = useCallback(async () => {
    const overview = await teamApi.getOverview();
    return buildInviteRemark(overview.team.name);
  }, []);

  const createLinkInvite = useCallback(async () => {
    try {
      const remark = await loadRemark();
      const data = await teamApi.sendInvitation(remark);
      return { ok: true as const, data };
    } catch (e) {
      const err = e as { message?: string; code?: number };
      return { ok: false as const, error: mapLinkInviteError(err.code, err.message) };
    }
  }, [loadRemark]);

  useEffect(() => {
    if (!open || openedRef.current) return;
    openedRef.current = true;
    let cancelled = false;

    (async () => {
      setLinkLoading(true);
      setInvite(null);
      setLinkError(null);
      try {
        const result = await createLinkInvite();
        if (cancelled) return;
        if (result.ok) {
          setInvite(result.data);
          onSuccessRef.current?.();
        } else {
          setLinkError(result.error);
        }
      } catch {
        if (!cancelled) setLinkError('网络异常，请稍后重试');
      } finally {
        if (!cancelled) setLinkLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, createLinkInvite]);

  const handleClose = () => {
    setInvite(null);
    setLinkError(null);
    setAccount('');
    setAccountError(null);
    setLinkLoading(false);
    openedRef.current = false;
    onClose();
  };

  const handleAfterOpenChange = (visible: boolean) => {
    if (visible) return;
    setInvite(null);
    setLinkError(null);
    setLinkLoading(false);
    setAccount('');
    setAccountError(null);
    setTab('link');
    openedRef.current = false;
  };

  const handleCopyOrRegenerate = async () => {
    if (linkError) {
      setLinkError(null);
      setLinkLoading(true);
      try {
        const result = await createLinkInvite();
        if (result.ok) {
          setInvite(result.data);
          onSuccessRef.current?.();
        } else {
          setLinkError(result.error);
        }
      } catch {
        setLinkError('网络异常，请稍后重试');
      } finally {
        setLinkLoading(false);
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(inviteLink);
      message.success('链接已复制');
    } catch {
      message.error('复制失败，请手动复制');
    }
  };

  const handleSendAccountInvite = async () => {
    const value = account.trim();
    if (!value) {
      setAccountError('请输入成员账号');
      return;
    }
    setAccountError(null);
    setAccountLoading(true);
    try {
      const remark = await loadRemark();
      await teamApi.sendAccountInvitation(value, remark);
      message.success('已发送站内信邀请');
      setAccount('');
      onSuccessRef.current?.();
    } catch (e) {
      const err = e as { message?: string; code?: number };
      setAccountError(mapAccountInviteError(err.code, err.message));
    } finally {
      setAccountLoading(false);
    }
  };

  const inputClass =
    'h-10 rounded-xl bg-[var(--theme-bg-gray)] px-3 py-2 text-sm text-[var(--theme-text-base)] shadow-none';

  return (
    <Modal
      title="邀请成员"
      open={open}
      onCancel={handleClose}
      afterOpenChange={handleAfterOpenChange}
      destroyOnHidden
      width={420}
      footer={null}
      centered
      closeIcon={null}
      mask={{ closable: false }}
      classNames={{
        container:
          'relative overflow-hidden rounded-3xl! border border-[var(--theme-border-base)] bg-[var(--theme-bg-base)]! p-0! shadow-[0_8px_32px_rgba(15,20,25,0.08)]',
        header:
          'm-0! border-b border-[var(--theme-border-base)] bg-transparent! py-3 pl-4 pr-10',
      }}
    >
      <ModalCloseButton onClick={handleClose} className="!top-2.5 !right-3" />

      <div className="px-4 pb-4">
        <Segmented
          block
          className="p-1 rounded-xl"
          value={tab}
          options={[
            { label: '链接邀请', value: 'link' },
            { label: '账号邀请', value: 'account' },
          ]}
          onChange={(v) => {
            setTab(v as InviteTab);
            setAccountError(null);
          }}
        />

        {tab === 'link' ? (
          <>
            <p className="mb-1.5 mt-5 text-xs font-normal leading-normal text-[var(--theme-text-color-2)]">
              链接邀请
            </p>
            <Input variant="borderless" readOnly value={inviteLink} className={inputClass} />
            <Button
              loading={linkLoading}
              type="text"
              block
              className="mt-7.5 h-10 rounded-xl bg-[var(--theme-green)] text-white hover:!text-white hover:!bg-[var(--theme-green)]"
              onClick={handleCopyOrRegenerate}
            >
              {linkLoading ? '链接邀请生成中' : linkError ? '重新生成' : '复制链接'}
            </Button>
            {linkError && !linkLoading && (
              <p className="mt-2 text-xs text-[var(--theme-red)]">{linkError}</p>
            )}
          </>
        ) : (
          <>
            <p className="mt-3 text-xs leading-tight text-[var(--theme-text-color-2)]">
              输入已存在的系统账号（如邮箱、手机等），发送团队邀请，对方同意后将加入您的团队。
            </p>
            <div className="flex items-center gap-5 mt-6 py-2">
              <div className="text-xs text-[var(--theme-text-color-2)]">成员账号</div>
              {accountError && (
                <div className="flex items-center gap-1 text-xs leading-tight text-[var(--theme-red)]">
                  <CloseCircleFilled className="h-3.5 w-3.5 shrink-0" />
                  <span>{accountError}</span>
                </div>
              )}
            </div>
            <Input
              variant="borderless"
              value={account}
              maxLength={127}
              placeholder="请输入邮箱、手机等"
              className={inputClass}
              status={accountError ? 'error' : undefined}
              onChange={(e) => {
                setAccount(e.target.value);
                if (accountError) setAccountError(null);
              }}
              onPressEnter={handleSendAccountInvite}
            />
            <Button
              loading={accountLoading}
              disabled={!account.trim()}
              type="text"
              block
              className="mt-7.5 h-10 rounded-xl bg-[var(--theme-green)] text-white hover:!text-white hover:!bg-[var(--theme-green)] disabled:opacity-50"
              onClick={handleSendAccountInvite}
            >
              发送邀请
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
