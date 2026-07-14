/**
 * [INPUT]: 依赖 Logo、WorkbenchFooterIcons
 * [OUTPUT]: 对外提供 WorkbenchFooter
 * [POS]: workbench 页脚，对齐原站 kV app-footer 结构与文案
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Logo } from '@/components/shared/Logo';
import { DouyinIcon, XiaohongshuIcon } from '@/components/workbench/WorkbenchFooterIcons';

const HELP_LINKS = [
  {
    label: '新手指南',
    href: 'https://vcn6wd99o1t0.feishu.cn/docx/O5BhdKc60ohiOexZd8OcLXsEnOh',
  },
];
const COMPANY_LINKS = [
  { label: '使用条款', href: '/terms' },
  { label: '隐私政策', href: '/privacy' },
];
const SOCIAL_LINKS = [
  {
    label: '小红书',
    href: 'https://www.xiaohongshu.com/user/profile/69ba03bc000000003201eaf8',
    icon: XiaohongshuIcon,
  },
  {
    label: '抖音',
    href: 'https://v.douyin.com/dtUoj6OMg1U/',
    icon: DouyinIcon,
  },
];

export function WorkbenchFooter() {
  return (
    <footer className="app-footer">
      <div className="app-footer-top">
        <div className="content-wrapper app-footer-top-content">
          <div className="app-footer-brand">
            <Logo height={50} vertical />
            <p className="app-footer-tagline">一站式 AI 设计平台，为电商而生。</p>
          </div>
          <nav className="app-footer-nav">
            <div className="app-footer-nav-col">
              <h4 className="app-footer-nav-title">帮助与支持</h4>
              <ul className="app-footer-nav-list">
                {HELP_LINKS.map((item) => (
                  <li key={item.label}>
                    <a href={item.href} target="_blank" rel="noreferrer" className="app-footer-link">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="app-footer-nav-col">
              <h4 className="app-footer-nav-title">公司</h4>
              <ul className="app-footer-nav-list">
                {COMPANY_LINKS.map((item) => (
                  <li key={item.label}>
                    <a href={item.href} className="app-footer-link">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="app-footer-nav-col">
              <h4 className="app-footer-nav-title">社交媒体</h4>
              <ul className="app-footer-nav-list">
                {SOCIAL_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.label}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="app-footer-link"
                      >
                        <Icon className="w-5 h-5" />
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>
        </div>
      </div>
      <div className="app-footer-bottom content-wrapper">
        <p className="app-footer-copy">
          <span>© 2026 深圳思故得科技有限公司 版权所有 |</span>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">
            粤ICP备2026054995号-1
          </a>
          <span>|</span>
          <a
            href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=44030002013777"
            target="_blank"
            rel="noreferrer"
            className="app-footer-beian-link"
          >
            <img src="/images/beian-icon.png" alt="" className="app-footer-beian-icon" />
            粤公网安备44030002013777号
          </a>
        </p>
      </div>
    </footer>
  );
}
