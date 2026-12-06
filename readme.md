# AIHealth 装备健康管理系统

面向工业装备（车辆 / 发动机）的健康管理演示系统：监测、诊断、预测性维护与 3D 可视化，是后续对照需求优化的演示基线。

## 界面预览

**官网首页**（`npm run dev` 根路径 `/` 直达；「预约演示」进入应用）

![官网首页](docs/images/landing.png)

**应用启动 loading**（深蓝金皮肤，应用挂载后自动消失）

![启动 loading](docs/images/loading.png)

**应用主页**（综合态势大盘）

![应用主页](docs/images/app-home.png)

## 功能特性

- **监测**：装备运行指标实时监测、告警
- **诊断**：基于诊断规则的故障定位
- **评估与预测**：健康评分、剩余寿命预测
- **维护**：维护计划与工单管理
- **报告**：健康分析闭环报告（含可信提示 TrustNotice）
- **3D 可视化**：车辆 / 发动机三维视图、拓扑图、趋势图（Three.js）
- **知识库 / 模型 / 数据治理 / 系统管理**：领域模块视图

## 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | Vue 3.5 + TypeScript + Pinia + vue-router |
| 构建 | Vite 8 |
| 桌面壳 | Electron 39（`electron/main.cjs`，启动加载 `dist/landing.html`，点「预约演示」进入 `dist/index.html` 应用） |
| 3D 渲染 | Three.js 0.187 |
| 测试 | Node 内置 test runner（`--experimental-strip-types`） |
| 打包 | @electron/packager → Windows x64 |

领域逻辑与 UI 分离：`src/domain/` 为纯 TS 业务层（健康评分、诊断规则、寿命预测、可训练健康模型等），`src/views/`、`src/components/` 只做展示接线。

## 目录结构

```
├── electron/            # Electron 主进程（main.cjs）
├── src/
│   ├── views/           # 页面视图（Dashboard / Monitoring / Diagnosis / …）
│   ├── components/      # 3D 与图表组件（Vehicle3DViewer / Engine3DViewer / TrendChart / …）
│   ├── domain/          # 领域业务逻辑（healthScore / diagnosisRules / lifePrediction / …）
│   ├── data/            # 演示数据生成
│   ├── stores/          # Pinia 状态（demo 演示流程）
│   └── router/          # 路由
├── tests/               # 领域逻辑单元测试（16 个）
├── docx/                # 文档
├── dist/                # Vite 构建产物（Electron 加载此目录）
└── release/             # Windows 打包产物
```

## 运行方式

前置：Node ≥ 24.0.0，先 `npm install`。

| 场景 | 命令 |
|------|------|
| 浏览器开发模式 | `npm run dev` → http://127.0.0.1:4173/（根路径即官网，应用从 `/index.html` 进入） |
| Electron 桌面模式 | `npm run build` 后 `npx electron .`（启动显示官网） |
| 运行测试 | `npm test` |
| 打包 Windows | `npm run package:windows` → `release/AIHealth-v1.3.1-win32-x64/` |

## Git 版本记录

主开发分支 `aihealth-claude`（自 `master` 的 `c4969c0` 切出，两者直线历史）：

| 提交 | 日期 | 说明 | 标签 |
|------|------|------|------|
| `151fc7d` | 2026-12-01 | codex初版：冻结本地演示实现，作为对照需求优化的基线 | v1.0 |
| `e0705b6` | 2026-12-02 | v1.1 cursor交流修改版：健康分析闭环、可信提示与配套测试 | — |
| `1f24af9` | 2026-12-04 | v1.1 cursor现场完善版本 | v1.1 |
| `c4969c0` | 2026-12-05 | v1.2 claude+ds管理：新增 readme.md 项目介绍与版本记录（master 头） | v1.2 |
| `782315c` | 2026-12-05 | 换肤：军绿改深海军蓝，保留金色点缀与语义状态色 | v1.2 |
| `7274327` | 2026-12-06 | v1.3 ds完善loading展示页面：官网 landing、loading 启动画面 | v1.3 |
| `cf95892` | 2026-12-06 | 打包脚本修正：排除数据与过程目录，输出目录带版本号 | — |
| `44567ee` | 2026-12-06 | v1.3.1 修正打包异常，默认exe启动程序指向loading（HEAD） | v1.3.1 |
