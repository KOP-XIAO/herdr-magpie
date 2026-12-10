<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img src="assets/logo-light.svg" width="64" height="64" alt="herdr-magpie logo" />
</picture>

# herdr-magpie

**Live LLM routing topology, multi-account quota monitor, and request inspector for [Herdr](https://herdr.dev).**

[![Release](https://img.shields.io/github/v/release/dorokuma/herdr-magpie?style=flat-square&labelColor=18181b&color=34d399)](https://github.com/dorokuma/herdr-magpie/releases)
[![Herdr Layout & Mod](https://img.shields.io/badge/herdr-layout%20%26%20mod-5e95d7?style=flat-square&labelColor=18181b)](https://herdr.dev)
[![GPUI Native](https://img.shields.io/badge/GPUI-native-d4b06a?style=flat-square&labelColor=18181b)](https://gpui-kit.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-a1a1aa?style=flat-square&labelColor=18181b)](LICENSE)

[Quick Start](#quick-start) · [Features](#features) · [Configuration](#configuration) · [Updates](#in-panel-updates) · [Development](#development)

English · [简体中文](README.zh-CN.md)

</div>

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

`herdr-magpie` adds a native GPUI side panel and `Magpie` workspace layout to Herdr so you can watch live Magpie gateway routes, check remaining account quotas, and inspect request retries without leaving your terminal workspace.

## Quick Start

Requires [Herdr](https://herdr.dev) 0.1.19 or newer and a Magpie gateway on `127.0.0.1:3425` (or a remote host connected through `herdr-core`). You can also try the full panel offline with Demo mode below.

### 1. Install

**macOS / Linux**:

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows** (run in native Windows PowerShell, not WSL):

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

The installer uses the same config directory order as `herdr-app`: `$HERDR_APP_HOME`, then `$XDG_CONFIG_HOME/herdr-app`, defaulting to `~/.config/herdr-app` on macOS/Linux or `%USERPROFILE%\.config\herdr-app` on Windows. When Herdr runs natively on Windows, run the PowerShell command on the Windows host rather than inside WSL.

### 2. Switch to the `Magpie` Layout

Press `Ctrl+Shift+L` in Herdr (or open **Settings -> Look -> Layout** and select **Magpie**), then click **Routing** in the top-right tab bar.

> [!TIP]
> **Offline Demo Mode**: Write `{"demo": true}` to `~/.config/herdr-app/mods/routing/config.json` to preview the routing stage, quota cards, and request stream locally without a running gateway or credentials.

## Features

- **Live Routing Stage**: Watch active requests travel from each client agent to the selected upstream account. When Magpie forwards a request, an outbound pulse travels along the curve and glows softly while tokens stream back. If an upstream attempt fails, the target node flashes red and the route hops to the next fallback account before returning on completion.
- **Quick Model & Effort Switching**: Right-click any left-side client pill (or click `⋯`) to switch that agent's active model or reasoning effort directly from the panel, both locally and over `herdr-core` loopback tunnels.
- **Multi-Account Quota Monitor**: Ships with 236 built-in client and provider icons, green/gold/red remaining-quota bars, dual-window summary badges when collapsed (such as `71% · 96%`), expandable per-account breakdowns, and persistent drag-to-reorder.
- **Request Inspector & Privacy Redaction**: Tracks active/recent counts, prompt-cache hit rate, and post-TTFT `tok/s` generation speed. Expand any row to inspect per-try HTTP status codes, click stage pills, inline tags, or conversation color bars to filter the list, and toggle `Masked` / `Shown` to redact account names, custom tags, and non-loopback hosts for screenshots.
- **Per-Space Herdr Sheet Layout**: Includes the `Magpie` layout with per-Space sidebar memory, narrow-rail folding, and automatic width budgeting for compact windows. Runs as pure QuickJS ESM with zero `node_modules`.

### Flow Themes

Hover over the routing stage card's bottom-right corner to switch animation styles live (persisted automatically, or configurable via `"stageStyle"`):

- **`Minimal` (default)**: Clean breathing Bezier curves with zero continuous frame-timer overhead while idle.
- **`Stream`**: Directional fiber-optic light pulses traveling along active routes.
- **`Magpie`**: Miniature animated magpies carrying request packets along the route curve.

## Configuration

Click the gateway selector in the top-right split control at any time (even while offline) to add or switch Magpie targets:

- **Localhost** (`127.0.0.1:3425`, default): Connects to your local Magpie gateway and auto-discovers custom local ports from `gateway.json` and providers from `~/.config/magpie/providers.json`.
- **Herdr Host** (`herdr-core`): Forwards gateway traffic, quota checks, and CLI model switches through `herdr-core` to a registered remote machine without exposing port `3425` on the network. Registered machines from `hc machine ls` appear as one-click chips; enter an optional custom port or URL when running multiple gateways on one host.
- **Direct URL** (`http://` or `https://`): Connects directly to a LAN or tunnel address. Non-loopback hostnames and IPs are hidden automatically in `Masked` mode.

Panel changes save automatically to `~/.config/herdr-app/mods/routing/config.json` (`%USERPROFILE%\.config\herdr-app\mods\routing\config.json` on Windows). You can also copy `config.example.json` and edit it directly:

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

- `stageStyle`: `"minimal"` (default), `"stream"`, or `"magpie"`.
- `backgroundPolling`: `"all"` (default), `"quota"`, or `"off"` while the panel is hidden.
- **Windows UTF-8 note**: Windows PowerShell 5.1 `Set-Content -Encoding UTF8` writes a UTF-8 BOM that breaks JSON parsing. Edit `config.json` in a BOM-free UTF-8 editor, or create a new file with `[IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding $false))`.

## In-Panel Updates

When a new release is available, a blue dot appears next to **Magpie** in the panel header. Hover over **Magpie** to see your current version, then hover over the version label to reveal the update pill:

- Click the pill to download the release archive from GitHub, verify its `sha256` checksum, and hot-reload the panel while keeping your `config.json`, quota fold states, and custom account order.
- Hover over the pill to read recent release notes or open the full changelog in your browser.
- Automatic checks run at most once every 6 hours via a single unauthenticated `HEAD` request to GitHub `releases/latest` (disabled when `"demo": true`).

## Development

To install from a local checkout or run the verification suite:

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
./install.sh                                       # macOS / Linux (use .\install.ps1 on Windows)
HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs # Offline unit & updater matrix tests
bash scripts/release-check.sh --ci                 # Syntax, JSON, QuickJS purity, and doc checks
```

## License

Released under the [MIT License](LICENSE).
