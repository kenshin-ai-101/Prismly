# MartSkill - Skild Art Workbench 视觉复刻

React 19 + Vite 6 + TypeScript + Ant Design 5 + Tailwind CSS 4 + @xyflow/react + Zustand + Framer Motion

<directory>
src/ - 应用源码 (4子目录: components, pages, services, store)
public/ - 静态资源
RECON/ - 逆向侦察产物（原站 bundle/CSS/截图）
</directory>

<config>
package.json - 依赖与脚本
vite.config.ts - Vite + Tailwind + 路径别名 @/
tsconfig.json - TypeScript 严格模式
</config>

## 路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/workbench` | 工作台 | Agent 输入 + 快速开始 + 最近项目 + 灵感广场 |
| `/canvas/:id` | 画布编辑器 | 独立全屏布局 + React Flow + 左侧 Agent 抽屉 |

## 运行

```bash
npm install
npm run dev    # http://127.0.0.1:5173/workbench
npm run build
```

## 复刻模式

视觉复刻 + 技术拆解（L6 SaaS，展示层可演示，后端 mock）

法则: 极简·稳定·导航·版本精确

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
