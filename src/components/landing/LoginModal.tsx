/**
 * [INPUT]: 依赖 antd Modal/Tabs、authApi、landingContent
 * [OUTPUT]: 对外提供 LoginModal 登录弹窗（微信/手机/账号/邮箱 Tab）
 * [POS]: landing 默认弹层，对齐原站 ame；登录后支持 pendingRedirect 深链至 workbench?templateId=
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Button, Checkbox, Input, Modal, Tabs } from 'antd';
import { WechatOutlined } from '@ant-design/icons';
import { LOGIN_POPUP_IMAGE } from '@/data/landingContent';
import { authApi } from '@/services/authApi';
import { useUserStore } from '@/store/userStore';
import { ModalCloseButton } from '@/components/workbench/ModalCloseButton';
import { useLoginModal } from '@/contexts/LoginModalContext';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
}

const LOGIN_TABS = [
  { key: 'wechat', label: '微信登录' },
  { key: 'phone', label: '手机登录' },
  { key: 'account', label: '账号登录' },
  { key: 'email', label: '邮箱登录' },
];

export function LoginModal({ open, onClose }: LoginModalProps) {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { pendingRedirect, clearPendingRedirect } = useLoginModal();
  const refreshUser = useUserStore((s) => s.refreshUser);
  const [tab, setTab] = useState('wechat');
  const [agreed, setAgreed] = useState(false);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async () => {
    if (!agreed) {
      message.warning('请先阅读并同意《用户协议》和《隐私政策》');
      return;
    }
    try {
      if (tab === 'phone') {
        if (!phone.trim()) {
          message.warning('请输入手机号');
          return;
        }
        await authApi.loginByCode(phone.trim(), code.trim() || '123456');
      } else if (tab === 'wechat') {
        await authApi.loginByWechat();
      } else if (tab === 'account' || tab === 'email') {
        if (!account.trim()) {
          message.warning(tab === 'email' ? '请输入邮箱' : '请输入账号');
          return;
        }
        if (!password.trim()) {
          message.warning('请输入密码');
          return;
        }
        await authApi.loginByPassword(account.trim(), password.trim());
      }
      await refreshUser();
      onClose();
      const params = new URLSearchParams(window.location.search);
      const redirect = pendingRedirect ?? params.get('redirect') ?? '/workbench';
      clearPendingRedirect();
      navigate(redirect, { replace: true });
    } catch (err) {
      message.error(err instanceof Error ? err.message : '登录失败');
    }
  };

  const handleSendCode = async () => {
    if (!phone.trim()) {
      message.warning('请输入手机号');
      return;
    }
    try {
      const res = await authApi.sendCode(phone.trim());
      message.success(res.message || '验证码已发送');
    } catch (err) {
      message.error(err instanceof Error ? err.message : '发送失败');
    }
  };

  const titlePrefix = tab === 'phone' ? '登录/注册' : '登录';

  return (
    <Modal
      open={open}
      footer={null}
      closable={false}
      centered
      destroyOnHidden
      width="min(960px, calc(100vw - 32px))"
      className="login-modal-root"
      classNames={{ container: 'login-modal-wrap' }}
      mask={{ closable: false }}
      styles={{
        body: { padding: 0, background: 'var(--theme-bg-base)' },
        container: { padding: 0, background: 'var(--theme-bg-base)' },
      }}
      onCancel={onClose}
    >
      <div className="login-modal-layout">
        <aside className="login-modal-promo">
          <img src={LOGIN_POPUP_IMAGE} alt="" className="login-modal-promo-img" />
        </aside>

        <div className="login-modal">
          <ModalCloseButton onClick={onClose} className="login-close-btn !top-5 !right-5" />

          <div className="login-title">
            <span className="login-title-text">{titlePrefix}</span> Skild Art
          </div>

          <Tabs activeKey={tab} onChange={setTab} items={LOGIN_TABS} className="login-tabs" />

          {tab === 'wechat' && (
            <div className="wechat-qr-panel">
              <div className="wechat-qr-panel__frame">
                <img src="/images/skildart_kf.png" alt="微信扫码登录" width={180} height={180} />
              </div>
              <p className="wechat-qr-panel__hint">微信扫一扫，立即登录</p>
              <Button type="text" block className="login-btn" onClick={handleLogin}>
                演示模式：一键登录
              </Button>
            </div>
          )}

          {tab === 'phone' && (
            <div className="login-form">
              <div className="input-wrapper">
                <Input
                  bordered={false}
                  placeholder="请输入手机号"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="login-input"
                />
              </div>
              <div className="input-wrapper code-input-wrapper">
                <Input
                  bordered={false}
                  placeholder="请输入验证码"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="login-input"
                />
                <Button type="text" className="send-code-button" onClick={handleSendCode}>
                  获取验证码
                </Button>
              </div>
              <Button type="text" block className="login-btn" onClick={handleLogin}>
                登录
              </Button>
            </div>
          )}

          {(tab === 'account' || tab === 'email') && (
            <div className="login-form">
              <div className="input-wrapper">
                <Input
                  bordered={false}
                  placeholder={tab === 'email' ? '请输入邮箱' : '请输入账号'}
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  className="login-input"
                />
              </div>
              <div className="input-wrapper">
                <Input.Password
                  bordered={false}
                  placeholder="请输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="login-input"
                />
              </div>
              <Button type="text" block className="login-btn" onClick={handleLogin}>
                登录
              </Button>
            </div>
          )}

          <div className="login-others">
            <Button
              type="text"
              className={`login-other-btn${tab === 'wechat' ? ' active' : ''}`}
              icon={<WechatOutlined />}
              onClick={() => setTab('wechat')}
              aria-label="微信登录"
            />
          </div>

          <div className="login-agreement-text">
            <Checkbox
              className="login-agreement-checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            >
              <span className="login-agreement-text-link">
                已阅读并同意
                <a href="/terms" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                  《用户协议》
                </a>
                和
                <a href="/privacy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                  《隐私政策》
                </a>
              </span>
            </Checkbox>
          </div>
        </div>
      </div>
    </Modal>
  );
}
