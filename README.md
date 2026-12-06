<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img src="assets/logo-light.svg" width="64" height="64" alt="herdr-magpie logo" />
</picture>

# herdr-magpie

**Watch your LLM requests fly: live routing topology, quota monitor & request inspector for [Herdr](https://herdr.dev).**

[![Release](https://img.shields.io/github/v/release/dorokuma/herdr-magpie?style=flat-square&labelColor=18181b&color=34d399)](https://github.com/dorokuma/herdr-magpie/releases)
[![Herdr Layout & Mod](https://img.shields.io/badge/herdr-layout%20%26%20mod-5e95d7?style=flat-square&labelColor=18181b)](https://herdr.dev)
[![GPUI Native](https://img.shields.io/badge/GPUI-native-d4b06a?style=flat-square&labelColor=18181b)](https://gpui-kit.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-a1a1aa?style=flat-square&labelColor=18181b)](LICENSE)

[Quick Start](#quick-start) · [Highlights](#highlights) · [Offline Demo](#offline-demo) · [State Machine](#how-the-flight-state-machine-works)

English · [简体中文](README.zh-CN.md)

</div>

---

<div align="center">
  <img src="preview.png" width="100%" alt="herdr-magpie preview" />
</div>

## Highlights

| | |
| --- | --- |
| **Adaptive Topology & Flow Themes**<br>Adaptive stage card height, client icons on agent pills, active-route spotlighting, and 3 switchable flow themes (`Minimal` default, `Stream`, `Magpie`). | **Multi-Account Quotas**<br>87 bundled brand icons, green/gold/red remaining-% bars, folded `71% · 96%` short·long readings (or one icon-led pair per model family), every account listed and drag-to-reorder kept. |
| **Cache Hit & Smart `tok/s`**<br>One `Requests` header counts `active · recent`, `· 99% cached` prompt-cache rate, post-completion `tok/s` excluding TTFT (falling back to end-to-end on short tails), per-try HTTP status cards, and minimal 3px textless conversation color bars (auto-hidden for a single conversation) across concurrent threads. | **Interactive Focus & Privacy**<br>Hover to spotlight connections, click stage pills or conversation color bars to lock and filter the request feed, one-click `Masked` / `Shown` account privacy. |
| **Space-Aware Herdr Sheet Layout**<br>First-class `Magpie` layout card in Settings → Look, built on Herdr's `v0.1.20` Sheet (rounded `sheet`, `sheet-side` / `sheet-pane`, `bare: true` panels). `tabs-routing` remembers the sidebar per Space, folds or hides it, and adapts to narrow windows. | **Zero-Dep & Self-Updating**<br>Pure ESM, no `node_modules`; in-panel one-click update with `sha256` verify; zero-network offline Demo mode. |

## Switchable Flow Themes

Hover over the routing stage card to reveal the bottom-right theme pill and switch animation styles live (saved in `localStorage`, or set `"stageStyle"` in `~/.config/herdr-app/mods/routing/config.json`):

- **`Minimal` *(default)***: Clean breathing S-curves with zero extra frame-loop overhead.
- **`Stream`**: Glowing optical-fiber beam gliding along active routes.
- **`Magpie`**: Animated miniature magpies carrying packets along the curve.

## Quick Start

You need [Herdr](https://herdr.dev) **>= 0.1.19** (the `Magpie` layout uses Herdr's `v0.1.20` Sheet architecture) and a Magpie gateway on `127.0.0.1:3425` — or point the mod at a remote host through `herdr-core`, or just open the offline Demo below.

### 1. Install

**macOS / Linux** — paste into a terminal:

```bash
curl -fsSL https://dorokuma.github.io/hm | bash
```

**Windows** — paste into PowerShell (native Windows PowerShell, not WSL):

```powershell
irm https://dorokuma.github.io/hm.ps1 | iex
```

Prefer a clone instead? See [What's Included & Local Development](#whats-included--local-development).

The installer resolves Herdr's config directory the way `herdr-app` itself does: `$HERDR_APP_HOME` when set, else `$XDG_CONFIG_HOME/herdr-app`, else `~/.config/herdr-app` on Linux and macOS or `%USERPROFILE%\.config\herdr-app` on Windows. If your Herdr runs on the Windows host, run the PowerShell installer there — running `install.sh` inside WSL only installs for a Herdr that itself runs inside WSL.

### 2. Switch to the `Magpie` Layout

Press `Ctrl+Shift+L` inside Herdr (or open **Settings → Look → Layout** and click **Magpie**), then click the **Routing** button in the top-right tab bar.

<a name="offline-demo"></a>

> [!TIP]
> **Offline Demo Mode** — set `{"demo": true}` in `~/.config/herdr-app/mods/routing/config.json` to render the complete stage with zero network and zero credentials.

## How the Flight State Machine Works

```mermaid
flowchart LR
    W["wait"] -->|"assigned try"| O["out"]
    O --> H["held / waitDone"]
    H -->|"status ≥ 400 & next seat"| R["retry"]
    R --> H
    H -->|"done / terminal error"| B["back"]
    B --> A["away"]
```

- **`wait` → `out`**: Magpie assigns the request to an upstream account (`r.tries[i]`); an outbound pulse glides along the S-curve to the target seat.
- **`held` / `waitDone`**: the wire breathes with GPUI's `.loop("opacity")` while upstream generates (`tr.done`).
- **`retry`**: a `status >= 400` attempt with a next seat shakes the failed pill, flashes `#e26a6a`, and dives back to the next seat, where it is `held` again.
- **`back` → `away`**: `r.done` or a terminal error sends the return pulse home; once it lands, the wire fades out.

## More Details

<details>
<summary><b>Updating &amp; Auto-Check Schedule</b></summary>

A blue dot on **Magpie** signals a known update. Hover over **Magpie** to see the
installed version, then move onto the version number to reveal the clickable
**`↑ vX.Y.Z`** pill. Click it to install a known update or check GitHub when no
update is known. Pause over the pill to see recent release notes and open the full
notes in your browser. An update downloads the release from GitHub, verifies its
`sha256`, and reloads the panel in Herdr. Your `mods/routing/config.json`, fold
state, and row order are preserved.

The mod looks for a release:

- when the panel starts, if its last look is more than 6 hours old (a known
  update shows at once from the kept answer, without asking again);
- every 6 hours while it runs, by the wall clock, so a laptop that slept is
  checked as it wakes;
- again after a look that failed: after 2, 10 and 30 minutes, then hourly, and
  as soon as the gateway is reachable again.

A look is one `HEAD` request to `github.com/dorokuma/herdr-magpie/releases/latest`
from your own machine. Nothing is sent, no token is used, and demo mode never
looks.

The top-bar sync button refreshes trace and quota data. The single-arrow button
in **Agent Quota** refreshes only quotas and updates the quota timestamp.

Older installs without the update pill can run the two install lines above once.

</details>

<details>
<summary><b>Multi-Gateway Switcher &amp; Remote Host Configuration</b></summary>

By default, `herdr-magpie` connects to `http://127.0.0.1:3425` on your local machine and reads `~/.config/magpie/providers.json` to discover your installed providers.

Click the gateway switcher in the top-bar **22px native split control** (status dot + active hostname + `chevron-down` integrated seamlessly with the circular dual-arrow `sync` button; dot is green when online, gray when offline, red on config error, with no redundant `:port` suffix) at any time (even while offline or when `config.json` needs repair) to switch or add gateways directly in the panel:

- **Localhost** (`127.0.0.1:3425`, built-in) — connects to the local Magpie gateway and auto-discovers non-default loopback ports from `gateway.json`.
- **Herdr Host** (`herdr-core`) — forwards gateway polling, quota queries, and `gateway.json` / `providers.json` discovery through `herdr-core` to a registered remote machine without exposing port `3425`. Inside the compact, focus-highlighted **Herdr Host** add form, an optional `Port / URL` field lets you leave it blank to auto-discover remote `gateway.json` or enter a port (e.g. `4525` / `:4525`) or full URL to manage multiple Magpie instances on the same remote machine; registered hosts from `hc machine ls --json` also appear as one-click quick-add chips.
- **Direct URL** (`http://` or `https://`) — connects directly to a LAN or tunnel Magpie endpoint (`host:port` or full URL). Non-loopback URLs and hostnames are automatically redacted while `Masked` privacy is enabled.

Changes made in the switcher are saved atomically to `mods/routing/config.json` while preserving other top-level settings (`stageStyle`, `backgroundPolling`, `demo`). Legacy single-target configs (`"remote"` / `"baseUrl"` without `"gateways"`) migrate automatically while keeping `Localhost` selectable.

You can also edit `~/.config/herdr-app/mods/routing/config.json` manually (copy from `config.example.json` first if needed):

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

When `"remote"` connects to `127.0.0.1:3425` (or `localhost:3425` / `[::1]:3425`) on that remote host, right-clicking an agent pill to switch model or reasoning effort also executes `magpie` CLI commands on that remote host through `herdr-core`. `config.json` also supports `"backgroundPolling": "all" | "quota" | "off"` (default `"all"`) to control polling while the panel is hidden.

On Windows, the config file lives at `%USERPROFILE%\.config\herdr-app\mods\routing\config.json`. In PowerShell, write it as a single BOM-free UTF-8 line (PowerShell 5.1 `Set-Content -Encoding UTF8` writes a UTF-8 BOM that breaks JSON parsing, and multi-line Here-Strings are error-prone to paste):

```powershell
[IO.File]::WriteAllText("$env:USERPROFILE\.config\herdr-app\mods\routing\config.json", '{"remote":"my-remote-machine","label":"my-remote-machine · 127.0.0.1:3425","baseUrl":"http://127.0.0.1:3425","demo":false}', (New-Object Text.UTF8Encoding $false))
```

Note: the path `%USERPROFILE%\.config\herdr-app\mods\routing\config.json` applies only to the default install directory. If you have set `HERDR_APP_HOME` or `XDG_CONFIG_HOME` (see the path-priority rules in the Install section above), write to `mods\routing\config.json` under the corresponding install directory instead.

Note: `WriteAllText` replaces the entire `config.json` — use it only when creating a new configuration or intentionally overwriting the whole file. If the file already contains other fields such as `stageStyle`, edit the original file directly so your existing settings are preserved.

</details>

<a id="whats-included--local-development"></a>

<details>
<summary><b>What's Included &amp; Local Development</b></summary>

```text
herdr-magpie/
├── assets/
│   ├── logo-dark.svg               # Logo for GitHub dark mode
│   └── logo-light.svg              # Logo for GitHub light mode
├── layouts/
│   ├── Magpie.json                 # Herdr v0.1.20 Sheet layout with a bare Routing side panel
│   ├── Magpie.svg                  # Vector layout preview thumbnail
│   └── Magpie.png                  # Raster layout preview thumbnail for Settings -> Look
├── mods/
│   ├── routing/
│   │   ├── main.js                 # Root View, top-bar 22px split control, and request list shell
│   │   ├── gateway.js              # Multi-gateway config, discovery, hc forwarding, and demo loader
│   │   ├── popovers.js             # Gateway switcher, focus-highlighted add form, agent & hover popovers
│   │   ├── quota.js                # Agent Quota panel, model-family pairs, fold/drag persistence
│   │   ├── requests.js             # Request rows, 3px conversation bars, expanded trace & Copy summary
│   │   ├── stage.js                # Adaptive topology stage, Bézier wires, and flight animations
│   │   ├── updater.js              # GitHub release check, release-notes cache, and sha256 self-update
│   │   ├── utils.js                # Shared constants, palette/source helpers, URL validation, redaction
│   │   ├── mod.json                # Herdr mod manifest
│   │   ├── VERSION                 # Shipped mod version metadata
│   │   ├── route.svg               # Routing node-split icon
│   │   ├── config.example.json     # Optional local/remote Magpie gateway configuration
│   │   ├── demo.json               # Synthetic fixture for offline previews and screenshots
│   │   └── icons/                  # 87 bundled brand icons (SVG + 64x64 PNG) and UI SVGs (sync, chevron-down, server, etc.)
│   └── tabs-routing/
│       ├── main.js                 # Sheet tab bar with per-space panel toggles & narrow-window budget
│       ├── sidebar.js              # Sidebar rail/hide modes, width memory & left-margin linkage
│       ├── mod.json                # Herdr tabs-routing mod manifest
│       ├── foot-left.svg           # Active tab's lower-left inverse-corner foot
│       ├── foot-right.svg          # Active tab's lower-right inverse-corner foot
│       └── win-*.svg               # Self-contained window control icons
├── tests/                          # node --test tests/*.test.mjs (see tests/README.md)
├── scripts/release-check.sh        # Release gate
├── RECIPE.md                       # Herdr layout & mod build specification
├── install.sh                      # One-step installer & verifier (Linux & macOS)
└── install.ps1                     # One-step installer & verifier (Windows)
```

Clone and run `./install.sh` (copies `layouts/` and `mods/` into `~/.config/herdr-app` and validates both mods with `herdr-app check`):

```bash
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
chmod +x install.sh
./install.sh
```

On Windows, clone the same way and run the PowerShell installer (into `%USERPROFILE%\.config\herdr-app`):

```powershell
git clone https://github.com/dorokuma/herdr-magpie.git
cd herdr-magpie
.\install.ps1
```

Run the offline test suite with `node --test tests/*.test.mjs` (see `tests/README.md`), and read `RECIPE.md` for the Herdr layout & mod build specification.

</details>

## License

Released under the [MIT License](LICENSE).
