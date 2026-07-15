/**
 * [INPUT]: 依赖 react 的 PropsWithChildren
 * [OUTPUT]: 对外提供 MediaHoverHint 包裹层；标注态展示「点击添加标注」
 * [POS]: canvas 媒体节点 hover 提示，对齐原站 VN / hover-tip-wrapper（SOURCE se）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { PropsWithChildren } from 'react';

interface MediaHoverHintProps extends PropsWithChildren {
  /** 有可用媒体且非上传中时才展示提示 */
  visible?: boolean;
  /** 标记工具激活时文案切换（SOURCE: title:"点击添加标注"） */
  annotationMode?: boolean;
}

export function MediaHoverHint({
  children,
  visible = true,
  annotationMode = false,
}: MediaHoverHintProps) {
  if (!visible) return <>{children}</>;

  return (
    <div className="hover-tip-wrapper">
      {children}
      <span className="hover-tip-text">
        {annotationMode ? '点击添加标注' : '双击放大'}
      </span>
    </div>
  );
}
