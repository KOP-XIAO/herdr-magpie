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

[Quick Start](#quick-start) · [Highlights](#highlights) · [Offline Demo](#offline-demo) · [State Machine](#how-the-flight-state-machine-works) · [Configuration](#configuration--reference)

English · [简体中文](README.zh-CN.md)

</div>

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

## Highlights

| | |
| --- | --- |
| **Adaptive Topology & Flow Themes**<br>Stage height scales automatically with active rows, agent pills render client icons and quick model/effort menus, active routes highlight on hover or flight, and three flow themes (`Minimal` default, `Stream`, `Magpie`) switch live. | **Multi-Account Quota Monitor**<br>Bundles 236 agent and provider icons (146 color `64x64` PNGs and 90 monochrome SVGs), green/gold/red remaining-percentage bars, compact dual-window summaries (`71% · 96%` or per-family icon pairs when collapsed), full account listings, and persistent drag-to-reorder. |
| **Cache Hit Rate & Post-TTFT `tok/s`**<br>A single `Requests` header tracks `active · recent` counts and `· 99% cached` prompt-cache hit rate. Rows display post-completion `tok/s` excluding TTFT (falling back to end-to-end throughput on short tails), compact `kind` chips, expandable per-try HTTP status cards, and 3px textless conversation color bars across concurrent threads (auto-hidden when only one conversation is active). | **Interactive Filtering & Privacy**<br>Hover to spotlight connected wires, click stage pills, inline detail tags, or 3px conversation color bars to filter the request stream, and toggle `Masked` / `Shown` mode with one click to redact account identifiers, custom diagnostic tags, and non-loopback endpoints. |
| **Space-Aware Herdr Sheet Layout**<br>Ships a dedicated `Magpie` layout option in `Settings -> Look`, built on Herdr's `v0.1.20` Sheet architecture (rounded `sheet`, `sheet-side` / `sheet-pane`, and `bare: true` panels). `tabs-routing` remembers sidebar state per Space, folds to a rail or hides completely, and adapts to narrow windows. | **Zero Dependencies & Self-Updating**<br>Runs as pure QuickJS ESM with zero `node_modules`. Includes in-panel one-click updates verified by `sha256` checksum and a zero-network offline Demo mode. |

## Switchable Flow Themes

Hover over the routing stage card to reveal the bottom-right theme button and switch animation styles live. Your selection persists in `localStorage` and can also be set via `"stageStyle"` in `~/.config/herdr-app/mods/routing/config.json`:

- **`Minimal` (default)**: Clean breathing Bezier curves with zero continuous frame-timer overhead while idle.
- **`Stream`**: Directional optical-fiber light pulses traveling along active routes.
- **`Magpie`**: Animated miniature magpies carrying request packets along the route curve.

## Quick Start

Requires [Herdr](https://herdr.dev) **>= 0.1.19** (`Magpie.json` uses Herdr's `v0.1.20` Sheet layout) and a Magpie gateway listening on `127.0.0.1:3425`. You can also forward traffic to a remote host through `herdr-core`, or enable the offline Demo mode below.

### 1. Install

**macOS / Linux** (run in a terminal):

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows** (run in native Windows PowerShell, not WSL):

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

To install from a local Git checkout instead, see [Project Layout & Local Development](#project-layout--local-development).

The installer resolves Herdr's configuration directory using the same precedence as `herdr-app`: `$HERDR_APP_HOME` if set, then `$XDG_CONFIG_HOME/herdr-app`, falling back to `~/.config/herdr-app` on Linux/macOS or `%USERPROFILE%\.config\herdr-app` on Windows. When Herdr runs natively on Windows, run the PowerShell installer on the Windows host; running `install.sh` inside WSL installs only into the WSL environment.

### 2. Switch to the `Magpie` Layout

Press `Ctrl+Shift+L` in Herdr (or open **Settings -> Look -> Layout** and select **Magpie**), then click **Routing** in the top-right tab bar.

<a id="offline-demo"></a>

> [!TIP]
> **Offline Demo Mode**: Write `{"demo": true}` to `~/.config/herdr-app/mods/routing/config.json` to preview the full topology stage, quota cards, and request inspector with zero network traffic and zero credentials.

## How the Flight State Machine Works

```mermaid
flowchart LR
    W["wait"] -->|"assigned try"| O["out"]
    O --> H["held / waitDone"]
    H -->|"status >= 400 & next seat"| R["retry"]
    R --> H
    H -->|"done / terminal error"| B["back"]
    B --> A["away"]
```

- **`wait` -> `out`**: Magpie assigns the request to an upstream account (`r.tries[i]`), launching an outbound pulse along the S-curve toward the target seat.
- **`held` / `waitDone`**: While upstream generates tokens (`!tr.done`), the active wire pulses smoothly via GPUI's `.loop("opacity")`.
- **`retry`**: If an attempt returns `status >= 400` and a fallback seat is assigned, the failed pill shakes and flashes `#e26a6a` before the pulse arcs to the next seat and re-enters `held`.
- **`back` -> `away`**: When `r.done` arrives or a terminal error occurs, a return pulse travels back to the caller pill and the wire fades out upon arrival.

## Configuration & Reference

<details>
<summary><b>In-Panel Updates &amp; Auto-Check Schedule</b></summary>

A blue indicator dot next to **Magpie** signals an available release. Hover over **Magpie** to view the installed version, then hover over the version label to reveal the **`↑ vX.Y.Z`** action pill:

- **Click the pill** to install a discovered update, or trigger an immediate GitHub check when no update is cached.
- **Hover over the pill** to preview recent release notes and open the full changelog in your browser.
- **Atomic apply**: Installing an update downloads the release archive from GitHub, verifies its `sha256` digest, and reloads the panel in Herdr while preserving `mods/routing/config.json`, quota fold states, and custom account order.

Automatic update checks run on the following schedule:

- **Panel startup**: Runs a check only if the last check timestamp is older than 6 hours. Any previously discovered update renders immediately from the cached result without issuing an extra network request.
- **Periodic wall-clock interval**: Re-checks every 6 hours by system wall-clock time, so waking a machine from sleep triggers an overdue check right away.
- **Failure backoff**: Retries failed checks after 2, 10, and 30 minutes, then hourly, and retries immediately whenever gateway connectivity recovers.

Each update check sends a single unauthenticated `HEAD` request to `github.com/dorokuma/herdr-magpie/releases/latest` directly from your machine without uploading telemetry or tokens. Demo mode disables update checks completely.

In the panel header, the top-bar sync button refreshes both request traces and quotas, whereas the single-arrow button inside **Agent Quota** refreshes quotas alone and updates the quota timestamp. Installations predating the in-panel updater can upgrade once using the one-line install command above.

</details>

<details>
<summary><b>Multi-Gateway Switcher &amp; Remote Host Configuration</b></summary>

By default, `herdr-magpie` connects to `http://127.0.0.1:3425` and reads `~/.config/magpie/providers.json` to discover configured providers.

Click the gateway selector inside the top-bar **22px native split control** (combining the status dot, active hostname without redundant `:port` suffixes, `chevron-down`, and the circular dual-arrow `sync` button; green when online, gray when offline, red on config errors) at any time, including while offline or when `config.json` needs repair, to switch or add targets:

- **Localhost** (`127.0.0.1:3425`, built-in): Connects to the local Magpie gateway and auto-discovers non-default loopback ports from `gateway.json`.
- **Herdr Host** (`herdr-core`): Tunnels gateway polling, quota queries, and `gateway.json` / `providers.json` discovery through `herdr-core` to a registered remote machine without exposing port `3425`. Leave the optional `Port / URL` field blank to auto-discover the remote `gateway.json`, or enter a custom port (such as `4525` or `:4525`) or full URL to manage multiple Magpie instances on the same host. Registered machines from `hc machine ls --json` appear as one-click quick-add chips.
- **Direct URL** (`http://` or `https://`): Connects directly to a LAN or tunnel endpoint (`host:port` or full URL). Enabling `Masked` mode automatically redacts non-loopback hostnames and IP addresses.

Edits made through the switcher write atomically to `mods/routing/config.json` while preserving `stageStyle`, `backgroundPolling`, and `demo`. Legacy single-target configurations (`"remote"` or `"baseUrl"` without `"gateways"`) migrate automatically while keeping `Localhost` selectable.

You can also edit `~/.config/herdr-app/mods/routing/config.json` manually (copying from `config.example.json` if starting fresh):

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

When `"remote"` points to a loopback endpoint (`127.0.0.1:3425`, `localhost:3425`, or `[::1]:3425`) on that remote host, right-clicking an agent pill (or clicking `⋯`) to change its model or reasoning effort also executes `magpie` CLI commands remotely through `herdr-core`. Set `"backgroundPolling"` to `"all"` (default), `"quota"`, or `"off"` to control background refreshes while the panel is hidden.

On Windows, the configuration file defaults to `%USERPROFILE%\.config\herdr-app\mods\routing\config.json` (or `mods\routing\config.json` inside `HERDR_APP_HOME` / `XDG_CONFIG_HOME\herdr-app` when overridden). Because Windows PowerShell 5.1 `Set-Content -Encoding UTF8` prepends a UTF-8 BOM that breaks JSON parsing, write new files as BOM-free UTF-8:

```powershell
[IO.File]::WriteAllText("$env:USERPROFILE\.config\herdr-app\mods\routing\config.json", '{"remote":"my-remote-machine","label":"my-remote-machine · 127.0.0.1:3425","baseUrl":"http://127.0.0.1:3425","demo":false}', (New-Object Text.UTF8Encoding $false))
```

`WriteAllText` overwrites the entire `config.json` file; use it only when creating a fresh configuration. If your file already defines fields such as `stageStyle` or `gateways`, edit the existing file directly in a UTF-8 editor without BOM.

</details>

<a id="project-layout--local-development"></a>

<details>
<summary><b>Project Layout &amp; Local Development</b></summary>

```text
herdr-magpie/
├── assets/
│   ├── logo-dark.svg               # Logo for GitHub dark mode
│   └── logo-light.svg              # Logo for GitHub light mode
├── layouts/
│   ├── Magpie.json                 # Herdr v0.1.20 Sheet layout with bare Routing side panel
│   ├── Magpie.svg                  # Vector layout preview thumbnail
│   └── Magpie.png                  # Raster layout preview thumbnail for Settings -> Look
├── mods/
│   ├── routing/
│   │   ├── main.js                 # Root View, top-bar 22px split control, and request list shell
│   │   ├── gateway.js              # Multi-gateway config, discovery, hc forwarding, and demo loader
│   │   ├── popovers.js             # Gateway switcher, add-host form, agent menu, and hover popovers
│   │   ├── quota.js                # Agent Quota panel, model-family pairs, fold/drag persistence
│   │   ├── requests.js             # Request rows, kind/tag filters, 3px conversation bars, trace details
│   │   ├── stage.js                # Adaptive topology stage, Bezier wires, and flight animations
│   │   ├── updater.js              # GitHub release check, release-notes cache, and sha256 self-update
│   │   ├── utils.js                # Theme palettes, icon/source resolvers, URL validation, redaction
│   │   ├── mod.json                # Herdr mod manifest
│   │   ├── VERSION                 # Shipped mod version metadata
│   │   ├── route.svg               # Routing node-split icon
│   │   ├── config.example.json     # Sample local/remote Magpie gateway configuration
│   │   ├── demo.json               # Synthetic fixture for offline Demo mode and screenshots
│   │   └── icons/                  # 236 agent/provider icons (146 64x64 PNGs + 90 mono SVGs) & UI glyphs
│   └── tabs-routing/
│       ├── main.js                 # Sheet tab bar with per-Space panel toggles & narrow-window budget
│       ├── sidebar.js              # Sidebar rail/hide modes, width memory & left-margin linkage
│       ├── mod.json                # Herdr tabs-routing mod manifest
│       ├── foot-left.svg           # Active tab lower-left inverse-corner foot
│       ├── foot-right.svg          # Active tab lower-right inverse-corner foot
│       └── win-*.svg               # Window control icons
├── tests/                          # Offline & live verification suites (node --test)
├── scripts/release-check.sh        # CI & release integrity gate
├── install.sh                      # Installer & verifier for Linux and macOS
└── install.ps1                     # Installer & verifier for Windows PowerShell
```

Clone the repository and run `./install.sh` on Linux/macOS (copies `layouts/` and `mods/` into Herdr's config directory and runs `herdr-app check` when available):

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
chmod +x install.sh
./install.sh
```

On Windows, run the PowerShell installer from a local checkout:

```powershell
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
.\install.ps1
```

Run the full offline test and release-quality suite locally:

```bash
HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs
bash scripts/release-check.sh --ci
```

</details>

## License

Released under the [MIT License](LICENSE).
