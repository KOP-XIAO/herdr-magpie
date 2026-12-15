import { exec, appHome, readTextFile, notify } from "herdr";
import {
  UPDATE_REPO, UPDATE_EVERY, UPDATE_ASKED, UPDATE_RETRY,
  RELEASE_NOTES_STORAGE, RELEASE_NOTES_TTL, RELEASE_NOTES_RETRY,
  RELEASE_NOTES_MAX, RELEASE_NOTES_BULLETS, SEMVER,
  utf8ToBase64, cleanReleaseLine, parseReleaseNotes, fmtCheckAgo, redactDiagnosticText,
  nonLoopbackGatewayHost,
} from "./utils.js";

/**
 * Self-update checking, release notes fetching, and cross-platform atomic installers.
 * @type {Record<string, (...args: any[]) => any> & ThisType<import("./main.js").RoutingInstance>}
 */
export const updaterMethods = {
  loadUpdateState() {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem("routing.update") : null;
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d?.latest === "string" && SEMVER.test(d.latest)) this.upd.latest = d.latest;
      // Same bounds as loadReleaseNotes: a negative or fractional stored count
      // would index the retry table with undefined and silence retries for good.
      if (Number.isFinite(d?.checkedAt) && d.checkedAt >= 0) this.upd.checkedAt = d.checkedAt;
      if (Number.isFinite(d?.triedAt) && d.triedAt >= 0) this.upd.triedAt = d.triedAt;
      if (Number.isFinite(d?.fails) && d.fails >= 0) this.upd.fails = Math.floor(d.fails);
      if (typeof d?.seen === "string") this.upd.seen = d.seen;
    } catch (_) { /* ignore storage errors */ }
  },

  saveUpdateState() {
    try {
      // A demo's reset update state must not overwrite the person's own.
      if (this.demo || typeof localStorage === "undefined") return;
      localStorage.setItem("routing.update", JSON.stringify(this.upd));
    } catch (_) { /* ignore storage errors */ }
  },

  async readModVersion() {
    try {
      const v = ((await readTextFile(`${appHome()}/mods/routing/VERSION`)) || "").trim().replace(/^v/, "");
      if (SEMVER.test(v)) this.modVersion = v;
    } catch (_) { /* an install from before the file was shipped */ }
  },

  // The first frame after the version moved says so once, however it moved:
  // the button here, install.sh, or a git checkout.
  announceVersion() {
    if (!this.modVersion) return;
    this.loadUpdateState(); // another reload of this mod may already have said it
    const was = this.upd.seen;
    if (was === this.modVersion) return;
    this.upd.seen = this.modVersion;
    this.saveUpdateState();
    if (was && this.newerThan(this.modVersion, was)) {
      notify({ title: "herdr-magpie updated", level: "success", timeout: 6000,
        body: `${was} → ${this.modVersion}` });
    }
  },

  newerThan(a, b) {
    const pa = String(a || "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0;
    }
    return false;
  },

  updateReady() {
    return Boolean(this.modVersion) && Boolean(this.upd.latest)
      && this.newerThan(this.upd.latest, this.modVersion);
  },

  updateDue(reason, now) {
    if (this._closed || this.demo || !this.configReady || this.updateChecking || this.updateBusy) return false;
    const u = this.upd;
    const last = Math.max(u.checkedAt, u.triedAt);
    if (last > now) return true; // the clock was set back: the kept times mean nothing
    if (reason === "asked") return now - last >= UPDATE_ASKED;
    if (reason === "online") return u.fails > 0 && now - u.triedAt >= 30000;
    if (u.fails > 0) return now - u.triedAt >= UPDATE_RETRY[Math.min(u.fails, UPDATE_RETRY.length) - 1];
    return now - u.checkedAt >= UPDATE_EVERY;
  },

  maybeCheckUpdate(cx, reason) {
    if (this._closed || !this.updateDue(reason, Date.now())) return;
    const done = () => {
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    };
    this.checkLatest().then(done, done);
  },

  // releases/latest redirects to the newest published, non-draft, non-prerelease
  // tag, which is read off the final address.
  async latestRelease() {
    // /dev/null is the bit bucket on every Unix; on Windows the same idea
    // is spelled NUL (curl.exe there is the real curl, only the name differs)
    const r = await exec("curl", [
      "-fsSLI", "--proto", "=https", "--proto-redir", "=https",
      "--max-time", "10", "-o", this.isWindows() ? "NUL" : "/dev/null", "-w", "%{url_effective}",
      "--", `https://github.com/${UPDATE_REPO}/releases/latest`,
    ], { timeout: 15000 });
    if (r.code !== 0) throw new Error((r.stderr || "").trim() || `curl exited ${r.code}`);
    const m = /\/releases\/tag\/v?(\d+\.\d+\.\d+)\s*$/.exec(r.stdout || "");
    return m ? m[1] : ""; // "": the repository has no release yet
  },

  async checkLatest() {
    const { moved } = await this.checkLatestResult();
    return moved;
  },

  checkLatestResult() {
    if (this._closed) return Promise.resolve({ moved: false, version: "", error: "" });
    if (this.updateCheckInFlight) return this.updateCheckInFlight;
    this.updateChecking = true;
    const before = this.upd.latest;
    this.upd.triedAt = Date.now();
    const check = (async () => {
      let version = "";
      let error = "";
      try {
        version = await this.latestRelease();
        if (this._closed) return { moved: false, version: "", error: "" };
        this.upd.checkedAt = Date.now();
        this.upd.fails = 0;
        if (version) this.upd.latest = version;
        if (version && version !== before) this.updateError = "";
      } catch (e) {
        if (this._closed) return { moved: false, version: "", error: "" };
        this.upd.fails += 1; // offline or blocked: the kept answer stands, the retry is scheduled
        error = String(/** @type {any} */ (e)?.message ?? e) || "update check failed";
      }
      return { moved: this.upd.latest !== before, version, error };
    })().finally(() => {
      if (this.updateCheckInFlight === check) {
        this.updateCheckInFlight = null;
        this.updateChecking = false;
        if (this._closed) return;
        this.saveUpdateState();
      }
    });
    this.updateCheckInFlight = check;
    return check;
  },

  loadReleaseNotes() {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(RELEASE_NOTES_STORAGE) : null;
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d?.items)) {
        const items = [];
        for (const it of d.items) {
          const version = String(it?.version || "").trim().replace(/^v/, "");
          if (!SEMVER.test(version)) continue;
          const date = /^\d{4}-\d{2}-\d{2}$/.test(String(it?.date || "")) ? String(it.date) : "";
          const notes = Array.isArray(it?.notes)
            ? it.notes.map(cleanReleaseLine).filter(Boolean).slice(0, RELEASE_NOTES_BULLETS)
            : [];
          items.push({ version, date, notes });
          if (items.length >= RELEASE_NOTES_MAX) break;
        }
        this.relNotes.items = items;
      }
      if (Number.isFinite(d?.fetchedAt) && d.fetchedAt >= 0) this.relNotes.fetchedAt = d.fetchedAt;
      if (Number.isFinite(d?.triedAt) && d.triedAt >= 0) this.relNotes.triedAt = d.triedAt;
      if (Number.isFinite(d?.fails) && d.fails >= 0) this.relNotes.fails = Math.floor(d.fails);
      if (typeof d?.missedVer === "string" && SEMVER.test(d.missedVer)) this.relNotes.missedVer = d.missedVer;
      if (Number.isFinite(d?.misses) && d.misses >= 0) this.relNotes.misses = Math.floor(d.misses);
    } catch (_) { /* ignore storage errors */ }
  },

  saveReleaseNotes() {
    try {
      if (this.demo || typeof localStorage === "undefined") return;
      localStorage.setItem(RELEASE_NOTES_STORAGE, JSON.stringify(this.relNotes));
    } catch (_) { /* ignore storage errors */ }
  },

  releaseNotesDue(now = Date.now(), { force = false } = {}) {
    if (this._closed || this.demo || !this.configReady || this.releaseNotesLoading) return false;
    const r = this.relNotes;
    const last = Math.max(r.fetchedAt, r.triedAt);
    if (last > now) return true; // the clock was set back: the kept times mean nothing
    if (r.fails > 0) {
      const wait = force
        ? 60000
        : RELEASE_NOTES_RETRY[Math.min(r.fails, RELEASE_NOTES_RETRY.length) - 1];
      return now - r.triedAt >= wait;
    }
    const want = this.upd.latest || "";
    const misses = want && r.missedVer === want ? r.misses : 0;
    if (r.fetchedAt === 0) return true;
    if (force) return misses > 0 ? (now - r.triedAt >= 60000) : true;
    const top = r.items[0]?.version || "";
    const missingNewer = Boolean(want) && (!top || this.newerThan(want, top));
    if (missingNewer) {
      if (misses === 0) return now - r.triedAt >= 60000;
      if (misses >= RELEASE_NOTES_RETRY.length) return now - r.fetchedAt >= RELEASE_NOTES_TTL;
      return now - r.triedAt >= RELEASE_NOTES_RETRY[misses - 1];
    }
    return now - r.fetchedAt >= RELEASE_NOTES_TTL;
  },

  async fetchReleaseNotes(cx) {
    if (this._closed || this.demo || !this.configReady || this.releaseNotesLoading) return false;
    this.releaseNotesLoading = true;
    this.relNotes.triedAt = Date.now();
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
    let ok = false;
    try {
      // Keep curl flags strictly within minimal allowlists (no custom headers):
      // GitHub REST API accepts curl's default User-Agent cleanly.
      const r = await exec("curl", [
        "-fsSL", "--proto", "=https", "--proto-redir", "=https",
        "--max-time", "10", "--",
        `https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=10`,
      ], { timeout: 15000 });
      if (this._closed) return false;
      if (r.code !== 0) throw new Error((r.stderr || "").trim() || `curl exited ${r.code}`);
      const parsed = JSON.parse(r.stdout || "");
      if (!Array.isArray(parsed)) throw new Error("invalid releases payload");
      this.relNotes.items = parseReleaseNotes(parsed, RELEASE_NOTES_MAX);
      this.relNotes.fetchedAt = Date.now();
      this.relNotes.fails = 0;
      const top = this.relNotes.items[0]?.version || "";
      const want = this.upd.latest || "";
      if (want && (!top || this.newerThan(want, top))) {
        this.relNotes.misses = this.relNotes.missedVer === want ? this.relNotes.misses + 1 : 1;
        this.relNotes.missedVer = want;
      } else {
        this.relNotes.missedVer = "";
        this.relNotes.misses = 0;
      }
      ok = true;
    } catch (_) {
      if (this._closed) return false;
      this.relNotes.fails += 1; // keep any previously cached notes silently
    } finally {
      this.releaseNotesLoading = false;
      if (!this._closed) {
        this.saveReleaseNotes();
        try { cx?.notify?.(); } catch (_) {}
      }
    }
    return ok;
  },

  maybeFetchReleaseNotes(cx, opts) {
    if (!this.releaseNotesDue(Date.now(), opts)) return;
    return this.fetchReleaseNotes(cx).catch(() => {});
  },

  async manualCheckUpdate(cx) {
    if (this._closed || this.demo || !this.configReady || this.updateBusy || this.updateChecking) return false;
    let moved = false;
    try {
      const p = this.checkLatest();
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
      moved = await p;
      if (this._closed) return false;
      if (this.upd.fails === 0) {
        await this.maybeFetchReleaseNotes(cx, this.updateReady() ? { force: true } : undefined);
        if (this._closed) return moved;
      }
    } finally {
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
    return moved;
  },

  formatReleaseBlock(items) {
    return items.map((/** @type {any} */ { version, date, notes }) => {
      const hdr = `v${version}${date ? ` (${date})` : ""}`;
      if (!notes || notes.length === 0) return hdr;
      return `${hdr}\n${notes.map((/** @type {string} */ line) => `• ${line}`).join("\n")}`;
    }).join("\n\n");
  },

  versionTooltip() {
    const title = `herdr-magpie v${this.modVersion}`;
    if (this.demo) return `${title}\nDemo mode`;
    let status;
    if (!this.configReady) {
      status = "Loading configuration…";
    } else if (this.updateChecking) {
      status = "Checking for updates…";
    } else if (this.upd.fails > 0) {
      const lastOk = this.upd.checkedAt > 0 ? ` (last ok ${fmtCheckAgo(Date.now() - this.upd.checkedAt)})` : "";
      status = `Last update check failed${lastOk} · Click to retry`;
    } else if (this.upd.checkedAt > 0) {
      const ago = fmtCheckAgo(Date.now() - this.upd.checkedAt);
      if (this.upd.latest && this.newerThan(this.upd.latest, this.modVersion)) {
        status = `v${this.upd.latest} is available · checked ${ago}`;
      } else if (this.upd.latest && this.newerThan(this.modVersion, this.upd.latest)) {
        status = `Ahead of latest release v${this.upd.latest} · Click to check`;
      } else {
        status = `Up to date · checked ${ago} · Click to check for updates`;
      }
    } else if (this.upd.latest && this.newerThan(this.upd.latest, this.modVersion)) {
      status = `v${this.upd.latest} is available`;
    } else {
      status = "Click to check for updates";
    }
    let notesPart = "";
    if (this.relNotes.items.length > 0) {
      notesPart = `\n\nRecent releases:\n${this.formatReleaseBlock(this.relNotes.items)}`;
    } else if (this.releaseNotesLoading) {
      notesPart = "\n\nLoading release notes…";
    } else if (this.relNotes.fails > 0) {
      notesPart = `\n\nRelease notes unavailable (github.com/${UPDATE_REPO}/releases)`;
    }
    return `${title}\n${status}${notesPart}`;
  },

  /**
   * Generate Unix shell self-updater script.
   * Downloads, verifies SHA-256, strips stray config.json, prunes removed
   * module files, and swaps both entry points atomically last.
   */
  updateScript(version) {
    /** @param {any} v */
    const q = (v) => `'${String(v).replace(/'/g, "'\\''")}'`;
    return [
      "set -eu",
      `H=${q(appHome())}`,
      `V=${q(version)}`,
      `U="https://github.com/${UPDATE_REPO}/releases/download/v$V/herdr-magpie-$V.tar.gz"`,
      'T=$(mktemp -d)',
      'trap \'rm -rf "$T"; rm -f "$H/mods/tabs-routing/.main.js.new" "$H/mods/routing/.main.js.new" "$H/mods/routing/.VERSION.new"\' EXIT',
      // INT and TERM must end the script (a bare cleanup trap would let it carry on)
      "trap 'exit 130' INT",
      "trap 'exit 143' TERM",
      // a connection to GitHub that drops mid-handshake is common on some
      // networks; three tries each, in the shell so any curl can do it
      'get() { n=0; until curl -fsSL --proto =https --proto-redir =https --max-time "$1" -o "$2" -- "$3"; do'
        + ' n=$((n+1)); [ "$n" -lt 3 ] || return 1; sleep 2; done; }',
      'get 120 "$T/pkg.tgz" "$U"',
      'get 20 "$T/pkg.sha256" "$U.sha256"',
      'WANT=$(awk \'{print $1; exit}\' "$T/pkg.sha256" | tr -d \'[:space:]\' | tr \'A-F\' \'a-f\')',
      'if command -v sha256sum >/dev/null 2>&1; then GOT=$(sha256sum "$T/pkg.tgz" | cut -d" " -f1 | tr \'A-F\' \'a-f\');'
        + ' else GOT=$(shasum -a 256 "$T/pkg.tgz" | cut -d" " -f1 | tr \'A-F\' \'a-f\'); fi',
      '[ -n "$WANT" ] && [ "$WANT" = "$GOT" ] || { echo "checksum mismatch" >&2; exit 1; }',
      // a verified archive is still only unpacked if every entry stays inside the
      // target folder and every entry is a plain file or folder
      'tar tzf "$T/pkg.tgz" > "$T/entries"',
      'tar tvzf "$T/pkg.tgz" > "$T/ventries"',
      'if awk \'/^\\// || /\\\\/ || /^[A-Za-z]:/ || /(^|\\/)\\.\\.(\\/|$)/ { f = 1 } END { exit !f }\' "$T/entries"; then echo "the release archive has an unsafe entry" >&2; exit 1; fi',
      'if awk \'/^[lh]/ { f = 1 } END { exit !f }\' "$T/ventries"; then echo "the release archive has a link entry" >&2; exit 1; fi',
      'if awk \'!/^[-d]/ { f = 1 } END { exit !f }\' "$T/ventries"; then echo "the release archive has an unsafe entry" >&2; exit 1; fi',
      'X="$T/x"; mkdir -p "$X"',
      'tar xzf "$T/pkg.tgz" -C "$X" --strip-components=1 --no-same-owner --no-same-permissions',
      '[ -f "$X/mods/routing/main.js" ] && [ -f "$X/mods/tabs-routing/main.js" ]'
        + ' || { echo "the release is missing its mods" >&2; exit 1; }',
      '[ -f "$X/mods/routing/VERSION" ] || printf "%s\\n" "$V" > "$X/mods/routing/VERSION"',
      // Never overwrite an existing user config.json even if a repacked tarball contains one.
      'rm -f "$X/mods/routing/config.json"',
      // Both entry points and VERSION go aside first: their siblings (sidebar.js,
      // the foot-*.svg, the win-*.svg, layouts, *.js modules) land while the old
      // main.js files are still live, so Herdr reloads once onto a complete
      // install when the two mains are renamed in at the end, and VERSION flips
      // last only after both entry points succeed.
      'mv "$X/mods/routing/main.js" "$T/main.js"',
      'mv "$X/mods/tabs-routing/main.js" "$T/tabs-main.js"',
      'mv "$X/mods/routing/VERSION" "$T/VERSION"',
      'mkdir -p "$H/mods/routing" "$H/mods/tabs-routing" "$H/layouts"',
      'cp -R "$X/mods/tabs-routing/." "$H/mods/tabs-routing/"',
      'if [ -d "$X/layouts" ]; then cp -R "$X/layouts/." "$H/layouts/"; fi',
      'cp -R "$X/mods/routing/." "$H/mods/routing/"',
      'for m in routing tabs-routing; do',
      '  for dst in "$H/mods/$m/"*.js; do',
      '    [ -e "$dst" ] || continue',
      '    b=$(basename "$dst")',
      '    [ "$b" = "main.js" ] && continue',
      '    [ -e "$X/mods/$m/$b" ] || rm -f "$dst"',
      '  done',
      'done',
      'cp "$T/tabs-main.js" "$H/mods/tabs-routing/.main.js.new"',
      'mv -f "$H/mods/tabs-routing/.main.js.new" "$H/mods/tabs-routing/main.js"',
      'cp "$T/main.js" "$H/mods/routing/.main.js.new"',
      'mv -f "$H/mods/routing/.main.js.new" "$H/mods/routing/main.js"',
      'cp "$T/VERSION" "$H/mods/routing/.VERSION.new"',
      'mv -f "$H/mods/routing/.VERSION.new" "$H/mods/routing/VERSION"',
    ].join("\n");
  },

  /** Generate Windows PowerShell self-updater script with config.json exclusion, stale module cleanup, and atomic swap. */
  updateScriptWindows(version) {
    const home64 = utf8ToBase64(appHome());
    return [
      "$ErrorActionPreference = 'Stop'",
      `$H = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${home64}'))`,
      `$V = '${String(version).replace(/'/g, "''")}'`,
      `$U = "https://github.com/${UPDATE_REPO}/releases/download/v$V/herdr-magpie-$V.tar.gz"`,
      "$Curl = Join-Path $env:SystemRoot 'System32\\curl.exe'",
      "$Tar = Join-Path $env:SystemRoot 'System32\\tar.exe'",
      "$T = Join-Path ([IO.Path]::GetTempPath()) ('herdr-magpie-' + [Guid]::NewGuid().ToString('N'))",
      "New-Item -ItemType Directory -Force -Path $T | Out-Null",
      "try {",
      "  function Get-File($Timeout, $Out, $Url) {",
      "    for ($n = 0; $n -lt 3; $n++) {",
      "      & $Curl -fsSL --proto =https --proto-redir =https --max-time $Timeout -o \"$Out\" '--' $Url",
      "      if ($LASTEXITCODE -eq 0) { return }",
      "      Start-Sleep -Seconds 2",
      "    }",
      "    [Console]::Error.WriteLine(\"download failed: $Url\"); exit 1",
      "  }",
      "  Get-File 120 (Join-Path $T 'pkg.tgz') $U",
      "  Get-File 20 (Join-Path $T 'pkg.sha256') ($U + '.sha256')",
      "  $Want = (([string](Get-Content -Raw -LiteralPath (Join-Path $T 'pkg.sha256'))).Trim() -split '\\s+')[0].ToLowerInvariant()",
      "  $Got = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $T 'pkg.tgz')).Hash.ToLowerInvariant()",
      "  if (-not $Want -or $Want -ne $Got) { [Console]::Error.WriteLine('checksum mismatch'); exit 1 }",
      "  $Pkg = Join-Path $T 'pkg.tgz'",
      "  $Entries = @(& $Tar tzf \"$Pkg\")",
      "  if ($LASTEXITCODE -ne 0) { [Console]::Error.WriteLine('could not list the release'); exit 1 }",
      "  foreach ($e in $Entries) {",
      "    $line = ([string]$e).TrimEnd(\"`r\")",
      "    if ($line -match '^[/\\\\]|^[A-Za-z]:|\\\\|(^|/)\\.\\.(/|$)') { [Console]::Error.WriteLine('the release archive has an unsafe entry'); exit 1 }",
      "  }",
      "  $VEntries = @(& $Tar tvzf \"$Pkg\")",
      "  if ($LASTEXITCODE -ne 0) { [Console]::Error.WriteLine('could not inspect the release'); exit 1 }",
      "  foreach ($ve in $VEntries) {",
      "    $vline = ([string]$ve).TrimEnd(\"`r\")",
      "    if (-not $vline) { continue }",
      "    if ($vline -match '^[lh]') { [Console]::Error.WriteLine('the release archive has a link entry'); exit 1 }",
      "    if ($vline -notmatch '^[-d]') { [Console]::Error.WriteLine('the release archive has an unsafe entry'); exit 1 }",
      "  }",
      "  $X = Join-Path $T 'x'",
      "  New-Item -ItemType Directory -Force -Path $X | Out-Null",
      "  & $Tar xzf \"$(Join-Path $T 'pkg.tgz')\" -C \"$X\" --strip-components=1",
      "  if ($LASTEXITCODE -ne 0) { [Console]::Error.WriteLine('could not unpack the release'); exit 1 }",
      "  if (-not ((Test-Path -LiteralPath (Join-Path $X 'mods\\routing\\main.js')) -and (Test-Path -LiteralPath (Join-Path $X 'mods\\tabs-routing\\main.js')))) {",
      "    [Console]::Error.WriteLine('the release is missing its mods'); exit 1",
      "  }",
      "  if (-not (Test-Path -LiteralPath (Join-Path $X 'mods\\routing\\VERSION'))) { Set-Content -NoNewline -LiteralPath (Join-Path $X 'mods\\routing\\VERSION') -Value (\"$V`n\") }",
      "  Remove-Item -LiteralPath (Join-Path $X 'mods\\routing\\config.json') -Force -ErrorAction SilentlyContinue",
      "  Move-Item -Force -LiteralPath (Join-Path $X 'mods\\routing\\main.js') -Destination (Join-Path $T 'main.js')",
      "  Move-Item -Force -LiteralPath (Join-Path $X 'mods\\tabs-routing\\main.js') -Destination (Join-Path $T 'tabs-main.js')",
      "  Move-Item -Force -LiteralPath (Join-Path $X 'mods\\routing\\VERSION') -Destination (Join-Path $T 'VERSION')",
      "  foreach ($d in @('mods\\routing', 'mods\\tabs-routing', 'layouts')) {",
      "    New-Item -ItemType Directory -Force -Path (Join-Path $H $d) | Out-Null",
      "  }",
      "  Get-ChildItem -LiteralPath (Join-Path $X 'mods\\tabs-routing') -Force | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $H 'mods\\tabs-routing') -Recurse -Force }",
      "  if (Test-Path -LiteralPath (Join-Path $X 'layouts')) { Get-ChildItem -LiteralPath (Join-Path $X 'layouts') -Force | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $H 'layouts') -Recurse -Force } }",
      "  Get-ChildItem -LiteralPath (Join-Path $X 'mods\\routing') -Force | Where-Object { $_.Name -ne 'config.json' } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $H 'mods\\routing') -Recurse -Force }",
      "  foreach ($m in @('mods\\routing', 'mods\\tabs-routing')) {",
      "    Get-ChildItem -LiteralPath (Join-Path $H $m) -Filter '*.js' -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'main.js' -and -not (Test-Path -LiteralPath (Join-Path (Join-Path $X $m) $_.Name)) } | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue }",
      "  }",
      "  function Move-AtomicFile($Src, $Dst) {",
      "    for ($try = 0; $try -lt 3; $try++) {",
      "      try {",
      "        if ([IO.File]::Exists($Dst)) {",
      "          [IO.File]::Replace($Src, $Dst, [System.Management.Automation.Language.NullString]::Value)",
      "        } else {",
      "          [IO.File]::Move($Src, $Dst)",
      "        }",
      "        return",
      "      } catch {",
      "        if ($try -ge 2) { throw }",
      "        Start-Sleep -Milliseconds 150",
      "      }",
      "    }",
      "  }",
      "  $TmpTabs = Join-Path $H 'mods\\tabs-routing\\.main.js.new'",
      "  $DstTabs = Join-Path $H 'mods\\tabs-routing\\main.js'",
      "  Copy-Item -Force -LiteralPath (Join-Path $T 'tabs-main.js') -Destination $TmpTabs",
      "  Move-AtomicFile $TmpTabs $DstTabs",
      "  $TmpMain = Join-Path $H 'mods\\routing\\.main.js.new'",
      "  $DstMain = Join-Path $H 'mods\\routing\\main.js'",
      "  Copy-Item -Force -LiteralPath (Join-Path $T 'main.js') -Destination $TmpMain",
      "  Move-AtomicFile $TmpMain $DstMain",
      "  $TmpVer = Join-Path $H 'mods\\routing\\.VERSION.new'",
      "  $DstVer = Join-Path $H 'mods\\routing\\VERSION'",
      "  Copy-Item -Force -LiteralPath (Join-Path $T 'VERSION') -Destination $TmpVer",
      "  Move-AtomicFile $TmpVer $DstVer",
      "} finally {",
      "  foreach ($f in @((Join-Path $H 'mods\\tabs-routing\\.main.js.new'), (Join-Path $H 'mods\\routing\\.main.js.new'), (Join-Path $H 'mods\\routing\\.VERSION.new'))) {",
      "    if (Test-Path -LiteralPath $f) { Remove-Item -Force -ErrorAction SilentlyContinue -LiteralPath $f }",
      "  }",
      "  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue -LiteralPath $T",
      "}",
    ].join("\n");
  },

  async updateMod(cx) {
    if (this._closed || this.demo || this.updateBusy) return;
    this.updateBusy = true;
    this.updateError = "";
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
    try {
      const { version: v, error } = await this.checkLatestResult(); // reuse a pending check or ask before installing
      if (this._closed) return;
      if (error) throw new Error(error);
      if (!SEMVER.test(v) || !this.newerThan(v, this.modVersion)) return; // nothing newer after all
      const r = this.isWindows()
        ? await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", this.updateScriptWindows(v)], { timeout: 480000 })
        : await exec("sh", ["-c", this.updateScript(v)], { timeout: 480000 });
      if (this._closed) return;
      if (r.code !== 0) throw new Error((r.stderr || "").trim().split("\n").pop() || `exited ${r.code}`);
      await this.readModVersion();
      if (this._closed) return;
      this.announceVersion();
    } catch (e) {
      if (this._closed) return;
      const rawErr = String(/** @type {any} */ (e)?.message ?? e);
      const extraHost = [nonLoopbackGatewayHost(this.effectiveGatewayBaseUrl?.() || this.baseUrl), this.remote];
      const errText = this.masked ? redactDiagnosticText(rawErr, extraHost) : rawErr;
      // Keep more than is shown: a later Masked toggle redacts the stored text
      // before it is cut for display, so a secret straddling the visible edge
      // is matched whole instead of leaking a truncated fragment.
      this.updateError = errText.slice(0, 480);
      notify({ title: "herdr-magpie update failed", level: "error", timeout: 9000,
        body: `${errText.slice(0, 160)}\nhttps://github.com/${UPDATE_REPO}/releases/latest` });
    } finally {
      this.updateBusy = false;
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
  },
};
