/**
 * [INPUT]: 依赖 Logo
 * [OUTPUT]: 对外提供 WorkbenchFooter
 * [POS]: workbench 页脚链接区（SOURCE: 登录态 workbench 底部 footer）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Logo } from '@/components/shared/Logo';

export function WorkbenchFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--theme-border-base)] bg-[var(--theme-bg-base)] px-4 sm:px-8 py-8 text-xs text-[var(--theme-text-color-3)]">
      <div className="max-w-[1568px] mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
        <div className="col-span-2 md:col-span-1 flex flex-col gap-3">
          <Logo height={20} />
          <p className="text-[var(--theme-text-color-2)] leading-relaxed">
            一站式 AI 设计平台，为电商而生。
          </p>
        </div>
        <div>
          <p className="text-[var(--theme-text-color)] font-medium mb-2">帮助与支持</p>
          <ul className="space-y-1">
            <li><a href="#" className="hover:text-[var(--theme-text-color)]">新手指南</a></li>
          </ul>
        </div>
        <div>
          <p className="text-[var(--theme-text-color)] font-medium mb-2">公司</p>
          <ul className="space-y-1">
            <li><a href="#" className="hover:text-[var(--theme-text-color)]">使用条款</a></li>
            <li><a href="#" className="hover:text-[var(--theme-text-color)]">隐私政策</a></li>
          </ul>
        </div>
        <div>
          <p className="text-[var(--theme-text-color)] font-medium mb-2">社交媒体</p>
          <ul className="space-y-1">
            <li><a href="#" className="hover:text-[var(--theme-text-color)]">小红书</a></li>
            <li><a href="#" className="hover:text-[var(--theme-text-color)]">抖音</a></li>
          </ul>
        </div>
      </div>
      <p className="max-w-[1568px] mx-auto mt-6 text-center">
        © 2026 深圳思故得科技有限公司 版权所有 |
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-[var(--theme-text-color)] mx-1">
          粤ICP备2026054995号-1
        </a>
        |
        <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=44030002013777" target="_blank" rel="noreferrer" className="hover:text-[var(--theme-text-color)] mx-1">
          粤公网安备44030002013777号
        </a>
      </p>
    </footer>
  );
}
