<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img src="assets/logo-light.svg" width="64" height="64" alt="herdr-magpie logo" />
</picture>

# herdr-magpie

**面向 [Herdr](https://herdr.dev) 的 Magpie 实时路由拓扑、多账号配额监控与请求追踪插件。**

[![Release](https://img.shields.io/github/v/release/dorokuma/herdr-magpie?style=flat-square&labelColor=18181b&color=34d399)](https://github.com/dorokuma/herdr-magpie/releases)
[![Herdr Layout & Mod](https://img.shields.io/badge/herdr-layout%20%26%20mod-5e95d7?style=flat-square&labelColor=18181b)](https://herdr.dev)
[![GPUI Native](https://img.shields.io/badge/GPUI-native-d4b06a?style=flat-square&labelColor=18181b)](https://gpui-kit.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-a1a1aa?style=flat-square&labelColor=18181b)](LICENSE)

[快速开始](#快速开始) · [核心特性](#核心特性) · [离线演示](#离线演示) · [状态机](#路由脉冲状态机) · [配置与开发](#配置与开发指南)

[English](README.md) · 简体中文

</div>

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

## 核心特性

| | |
| --- | --- |
| **自适应拓扑与连线主题**<br>拓扑舞台按节点行数自动调节高度，左侧客户端胶囊显示应用图标并支持快捷切换模型与推理强度，活跃路由自动聚光高亮，提供 `Minimal`（默认）、`Stream`、`Magpie` 三套实时连线动效。 | **多账号配额监控**<br>内置 236 个客户端与供应商图标（146 个 `64x64` 彩色 PNG 与 90 个单色 SVG），以绿、金、红三色进度条直观展示剩余配额；折叠状态下汇总展示双周期剩余百分比（如 `71% · 96%`，多模型系订阅按系别图标分列），支持多账号完整展开与拖拽排序持久化。 |
| **缓存命中率与生成速率统计**<br>单行 `Requests` 表头汇总 `active · recent` 请求数与 `· 99% cached` 提示词缓存命中率，请求完成后扣除首字延迟（TTFT）估算净生成 `tok/s`（极短输出自动回退端到端速率），支持紧凑 `kind` 标签、逐次重试 HTTP 状态展开卡，并在多会话并发时通过 3px 无字色条区分会话来源（单会话自动隐藏）。 | **交互过滤与隐私脱敏**<br>悬停节点聚光关联连线，点击拓扑胶囊、行内标签或 3px 会话色条即可锁定过滤请求列表；支持一键切换 `Masked` / `Shown` 隐私模式，自动脱敏账号标识、自定义诊断标签与非回环网关地址。 |
| **适配 Space 的 Herdr Sheet 布局**<br>在 `Settings -> Look` 中提供专属 `Magpie` 布局选项，基于 Herdr `v0.1.20` Sheet 架构构建（圆角 `sheet`、`sheet-side` / `sheet-pane` 与 `bare: true` 无边框侧栏）；`tabs-routing` 按 Space 独立记忆侧栏状态，支持折叠为窄轨或完全隐藏，并自动适配窄窗口宽度。 | **零依赖运行与面板内自更新**<br>纯 QuickJS ESM 实现，无需安装 `node_modules`；内置基于 `sha256` 完整性校验的面板内一键更新，并提供零网络请求的离线演示模式。 |

## 动效主题切换

鼠标悬停在顶部拓扑卡片上时，右下角会浮现主题切换按钮，可即时切换三套连线动效（配置自动持久化至 `localStorage`，也可在 `~/.config/herdr-app/mods/routing/config.json` 中通过 `"stageStyle"` 指定）：

- **`Minimal`（默认）**：简洁呼吸曲线，空闲状态下无持续帧定时器开销。
- **`Stream`**：光纤流光脉冲沿活跃路由曲线定向滑行。
- **`Magpie`**：微缩喜鹊动画衔载请求数据包沿曲线往返飞行。

## 快速开始

运行环境需安装 [Herdr](https://herdr.dev) **>= 0.1.19**（`Magpie` 布局基于 Herdr `v0.1.20` Sheet 架构），并准备本机 `127.0.0.1:3425` 上的 Magpie 网关；也可通过 `herdr-core` 连接远端主机，或直接启用下方的离线演示模式。

### 1. 安装

**macOS / Linux**（在终端中执行）：

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows**（在 Windows 原生 PowerShell 中执行，请勿在 WSL 内运行）：

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

如需通过源码克隆安装，请参阅[目录结构与本地开发](#目录结构与本地开发)。

安装脚本与 `herdr-app` 采用一致的配置目录解析优先级：优先读取 `$HERDR_APP_HOME`，其次为 `$XDG_CONFIG_HOME/herdr-app`，未设置时在 Linux 与 macOS 下默认使用 `~/.config/herdr-app`，在 Windows 下默认使用 `%USERPROFILE%\.config\herdr-app`。若 Herdr 运行在 Windows 宿主机上，请直接在 Windows 原生 PowerShell 中执行安装命令；在 WSL 内运行 `install.sh` 仅会写入 WSL 内部配置目录。

### 2. 启用 `Magpie` 布局

在 Herdr 中按下 `Ctrl+Shift+L`（或依次打开 **Settings -> Look -> Layout** 并选择 **Magpie**），随后点击右上角标签栏中的 **Routing** 按钮即可展开面板。

<a id="离线演示"></a>

> [!TIP]
> **离线演示模式**：在 `~/.config/herdr-app/mods/routing/config.json` 中写入 `{"demo": true}`，无需连接网关或配置任何凭据，即可完整预览路由拓扑、配额卡片与请求追踪交互。

## 路由脉冲状态机

```mermaid
flowchart LR
    W["wait"] -->|"assigned try"| O["out"]
    O --> H["held / waitDone"]
    H -->|"status >= 400 且分配下一节点"| R["retry"]
    R --> H
    H -->|"done / 终止错误"| B["back"]
    B --> A["away"]
```

- **`wait` -> `out`**：Magpie 将请求分配至上游账号节点（`r.tries[i]`），去程脉冲沿 S 型贝塞尔曲线滑向目标槽位。
- **`held` / `waitDone`**：等待上游流式生成（`!tr.done`）期间，活跃连线通过 GPUI `.loop("opacity")` 保持柔和呼吸高亮。
- **`retry`**：单次尝试返回 `status >= 400` 且分配了下一备选节点时，失败胶囊触发抖动与 `#e26a6a` 红色闪烁，脉冲随即折返飞向下一槽位并重新进入 `held`。
- **`back` -> `away`**：请求完成（`r.done`）或遇到终止错误时，返程脉冲滑回左侧发起端，抵达后连线平滑淡出。

## 配置与开发指南

<details>
<summary><b>版本检测与面板内一键更新</b></summary>

当检测到新版本时，顶栏 **Magpie** 标题旁会亮起蓝色提示点。将鼠标悬停在 **Magpie** 标题上可查看当前已安装版本，继续移至版本号即可展开 **`↑ vX.Y.Z`** 更新按钮：

- **点击按钮**：存在已知更新时直接下载并安装；尚无缓存更新时立即向 GitHub 检查最新版本。
- **悬停按钮**：预览近期版本更新摘要，并支持一键在系统浏览器中打开完整发布说明。
- **校验与无损热更**：更新流程从 GitHub 下载对应版本归档包，完成 `sha256` 校验后由 Herdr 热重载面板，原有的 `mods/routing/config.json`、配额折叠状态及自定义排序均原样保留。

自动检查版本采用低频轮询与退避策略：

- **面板启动**：仅在距上次检查超过 6 小时时发起检查；若本地已缓存未安装的新版提示，将直接读取缓存立即展示，不产生多余请求。
- **运行期定时巡检**：按系统时钟每 6 小时检查一次，设备休眠唤醒后若已超期会立即补检。
- **失败退避重试**：网络异常时依次在 2 分钟、10 分钟、30 分钟后重试，随后转为每小时重试一次；网关恢复连通时也会立即触发重检。

每次版本检查仅由本机向 `github.com/dorokuma/herdr-magpie/releases/latest` 发送一次无鉴权 `HEAD` 请求，不携带任何 Token，也不上报用户数据；离线演示模式（`"demo": true`）下自动关闭版本检查。

顶栏双箭头同步按钮会同时刷新请求追踪与配额数据；**Agent Quota** 标题右侧的单箭头按钮仅单独刷新配额并更新配额时间戳。尚未内置更新按钮的早期版本，执行一次上方的一键安装命令即可完成升级。

</details>

<details>
<summary><b>多网关切换与远端主机配置</b></summary>

插件默认连接本机 `http://127.0.0.1:3425`，并读取 `~/.config/magpie/providers.json` 自动识别已配置的供应商。

点击顶栏右上角 **22px 一体化原生组合控件**左侧的网关切换区（集成状态圆点、无冗余端口后缀的当前主机名、下拉箭头 `chevron-down` 与右侧圆形双箭头 `sync` 刷新按钮；圆点绿色代表在线、灰色代表离线、红色代表配置异常，即使处于离线或 `config.json` 格式损坏状态也可正常打开），即可在面板内直接切换或添加网关：

- **Localhost**（`127.0.0.1:3425`，内置默认项）：连接本机 Magpie 网关，支持从 `gateway.json` 自动发现自定义回环端口。
- **Herdr Host**（经 `herdr-core` 隧道透传）：通过 `herdr-core` 将网关轮询、配额查询及 `gateway.json` / `providers.json` 探测转发至已注册的远端主机，无需在公网或局域网暴露 `3425` 端口。添加表单提供可选的 `Port / URL` 字段，留空时自动探测远端 `gateway.json`，填入端口（如 `4525` 或 `:4525`）或完整 URL 可在同一台远端主机上纳管多个 Magpie 实例；打开菜单时还会自动读取 `hc machine ls --json` 生成快捷添加标签。
- **Direct URL**（`http://` 或 `https://` 直连）：直接访问局域网或安全隧道暴露的 Magpie 地址（支持 `host:port` 或完整 URL）；开启 `Masked` 隐私模式后自动隐藏非回环域名与 IP。

面板内的网关切换与增删操作采用原子写盘更新 `mods/routing/config.json`，完整保留 `stageStyle`、`backgroundPolling`、`demo` 等顶层配置；旧版单目标配置（仅含 `"remote"` 或 `"baseUrl"`）会自动迁移至多网关结构并保留 `Localhost` 选项。

你也可以基于 `config.example.json` 手动创建并编辑 `~/.config/herdr-app/mods/routing/config.json`：

```bash
cp ~/.config/herdr-app/mods/routing/config.example.json \
   ~/.config/herdr-app/mods/routing/config.json
```

```json
{
  "remote": "my-remote-machine",
  "label": "my-remote-machine · 127.0.0.1:3425",
  "baseUrl": "http://127.0.0.1:3425",
  "activeGateway": "remote-my-remote-machine",
  "gateways": [
    {
      "id": "local",
      "kind": "local",
      "name": "Localhost",
      "baseUrl": "http://127.0.0.1:3425"
    },
    {
      "id": "remote-my-remote-machine",
      "kind": "remote",
      "remote": "my-remote-machine",
      "baseUrl": "http://127.0.0.1:3425"
    }
  ],
  "demo": false,
  "backgroundPolling": "all"
}
```

当 `"remote"` 指向远端主机的回环地址（`127.0.0.1:3425`、`localhost:3425` 或 `[::1]:3425`）时，右键左侧客户端胶囊（或点击胶囊上的 `⋯`）切换模型或推理强度，同样会经 `herdr-core` 在该远端主机上调用 `magpie` CLI 完成配置下发。`"backgroundPolling"` 支持 `"all"`（默认）、`"quota"` 与 `"off"` 三档，用于控制面板隐藏期间的后台轮询范围。

Windows 默认配置文件路径为 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`（若设置了 `HERDR_APP_HOME` 或 `XDG_CONFIG_HOME`，则位于对应安装目录下的 `mods\routing\config.json`）。由于 Windows PowerShell 5.1 的 `Set-Content -Encoding UTF8` 会写入带 BOM 的 UTF-8 头导致 JSON 解析报错，建议在 PowerShell 中使用无 BOM UTF-8 方式初始化配置：

```powershell
[IO.File]::WriteAllText("$env:USERPROFILE\.config\herdr-app\mods\routing\config.json", '{"remote":"my-remote-machine","label":"my-remote-machine · 127.0.0.1:3425","baseUrl":"http://127.0.0.1:3425","demo":false}', (New-Object Text.UTF8Encoding $false))
```

注意：`WriteAllText` 会整体覆盖 `config.json`，仅适用于新建配置文件；若原文件已包含 `stageStyle` 或 `gateways` 等设置，请使用支持无 BOM UTF-8 的编辑器直接修改原文件。

</details>

<a id="目录结构与本地开发"></a>

<details>
<summary><b>目录结构与本地开发</b></summary>

```text
herdr-magpie/
├── assets/
│   ├── logo-dark.svg               # GitHub 深色模式 Logo
│   └── logo-light.svg              # GitHub 浅色模式 Logo
├── layouts/
│   ├── Magpie.json                 # 基于 Herdr v0.1.20 Sheet 架构、集成 bare Routing 侧栏的布局
│   ├── Magpie.svg                  # 矢量布局预览缩略图
│   └── Magpie.png                  # Settings -> Look 位图预览缩略图
├── mods/
│   ├── routing/
│   │   ├── main.js                 # 根视图、顶栏 22px 组合控件与请求列表容器
│   │   ├── gateway.js              # 多网关配置、自动发现、hc 远端透传与演示数据加载
│   │   ├── popovers.js             # 网关切换菜单、添加主机表单、Agent 菜单与悬停卡片
│   │   ├── quota.js                # Agent Quota 面板、多模型系双周期汇总与折叠/排序持久化
│   │   ├── requests.js             # 请求行渲染、kind/标签过滤、3px 会话色条与展开详情
│   │   ├── stage.js                # 自适应拓扑舞台、贝塞尔连线与飞鸟/流光动效
│   │   ├── updater.js              # GitHub 版本检查、更新日志缓存与 sha256 校验自更新
│   │   ├── utils.js                # 主题调色板、图标与会话源解析、URL 校验与隐私脱敏
│   │   ├── mod.json                # Herdr mod 清单
│   │   ├── VERSION                 # 随包分发的版本号元数据
│   │   ├── route.svg               # 路由分叉图标
│   │   ├── config.example.json     # 本机/远端 Magpie 网关配置示例
│   │   ├── demo.json               # 离线演示与截图用合成数据
│   │   └── icons/                  # 236 个内置客户端/供应商图标（146 个 64x64 PNG + 90 个单色 SVG）及界面图标
│   └── tabs-routing/
│       ├── main.js                 # Sheet 标签栏：按 Space 记忆面板开关与窄窗口宽度分配
│       ├── sidebar.js              # 侧栏窄轨/隐藏模式、宽度记忆与左边距联动
│       ├── mod.json                # Herdr tabs-routing mod 清单
│       ├── foot-left.svg           # 激活标签左下角反圆角底脚图标
│       ├── foot-right.svg          # 激活标签右下角反圆角底脚图标
│       └── win-*.svg               # 窗口控制按钮图标
├── tests/                          # 离线与线上校验测试套件（node --test）
├── scripts/release-check.sh        # CI 与发布完整性校验门禁
├── install.sh                      # Linux 与 macOS 安装及校验脚本
└── install.ps1                     # Windows PowerShell 安装及校验脚本
```

在 Linux 或 macOS 上克隆仓库并运行 `./install.sh`（将 `layouts/` 与 `mods/` 安装至 Herdr 配置目录，并在已安装 Herdr 时自动执行 `herdr-app check`）：

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
chmod +x install.sh
./install.sh
```

在 Windows 上克隆仓库并在 PowerShell 中执行安装脚本：

```powershell
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
.\install.ps1
```

在本地运行完整离线测试套件与发布质量门禁：

```bash
HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs
bash scripts/release-check.sh --ci
```

</details>

## 开源协议

基于 [MIT License](LICENSE) 开源。
