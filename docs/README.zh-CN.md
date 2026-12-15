<h1 align="center">
  <img src="assets/pih-mark.svg" alt="Pih" width="76" />
  <br />
  Pih
</h1>

<p align="center">
  <strong>Pi 的原生桌面端</strong> · <strong>Pi's native desktop</strong>
</p>

<p align="center">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--only-0b0c0e?style=flat-square" alt="许可证：GPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/Pi-1.7.0%2B-0b0c0e?style=flat-square" alt="Pi 1.7.0 或更高版本" />
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-0b0c0e?style=flat-square" alt="macOS、Windows、Linux" />
  <img src="https://img.shields.io/badge/version-0.0.1-0b0c0e?style=flat-square" alt="版本 0.0.1" />
</p>

<p align="center">
  <sub><a href="../README.md">English</a> · 中文</sub>
</p>

<p align="center">
  <img src="assets/pih-hero.png" alt="Pih 桌面截图：侧栏中的项目、居中的 Pi 主对话与 Shell 卡片/输入框，以及右侧文件面板" width="960" />
</p>

Pih 是 [Pi](https://github.com/earendil-works/pi) 的原生桌面工作台。一个 Pi 主对话位于中心，文件、diff、预览和结果就在旁边。项目与工作树负责组织工作区；助手、自动任务和多任务协作退居第二层，不抢主界面。

## Pih 是什么

- **只运行 Pi。** Pih 通过 RPC 托管上游 Pi 编码智能体（Pi 1.7.0+）作为唯一引擎。没有默认智能体选择器，也不需要配置其他智能体。
- **桌面原生。** 面向 macOS、Windows、Linux 的 Electron 应用：真实磁盘工作区、真实 git 工作树，需要时随时打开真实终端。
- **基于 Orca (MIT)。** 沿用 Orca 成熟的布局、运行时与功能底座，并把信息层级围绕 Pi 重写。光学界面、主题与动效组件改编自 Obsidian Prism（GPL-3.0-only）。见下方「署名与许可证」。

## 功能

- **Pi 对话（Native Chat）。** 流式对话、工具调用、审批、内联可视化，以及为 Pi 打造的输入框：7 级思考强度、插话（Steer）或排队追问、斜杠命令、`!` Shell 模式、Extension UI、会话恢复、从回复处 Fork。
- **会话树。** 基于 Pi 会话树（`set_leaf` / `set_label`，Pi 1.7.0 RPC）的分支、Fork、回退（Rewind）与标签。
- **工作区与工作树。** 项目、工作区、git 工作树、文件夹工作区、多标签页与分屏、快速打开、会话恢复；SSH 主机与 Remote Pih Server 使用同一套界面。
- **产物与评审。** Monaco 编辑器、`@pierre/diffs` diff 视图、源代码管理、文件浏览器、Markdown 与图片预览、可发回 Pi 的行内 diff 批注、提交与 PR 流程。
- **Pi 助手、Items、自动任务。** Pi 助手（Bots 界面）、事项与收件箱，以及在仓库或工作区上按计划或事件运行 Pi 任务的自动化。
- **多任务协作。** 由协调者拆分 Pi 子任务（Pi subtasks），监督工作单元、消息与审批；可从界面或 `pih orchestration` 驱动。
- **Pi 生态与 Provider。** Provider 与登录、Skills、Extensions、Prompts、主题集中在同一个 Settings 入口；`pih` CLI 可驱动正在运行的应用或无头主机。
- **主题、光学与动效。** 默认主题为 Pih Monochrome；Obsidian Dark、Warm Charcoal、Daylight Crystal、Warm Alabaster 为可选的 Obsidian Prism 移植主题。光学令牌层（玻璃、光边、烟熏、切面晶体）与 Prism 光学材质始终开启，覆盖壳层、侧栏、标签页、卡片、对话、输入框、设置、命令面板与对话框；完整 Prism 配色的环境涟漪与默认开启的像素伙伴默认以 ultra/vivid 强度呈现。动效分级/弹簧、上下文药瓶（带回退圆环）、输入框内联切面晶体思考滑块、模型选择器材质、磨砂卡片光边与默认开启的平滑光标在所有主题下生效；伙伴与环境效果可在设置中关闭，减少动态效果始终优先。
- **Shell 与终端。** Shell 命令以结构化命令卡片呈现在输入框与对话时间线中（命令、退出码、耗时、可展开日志、复制、取消）。真实终端通过明确的「在终端中打开 / 切换到终端」按需使用，入口包括命令卡片、面板/标签菜单、命令面板、侧栏「高级」以及落地页/新标签菜单，同时新标签与落地页仍以 Pi 为先；现有终端面板与功能保持可用。
- **后续：Pih Mobile。** 移动端将在后续阶段成为独立的 Pih 应用。当前 `mobile/` 目录尚未改名，不属于本次桌面发布范围。

## 主题

<p align="center">
  <img src="assets/pih-themes.png" alt="Pih 引导页主题步骤：默认的 Pih Monochrome、Obsidian Dark、Warm Charcoal、Daylight Crystal、Warm Alabaster" width="960" />
</p>

Pih Monochrome 是默认基线：中性界面、细线边框，颜色只用于状态。四个 Prism 主题映射到同一套语义令牌，组件不按主题分叉。减少透明度与减少动效设置始终优先。

## 结构化 Shell 命令卡片

<p align="center">
  <img src="assets/pih-shell-card.png" alt="Pih 结构化 Shell 命令卡片：命令、exit 0、耗时、输出日志、复制与在终端中打开，位于输入框上方" width="960" />
</p>

Shell 执行是由 Pi RPC bash 与内部 PTY 支撑的桌面原生对象。长日志会折叠并可展开；状态只来自真实结果数据；需要交互式 Shell 时，「在终端中打开」把同一工作区交给完整 PTY 面板。Bots、工作单元等依赖 PTY 的功能继续使用内部 PTY。

## 截图与图示

<p align="center">
  <img src="assets/pih-architecture.svg" alt="Pih 架构：Electron 桌面的渲染进程与主进程、经 RPC 连接的 Pi 引擎、共享运行时与 CLI，以及 SSH 主机和 Remote Pih Server" width="960" />
</p>

<p align="center">
  <img src="assets/pih-hero-obsidian-dark.png" alt="Obsidian Dark 主题下的 Pih：Pi 对话、Shell 卡片与输入框" width="960" />
</p>

<p align="center">
  <img src="assets/pih-landing.png" alt="Daylight Crystal 主题下的 Pih 分屏落地页：从 Pi 开始、Browser、Markdown 与更多/打开终端" width="816" />
</p>

<p align="center">
  <img src="assets/pih-session-tree.png" alt="Obsidian Dark 主题下的 Pih 会话树面板" width="816" />
</p>

<p align="center">
  <img src="assets/pih-settings-appearance.png" alt="Obsidian Dark 主题下的设置外观主题预设" width="816" />
</p>

<p align="center">
  <img src="assets/pih-settings-assistants.png" alt="Daylight Crystal 浅色主题下的设置 Pi 助手" width="816" />
</p>

<p align="center">
  <img src="assets/pih-settings-companions.png" alt="设置中的伙伴（默认开启）与始终开启的 Prism 外观" width="816" />
</p>

本页界面图片是 `docs/assets/` 中的 **种子演示截图**，来自隐藏 Electron CDP 运行与一次性演示配置（绝不使用真实用户数据），覆盖 Pih Monochrome 明/暗与四个 Prism 移植主题预设。架构图仍为示意图（`pih-architecture.svg`）；文档站图示位于 `docs/site/public/docs/`。

## 快速开始

环境要求：

- macOS 13.4+、Windows 10/11（x64 或 ARM64）或现代 Linux 桌面
- Node.js 24 与 pnpm 12.18（与 `package.json` 一致）
- 运行工作区的主机上已安装 [Pi](https://github.com/earendil-works/pi) 1.7.0 或更高版本，并已登录你的 Provider

```bash
pnpm install

pnpm dev     # 开发模式，支持热更新与按工作树隔离的配置
pnpm start   # 桌面应用的预览构建
pnpm build   # 桌面构建：类型检查、打包与原生部分
```

说明：

- `pnpm dev` 启动 Electron 开发构建，并打印当前工作树的配置目录与端口。脚本或智能体启动应用时请设置 `ORCA_BACKGROUND_LAUNCH=1`，避免抢焦点。
- `pnpm build:electron-vite` 只构建 main/preload/renderer 打包产物；平台打包使用 `pnpm build:mac`、`pnpm build:win` 或 `pnpm build:linux`。
- 已发布的安装包（如有）见 [GitHub Releases](https://github.com/yu7dan/pih/releases)。
- Pi CLI 与 Provider 配置见文档站源码中的 [安装](site/content/docs/install.mdx) 与 [Pi 生态](site/content/docs/ecosystem/pi-ecosystem.mdx)。

## 文档

- **文档站源码** — [`site/README.md`](site/README.md)：Pi 优先的产品文档，覆盖安装、用 Pi 开始、Shell、会话树、工作区、评审、助手、自动任务、多任务协作、Pi 生态、CLI、设置、故障排查与署名。
- **English README** — [`../README.md`](../README.md)。
- **界面样式指南** — [`STYLEGUIDE.md`](STYLEGUIDE.md) 与 [`styleguide/components.md`](styleguide/components.md)。
- **品牌与设计决策** — [`BRAND_MAP.md`](BRAND_MAP.md)、[`PI_FIRST_DESIGN_LANGUAGE.md`](PI_FIRST_DESIGN_LANGUAGE.md)、[`PHASE1_DECISIONS.md`](PHASE1_DECISIONS.md)、[`PRISM_REUSE_PLAN.md`](PRISM_REUSE_PLAN.md)。
- **Prism 来源清单** — [`PRISM_ORIGIN.md`](PRISM_ORIGIN.md)。

## 架构简介

Pih 是 Electron 应用：React 19 渲染进程，加上通过 RPC 托管 Pi 引擎的主进程。

- **渲染进程** — Pi 对话、输入框、会话树、产物、Monaco、diff 视图、第二层界面（助手、自动任务、多任务协作）、设置、主题与光学原语。令牌位于 `src/renderer/src/assets/main.css`；Prism 主题与材质令牌位于 `src/renderer/src/assets/themes/`。
- **主进程** — 窗口、菜单、托盘、通知、IPC、运行时与守护进程生命周期、远程主机网关，以及 Pi RPC 会话托管。Pi 会话以上游 Pi（1.7.0+）进程运行，Pih 不修改也不替换 Pi。
- **共享运行时与 CLI** — `~/.pih` 下的配置与会话状态、内部 PTY 宿主，以及 `pih` 命令（无头主机使用 `pih serve`）。`pih orchestration`、`pih worktree`、`pih automations` 等命令驱动正在运行的运行时。
- **计算位置** — 默认本机工作区；其他机器可用 SSH 主机与 Remote Pih Server；非 git 项目可用文件夹工作区。

Phase 2 的 P0–P6 已合入 `main`：法律/品牌基础与 Pi 优先文案（P0）、Pih Monochrome 与四个 Prism 主题预设/光学令牌（P1）、动效与环境原语（P2）、输入框光学与结构化 Shell 卡片（P3）、对话流/产物/会话树打磨（P4）、第二层界面与伙伴（P5）、Pi 优先壳层、引导、命令面板与按需终端（P6），以及 Phase 2.1 的始终开启 Prism 光学、默认开启伙伴与完整 Prism 环境/动效。P7 文档与种子截图随本次一并交付；版本保持 `0.0.1`。

## 署名与许可证

Pih 作为结合作品按 **GPL-3.0-only** 授权（[LICENSE](../LICENSE)）。完整对应源码位于 [github.com/yu7dan/pih](https://github.com/yu7dan/pih)。

Pih 基于 **Orca (MIT)**（[github.com/stablyai/orca](https://github.com/stablyai/orca)，Copyright (c) 2026 Lovecast Inc.）。Orca 的 MIT 许可证文本保留在 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。

光学界面、主题、动效与伙伴组件改编自 **Obsidian Prism（GPL-3.0-only）**，作者 **RMvdesi**（[github.com/RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)，检视提交 `41c40706`，v1.1.0-beta.5）。Pih 不是 Obsidian Prism 的官方发行版，也不受 RMvdesi 背书。逐文件修改声明与来源清单记录在 [PRISM_ORIGIN.md](PRISM_ORIGIN.md)。

[Pi](https://github.com/earendil-works/pi) 是 Pih 托管的独立上游项目。Pih 不主张对 Pi 的所有权，Pi 本身适用其上游许可证。

完整声明、吸收的 MIT 组件、随附第三方许可证与非关联声明见 [LICENSE](../LICENSE)、[NOTICE](../NOTICE)、[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) 与 [PRISM_ORIGIN.md](PRISM_ORIGIN.md)。
