import { exec, appHome, readTextFile, notify } from "herdr";
import {
  DEFAULT_BASE_URL, STAGE_STYLES, BACKGROUND_POLL_MODES, CURL_STATUS_MARKER, HTTP_REASONS,
  VersionedIconMap, parseGatewayInfo, loopbackBaseAliases, parseCurlJsonResponse,
  redactDiagnosticText, resolveCliAgent, agentLabel, stripAnsi, shellQuote,
  isSafeCliToken, parseAgentStatus, parseAgentModels, parseProfiles, hueOf,
} from "./utils.js";

/**
 * Gateway discovery, config/demo loading, trace long-polling, and Magpie CLI controls.
 * @type {Record<string, (...args: any[]) => any> & ThisType<import("./main.js").RoutingInstance>}
 */
export const gatewayMethods = {
  execOpts(timeout = 30000) {
    return this.remote ? { on: this.remote, timeout } : { timeout };
  },

  cliControlState() {
    if (this.demo) return { targetOk: false, writable: false, reason: "Disabled in demo mode" };
    if (!this.configReady) return { targetOk: false, writable: false, reason: "Loading configuration…" };
    if (this.targetDiscovering) return { targetOk: false, writable: false, reason: "Discovering gateway…" };
    if (this.configError) return { targetOk: false, writable: false, reason: "config.json is invalid — CLI controls disabled" };
    const rawBase = this.explicitBaseUrl
      ? String(this.baseUrl ?? "")
      : String(this.baseUrl || DEFAULT_BASE_URL);
    const norm = rawBase.trim().replace(/\/+$/, "").toLowerCase();
    const allowed = loopbackBaseAliases(DEFAULT_BASE_URL);
    if (!allowed.has(norm)) {
      return { targetOk: false, writable: false, reason: `CLI controls target ${this.remote ? `${this.remote} ` : "local "}${DEFAULT_BASE_URL} only` };
    }
    if (this.offline) return { targetOk: true, writable: false, reason: "Gateway offline — CLI controls disabled" };
    return { targetOk: true, writable: true, reason: "" };
  },

  async initTarget(cx) {
    if (this._closed) return;
    let cfg = null;
    let rawCfg = null;
    try {
      rawCfg = await readTextFile(`${appHome()}/mods/routing/config.json`);
    } catch (e) {
      const errObj = /** @type {any} */ (e);
      const msg = String(errObj?.message || errObj);
      const notFound = (errObj && typeof errObj.code === "string")
        ? errObj.code === "ENOENT"
        : /ENOENT|no such file|not found/i.test(msg);
      if (notFound) rawCfg = null;
      else { rawCfg = null; this.configError = true; }
    }
    if (this._closed) return;
    if (rawCfg != null) {
      const stripped = String(rawCfg).replace(/^\uFEFF/, "");
      if (!stripped.trim()) {
        this.configError = true;
      } else {
        try {
          const parsed = JSON.parse(stripped);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            cfg = null;
            this.configError = true;
          } else {
            cfg = parsed;
            if (cfg.remote !== undefined) this.remote = cfg.remote || null;
            if (Object.hasOwn(cfg, "baseUrl") && cfg.baseUrl !== undefined && cfg.baseUrl !== null) {
              this.baseUrl = String(cfg.baseUrl).trim().replace(/\/+$/, "");
              this.explicitBaseUrl = true;
            }
            if (cfg.label) {
              this.remoteLabel = String(cfg.label);
              this.explicitLabel = true;
            } else if (this.remote) {
              this.remoteLabel = `${this.remote} · ${this.baseUrl.replace(/^https?:\/\//, "")}`;
            }
            if (cfg.stageStyle && STAGE_STYLES.includes(cfg.stageStyle)) this.stageStyle = cfg.stageStyle;
            if (cfg.backgroundPolling && BACKGROUND_POLL_MODES.includes(cfg.backgroundPolling)) {
              this.backgroundPolling = cfg.backgroundPolling;
            }
          }
        } catch (_) {
          this.configError = true;
        }
      }
    }
    if (cfg?.demo) {
      this.demo = true;
      this.stopFrameTimer();
      if (typeof this._idleTimer?.cancel === "function") {
        try { this._idleTimer.cancel(); } catch (_) {}
      }
      this._idleTimer = null;
      if (typeof this._updateTimer?.cancel === "function") {
        try { this._updateTimer.cancel(); } catch (_) {}
      }
      this._updateTimer = null;
      await this.loadDemo(cx);
      if (this._closed) return;
      if (cfg.stageStyle && STAGE_STYLES.includes(cfg.stageStyle)) this.stageStyle = cfg.stageStyle;
      this.notifyAll(cx);
      return;
    }
    if (!this.configError && !this.explicitBaseUrl) {
      this.targetDiscovering = true;
      this.configReady = true;
      try {
        await this.discoverGateway({ cx }).catch(() => {});
      } finally {
        this.targetDiscovering = false;
      }
      if (this._closed) return;
    } else {
      this.configReady = true;
    }
    this.discoverProviders().then(() => {
      if (this._closed) return;
      this.notifyAll(cx);
    }).catch(() => {});
    if (!this.configError) this.loadProfiles(cx).catch(() => {});
    this.readModVersion().then(() => {
      if (this._closed) return;
      this.announceVersion();
      this.notifyAll(cx);
      this.maybeCheckUpdate(cx, "routine");
    }).catch(() => {});
    this.notifyAll(cx);
  },

  async loadDemo(cx) {
    if (this._closed) return;
    const now = Date.now();
    let d = null;
    try {
      const raw = await readTextFile(`${appHome()}/mods/routing/demo.json`);
      if (this._closed) return;
      d = JSON.parse(raw || "{}");
    } catch (e) {
      if (this._closed) return;
      this.offline = `demo.json: ${String(e).slice(0, 160)}`;
      this._stageRenderError = null;
      try { cx?.notify?.(); } catch (_) {}
      return;
    }
    if (d.label) this.remoteLabel = String(d.label);
    this.pid = d.pid ?? null;
    this.totals = { requests: 0, rerouted: 0, errors: 0, ...(d.totals || {}) };
    this.agents = (d.agents || []).map((/** @type {any} */ a) => ({ id: String(a.id || a), color: hueOf(a.id || a) }));
    this.accounts = (d.accounts || []).map((/** @type {any} */ a) => ({
      key: a.key,
      name: a.name || a.key,
      provider: a.provider || "",
      icon: a.icon || "",
      who: a.who || "",
      plan: a.plan || "",
      kind: a.kind || "",
      model: a.model || "",
    }));
    this.routes.clear();
    for (const r of d.routes || []) {
      const route = {
        ...r,
        time: new Date(now - (r.ago ?? 0) * 1000).toISOString(),
        tries: (r.tries || []).map((/** @type {any} */ tr) => ({ ...tr })),
      };
      this.routes.set(route.id, route);
    }
    this.flights.clear();
    for (const f of d.flights || []) {
      this.flights.set(f.id, {
        id: f.id, agent: f.agent, color: hueOf(f.agent), seat: f.seat,
        state: "held", phase: f.phase || "out", tryIndex: 0, bird: null, err: Boolean(f.err),
      });
    }
    const rawQuotas = [];
    if (Array.isArray(d.quotas)) {
      for (const q of d.quotas) rawQuotas.push(q);
    } else {
      for (const [id, q] of Object.entries(d.quotas || {})) {
        if (Array.isArray(q?.accounts)) {
          for (const a of q.accounts) rawQuotas.push({ provider: q.provider || id, name: q.name || id, ...a });
        } else {
          rawQuotas.push({ provider: q?.provider || id, name: q?.name || id, ...(q || {}) });
        }
      }
    }
    this.quotas = this.groupQuotaEntries(rawQuotas, now);
    this.quotasAt = now - (d.quotasAgo ?? 60) * 1000;
    this.expandedRouteId = d.expandedRouteId ?? null;
    this.quotaOpen = Boolean(d.quotaOpen);
    this.expandedProviders = new Set((d.expandedProviders || []).map(String));
    this.expandedAccounts = new Set((d.expandedAccounts || []).map(String));
    this.providerOrder = [];
    this.accountOrder = {};
    this.masked = d.masked !== false;
    this.loaded = true;
    this.configReady = true;
    this.offline = "";
    this.startGatewayError = null;
    this._stageRenderError = null;
    this.notifyAll(cx);
  },

  async readMagpieConfigFile(filename) {
    if (!/^[a-z0-9._-]+$/i.test(filename)) return { status: "error", content: "" };
    let r;
    try {
      if (!this.remote && this.isWindows()) {
        const ps = "[Console]::OutputEncoding=[Text.Encoding]::UTF8;"
          + "$xdg = [string]$env:XDG_CONFIG_HOME;"
          + "$p = $null;"
          + "try {"
          + ` if ($xdg -match '^[A-Za-z]:[\\\\/]|^[\\\\/]{2}') { $p = Join-Path (Join-Path $xdg 'magpie') '${filename}' }`
          + ` elseif (-not [string]::IsNullOrEmpty($env:USERPROFILE)) { $p = Join-Path (Join-Path (Join-Path $env:USERPROFILE '.config') 'magpie') '${filename}' };`
          + " if (-not $p) { exit 1 };"
          + " Get-Content -Raw -Encoding UTF8 -LiteralPath $p -ErrorAction Stop"
          + "} catch [System.Management.Automation.ItemNotFoundException], [System.IO.FileNotFoundException], [System.IO.DirectoryNotFoundException] { exit 3 }"
          + " catch { exit 1 }";
        r = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], this.execOpts(10000));
      } else {
        const sh = 'if [ -n "$XDG_CONFIG_HOME" ] && [ "${XDG_CONFIG_HOME#/}" != "$XDG_CONFIG_HOME" ]; then'
          + ` p="$XDG_CONFIG_HOME/magpie/${filename}"; dir="$XDG_CONFIG_HOME/magpie"; root="$XDG_CONFIG_HOME"; parent="";`
          + ' elif [ -n "$HOME" ] && [ "${HOME#/}" != "$HOME" ]; then'
          + ` p="$HOME/.config/magpie/${filename}"; dir="$HOME/.config/magpie"; root="$HOME/.config"; parent="$HOME";`
          + " else exit 1; fi;"
          + ' if [ -e "$p" ] || [ -L "$p" ]; then cat "$p";'
          + ' elif [ -d "$dir" ] && [ -x "$dir" ]; then exit 3;'
          + ' elif [ -d "$root" ] && [ -x "$root" ] && [ ! -e "$dir" ] && [ ! -L "$dir" ]; then exit 3;'
          + ' elif [ -n "$parent" ] && [ -d "$parent" ] && [ -x "$parent" ] && [ ! -e "$root" ] && [ ! -L "$root" ]; then exit 3;'
          + " else exit 1; fi";
        r = await exec("sh", ["-c", sh], this.execOpts(10000));
      }
    } catch (_) {
      return { status: "error", content: "" };
    }
    if (r?.code === 0) return { status: "ok", content: r.stdout || "" };
    if (r?.code === 3) return { status: "missing", content: "" };
    return { status: "error", content: "" };
  },

  switchTarget(nextBaseUrl, cx = null) {
    this.baseUrl = nextBaseUrl;
    this.targetEpoch += 1;
    this.traceGen += 1;
    this.traceRefreshSeq += 1;
    this.traceInFlight = null;
    this.traceBusy = false;
    this.quotaFetchSeq += 1;
    this.quotaInFlight = null;
    this.quotaBusy = false;
    this.profilesLoadSeq += 1;
    this.profilesInFlight = null;
    this.profiles = [];
    this.profilesLoaded = false;
    this.activeProfile = "";
    this.seq = 0;
    this.pid = null;
    this.loaded = false;
    this.failCount = 0;
    const hadStageErr = Boolean(this._stageRenderError);
    this.offline = "Connecting to Magpie…";
    this._stageRenderError = null;
    this.startGatewayError = null;
    this.providerIcons = new VersionedIconMap(this.localProviderIcons);
    this.dragProvider = null;
    this.overProvider = null;
    this.dragAcct = null;
    this.overAcct = null;
    this.dragSeq = (this.dragSeq || 0) + 1;
    this.resetBrandZone();
    this.routes.clear();
    this.flights.clear();
    this.shakes.clear();
    this.ticks.clear();
    this.totals = { requests: 0, rerouted: 0, errors: 0 };
    this.agents = [];
    this.accounts = [];
    this._agentIdxCache = null;
    this._acctIdxCache = null;
    this.hoveredAgent = null;
    this.hoveredAcct = null;
    this.selectedAgent = null;
    this.selectedAcct = null;
    this.selectedSource = null;
    this.expandedRouteId = null;
    this.clearCopiedState?.();
    this.quotas = {};
    this.quotasAt = 0;
    this.quotaHistory.clear();
    this.prevQuotaLeft.clear();
    this.prevQuotaTier.clear();
    this.alertCooldowns.clear();
    this.notifiedErrors.clear();
    this.hoveredQuotaProv = null;
    this.closeMenus(cx);
    this.wakeBackoff();
    this.wakeQuotaSleep();
    this.notifyStage(cx);
    if (hadStageErr && !this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
  },

  async discoverGateway({ allowReset = false, cx = null, expectedGen = null, expectedOkSeq = null, expectedEpoch = null } = {}) {
    if (this._closed || this.demo || this.configError || this.explicitBaseUrl) return false;
    const mySeq = ++this.discoverySeq;
    try {
      const res = await this.readMagpieConfigFile("gateway.json");
      if (
        this._closed ||
        mySeq !== this.discoverySeq ||
        this.demo || this.configError || this.explicitBaseUrl ||
        (expectedGen != null && expectedGen !== this.traceGen) ||
        (expectedOkSeq != null && expectedOkSeq !== this.traceOkSeq) ||
        (expectedEpoch != null && expectedEpoch !== this.targetEpoch)
      ) {
        return false;
      }
      if (res.status === "ok") {
        const info = parseGatewayInfo(res.content);
        if (!info) return false;
        const changed = info.baseUrl !== this.baseUrl;
        this.discoveredBaseUrl = info.baseUrl;
        this.gatewayMeta = info;
        if (!this.explicitLabel) {
          this.remoteLabel = this.remote ? `${this.remote} · ${info.hostPort}` : `localhost · ${info.hostPort}`;
        }
        if (changed) {
          this.switchTarget(info.baseUrl, cx);
          return true;
        }
        return false;
      }
      if (res.status === "missing" && allowReset && (this.discoveredBaseUrl || this.baseUrl !== DEFAULT_BASE_URL)) {
        const changed = this.baseUrl !== DEFAULT_BASE_URL;
        this.discoveredBaseUrl = "";
        this.gatewayMeta = null;
        if (!this.explicitLabel) {
          const defHost = DEFAULT_BASE_URL.replace(/^https?:\/\//, "");
          this.remoteLabel = this.remote ? `${this.remote} · ${defHost}` : `localhost · ${defHost}`;
        }
        if (changed) {
          this.switchTarget(DEFAULT_BASE_URL, cx);
        }
        return changed;
      }
    } catch (_) { /* optional discovery */ }
    return false;
  },

  async discoverProviders() {
    if (this._closed) return;
    try {
      const res = await this.readMagpieConfigFile("providers.json");
      if (this._closed || res.status !== "ok" || !res.content) return;
      const d = JSON.parse(res.content);
      for (const p of d.providers || []) {
        if (p.id && p.icon && !String(p.icon).startsWith("file:")) {
          const key = String(p.id).toLowerCase();
          const val = String(p.icon);
          this.localProviderIcons.set(key, val);
          this.providerIcons.set(key, val);
        }
      }
    } catch (_) { /* optional discovery */ }
  },

  applyTraceSnapshot(d, cx, opts = {}) {
    if (this._closed) return false;
    const { sentAfter = this.seq, sentGen = this.traceGen, fromPoll = false } = opts;
    const seqBefore = this.seq;
    const routesBefore = this.routes.size;
    const flightsBefore = this.flights.size;
    if (sentGen !== this.traceGen) return false;
    if (!d || d.object !== "trace") throw new Error(d?.error?.message || "not a trace");
    const newProcess = d.pid != null && this.pid != null && d.pid !== this.pid;
    if (!newProcess && sentAfter !== this.seq && d.seq <= this.seq) return false;
    if (d.seq < this.seq || newProcess) {
      this.routes.clear();
      this.flights.clear();
      this.notifiedErrors.clear();
      this.traceGen += 1;
    }
    this.seq = d.seq;
    this.totals = d.totals || this.totals;
    this.pid = d.pid ?? this.pid;
    const first = !this.loaded;
    const toStart = [];
    for (const r of Array.isArray(d.routes) ? d.routes : []) {
      for (const o of r.order || []) {
        if (o.id && o.icon && !String(o.icon).startsWith("file:")) {
          this.providerIcons.set(String(o.id).toLowerCase(), String(o.icon));
        }
        if (o.provider && o.icon && !String(o.icon).startsWith("file:")) {
          this.providerIcons.set(String(o.provider).toLowerCase(), String(o.icon));
        }
      }
      const prev = this.routes.get(r.id);
      const isNew = !prev;
      this.routes.set(r.id, r);
      if (isNew && (!first || !r.done)) toStart.push(r);
      if (r.done && r.status >= 400) {
        if (first) this.notifiedErrors.add(r.id);
        else if (!prev?.done) this.maybeAlertError(r);
      }
    }
    const panelVisible = this.isPanelVisible();
    if (!panelVisible) this.retireHiddenFlights();
    this.trimRoutes(d.ids);
    this.loaded = true;
    this.failCount = 0;
    this.traceOkSeq += 1;
    const reconnected = Boolean(this.offline);
    if (reconnected && fromPoll) this.maybeCheckUpdate(cx, "online");
    this.offline = "";
    this.startGatewayError = null;
    this.recompute();
    for (const r of toStart) {
      if (this.routes.has(r.id) && (panelVisible || !r.done)) this.start(r);
    }
    if ((reconnected || !this.profilesLoaded) && this.cliControlState().targetOk) {
      this.loadProfiles(cx).catch(() => {});
    }
    const snapshotMoved = this.seq !== seqBefore
      || this.routes.size !== routesBefore || this.flights.size !== flightsBefore
      || toStart.length > 0;
    if (reconnected || snapshotMoved) {
      this._stageRenderError = null;
    }
    if (panelVisible || reconnected || snapshotMoved || !this.profilesLoaded) {
      this.notifyAll(cx);
    }
    if (panelVisible && this.needsFrameLoop?.()) {
      this.ensureFrameTimer?.(this._asyncCx);
    }
    return true;
  },

  async poll(cx) {
    while (!this._closed) {
      if (!this.wantsTracePolling()) {
        this.pollPaused = true;
        await this.waitForTraceResume();
        this.pollPaused = false;
        if (this._closed) return;
        continue;
      }
      let sentGen = this.traceGen;
      let sentOkSeq = this.traceOkSeq;
      try {
        const sentAfter = this.seq;
        sentGen = this.traceGen;
        sentOkSeq = this.traceOkSeq;
        const url = `${this.baseUrl}/v1/magpie/trace?after=${sentAfter}${this.loaded ? "&wait=1" : ""}`;
        const r = await exec(
          "curl",
          ["-sS", "--max-time", "35", "-w", `${CURL_STATUS_MARKER}%{http_code}`, url],
          this.execOpts(40000),
        );
        if (this._closed) return;
        const d = parseCurlJsonResponse(r);
        this.applyTraceSnapshot(d, cx, { sentAfter, sentGen, fromPoll: true });
      } catch (e) {
        if (this._closed) return;
        if (sentGen !== this.traceGen || sentOkSeq !== this.traceOkSeq) continue;
        // If polling was paused while a long-poll request was in flight,
        // park immediately without counting that interruption as a trace fault.
        if (!this.wantsTracePolling()) continue;
        this.failCount = (this.failCount || 0) + 1;
        if (this.failCount >= 3 && this.failCount % 3 === 0 && !this.explicitBaseUrl && !this.configError) {
          const moved = await this.discoverGateway({
            allowReset: true,
            cx,
            expectedGen: sentGen,
            expectedOkSeq: sentOkSeq,
          }).catch(() => false);
          if (this._closed) return;
          if (moved) {
            try { cx?.notify?.(); } catch (_) {}
            continue;
          }
          if (sentGen !== this.traceGen || sentOkSeq !== this.traceOkSeq) continue;
        }
        if (!this.routes.size || this.failCount >= 3) {
          const scope = this.remote ? "Remote" : "Local";
          const httpStatus = /** @type {any} */ (e)?.httpStatus;
          let detail;
          if (this.masked) {
            if (Number.isInteger(httpStatus)) {
              detail = `HTTP ${httpStatus}${HTTP_REASONS[httpStatus] ? ` ${HTTP_REASONS[httpStatus]}` : ""}`;
            } else {
              detail = redactDiagnosticText(/** @type {any} */ (e)?.message || String(e));
            }
          } else {
            detail = /** @type {any} */ (e)?.message || String(e);
          }
          this.offline = `${scope} trace error: ${String(detail).slice(0, 240)}`;
          this._stageRenderError = null;
          this.loaded = false;
          this.profilesLoaded = false;
          this.closeMenus(cx);
          this.notifyAll(cx);
        }
        await this.sleepWithWaiters(cx, 4000, this._backoffWaiters);
        if (this._closed) return;
      }
    }
  },

  async refreshAll(cx) {
    if (this._closed || this.demo) return;
    if (this.traceInFlight) return this.traceInFlight;
    const mySeq = ++this.traceRefreshSeq;
    this.traceBusy = true;
    try { cx?.notify?.(); } catch (_) {}
    this.traceInFlight = (async () => {
      try {
        const sentAfter = this.seq;
        const sentGen = this.traceGen;
        const url = `${this.baseUrl}/v1/magpie/trace?after=${sentAfter}`;
        const r = await exec(
          "curl",
          ["-sS", "--max-time", "15", "-w", `${CURL_STATUS_MARKER}%{http_code}`, url],
          this.execOpts(20000),
        );
        if (this._closed) return;
        const d = parseCurlJsonResponse(r);
        if (d?.object === "trace") {
          this.applyTraceSnapshot(d, cx, { sentAfter, sentGen, fromPoll: false });
        }
      } catch (_) { /* keep existing state */ }
      finally {
        if (mySeq === this.traceRefreshSeq) {
          this.traceBusy = false;
          this.traceInFlight = null;
          if (!this._closed) {
            try { cx?.notify?.(); } catch (_) {}
          }
        }
      }
    })();
    this.fetchQuotas(cx).catch(() => {});
    return this.traceInFlight;
  },

  loadStagePrefs() {
    try {
      const v = typeof localStorage !== "undefined" ? localStorage.getItem("routing.stageStyle") : null;
      if (v && STAGE_STYLES.includes(v)) this.stageStyle = v;
    } catch (_) { /* ignore storage errors */ }
  },

  saveStagePrefs() {
    if (this.demo) return;
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem("routing.stageStyle", this.stageStyle);
    } catch (_) { /* ignore storage errors */ }
  },

  cycleStageStyle(cx) {
    const i = STAGE_STYLES.indexOf(this.stageStyle);
    this.stageStyle = STAGE_STYLES[(i + 1) % STAGE_STYLES.length];
    this.saveStagePrefs();
    if (this.stageStyle !== "minimal" && this.isPanelVisible()) {
      this.ensureFrameTimer(this._asyncCx);
    }
    this.notifyAll(cx);
  },

  loadAlertPrefs() {
    try {
      const v = typeof localStorage !== "undefined" ? localStorage.getItem("routing.alerts") : null;
      if (v === "false" || v === "0") this.alertsEnabled = false;
      else if (v === "true" || v === "1") this.alertsEnabled = true;
    } catch (_) { /* ignore storage errors */ }
  },

  saveAlertPrefs() {
    if (this.demo) return;
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem("routing.alerts", this.alertsEnabled ? "true" : "false");
    } catch (_) { /* ignore storage errors */ }
  },

  toggleAlerts(cx) {
    this.alertsEnabled = !this.alertsEnabled;
    this.saveAlertPrefs();
    if (this.alertsEnabled) {
      this.wakePausedLoops();
    }
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
  },

  async runMagpieCli(args, timeout = 12000) {
    if (!this.remote && this.isWindows()) {
      return exec("magpie", args, this.execOpts(timeout));
    }
    const cmd = `PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH" magpie ${args.map(shellQuote).join(" ")}`;
    return exec("sh", ["-c", cmd], this.execOpts(timeout));
  },

  recoveryIntentStale(epoch, okSeq) {
    return this.targetEpoch !== epoch || this.traceOkSeq !== okSeq;
  },

  hasRecoverableFault({ local = false } = {}) {
    if (this.offline === "Connecting to Magpie…"
      && !(this.failCount > 0 || Boolean(this.startGatewayError))) return false;
    if (this.demo) return Boolean(this.offline);
    if (local && (this.remote || !this.cliControlState().targetOk)) return false;
    return Boolean(this.offline);
  },

  spawnRecovery(cx, fn, { local = false } = {}) {
    const epoch = this.targetEpoch;
    const okSeq = this.traceOkSeq;
    this.spawnAction(cx, async (/** @type {any} */ cx2) => {
      if (this.recoveryIntentStale(epoch, okSeq)) return false;
      if (!this.hasRecoverableFault({ local })) return false;
      return fn(cx2);
    });
  },

  recoverFromRenderError(cx2) {
    this.clearRenderErrorState();
    if (this.demo) {
      this.notifyAll(cx2);
      this.spawnAction(cx2, async (/** @type {any} */ cx3) => {
        await this.loadDemo(cx3);
        if (this._closed) return;
        this._stageRenderError = null;
        this.notifyAll(cx3);
      });
      return;
    }
    if (this.offline) {
      this.notifyAll(cx2);
      this.spawnRecovery(cx2, async (/** @type {any} */ cx3) => {
        const res = await this.retryGateway(cx3);
        if (this._closed) return;
        this._stageRenderError = null;
        this.notifyAll(cx3);
        return res;
      });
      return;
    }
    this.notifyAll(cx2);
    this.spawnAction(cx2, async (/** @type {any} */ cx3) => {
      await Promise.allSettled([this.refreshAll(cx3), this.fetchQuotas(cx3)]);
      if (this._closed) return;
      this._stageRenderError = null;
      this.notifyAll(cx3);
    });
  },

  async loadProfiles(cx) {
    if (this._closed) return;
    if (!this.cliControlState().targetOk) {
      this.profilesLoadSeq += 1;
      this.profiles = [];
      this.profilesLoaded = false;
      this.profilesInFlight = null;
      this.activeProfile = "";
      this.profileMenuOpen = false;
      return;
    }
    if (this.profilesInFlight) return this.profilesInFlight;
    const mySeq = ++this.profilesLoadSeq;
    this.profilesInFlight = (async () => {
      try {
        const r = await this.runMagpieCli(["profiles"], 10000);
        if (this._closed || mySeq !== this.profilesLoadSeq || !this.cliControlState().targetOk) return;
        this.profilesLoaded = true;
        if (r?.code !== 0 && !r?.stdout) return;
        const list = parseProfiles(r.stdout || "");
        this.profiles = list;
        const marked = list.find((p) => p.active);
        if (marked) {
          this.activeProfile = marked.name;
        } else if (this.activeProfile && !list.some((p) => p.name === this.activeProfile)) {
          this.activeProfile = "";
        }
        if (!this._closed) {
          try { cx?.notify?.(); } catch (_) {}
        }
      } catch (_) { /* magpie CLI optional */ }
      finally {
        if (mySeq === this.profilesLoadSeq) {
          this.profilesInFlight = null;
        }
      }
    })();
    return this.profilesInFlight;
  },

  async applyProfile(name, cx) {
    if (this._closed || !isSafeCliToken(name)) return;
    if (!this.cliControlState().writable || this.profileBusy || this.agentWrites.size > 0) return;
    const startEpoch = this.targetEpoch;
    this.profileBusy = name;
    try {
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
      const r = await this.runMagpieCli(["use", name], 15000);
      if (this._closed || this.targetEpoch !== startEpoch) return;
      if (r?.code === 0) {
        this.profilesLoadSeq += 1;
        this.profilesInFlight = null;
        this.activeProfile = name;
        this.profileMenuOpen = false;
        if (this.agentMenu) { this.agentMenu = null; this.agentMenuGen += 1; }
        notify({ title: "Magpie Profile", level: "success", timeout: 4000, body: `Switched to ${name}` });
      } else {
        const msg = this.masked
          ? `Failed to switch profile${r?.code != null ? ` (exit ${r.code})` : ""}`
          : stripAnsi(r?.stderr || r?.stdout || "failed").trim().split(/\r?\n/).pop() || `magpie use ${name} failed`;
        notify({ title: "Magpie Profile Error", level: "error", timeout: 6000, body: msg });
      }
    } catch (e) {
      if (!this._closed && this.targetEpoch === startEpoch) {
        notify({ title: "Magpie Profile Error", level: "error", timeout: 6000,
          body: this.masked ? "Failed to switch profile" : String(/** @type {any} */ (e)?.message || e) });
      }
    } finally {
      this.profileBusy = "";
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
  },

  async openMagpiePanel(cx) {
    if (this._closed || this.remote || !this.cliControlState().targetOk) return;
    try {
      await this.runMagpieCli(["panel"], 8000);
    } catch (_) { /* ignore */ }
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
  },

  formatStartGatewayError() {
    const err = this.startGatewayError;
    if (!err) return "";
    if (typeof err === "string") return this.masked ? "Failed to start Magpie" : err;
    if (err.kind === "not_found") return "magpie CLI not found on PATH";
    if (err.kind === "pending") return "Start requested — gateway not reachable yet; click Retry";
    if (err.kind === "exit") {
      if (this.masked) return `Failed to start Magpie${err.code != null ? ` (exit ${err.code})` : ""}`;
      return err.raw || `Failed to start Magpie${err.code != null ? ` (exit ${err.code})` : ""}`;
    }
    if (err.kind === "exception") {
      if (this.masked) return "Failed to start Magpie";
      return err.raw || "Failed to start Magpie";
    }
    return "";
  },

  async retryGateway(cx) {
    if (this._closed) return false;
    if (this.demo) {
      this.startGatewayError = null;
      await this.loadDemo(cx);
      if (this._closed) return false;
      return Boolean(this.loaded && !this.offline);
    }
    const startEpoch = this.targetEpoch;
    const startOkSeq = this.traceOkSeq;
    const prevOffline = this.offline;
    const prevFails = this.failCount || 0;
    this.startGatewayError = null;
    this.failCount = 0;
    this.offline = "Connecting to Magpie…";
    this._stageRenderError = null;
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
    let moved = false;
    if (!this.configError && !this.explicitBaseUrl) {
      moved = await this.discoverGateway({ allowReset: true, cx, expectedEpoch: startEpoch }).catch(() => false);
    }
    if (this._closed) return false;
    if (!moved && this.targetEpoch !== startEpoch) {
      return Boolean(this.loaded && !this.offline);
    }
    const activeEpoch = this.targetEpoch;
    const activeOkSeq = moved ? this.traceOkSeq : startOkSeq;
    this.wakePausedLoops();
    this.wakeBackoff();
    await this.refreshAll(cx);
    if (this._closed) return false;
    if (this.targetEpoch !== activeEpoch) {
      return Boolean(this.loaded && !this.offline);
    }
    if (!this.loaded && this.offline === "Connecting to Magpie…" && this.traceOkSeq === activeOkSeq) {
      this.failCount = moved ? 1 : Math.max(prevFails, 1);
      this.offline = (!moved && prevOffline && prevOffline !== "Connecting to Magpie…")
        ? prevOffline
        : `Magpie gateway unreachable (${this.baseUrl})`;
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
    return Boolean(this.loaded && !this.offline);
  },

  async startMagpie(cx) {
    if (this._closed || this.remote || this.startingGateway || !this.cliControlState().targetOk) return false;
    const startEpoch = this.targetEpoch;
    const startOkSeq = this.traceOkSeq;
    this.startingGateway = true;
    this.startGatewayError = null;
    try {
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
      let r;
      if (!this.remote && this.isWindows()) {
        const ps = "$cmd = Get-Command magpie -ErrorAction SilentlyContinue;"
          + " if (-not $cmd) { [Console]::Error.WriteLine('magpie not found on PATH'); exit 127 };"
          + " Start-Process -FilePath $cmd.Source -ArgumentList 'tray' -WindowStyle Hidden";
        r = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], this.execOpts(10000));
        if (this._closed) return false;
      } else {
        r = await this.runMagpieCli(["daemon", "start"], 8000);
        if (this._closed) return false;
        if (r?.code !== 0) {
          if (this._closed || this.remote || this.targetEpoch !== startEpoch || this.traceOkSeq !== startOkSeq || !this.cliControlState().targetOk) return false;
          const sh = 'PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH";'
            + ' command -v magpie >/dev/null 2>&1 || { echo "magpie not found on PATH" >&2; exit 127; };'
            + ' nohup magpie tray </dev/null >/dev/null 2>&1 &';
          r = await exec("sh", ["-c", sh], this.execOpts(8000));
          if (this._closed) return false;
        }
      }
      if (r?.code !== 0) {
        if (!this._closed && this.targetEpoch === startEpoch && this.traceOkSeq === startOkSeq && (!this.loaded || this.offline)) {
          if (r?.code === 127) {
            this.startGatewayError = { kind: "not_found" };
          } else {
            const raw = stripAnsi(r?.stderr || r?.stdout || "").trim().split(/\r?\n/).pop() || "";
            this.startGatewayError = { kind: "exit", code: r?.code ?? null, raw };
          }
        }
        return false;
      }
      if (this._closed) return false;
      if (this.targetEpoch !== startEpoch || this.traceOkSeq !== startOkSeq) {
        return Boolean(this.loaded && !this.offline);
      }
      if (!this._closed && cx?.sleep) {
        try {
          await cx.sleep(1200);
        } catch (e) {
          if (this._closed) return false;
          throw e;
        }
      }
      if (this._closed) return false;
      if (this.targetEpoch !== startEpoch || this.traceOkSeq !== startOkSeq) {
        return Boolean(this.loaded && !this.offline);
      }
      const moved = await this.discoverGateway({ allowReset: true, cx, expectedEpoch: startEpoch, expectedOkSeq: startOkSeq }).catch(() => false);
      if (this._closed) return false;
      if (!moved && (this.targetEpoch !== startEpoch || this.traceOkSeq !== startOkSeq)) {
        return Boolean(this.loaded && !this.offline);
      }
      const postDiscoveryEpoch = this.targetEpoch;
      const postDiscoveryOkSeq = this.traceOkSeq;
      this.wakePausedLoops();
      this.wakeBackoff();
      await this.refreshAll(cx);
      if (this._closed) return false;
      if (this.targetEpoch !== postDiscoveryEpoch || this.traceOkSeq !== postDiscoveryOkSeq) {
        return Boolean(this.loaded && !this.offline);
      }
      if (this.loaded && !this.offline) {
        this.startGatewayError = null;
        return true;
      }
      if (!this.loaded && this.offline === "Connecting to Magpie…") {
        this.failCount = Math.max(this.failCount || 0, 1);
        this.offline = `Magpie gateway unreachable (${this.baseUrl})`;
      }
      this.startGatewayError = { kind: "pending" };
      return false;
    } catch (e) {
      if (!this._closed && this.targetEpoch === startEpoch && this.traceOkSeq === startOkSeq && (!this.loaded || this.offline)) {
        this.startGatewayError = { kind: "exception", raw: String(/** @type {any} */ (e)?.message || e).slice(0, 140) };
      }
      return false;
    } finally {
      this.startingGateway = false;
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) { /* keep lock released even if notify throws */ }
      }
    }
  },

  async openAgentMenu(agentId, rowIndex, cx) {
    if (this._closed || !this.cliControlState().writable) return;
    const cliAgent = resolveCliAgent(agentId);
    if (!cliAgent) return;
    const gen = ++this.agentMenuGen;
    const startWriteSeq = this.agentWriteDoneSeq.get(cliAgent) || 0;
    this.profileMenuOpen = false;
    this.hoveredQuotaProv = null;
    this.hoveredAcct = null;
    this.hoveredAgent = null;
    this.agentMenu = {
      agent: agentId,
      cliAgent,
      rowIndex,
      gen,
      loading: true,
      busy: this.agentWrites.get(cliAgent)?.op || "",
      error: "",
      currentModel: "",
      currentEffort: "",
      models: [],
    };
    this.notifyAll(cx);
    try {
      cx?.timer?.after?.(0, () => {
        if (this._closed) return;
        if (this.agentMenu || this.profileMenuOpen) {
          try { this._menuFocus?.focus?.(); } catch (_) {}
        }
      });
    } catch (_) {}
    try {
      const [statusRes, modelsRes] = await Promise.all([
        this.runMagpieCli([cliAgent], 10000),
        this.runMagpieCli(["models", cliAgent], 12000),
      ]);
      if (this._closed || !this.agentMenu || this.agentMenu.gen !== gen || !this.cliControlState().writable) return;
      const st = parseAgentStatus(statusRes?.stdout || "");
      const models = parseAgentModels(modelsRes?.stdout || "");
      const wroteDuringLoad = (this.agentWriteDoneSeq.get(cliAgent) || 0) !== startWriteSeq;
      const curModel = wroteDuringLoad ? (this.agentMenu.currentModel || st.model) : st.model;
      const curEffort = wroteDuringLoad ? (this.agentMenu.currentEffort || st.effort) : st.effort;
      this.agentMenu = {
        ...this.agentMenu,
        loading: false,
        busy: this.agentWrites.get(cliAgent)?.op || "",
        currentModel: curModel,
        currentEffort: curEffort,
        models,
        error: this.agentMenu.error || ((!curModel && !models.length) ? "No CLI config or models found for this agent." : ""),
      };
    } catch (e) {
      if (this._closed || !this.agentMenu || this.agentMenu.gen !== gen) return;
      this.agentMenu = {
        ...this.agentMenu,
        loading: false,
        busy: this.agentWrites.get(cliAgent)?.op || "",
        error: this.masked
          ? "Failed to load agent status"
          : String(/** @type {any} */ (e)?.message || e).slice(0, 140),
      };
    }
    if (!this._closed) {
      try { cx?.notify?.(); } catch (_) {}
    }
  },

  async setAgentModel(agentId, modelId, cx) {
    if (this._closed || !isSafeCliToken(modelId)) return;
    if (!this.cliControlState().writable) return;
    const cliAgent = resolveCliAgent(agentId);
    if (!cliAgent || this.profileBusy || this.agentWrites.has(cliAgent)) return;
    const startEpoch = this.targetEpoch;
    const seq = ++this.agentWriteSeq;
    this.agentWrites.set(cliAgent, { op: modelId, seq });
    try {
      if (this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, busy: modelId, error: "" };
      }
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
      const r = await this.runMagpieCli([cliAgent, modelId], 12000);
      if (this._closed || this.targetEpoch !== startEpoch) return;
      if (r?.code === 0) {
        if (!this.cliControlState().targetOk) return;
        const stRes = await this.runMagpieCli([cliAgent], 8000).catch(/** @returns {null} */ () => null);
        if (this._closed || this.targetEpoch !== startEpoch) return;
        const st = parseAgentStatus(stRes?.stdout || "");
        const resolvedModel = st.model || modelId.replace(/^magpie\//, "");
        this.agentWriteDoneSeq.set(cliAgent, seq);
        if (this.agentMenu?.cliAgent === cliAgent) {
          this.agentMenu = {
            ...this.agentMenu,
            currentModel: resolvedModel,
            currentEffort: st.effort || this.agentMenu.currentEffort,
          };
        }
        notify({ title: agentLabel(agentId), level: "success", timeout: 3500, body: `Model → ${modelId}` });
      } else {
        const msg = this.masked
          ? `Failed to switch model${r?.code != null ? ` (exit ${r.code})` : ""}`
          : stripAnsi(r?.stderr || r?.stdout || "failed").trim().split(/\r?\n/).pop() || "Failed to switch model";
        if (this.agentMenu?.cliAgent === cliAgent) {
          this.agentMenu = { ...this.agentMenu, error: msg };
        }
      }
    } catch (e) {
      if (!this._closed && this.targetEpoch === startEpoch && this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, error: this.masked ? "Failed to switch model" : String(/** @type {any} */ (e)?.message || e) };
      }
    } finally {
      if (this.agentWrites.get(cliAgent)?.seq === seq) this.agentWrites.delete(cliAgent);
      if (this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, busy: this.agentWrites.get(cliAgent)?.op || "" };
      }
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
  },

  async setAgentEffort(agentId, effort, cx) {
    if (this._closed || !isSafeCliToken(effort)) return;
    if (!this.cliControlState().writable) return;
    const cliAgent = resolveCliAgent(agentId);
    if (!cliAgent || this.profileBusy || this.agentWrites.has(cliAgent)) return;
    const startEpoch = this.targetEpoch;
    const op = `effort:${effort}`;
    const seq = ++this.agentWriteSeq;
    this.agentWrites.set(cliAgent, { op, seq });
    try {
      if (this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, busy: op, error: "" };
      }
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
      const r = await this.runMagpieCli([cliAgent, "effort", effort], 12000);
      if (this._closed || this.targetEpoch !== startEpoch) return;
      if (r?.code === 0) {
        this.agentWriteDoneSeq.set(cliAgent, seq);
        if (this.agentMenu?.cliAgent === cliAgent) {
          this.agentMenu = { ...this.agentMenu, currentEffort: effort };
        }
        notify({ title: agentLabel(agentId), level: "success", timeout: 3000, body: `Effort → ${effort}` });
      } else {
        const msg = this.masked
          ? `Failed to set effort${r?.code != null ? ` (exit ${r.code})` : ""}`
          : stripAnsi(r?.stderr || r?.stdout || "failed").trim().split(/\r?\n/).pop() || "Failed to set effort";
        if (this.agentMenu?.cliAgent === cliAgent) {
          this.agentMenu = { ...this.agentMenu, error: msg };
        }
      }
    } catch (e) {
      if (!this._closed && this.targetEpoch === startEpoch && this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, error: this.masked ? "Failed to set effort" : String(/** @type {any} */ (e)?.message || e) };
      }
    } finally {
      if (this.agentWrites.get(cliAgent)?.seq === seq) this.agentWrites.delete(cliAgent);
      if (this.agentMenu?.cliAgent === cliAgent) {
        this.agentMenu = { ...this.agentMenu, busy: this.agentWrites.get(cliAgent)?.op || "" };
      }
      if (!this._closed) {
        try { cx?.notify?.(); } catch (_) {}
      }
    }
  },
};
