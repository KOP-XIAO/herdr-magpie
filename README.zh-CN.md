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

[快速开始](#快速开始) · [核心功能](#核心功能) · [配置说明](#配置说明) · [面板内更新](#面板内更新) · [本地开发](#本地开发)

[English](README.md) · 简体中文

</div>

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

`herdr-magpie` 为 Herdr 提供原生 GPUI 侧栏面板与专属 `Magpie` 布局，方便你在终端工作区内实时查看模型请求路由、管理多账号剩余配额并排查重试详情。

## 快速开始

运行环境需安装 [Herdr](https://herdr.dev) 0.1.19 及以上版本，并连接本机 `127.0.0.1:3425`、经 `herdr-core` 接入的远端主机或 HTTPS 网关地址；也可以开启下方的离线演示模式直接预览界面。

### 1. 安装

**macOS / Linux**：

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows**（请在 Windows 原生 PowerShell 中执行，勿在 WSL 内运行）：

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

安装脚本与 `herdr-app` 使用相同的配置目录顺序：依次查找 `$HERDR_APP_HOME` 与 `$XDG_CONFIG_HOME/herdr-app`，未设置时在 macOS/Linux 下默认写入 `~/.config/herdr-app`，在 Windows 下默认写入 `%USERPROFILE%\.config\herdr-app`。若 Herdr 运行在 Windows 宿主机上，请在原生 PowerShell 中执行安装命令。

### 2. 切换 `Magpie` 布局

首次安装且 Herdr 正在运行时，安装脚本会自动切换到 `Magpie` 布局（执行单行远程安装命令前可先设置 `HERDR_MAGPIE_NO_SWITCH=1` 保留当前布局，本地运行 `install.sh` 或 `install.ps1` 时也可传入 `--no-switch`）。你也可以随时在 Herdr 中按下 `Ctrl+Shift+L`（或打开 **Settings -> Look -> Layout** 选择 **Magpie**），再点击右上角标签栏的 **Routing** 展开面板。

> [!TIP]
> **离线演示模式**：在 `~/.config/herdr-app/mods/routing/config.json`（Windows 为 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`，需保存为无 BOM UTF-8 编码）中写入 `{"demo": true}`，无需启动网关或配置凭据，即可离线预览路由拓扑界面、配额卡片与请求列表。

## 核心功能

- **实时路由拓扑**：直观展示请求从客户端发往上游账号的全过程。请求转发时脉冲沿曲线滑向目标账号，流式生成期间保持高亮；若上游报错，故障节点会闪烁红光并自动切往下一备选账号。
- **快捷切换模型、速度档位与配置方案**：右键支持 CLI 配置的左侧客户端胶囊（或点击 `⋯`），即可搜索过滤模型、切换当前模型与推理强度，或在支持服务档位的模型上调整速度档位（`Normal`、`Fast`、`Ultra`，对应 `magpie model tier`）。打开右上角网关菜单并点击 **Profiles** 即可查看与切换已保存的 Magpie 配置方案（`magpie profiles` / `magpie use`）。CLI 操作仅适用于 **Localhost** 与 **Herdr Host**（经 `herdr-core` 连接远端主机）下使用默认 `3425` 端口或由 `gateway.json` 自动发现端口、且目标机装有 `magpie` CLI 的实例，不支持 `Direct URL` 或手动指定自定义端口的实例。
- **多账号配额监控**：内置 236 个客户端与供应商图标，通过绿、金、红三色进度条展示剩余配额。折叠时显示双周期百分比摘要（如 `71% · 96%`），结合 `/v1/magpie/quotas/history` 估算配额消耗速率，支持拖拽排序，并在支持 CLI 控制时提供一键轮换账号与 WorkBuddy 每日签到；附属 `aside` 窗口独立展示，避免掩盖主配额耗尽状态。
- **请求追踪与隐私脱敏**：列表表头支持按 `active` 或 `err` 筛选，并在 `Shown` 模式下显示排队与工具并发数；单行展示耗时、提示词缓存命中与扣除首字延迟后的 `tok/s` 速度。展开任意请求行可查看提示词构成与阶段耗时条、每次重试的状态码与报错、候选路由、可点击过滤的项目目录标签以及一键复制详情。切换 `Masked` / `Shown` 模式可自动隐藏账号名、自定义诊断文本、配置方案名与非本机地址，该选择会在刷新与更新后保留，全新安装默认为 `Masked`。
- **用量页脚、明细弹窗与套餐标记**：页脚常驻展示当前会话调用数，并在 `Shown` 模式下展示 `1d` / `7d` / `30d` / `All` 的 Token 数与花费；点击页脚读数可展开近期趋势柱状图以及热门模型、客户端与账号排行弹窗（`Masked` 模式下自动隐藏用量、花费与套餐徽标）。在 `Shown` 模式下，Pro、Team、Ultra、Scale、VIP 等付费套餐与 API Key 账号（`API`）会显示紧凑徽标。
- **按 Space 记忆的 Sheet 布局**：配套 `Magpie` 布局按 Space 独立记住侧栏开关与宽度，支持折叠为窄轨并自动适配窄窗口。插件基于纯 QuickJS ESM 运行，无需安装 `node_modules`。

### 连线动效主题

鼠标悬停在拓扑卡片右下角即可实时切换 3 套连线动效（保存在 Herdr 本地存储中，也可在 `config.json` 中通过 `"stageStyle"` 固定）：

- **`Minimal`（默认）**：简洁呼吸曲线，空闲状态下无持续帧定时器开销。
- **`Stream`**：纤细流光灯丝与微粒火花沿活跃路由曲线滑行。
- **`Magpie`**：微缩喜鹊动画衔载请求数据包沿曲线往返飞行。

## 配置说明

点击面板顶栏右上角的网关下拉菜单（离线状态下也可打开），即可添加或切换网关目标：

- **Localhost**（`127.0.0.1:3425`，默认）：连接本机 Magpie 网关，并从 Magpie 配置目录（优先 `$XDG_CONFIG_HOME/magpie`，未设置时 macOS/Linux 默认为 `~/.config/magpie`，Windows 默认为 `%USERPROFILE%\.config\magpie`）自动读取 `gateway.json` 中的自定义端口与 `providers.json` 中的自定义供应商图标。
- **Herdr Host**（`herdr-core` 远端主机）：经 `herdr-core` 转发网关流量、配额查询与远端 CLI 操作，无需开放公网或局域网 `3425` 端口。菜单会自动列出 `hc machine ls` 中的主机供一键添加；未填端口时同样自动发现远端 `gateway.json` 端口，同一台主机运行多个实例时可填写自定义端口或 URL。
- **Direct URL**（本机或无密钥地址支持 `http://`，远端地址携带 Bearer 密钥时要求 `https://`）：直接连接局域网或安全隧道地址，可选填写网关 Bearer Key（保存在 `config.json` 中；对同一地址留空重新提交即可清除已保存密钥）。当远端或只读密钥访问 `/v1/magpie/trace` 返回 `HTTP 403` 时，面板会自动切换为 `/v1/magpie/route-events/snapshot` 与增量 `/v1/magpie/route-events` 轮询，同时保持配额与用量正常更新。

网关目标的增删与切换会自动写回 `~/.config/herdr-app/mods/routing/config.json`（Windows 为 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`），动效风格、配额折叠与排序以及通知静音状态保存在 Herdr 本地存储中。你也可以参考 `mods/routing/config.example.json` 手动编辑 `config.json`：

```json
{
  "activeGateway": "remote-my-host",
  "gateways": [
    {
      "id": "local",
      "kind": "local",
      "name": "Localhost",
      "baseUrl": "http://127.0.0.1:3425"
    },
    {
      "id": "remote-my-host",
      "kind": "remote",
      "remote": "my-host",
      "baseUrl": "http://127.0.0.1:3425"
    }
  ],
  "backgroundPolling": "all",
  "demo": false
}
```

- `stageStyle`（可选）：连线动效主题，支持 `"minimal"`（默认）、`"stream"` 或 `"magpie"`。在 `config.json` 中显式设置后，每次启动都会固定使用该值，覆盖面板内上次切换的记忆。
- `backgroundPolling`：面板隐藏时的后台轮询范围，可选 `"all"`（默认）、`"quota"` 或 `"off"`。仅在 Herdr 窗口可见且底栏通知 `Alerts` 开启时才在面板隐藏期间轮询，切为 `Muted` 时自动暂停。
- **Windows 编码提示**：Windows PowerShell 5.1 的 `Set-Content -Encoding UTF8` 会写入 BOM 头导致 JSON 解析失败。请使用无 BOM UTF-8 编辑器修改文件，或通过 `[IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding $false))` 初始化新文件。

## 面板内更新

发现新版本时，顶栏 **Magpie** 标题旁会亮起蓝点。将鼠标悬停在 **Magpie** 上查看当前版本，再移至版本号即可唤出版本胶囊：

- 有新版本时点击胶囊会自动从 GitHub 下载发布包、校验 `sha256` 摘要并热重载面板，原有的 `config.json`、配额折叠状态与自定义排序均保持不变；无新版本时点击胶囊可手动检查更新。
- 悬停版本号或胶囊会按需请求 GitHub Releases 展示近期更新说明，点击卡片内链接可在浏览器中打开 GitHub Releases 页面。
- 检查成功后每 6 小时最多向 GitHub `releases/latest` 发送一次无鉴权 `HEAD` 自动复查请求（网络失败时按 2 至 60 分钟退避重试，开启 `"demo": true` 时停用），全程不上传任何用户数据。

## 本地开发

运行测试与质量检查需安装 Node.js 22 及以上版本（`release-check.sh --ci` 已包含全量单测）：

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
./install.sh                                       # macOS / Linux 本地安装（Windows 请运行 .\install.ps1）
bash scripts/release-check.sh --ci                 # 语法、JSON、QuickJS 纯净度、文档检查与全量单测
HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs # 单独运行离线单测与跨版本更新矩阵测试
```

## 开源协议

基于 [MIT License](LICENSE) 开源。
