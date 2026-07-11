/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 WorkbenchFooter
 * [POS]: workbench 页脚链接区（SOURCE: 登录态 workbench 底部 footer）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export function WorkbenchFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--theme-border-base)] bg-[var(--theme-bg-base)] px-4 sm:px-8 py-8 text-xs text-[var(--theme-text-color-3)]">
      <div className="max-w-[1568px] mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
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
        © 2026 MartSkill Clone Demo · 本地学习演示，非官方产品
      </p>
    </footer>
  );
}
