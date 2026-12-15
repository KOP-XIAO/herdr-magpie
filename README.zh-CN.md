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

`herdr-magpie` 为 Herdr 提供原生 GPUI 侧栏面板与专属 `Magpie` 布局，方便你在终端工作区内实时查看模型请求路由、多账号剩余配额与失败重试记录。

## 快速开始

运行环境需安装 [Herdr](https://herdr.dev) 0.1.19 及以上版本，并连接本机 `127.0.0.1:3425` 或经 `herdr-core` 接入的远端 Magpie 网关；也可以开启下方的离线演示模式直接预览界面。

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

- **实时路由拓扑**：直观展示请求从客户端发往上游账号的全过程。请求转发时脉冲沿曲线滑向目标账号，流式生成期间连线保持呼吸高亮；若上游报错，故障节点会闪烁红光并自动切往下一备选账号，响应结束后脉冲原路返回。
- **快捷切换模型与推理强度**：右键支持 CLI 配置的左侧客户端胶囊（或点击 `⋯`），即可在面板内直接切换该客户端的模型与推理强度。仅适用于 **Localhost** 与 **Herdr Host**（经 `herdr-core` 连接远端主机）下使用默认 `3425` 端口或由 `gateway.json` 自动发现端口、且目标机装有 `magpie` CLI 的实例，不支持 `Direct URL` 或手动指定自定义端口的实例。
- **多账号配额监控**：内置 236 个客户端与供应商图标，通过绿、金、红三色进度条展示剩余配额。折叠时显示双周期百分比摘要（如 `71% · 96%`），展开可查看单账号明细，并支持拖拽排序。
- **请求追踪与隐私脱敏**：请求列表表头统计 `active`、`recent` 与 `err` 请求数（点击 `active` 或 `err` 可按状态筛选），单条请求行展示耗时、提示词缓存命中率与扣除首字延迟后的 `tok/s` 速度。展开任意请求行可查看每次重试的 HTTP 状态码，点击节点胶囊、行内标签或会话色条即可过滤列表；切换 `Masked` / `Shown` 模式可自动隐藏账号名、自定义标签与非本机地址，方便截图分享。该选择会在刷新与更新后保留，全新安装默认为 `Masked`。
- **用量页脚与套餐标记**：页脚常驻展示当前会话调用数，并在 `Shown` 模式下展示 `1d` / `7d` / `30d` / `All` 的 Token 数与花费（数据来自网关的 `/v1/magpie/usage`，悬停可查看该周期调用数与缓存明细；`Masked` 模式下隐藏用量与花费）。在 `Shown` 模式下，Pro、Team 等付费套餐与 API Key 账号（`API`）会在节点胶囊、配额行与请求详情中显示小徽标。
- **按 Space 记忆的 Sheet 布局**：配套 `Magpie` 布局按 Space 独立记住侧栏开关与宽度，支持折叠为窄轨并自动适配窄窗口。插件基于纯 QuickJS ESM 运行，无需安装 `node_modules`。

### 连线动效主题

鼠标悬停在拓扑卡片右下角即可实时切换 3 套连线动效（保存在 Herdr 本地存储中，也可在 `config.json` 中通过 `"stageStyle"` 固定）：

- **`Minimal`（默认）**：简洁呼吸曲线，空闲状态下无持续帧定时器开销。
- **`Stream`**：光纤流光脉冲沿活跃路由曲线定向滑行。
- **`Magpie`**：微缩喜鹊动画衔载请求数据包沿曲线往返飞行。

## 配置说明

点击面板顶栏右上角的网关下拉菜单（离线状态下也可打开），即可添加或切换网关目标：

- **Localhost**（`127.0.0.1:3425`，默认）：连接本机 Magpie 网关，并从 Magpie 配置目录（优先 `$XDG_CONFIG_HOME/magpie`，未设置时 macOS/Linux 默认为 `~/.config/magpie`，Windows 默认为 `%USERPROFILE%\.config\magpie`）自动读取 `gateway.json` 中的自定义端口与 `providers.json` 中的自定义供应商图标。
- **Herdr Host**（`herdr-core` 远端主机）：经 `herdr-core` 转发网关流量、配额查询与远端 CLI 模型切换，无需开放公网或局域网 `3425` 端口。菜单会自动列出 `hc machine ls` 中的主机供一键添加；未填端口时同样自动发现远端 `gateway.json` 端口，同一台主机运行多个实例时可填写自定义端口或 URL。
- **Direct URL**（`http://` 或 `https://` 直连）：直接连接局域网或安全隧道地址，开启 `Masked` 模式后会自动脱敏非回环域名与 IP。

网关目标的增删与切换会自动写回 `~/.config/herdr-app/mods/routing/config.json`（Windows 为 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`），而动效风格、配额折叠与排序以及通知静音状态保存在 Herdr 本地存储中。你也可以参考 `config.example.json` 手动编辑 `config.json`：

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

- `stageStyle`（可选）：连线动效主题，支持 `"minimal"`（默认）、`"stream"` 或 `"magpie"`。若在 `config.json` 中显式配置该字段，每次启动都会固定使用该值，覆盖面板内上次切换的记忆。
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
