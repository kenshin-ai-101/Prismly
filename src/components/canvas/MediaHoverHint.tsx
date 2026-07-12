/**
 * [INPUT]: 依赖 react 的 PropsWithChildren
 * [OUTPUT]: 对外提供 MediaHoverHint 包裹层，hover 时展示「双击放大」
 * [POS]: canvas 媒体节点 hover 提示，对齐原站 VN / hover-tip-wrapper
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { PropsWithChildren } from 'react';

interface MediaHoverHintProps extends PropsWithChildren {
  /** 有可用媒体且非上传中时才展示提示 */
  visible?: boolean;
}

export function MediaHoverHint({ children, visible = true }: MediaHoverHintProps) {
  if (!visible) return <>{children}</>;

  return (
    <div className="hover-tip-wrapper">
      {children}
      <span className="hover-tip-text">双击放大</span>
    </div>
  );
}
