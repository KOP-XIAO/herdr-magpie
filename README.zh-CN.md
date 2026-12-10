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

运行环境需安装 [Herdr](https://herdr.dev) 0.1.19 及以上版本，并连接本机 `127.0.0.1:3425` 或远端主机上的 Magpie 网关；也可以开启下方的离线演示模式直接体验界面。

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

在 Herdr 中按下 `Ctrl+Shift+L`（或打开 **Settings -> Look -> Layout** 选择 **Magpie**），再点击右上角标签栏的 **Routing** 即可展开面板。

> [!TIP]
> **离线演示模式**：在 `~/.config/herdr-app/mods/routing/config.json` 中写入 `{"demo": true}`，无需启动网关或配置凭据，即可离线体验完整的拓扑动画、配额卡片与请求列表。

## 核心功能

- **实时路由拓扑**：直观展示请求从客户端发往上游账号的全过程。请求转发时脉冲沿曲线滑向目标账号，流式生成期间连线保持呼吸高亮；若上游报错，故障节点会闪烁红光并自动切往下一备选账号，响应结束后脉冲原路返回。
- **快捷切换模型与推理强度**：右键左侧客户端胶囊（或点击 `⋯`），即可在面板内直接切换该客户端的模型与推理强度，支持本机与 `herdr-core` 远端主机。
- **多账号配额监控**：内置 236 个客户端与供应商图标，通过绿、金、红三色进度条展示剩余配额。折叠时显示双周期百分比摘要（如 `71% · 96%`），展开可查看单账号明细，并支持拖拽排序。
- **请求追踪与隐私脱敏**：表头实时统计活跃/近期请求数与提示词缓存命中率，单行展示扣除首字延迟后的 `tok/s` 生成速度。支持展开查看每次重试的 HTTP 状态码，点击节点胶囊、行内标签或会话色条即可过滤列表；一键切换 `Masked` / `Shown` 模式可自动隐藏账号名、自定义标签与非本机地址，方便截图分享。
- **按 Space 记忆的 Sheet 布局**：配套 `Magpie` 布局按 Space 独立记住侧栏开关与宽度，支持折叠为窄轨并自动适配窄窗口。插件基于纯 QuickJS ESM 运行，无需安装 `node_modules`。

### 连线动效主题

鼠标悬停在拓扑卡片右下角即可实时切换 3 套连线动效（自动记住选择，也可通过 `"stageStyle"` 配置）：

- **`Minimal`（默认）**：简洁呼吸曲线，空闲状态下无持续帧定时器开销。
- **`Stream`**：光纤流光脉冲沿活跃路由曲线定向滑行。
- **`Magpie`**：微缩喜鹊动画衔载请求数据包沿曲线往返飞行。

## 配置说明

点击面板顶栏右上角的网关下拉菜单（离线状态下也可打开），即可添加或切换网关目标：

- **Localhost**（`127.0.0.1:3425`，默认）：连接本机 Magpie 网关，自动读取 `gateway.json` 中的自定义端口与 `~/.config/magpie/providers.json` 中的供应商列表。
- **Herdr Host**（`herdr-core` 远端主机）：经 `herdr-core` 访问已注册的远端主机，无需开放公网或局域网 `3425` 端口。菜单会自动列出 `hc machine ls` 中的主机供一键添加；同一台主机运行多个实例时可填写自定义端口或 URL。
- **Direct URL**（`http://` 或 `https://` 直连）：直接连接局域网或安全隧道地址，开启 `Masked` 模式后会自动脱敏非回环域名与 IP。

面板内的修改会自动保存到 `~/.config/herdr-app/mods/routing/config.json`（Windows 为 `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`）。你也可以参考 `config.example.json` 手动编辑：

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
  "stageStyle": "minimal",
  "backgroundPolling": "all",
  "demo": false
}
```

- `stageStyle`：连线动效主题，可选 `"minimal"`（默认）、`"stream"` 或 `"magpie"`。
- `backgroundPolling`：面板隐藏时的后台刷新范围，可选 `"all"`（默认）、`"quota"` 或 `"off"`。
- **Windows 编码提示**：Windows PowerShell 5.1 的 `Set-Content -Encoding UTF8` 会写入 BOM 头导致 JSON 解析失败。请使用无 BOM UTF-8 编辑器修改文件，或通过 `[IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding $false))` 初始化新文件。

## 面板内更新

发现新版本时，顶栏 **Magpie** 标题旁会亮起蓝点。将鼠标悬停在 **Magpie** 上查看当前版本，再移至版本号即可唤出更新按钮：

- 点击按钮会自动从 GitHub 下载发布包、校验 `sha256` 摘要并热重载面板，原有的 `config.json`、配额折叠状态与自定义排序均保持不变。
- 悬停按钮可预览近期更新摘要，或在浏览器中打开完整更新日志。
- 自动检查每 6 小时最多向 GitHub `releases/latest` 发送一次无鉴权 `HEAD` 请求，不上传任何用户数据；开启 `"demo": true` 时自动停用检查。

## 本地开发

克隆仓库进行本地安装或运行完整测试与质量检查：

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
./install.sh                                       # macOS / Linux 本地安装（Windows 请运行 .\install.ps1）
HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs # 运行离线单测与跨版本更新矩阵测试
bash scripts/release-check.sh --ci                 # 运行语法、JSON、QuickJS 纯净度与文档检查
```

## 开源协议

基于 [MIT License](LICENSE) 开源。
