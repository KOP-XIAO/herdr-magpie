<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img src="assets/logo-light.svg" width="64" height="64" alt="herdr-magpie logo" />
</picture>

# herdr-magpie

**看得见每一次 LLM 路由：[Herdr](https://herdr.dev) 的实时路由拓扑、配额监控与请求追踪面板。**

[![Release](https://img.shields.io/github/v/release/dorokuma/herdr-magpie?style=flat-square&labelColor=18181b&color=34d399)](https://github.com/dorokuma/herdr-magpie/releases)
[![Herdr Layout & Mod](https://img.shields.io/badge/herdr-layout%20%26%20mod-5e95d7?style=flat-square&labelColor=18181b)](https://herdr.dev)
[![GPUI Native](https://img.shields.io/badge/GPUI-native-d4b06a?style=flat-square&labelColor=18181b)](https://gpui-kit.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-a1a1aa?style=flat-square&labelColor=18181b)](LICENSE)

[快速开始](#快速开始) · [核心特性](#核心特性) · [离线演示](#离线演示) · [状态机](#路由脉冲状态机)

[English](README.md) · 简体中文

</div>

---

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

## 核心特性

| | |
| --- | --- |
| **自适应拓扑与可切换动效**<br>随行数自适应高度、左侧客户端图标、活跃路由聚光高亮，以及三套可切换连线动效（`Minimal` 默认 / `Stream` / `Magpie`）。 | **多账号配额监控**<br>内置 87 个品牌图标、绿/金/红剩余百分比条，折叠时 `71% · 96%` 短·长窗口读数（多模型系订阅按系别图标分列展示）；多账号全量列举，拖拽重排自动持久化。 |
| **缓存命中与智能 `tok/s`**<br>单行 `Requests` 计数头（`active · recent`）、`· 99% cached` 提示词缓存命中率、完成后按生成时长估算 `tok/s`（短尾自动回退端到端速率）、逐次尝试 HTTP 状态展开卡，并在多对话并发时以极简 3px 无字颜色条区分不同对话（单对话自动隐藏）。 | **交互聚焦与隐私保护**<br>悬停聚光连线、点击胶囊或 3px 对话颜色条锁定并过滤请求流、一键 `Masked` / `Shown` 账号脱敏。 |
| **感知 Space 的 Herdr Sheet 布局**<br>一等公民 `Magpie` 布局卡（Settings → Look），基于 Herdr `v0.1.20` Sheet 构建（圆角 `sheet`、`sheet-side` / `sheet-pane`、`bare: true` 面板）；`tabs-routing` 按 Space 记忆侧栏状态、可折叠/隐藏，并自适应窄窗口。 | **零依赖与自更新**<br>纯 ESM、零 `node_modules`；面板内 `sha256` 校验一键更新；零网络离线演示模式。 |

## 动效主题切换

鼠标悬停在顶部路由卡片上时，右下角会浮出主题切换按钮，可实时切换三套连线动效（自动记忆到 `localStorage`，也可在 `~/.config/herdr-app/mods/routing/config.json` 中通过 `"stageStyle"` 指定）：

- **`Minimal`（默认）**：极简呼吸连线，无额外帧循环开销。
- **`Stream`**：光纤流光束沿活跃连线往返滑动。
- **`Magpie`**：飞鸟动效，小喜鹊衔着数据包沿曲线往返飞行。

## 快速开始

需要 [Herdr](https://herdr.dev) **>= 0.1.19**（`Magpie` 布局使用 Herdr `v0.1.20` Sheet 架构）与本机 `127.0.0.1:3425` 上的 Magpie 网关——也可以经 `herdr-core` 连接远端主机，或直接打开下方的离线演示。

### 1. 安装

**macOS / Linux** —— 在终端中粘贴：

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows** —— 在 PowerShell 中粘贴（Windows 原生 PowerShell，不是 WSL）：

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

想用 clone 方式安装？见[目录结构与本地开发](#目录结构与本地开发)。

安装脚本按 `herdr-app` 自身的规则解析配置目录：优先 `$HERDR_APP_HOME`，其次 `$XDG_CONFIG_HOME/herdr-app`，否则 Linux 与 macOS 为 `~/.config/herdr-app`、Windows 为 `%USERPROFILE%\.config\herdr-app`。如果你的 Herdr 运行在 Windows 宿主机上，请在 Windows 原生 PowerShell 中运行安装脚本——在 WSL 中运行 `install.sh` 只会安装给同样运行在 WSL 内的 Herdr。

### 2. 切换到 `Magpie` 布局

在 Herdr 中按 `Ctrl+Shift+L`（或打开 **Settings → Look → Layout** 点击 **Magpie**），再点击右上角标签栏的 **Routing** 按钮。

<a name="离线演示"></a>

> [!TIP]
> **离线演示模式** — 在 `~/.config/herdr-app/mods/routing/config.json` 中写入 `{"demo": true}`，即可零网络、零凭据预览完整舞台。

## 路由脉冲状态机

```mermaid
flowchart LR
    W["wait"] -->|"assigned try"| O["out"]
    O --> H["held / waitDone"]
    H -->|"status ≥ 400 且有下一槽位"| R["retry"]
    R --> H
    H -->|"done / 终止错误"| B["back"]
    B --> A["away"]
```

- **`wait` → `out`**：Magpie 将请求分配给某个上游账号（`r.tries[i]`），去程脉冲沿 S 型曲线滑向目标槽位。
- **`held` / `waitDone`**：等待上游生成（`tr.done`）期间，连线以 GPUI `.loop("opacity")` 缓缓呼吸。
- **`retry`**：某次尝试 `status >= 400` 且存在下一槽位时，失败的胶囊抖动、红闪 `#e26a6a`，弧线折返至下一槽位并再次进入 `held`。
- **`back` → `away`**：`r.done` 或终止错误触发返程脉冲滑回发起方，抵达后连线淡出。

## 更多配置与详情

<details>
<summary><b>自动检查与面板内一键更新</b></summary>

**Magpie** 标题上的蓝点表示已发现新版。把鼠标悬停在标题上可查看已安装版本，再移到
版本号上即可看到 **`↑ vX.Y.Z`** 按钮。点击可安装已发现的新版，或在尚无已知新版时
向 GitHub 查版。停留在按钮上可查看近期更新日志，也可在本机浏览器中打开完整日志。
更新会从 GitHub 下载发布包、校验 `sha256`，并由 Herdr 重载面板。
`mods/routing/config.json`、折叠状态和排序都会保留。

检查新版本的时机：

- 面板启动时，仅当距上次检查超过 6 小时（已知的更新会直接从缓存结果显示，不重复请求）；
- 运行期间每 6 小时一次，按系统时钟计算，所以笔记本休眠唤醒后会立刻补查；
- 检查失败后依次在 2、10、30 分钟后重试，之后每小时一次；网关恢复可达时也会立刻重试。

一次检查只是从本机向 `github.com/dorokuma/herdr-magpie/releases/latest` 发一个 `HEAD`
请求，不上传任何数据、不需要 token；演示模式下从不检查。

顶栏同步按钮会刷新请求追踪和配额。**Agent Quota** 标题旁的单箭头按钮只刷新配额，
并更新配额时间戳。

未带该按钮的旧版安装，按上面的两行安装命令手动更新一次即可。

</details>

<details>
<summary><b>多网关切换与远端 Magpie 配置</b></summary>

默认连接本机 `http://127.0.0.1:3425`，并读取 `~/.config/magpie/providers.json` 来发现已安装的供应商。

随时点击顶栏右上角**一体化 22px 原生组合控件**中的网关切换区（状态圆点 + 主机名 + 下拉箭头 `chevron-down` 与圆形双箭头刷新按钮 `sync` 融为同一控件；圆点在线为绿、离线为灰、配置报错为红，不附带多余端口号后缀；离线或 `config.json` 异常时同样可用），即可直接在面板内切换或新增网关目标：

- **Localhost**（`127.0.0.1:3425`，内置常驻）—— 连接本机 Magpie 网关，并支持从 `gateway.json` 自动发现非默认回环端口。
- **Herdr Host**（经 `herdr-core` 转发）—— 将网关轮询、配额查询及 `gateway.json` / `providers.json` 发现转发至 `herdr-core` 已注册的远端主机执行，无需暴露 `3425` 端口。紧凑且带聚焦高亮的 **Herdr Host** 添加表单提供可选 `Port / URL` 输入框——留空继续自动发现远端 `gateway.json`，填入端口号（如 `4525` 或 `:4525`）或完整 URL 即可在同一台远程机上同时管理多个 Magpie 实例；菜单打开时也会读取 `hc machine ls --json` 提供一键快捷添加标签。
- **Direct URL**（`http://` 或 `https://` 直连）—— 直接连接局域网或隧道暴露的 Magpie 地址（支持 `host:port` 或完整 URL）；开启 `Masked` 隐私脱敏时自动隐藏非回环域名与 IP。

面板内的切换与增删会原子写回 `mods/routing/config.json`，并保留 `stageStyle`、`backgroundPolling`、`demo` 等既有字段；旧版单目标配置（仅含顶层 `"remote"` 或 `"baseUrl"`）会自动无损迁移并保留 `Localhost` 项。

也可以手动复制 `config.example.json` 并编辑 `~/.config/herdr-app/mods/routing/config.json`：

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

当 `"remote"` 连接远端主机的 `127.0.0.1:3425`（或 `localhost:3425` / `[::1]:3425`）时，右键客户端胶囊切换模型或推理强度也会经 `herdr-core` 在该远端主机上执行 `magpie` CLI。此外，`config.json` 还支持 `"backgroundPolling": "all" | "quota" | "off"`（默认 `"all"`），用于控制面板隐藏时的后台轮询策略。

在 Windows 上，配置文件位于 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`。在 PowerShell 中可用单行无 BOM UTF-8 写入（PowerShell 5.1 的 `Set-Content -Encoding UTF8` 会写入 UTF-8 BOM 导致 JSON 解析失败，多行 Here-String 粘贴易出错）：

```powershell
[IO.File]::WriteAllText("$env:USERPROFILE\.config\herdr-app\mods\routing\config.json", '{"remote":"my-remote-machine","label":"my-remote-machine · 127.0.0.1:3425","baseUrl":"http://127.0.0.1:3425","demo":false}', (New-Object Text.UTF8Encoding $false))
```

注意：示例路径 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json` 仅适用于默认安装目录；若设置了 `HERDR_APP_HOME` 或 `XDG_CONFIG_HOME`（见上方安装章节的路径优先级说明），请将目标路径改为对应安装目录下的 `mods\routing\config.json`。

注意：`WriteAllText` 会替换整个 `config.json` 文件——仅在新建配置或有意整体覆盖时使用；若文件中已配置 `stageStyle` 等其他字段，请直接编辑原文件以保留现有设置。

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
│   ├── Magpie.json                 # 基于 Herdr v0.1.20 Sheet、集成 bare Routing 侧栏的布局
│   ├── Magpie.svg                  # 矢量布局预览缩略图
│   └── Magpie.png                  # Settings -> Look 的位图预览缩略图
├── mods/
│   ├── routing/
│   │   ├── main.js                 # 根视图、顶栏 22px 组合控件与请求列表框架
│   │   ├── gateway.js              # 多网关配置、自动发现、hc 转发与演示数据加载
│   │   ├── popovers.js             # 网关切换菜单、聚焦高亮添加表单、Agent 与悬停浮层
│   │   ├── quota.js                # Agent Quota 面板、多模型系双窗读数与折叠/拖拽持久化
│   │   ├── requests.js             # 请求行渲染、3px 无字对话颜色条、展开详情与诊断复制
│   │   ├── stage.js                # 自适应拓扑舞台、贝塞尔连线与飞鸟/流光动效
│   │   ├── updater.js              # GitHub 版本检测、更新日志缓存与 sha256 原子自更新
│   │   ├── utils.js                # 常量、配色与对话源解析、URL 校验与脱敏工具
│   │   ├── mod.json                # Herdr mod 清单
│   │   ├── VERSION                 # 随包分发版本号元数据
│   │   ├── route.svg               # 路由节点分叉图标
│   │   ├── config.example.json     # 可选的本机/远端 Magpie 网关配置
│   │   ├── demo.json               # 离线预览与截图用的虚构数据
│   │   └── icons/                  # 87 个内置品牌图标（SVG + 64x64 PNG）及界面 SVG（sync、chevron-down、server 等）
│   └── tabs-routing/
│       ├── main.js                 # Sheet 标签栏：按 Space 记忆面板切换与窄窗口宽度预算
│       ├── sidebar.js              # 侧栏轨道/隐藏模式、宽度记忆与左边距联动
│       ├── mod.json                # Herdr tabs-routing mod 清单
│       ├── foot-left.svg           # 激活标签左下角反圆角贴底件
│       ├── foot-right.svg          # 激活标签右下角反圆角贴底件
│       └── win-*.svg               # 自包含的窗口控制图标
├── tests/                          # node --test tests/*.test.mjs（见 tests/README.md）
├── scripts/release-check.sh        # 发布门禁
├── RECIPE.md                       # Herdr 布局与 mod 构建规范
├── install.sh                      # 一键安装与校验脚本（Linux 与 macOS）
└── install.ps1                     # 一键安装与校验脚本（Windows）
```

克隆仓库并运行 `./install.sh`（把 `layouts/` 与 `mods/` 拷入 `~/.config/herdr-app`，并用 `herdr-app check` 校验两个 mod）：

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
chmod +x install.sh
./install.sh
```

Windows 下同样克隆仓库，在 PowerShell 中运行安装脚本（装入 `%USERPROFILE%\.config\herdr-app`）：

```powershell
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
.\install.ps1
```

离线测试套件：`node --test tests/*.test.mjs`（见 `tests/README.md`）；Herdr 布局与 mod 构建规范见 `RECIPE.md`。

</details>

## 开源协议

基于 [MIT License](LICENSE) 开源。
