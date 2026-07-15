/**
 * [INPUT]: 依赖 antd Button、UndoOutlined
 * [OUTPUT]: 对外提供 NodeGenerateFailedOverlay（节点生成失败占位）
 * [POS]: 对齐原站 zq — 生成未完成 + 返回修改/重试；盖在 image 节点内容区
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import { UndoOutlined } from '@ant-design/icons';

/** SOURCE: zq */
const DEFAULT_RETRY_MESSAGE = 'AI 算力通道短暂波动，请尝试重新生成';
const COMPLIANCE_MESSAGE = '提示词或参考图未通过合规检测，调整后即可重新提交';

interface NodeGenerateFailedOverlayProps {
  /** false 时隐藏「重试」（合规类错误） */
  canRetry?: boolean;
  errorMessage?: string;
  onCancel: () => void;
  onRetry: () => void;
  cancelling?: boolean;
  retrying?: boolean;
}

/** SOURCE: zq 失败图标（破图 + 警告三角） */
function FailedIcon() {
  return (
    <svg
      className="node-gen-failed-icon"
      width="120"
      height="120"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect x="22" y="28" width="52" height="52" rx="6" stroke="#B8B8B8" strokeWidth="3" />
      <path
        d="M38 62l10-12 9 10 7-6 10 12"
        stroke="#B8B8B8"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="44" r="4" fill="#B8B8B8" />
      <path
        d="M50 84l18-40 18 40H50z"
        fill="#E8E8E8"
        stroke="#B8B8B8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M68 52l14 32H54l14-32z"
        fill="#CFCFCF"
        stroke="#A8A8A8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M68 66v10" stroke="#8A8A8A" strokeWidth="3" strokeLinecap="round" />
      <circle cx="68" cy="84" r="2.5" fill="#8A8A8A" />
    </svg>
  );
}

export function NodeGenerateFailedOverlay({
  canRetry = true,
  errorMessage,
  onCancel,
  onRetry,
  cancelling,
  retrying,
}: NodeGenerateFailedOverlayProps) {
  const detail =
    canRetry
      ? errorMessage?.trim() || DEFAULT_RETRY_MESSAGE
      : errorMessage?.trim() || COMPLIANCE_MESSAGE;

  return (
    <div
      className="node-gen-failed-overlay nodrag nopan"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <FailedIcon />
      <h5 className="node-gen-failed-title">生成未完成</h5>
      <div className="node-gen-failed-body">
        <p>{detail}</p>
        <p className="node-gen-failed-credit">本次未消耗积分</p>
      </div>
      <div className="node-gen-failed-actions">
        <Button
          type="text"
          loading={cancelling}
          icon={<UndoOutlined />}
          className="node-gen-failed-btn node-gen-failed-btn--cancel"
          onClick={onCancel}
        >
          返回修改
        </Button>
        {canRetry && (
          <Button
            type="text"
            loading={retrying}
            className="node-gen-failed-btn node-gen-failed-btn--retry"
            onClick={onRetry}
          >
            重试
          </Button>
        )}
      </div>
    </div>
  );
}
