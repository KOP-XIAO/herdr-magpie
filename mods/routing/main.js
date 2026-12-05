// Routing, live: magpie's Routing stage as a Herdr mod.
// A magpie carries each request from its agent through the gap between
// the columns to the account routing picked, lets it go while it answers,
// and another brings the answer back — the motion language of magpie's
// internal/gui/assets/plugins/routing (fly()/pose(), FLIER, .pkt), laid
// out for a narrow stage: no hub node, the bird flies the whole way.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, Scrollbar, ScrollHandle } from "gpui-base";
import { theme, settings, window as herdrWindow, checking, layout, props } from "herdr";
// `window` here is gpui-shell's global window object (its paint_path is an
// element constructor), not herdr's window() — a function that only reports
// metadata. Importing the herdr one shadows the global and breaks render.

import {
  DEFAULT_BASE_URL, HEADER_GUTTER, HEADER_TOP,
  FRAME, BG_FRAME, VIS_POLL_MS,
  STAGE_STYLE_LABELS, HTTP_REASONS, PROMPT_PART_COLORS, PROMPT_PART_NAMES,
  LruMap, VersionedMap, VersionedIconMap,
  hashCreate, hashNum, hashStr,
  fmtCheckAgo, fmtUntilText, isModVisibleInLayout,
  provLabel, iconEl, agentLabel, shortModelName,
  computeTimingPhases, hueOf, rgba, statusPalette, surfaceTokens,
  effortTone, normalizeSourceId, routeSourceInfo,
  fmtTokValue, fmtMsValue, fmtElapsedValue, toksPerSValue, cacheHitValue,
} from "./utils.js";
import { gatewayMethods } from "./gateway.js";
import { quotaMethods } from "./quota.js";
import { stageMethods } from "./stage.js";
import { updaterMethods } from "./updater.js";
import { popoverMethods } from "./popovers.js";

/**
 * @typedef {Routing & Record<string, any>} RoutingInstance
 */

export default class Routing extends View {
  /**
   * @param {any} _props
   * @param {any} cx
   */
  init(_props, cx) {
    this.bare = Boolean(_props?.bare);
    this.routes = new VersionedMap();
    this.seq = 0;
    this.loaded = false;
    this.offline = "Connecting to Magpie…";
    this.remote = null;
    this.remoteLabel = "localhost · 127.0.0.1:3425";
    this.baseUrl = DEFAULT_BASE_URL;
    this.explicitBaseUrl = false;
    this.explicitLabel = false;
    this.discoveredBaseUrl = "";
    this.gatewayMeta = null;
    this.startingGateway = false;
    this.startGatewayError = null;
    this._pauseWaiters = new Set();
    this._backoffWaiters = new Set();
    this._quotaSleepWaiters = new Set();
    this.pollPaused = false;
    this.quotaPaused = false;
    this.configReady = false;
    this.targetDiscovering = false;
    this.configError = false;
    this.localProviderIcons = new Map();
    this.providerIcons = new VersionedIconMap();
    this.totals = { requests: 0, rerouted: 0, errors: 0 };
    /** @type {any[]} */
    this.agents = [];
    /** @type {any[]} */
    this.accounts = [];
    this.flights = new Map();
    this.shakes = new Map();
    this.ticks = new Map();
    this.size = { width: 336, height: 200 };
    /** @type {string | null} */
    this.hoveredAgent = null;
    /** @type {string | null} */
    this.hoveredAcct = null;
    /** @type {string | null} */
    this.selectedAgent = null;
    /** @type {string | null} */
    this.selectedAcct = null;
    /** @type {string | null} */
    this.selectedSource = null;
    /** @type {any} */
    this.expandedRouteId = null;
    this.requestsScroll = ScrollHandle.new();
    this.masked = true;
    /** @type {Record<string, any>} */
    this.quotas = {};
    this.quotasAt = 0;
    this.quotaOpen = false;
    this.quotaBusy = false;
    this.brandStage = "";
    this.brandHovered = new Set();
    this.brandFadeVisible = false;
    this.brandFadeSeq = 0;
    this.brandLeaveSeq = 0;
    this.brandCardSeq = 0;
    this.expandedProviders = new Set();
    this.expandedAccounts = new Set();
    /** @type {string[]} */
    this.providerOrder = [];
    /** @type {Record<string, string[]>} */
    this.accountOrder = {};
    /** @type {string | null} */
    this.dragProvider = null;
    /** @type {string | null} */
    this.overProvider = null;
    /** @type {{ prov: string, key: string } | null} */
    this.dragAcct = null;
    /** @type {string | null} */
    this.overAcct = null;
    this.dragSeq = 0;
    this.loadQuotaPrefs();
    this.traceBusy = false;
    this.lastSecTick = 0;
    this.modVersion = "";
    this.upd = { latest: "", checkedAt: 0, triedAt: 0, fails: 0, seen: "" };
    this.updateChecking = false;
    this.updateCheckInFlight = null;
    this.updateBusy = false;
    this.updateError = "";
    this.loadUpdateState();
    this.relNotes = { items: [], fetchedAt: 0, triedAt: 0, fails: 0, missedVer: "", misses: 0 };
    this.releaseNotesLoading = false;
    this.loadReleaseNotes();
    this.stageStyle = "minimal";
    /** @type {boolean} */
    this.stageHovered = false;
    this.loadStagePrefs();
    /** @type {string | null} */
    this.statusFilter = null;
    /** @type {any} */
    this.agentMenu = null;
    /** @type {boolean} */
    this.profileMenuOpen = false;
    /** @type {string | null} */
    this.hoveredQuotaProv = null;
    /** @type {any[]} */
    this.profiles = [];
    this.profilesLoaded = false;
    this.profilesInFlight = null;
    this.profileBusy = "";
    this.activeProfile = "";
    this.agentMenuGen = 0;
    this.agentWrites = new Map();
    this.agentWriteSeq = 0;
    this.agentWriteDoneSeq = new Map();
    this.discoverySeq = 0;
    this.targetEpoch = 0;
    this.traceGen = 0;
    this.traceOkSeq = 0;
    this.traceRefreshSeq = 0;
    this.traceInFlight = null;
    this.quotaFetchSeq = 0;
    this.quotaInFlight = null;
    this.profilesLoadSeq = 0;
    this._lastPanelVisible = null;
    this._visCache = { at: 0, winVisible: null, panelVisible: null };
    this._lastAnimDrawAt = 0;
    this._quotaSleepIsBg = false;
    this._quotaSleepShortened = false;
    this.quotaHistory = new Map();
    this.alertsEnabled = true;
    this.alertCooldowns = new Map();
    this.prevQuotaLeft = new Map();
    this.prevQuotaTier = new Map();
    this.notifiedErrors = new Set();
    this.loadAlertPrefs();
    this.demo = false;
    this._estWCache = new LruMap(1024);
    this._fitCache = new LruMap(1024);
    this._flatCache = new Map();
    this._curveCache = new Map();
    this._geoCache = null;
    this._derived = null;
    this._rowModelCache = new WeakMap();
    this._seatMemo = new WeakMap();
    this._quotaModelCache = null;
    this._wirePhase = new Map();
    this._wirePhaseCursor = 0;
    this._streamFocusFlow = false;

    if (checking?.()) return;

    cx.spawn(async (/** @type {any} */ cx2) => {
      await this.initTarget(cx2);
      if (this.demo) return;
      cx2.spawn(async (/** @type {any} */ cx3) => this.poll(cx3));
      cx2.spawn(async (/** @type {any} */ cx3) => this.pollQuota(cx3));
    });
    cx.timer.every(60000, (/** @type {any} */ cx2) => {
      this.maybeCheckUpdate(cx2, "routine");
    });
    cx.timer.every(FRAME, (/** @type {any} */ cx2) => {
      if (this.demo) return;
      const { winVisible, panelVisible } = this.readVisibility(false);
      this.syncVisibility(winVisible, panelVisible);
      if (!panelVisible) return;
      const now = Date.now();
      let changed = false;
      let goneAny = false;
      for (const [id, f] of this.flights) {
        const prevState = f.state;
        const prevPhase = f.phase;
        this.advance(f, now);
        if (f.state !== prevState || f.phase !== prevPhase) changed = true;
        if (f.state === "gone") { this.flights.delete(id); changed = true; goneAny = true; }
      }
      if (goneAny) {
        this.trimRoutes();
        this.recompute();
      }
      for (const [k, t0] of this.shakes) if (now - t0 > 450) { this.shakes.delete(k); changed = true; }
      for (const [k, t0] of this.ticks) if (now - t0 > 400) { this.ticks.delete(k); changed = true; }
      let inFlightAny = false;
      for (const r of this.routes.values()) { if (!r.done) { inFlightAny = true; break; } }
      const stageMounted = !this.offline;
      const needsFlow = this.stageStyle === "stream"
        ? (inFlightAny || this._streamFocusFlow)
        : (inFlightAny && this.stageStyle !== "minimal");
      let needsFly = false;
      if (this.stageStyle !== "minimal") {
        for (const f of this.flights.values()) { if (f.state === "fly") { needsFly = true; break; } }
      }
      const animating = stageMounted && (needsFlow || needsFly || this.shakes.size > 0 || this.ticks.size > 0);
      const secTick = inFlightAny && (now < this.lastSecTick || now - this.lastSecTick >= 1000);
      if (secTick) this.lastSecTick = now;
      if (changed || secTick) {
        this._lastAnimDrawAt = now;
        cx2.notify();
      } else if (animating) {
        if (this.isWindowActive() || now < this._lastAnimDrawAt || now - this._lastAnimDrawAt >= BG_FRAME) {
          this._lastAnimDrawAt = now;
          cx2.notify();
        }
      }
    });
  }

  /** @param {any} _props */
  update(_props) {
    this.bare = Boolean(_props?.bare);
  }

  isBare() {
    const p = props?.();
    return typeof p?.bare === "boolean" ? p.bare : Boolean(this.bare);
  }

  isWindows() {
    try { return herdrWindow?.()?.platform === "windows"; } catch (_) { return false; }
  }

  isWindowVisible() {
    try { return herdrWindow?.()?.visible !== false; } catch (_) { return true; }
  }

  isWindowActive() {
    try { return herdrWindow?.()?.active !== false; } catch (_) { return true; }
  }

  /**
   * Read panel visibility while throttling expensive `layout()` FFI serialization
   * during 30 FPS idle/animation timer ticks.
   */
  readVisibility(force = false) {
    const winVisible = this.isWindowVisible();
    const cache = this._visCache;
    if (!winVisible) {
      if (cache) {
        cache.at = Date.now();
        cache.winVisible = false;
        cache.panelVisible = false;
      }
      return { winVisible: false, panelVisible: false };
    }
    const now = Date.now();
    if (!force && cache && cache.winVisible === true && cache.panelVisible !== null && now >= cache.at && (now - cache.at) < VIS_POLL_MS) {
      return { winVisible: true, panelVisible: cache.panelVisible };
    }
    let panelVisible = true;
    try { panelVisible = isModVisibleInLayout(layout?.(), "routing"); } catch (_) { panelVisible = true; }
    if (cache) {
      cache.at = now;
      cache.winVisible = true;
      cache.panelVisible = panelVisible;
    }
    return { winVisible: true, panelVisible };
  }

  isPanelVisible() {
    return this.readVisibility(false).panelVisible;
  }

  /**
   * @param {boolean} winVisible
   * @param {boolean} panelVisible
   */
  syncVisibility(winVisible, panelVisible) {
    const prevVisible = this._lastPanelVisible;
    this._lastPanelVisible = panelVisible;
    const wantsPolling = winVisible && (panelVisible || this.alertsEnabled);
    if (this._pauseWaiters.size && wantsPolling) {
      this.wakePausedLoops();
    }
    if (panelVisible === true && this._quotaSleepIsBg) {
      this._quotaSleepShortened = true;
      this.wakeQuotaSleep();
    }
    if (prevVisible !== false && panelVisible === false) {
      if (this.retireHiddenFlights()) {
        this.trimRoutes();
        this.recompute();
      }
    }
  }

  wantsBackgroundPolling() {
    const { winVisible, panelVisible } = this.readVisibility(true);
    return winVisible && (panelVisible || this.alertsEnabled);
  }

  waitForResume() {
    return new Promise((resolve) => { this._pauseWaiters.add(resolve); });
  }

  /**
   * @param {any} cx
   * @param {number} ms
   * @param {Set<any>} waiters
   */
  sleepWithWaiters(cx, ms, waiters) {
    /** @type {any} */
    let resolveWake;
    const wakeP = new Promise((r) => {
      resolveWake = r;
      waiters.add(r);
    });
    const sleepP = cx?.sleep ? cx.sleep(ms) : Promise.resolve();
    return Promise.race([sleepP, wakeP]).finally(() => {
      waiters.delete(resolveWake);
    });
  }

  /** @param {Set<any>} waiters */
  drainWaiters(waiters) {
    if (!waiters.size) return;
    const list = [...waiters];
    waiters.clear();
    for (const resolve of list) resolve();
  }

  wakePausedLoops() { this.drainWaiters(this._pauseWaiters); }
  wakeBackoff() { this.drainWaiters(this._backoffWaiters); }
  wakeQuotaSleep() { this.drainWaiters(this._quotaSleepWaiters); }

  retireHiddenFlights() {
    if (!this.flights.size) return false;
    let retired = false;
    for (const [id] of this.flights) {
      const r = this.routes.get(id);
      if (!r || r.done) {
        this.flights.delete(id);
        retired = true;
      }
    }
    return retired;
  }

  /**
   * @param {any} cx
   * @param {(cx: any) => any} fn
   */
  spawnAction(cx, fn) {
    if (typeof cx?.spawn === "function") cx.spawn(async (/** @type {any} */ cx2) => { await fn(cx2); });
    else fn(cx);
  }

  /** @param {any} cx */
  closeMenus(cx) {
    const wasOpen = Boolean(this.agentMenu || this.profileMenuOpen || this.brandStage);
    this.agentMenuGen += 1;
    this.agentMenu = null;
    this.profileMenuOpen = false;
    this.resetBrandZone();
    if (wasOpen) cx?.notify();
  }

  /** @param {any} n */
  fmtTok(n) { return fmtTokValue(n); }
  /** @param {any} ms */
  fmtMs(ms) { return fmtMsValue(ms); }
  /** @param {number} ms */
  fmtElapsed(ms) { return fmtElapsedValue(ms); }
  /** @param {any} r */
  toksPerS(r) { return toksPerSValue(r); }
  /** @param {any} r */
  cacheHit(r) { return cacheHitValue(r); }
  /** @param {number} ms */
  fmtAgo(ms) { return fmtCheckAgo(ms); }
  /** @param {any} iso */
  fmtUntil(iso) { return fmtUntilText(iso); }

  /** @param {any} [ids] */
  trimRoutes(ids) {
    if (Array.isArray(ids)) {
      const kept = new Set(ids);
      for (const [id, r] of this.routes) {
        if (!r.done && !kept.has(id)) {
          this.routes.delete(id);
          this.flights.delete(id);
        }
      }
    }
    const removable = [...this.routes.entries()]
      .filter(([id, r]) => r.done && !this.flights.has(id))
      .map(([id]) => id)
      .sort((a, b) => a - b);
    const keepDone = Math.max(0, 60 - (this.routes.size - removable.length));
    for (const id of removable.slice(0, Math.max(0, removable.length - keepDone))) {
      this.routes.delete(id);
    }
  }

  /**
   * @param {any} s
   * @param {number} px
   * @param {boolean} [bold]
   */
  estTextW(s, px, bold = false) {
    const str = String(s || "");
    if (!str) return 0;
    const cache = this._estWCache;
    const key = cache ? `${px}|${bold ? 1 : 0}|${str}` : "";
    if (cache) {
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
    }
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const lo = str.charCodeAt(i + 1);
        if (lo >= 0xdc00 && lo <= 0xdfff) { w += px * 1.00; i++; continue; }
      }
      if (c > 255) { w += px * 1.00; continue; }
      const ch = str[i];
      if (ch === "m" || ch === "w") w += px * 0.80;
      else if (ch === "M" || ch === "W" || ch === "G" || ch === "O" || ch === "Q" || ch === "D" || ch === "%") w += px * 0.78;
      else if (c >= 65 && c <= 90) w += px * 0.67;
      else if (c >= 48 && c <= 57) w += px * 0.56;
      else if (ch === "-") w += px * 0.38;
      else if (
        ch === "i" || ch === "I" || ch === "l" || ch === "." || ch === "," ||
        ch === ":" || ch === ";" || ch === "|" || ch === "!" || ch === "(" ||
        ch === ")" || ch === "[" || ch === "]" || ch === " " || ch === "t" ||
        ch === "f" || ch === "r" || ch === "j"
      ) w += px * 0.33;
      else w += px * 0.53;
    }
    if (bold) w *= 1.04;
    const res = w > 0 ? Math.ceil(w) + 1 : 0;
    if (cache) cache.put(key, res);
    return res;
  }

  /**
   * @param {any} s
   * @param {number} px
   * @param {number} budget
   * @param {boolean} [bold]
   */
  fitText(s, px, budget, bold = false) {
    s = String(s || "");
    if (!s || budget <= 0) return "";
    const cache = this._fitCache;
    const cap = Math.floor(budget);
    const key = cache ? `${px}|${bold ? 1 : 0}|${cap}|${s}` : "";
    if (cache) {
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
    }
    /** @param {string} str */
    const w = (str) => this.estTextW(str, px, bold);
    let out = s;
    if (w(out) > cap) {
      let lo = 0, hi = s.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (w(s.slice(0, mid)) <= cap) lo = mid; else hi = mid;
      }
      out = s.slice(0, lo);
    }
    if (cache) cache.put(key, out);
    return out;
  }

  derivedViews() {
    const routes = this.routes;
    const st = hashCreate();
    hashNum(st, routes._ver | 0);
    for (const r of routes.values()) {
      hashNum(st, r.done ? 1 : 2);
      hashNum(st, r.status || 0);
      hashNum(st, r.tries?.length || 0);
      hashStr(st, r.session);
      hashStr(st, r.conv);
    }
    const memo = this._derived;
    if (memo && memo.h1 === st.h1 && memo.h2 === st.h2 && memo.map === routes) return memo;
    const sortedRoutes = [...routes.values()].sort((a, b) => b.id - a.id);
    const distinctSources = new Set();
    for (const r of sortedRoutes) {
      const sid = normalizeSourceId(r);
      if (sid) distinctSources.add(sid);
    }
    const recentAll = sortedRoutes.filter((r) => r.done).slice(0, 40);
    const out = {
      h1: st.h1,
      h2: st.h2,
      map: routes,
      sortedRoutes,
      distinctSources,
      inFlightAll: sortedRoutes.filter((r) => !r.done),
      recentAll,
      errorRoutes: recentAll.filter((r) => r.status && r.status >= 400),
    };
    this._derived = out;
    return out;
  }

  /**
   * @param {any} r
   * @param {any} acctRow
   * @param {number} gW
   * @param {number} rowInnerW
   * @param {boolean} showRowSourceBar
   */
  doneRowModel(r, acctRow, gW, rowInnerW, showRowSourceBar) {
    const masked = this.masked;
    const cache = this._rowModelCache;
    const hit = cache.get(r);
    if (hit
      && hit.rowInnerW === rowInnerW
      && hit.gW === gW
      && hit.masked === masked
      && hit.srcBar === showRowSourceBar
      && hit.selectedSource === this.selectedSource
      && hit.expanded === (this.expandedRouteId === r.id)
      && hit.acctRow === acctRow
      && hit.status === r.status
      && hit.ms === r.ms
      && hit.out === r.out
      && hit.in === r.in
      && hit.cached === r.cached
      && hit.tokens === r.tokens
      && hit.ttft === r.ttft
      && hit.routeTime === r.time
      && hit.routeAgent === r.agent
      && hit.provider === r.provider
      && hit.routeModel === r.model
      && hit.served === r.served
      && hit.routeGroup === r.group
      && hit.routeTries === r.tries
      && hit.usage === r.usage
      && hit.rule === r.rule
      && hit.ruleN === r.rule?.n
      && hit.ruleIntent === r.rule?.classified?.intent
      && hit.srcSession === r.session
      && hit.srcConv === r.conv
      && hit.srcKind === r.kind
      && hit.srcTier === r.tier
      && hit.srcTurn === r.affinity?.turn
      && hit.routeOrder === r.order
      && hit.routeOrderLen === (r.order ? r.order.length : 0)
      && hit.triesLen === (r.tries ? r.tries.length : 0)
      && hit.usageLen === (r.usage ? r.usage.length : 0)) {
      return hit;
    }

    const agent = r.agent || "?";
    const agentDisp = agentLabel(agent);
    const group = r.group?.ref || r.group?.id || "";
    const seat = acctRow || this.seatEntry(r, r.tries?.at(-1));
    const acct = seat ? this.seatDisplayName(seat) : this.seatDisplayName(null, r.provider || "?");
    const rawModel = r.served || r.model || "";
    const displayModel = (rawModel && rawModel !== group) ? rawModel : ((acctRow || seat)?.model || "");
    const model = displayModel || rawModel || "?";
    const cleanModel = shortModelName(displayModel, r.provider, (acctRow || seat)?.name || r.provider);
    const badgeRaw = (group && cleanModel && group !== cleanModel)
      ? `${group} · ${cleanModel}`
      : (cleanModel || group || "");
    const d = r.time ? new Date(r.time) : null;
    const time = d ? [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join(":") : "";
    const tries = r.tries?.length || 0;
    const retry = tries > 1 ? `${tries} try · ` : "";
    const tps = this.toksPerS(r);
    const cacheHit = this.cacheHit(r);
    const src = routeSourceInfo(r);
    const failed = r.status && r.status >= 400;
    const errLabel = failed
      ? `${r.status}${HTTP_REASONS[r.status] ? ` ${HTTP_REASONS[r.status]}` : ""}`
      : "";
    const statOk = `${retry}${this.fmtTok(r.tokens)} tok · ${this.fmtMs(r.ms)}${tps && tps !== "—" ? ` · ${tps}` : ""}${cacheHit != null ? ` · ${cacheHit}% cached` : ""}`;
    const statFail = failed
      ? `${retry}${errLabel}${r.tokens ? ` · ${this.fmtTok(r.tokens)} tok` : ""} · ${this.fmtMs(r.ms)}`
      : statOk;
    const stat = statFail;
    const whoSrc = acctRow || seat;
    const shown = !masked && whoSrc?.who && whoSrc.who !== whoSrc.name
      ? whoSrc.who : null;
    const expanded = this.expandedRouteId === r.id;
    const modelDiff = r.model && r.served && r.served !== r.model && !r.model.endsWith(`/${r.served}`);
    const modelLabel = modelDiff ? `${r.model} → ${r.served}` : model;
    const metrics = [
      r.ttft != null ? `TTFT ${this.fmtMs(r.ttft)}` : null,
      r.in ? `in ${this.fmtTok(r.in)}` : null,
      r.out ? `out ${this.fmtTok(r.out)}` : null,
      cacheHit != null ? `cache hit ${cacheHit}%` : null,
    ].filter(Boolean).join(" · ");
    const ruleIntent = r.rule?.classified?.intent ? String(r.rule.classified.intent).trim() : "";
    const ruleNum = (r.rule && r.rule.n != null && r.rule.n !== "" && Number.isFinite(Number(r.rule.n)))
      ? Number(r.rule.n)
      : null;
    const detailRuleText = (!masked && ruleIntent)
      ? `Rule: ${ruleIntent}`
      : ((masked && ruleIntent && ruleNum != null) ? `Rule #${ruleNum}` : "");
    const detailRuleTooltip = (!masked && ruleIntent) ? ruleIntent : "";

    const timeW = this.estTextW(time, 10, false);
    const topAvail = Math.max(80, rowInnerW - 48 - timeW);
    const agentMax = Math.min(84, Math.max(32, Math.floor(topAvail * 0.34)));
    const agentTxt = this.fitText(agentDisp, 11.5, agentMax, true);
    const afterAgent = Math.max(24, topAvail - this.estTextW(agentTxt, 11.5, true));
    const acctNeed = this.estTextW(acct, 11, true);
    const minBadgeTotal = badgeRaw ? 64 : 0;
    const acctMax = acctNeed + minBadgeTotal <= afterAgent
      ? acctNeed
      : Math.max(28, Math.min(110, afterAgent - minBadgeTotal));
    const acctTxt = this.fitText(acct, 11, acctMax, true);
    const badgeRem = afterAgent - this.estTextW(acctTxt, 11, true) - 13;
    const groupPrefixW = (group && cleanModel && group !== cleanModel) ? this.estTextW(`${group} · `, 9.5, false) : 0;
    const preferModelOnly = Boolean(group && cleanModel && group !== cleanModel
      && badgeRem - groupPrefixW < Math.min(this.estTextW(cleanModel, 9.5, false), 26));
    const badgeChosen = preferModelOnly ? cleanModel : badgeRaw;
    const badgeTxt = (badgeChosen && badgeRem >= 20) ? this.fitText(badgeChosen, 9.5, badgeRem, false) : "";

    const plW = gW < 270 ? 15 : 17;
    const srcFilteredRow = Boolean(src.rawId && this.selectedSource === src.rawId);
    const showSrcBar = showRowSourceBar && Boolean(src.rawId);
    const srcTagW = (showSrcBar ? 8 : 0)
      + (src.kindLabel ? (this.estTextW(src.kindLabel, 8, false) + 12) : 0);
    const line2AvailW = Math.max(76, Math.max(100, rowInnerW - plW) - srcTagW);
    const statW = this.estTextW(stat, 10, false);
    const remShown = (!masked && shown) ? (line2AvailW - statW - 8) : 0;
    const shownDoneTxt = remShown >= 28 ? this.fitText(shown, 10, Math.min(120, remShown), false) : "";
    const rowSrcTip = masked
      ? `${src.isSession ? "Session" : "Conversation"} (${srcFilteredRow ? "click to clear filter" : "click to filter"})`
      : `${src.isSession ? "Session" : "Conv"}: ${src.rawId} (${srcFilteredRow ? "click to clear filter" : "click to filter"})`;

    const out2 = {
      rowInnerW, gW, masked, srcBar: showRowSourceBar, expanded, acctRow,
      selectedSource: this.selectedSource,
      status: r.status, ms: r.ms, out: r.out, in: r.in, cached: r.cached,
      tokens: r.tokens, ttft: r.ttft, routeTime: r.time,
      agent: r.agent || "?", routeAgent: r.agent,
      provider: r.provider, routeModel: r.model, served: r.served,
      routeGroup: r.group, routeTries: r.tries, usage: r.usage,
      rule: r.rule, ruleN: r.rule?.n, ruleIntent: r.rule?.classified?.intent,
      srcSession: r.session, srcConv: r.conv, srcKind: r.kind, srcTier: r.tier,
      srcTurn: r.affinity?.turn, routeOrder: r.order,
      routeOrderLen: r.order ? r.order.length : 0,
      triesLen: r.tries ? r.tries.length : 0,
      usageLen: r.usage ? r.usage.length : 0,
      agentDisp, group, acct, model, cleanModel, badgeRaw, time, tries,
      retry, src, failed, stat, shown, modelLabel, metrics,
      detailRuleText, detailRuleTooltip, plW,
      agentTxt, acctTxt, badgeTxt, shownDoneTxt,
      rowSrcTip, srcFilteredRow, showSrcBar,
    };
    cache.set(r, out2);
    return out2;
  }

  render() {
    const { winVisible, panelVisible } = this.readVisibility(true);
    if (!this.demo) this.syncVisibility(winVisible, panelVisible);
    const t = /** @type {Record<string, import("gpui-kit").Color>} */ (theme());
    const pal = statusPalette(t);
    const bare = this.isBare();
    const sf = surfaceTokens(t, bare);
    const now = Date.now();
    const g = this.geometry();
    const views = this.derivedViews();
    const inFlightAllUnfiltered = views.inFlightAll;
    const liveAgents = new Set(), liveSeats = new Map();
    for (const f of this.flights.values()) {
      if (f.state === "gone" || this.agentIndex(f.agent) < 0) continue;
      const r = this.routes.get(f.id);
      if (r && r.done && f.state !== "fly") continue;
      liveAgents.add(f.agent);
      if (f.seat && f.state !== "away" && this.acctIndex(f.seat) >= 0) {
        liveSeats.set(f.seat, f.color);
      }
    }

    for (const r of inFlightAllUnfiltered) {
      const agent = r.agent || "agent";
      if (this.agentIndex(agent) < 0) continue;
      liveAgents.add(agent);
      const key = this.seatEntry(r, r.tries?.[r.tries.length - 1])?.key;
      if (key && this.acctIndex(key) >= 0) liveSeats.set(key, hueOf(agent));
    }

    const animNow = this.demo ? 620 : now;
    const focusAgent = this.hoveredAgent || this.selectedAgent;
    const focusAcct = this.hoveredAcct || this.selectedAcct;
    const hovering = Boolean(focusAgent || focusAcct);
    const hasLive = liveAgents.size > 0 && !hovering;
    const children = this.renderStageChildren({
      t, pal, sf, g, liveAgents, liveSeats, hasLive, hovering,
      focusAgent, focusAcct, animNow, now,
    });

    /** @param {any} r */
    const matchesFilter = (r) => {
      if (this.selectedAgent && r.agent !== this.selectedAgent) return false;
      if (this.selectedAcct) {
        const hit = (r.tries || []).some((/** @type {any} */ tr) =>
          tr.id === this.selectedAcct || this.seatEntry(r, tr)?.key === this.selectedAcct);
        if (!hit) return false;
      }
      if (this.selectedSource && normalizeSourceId(r) !== this.selectedSource) return false;
      return true;
    };
    const distinctSources = views.distinctSources;
    const showRowSourceBar = distinctSources.size > 1 || Boolean(this.selectedSource);
    const filtering = Boolean(this.selectedAgent || this.selectedAcct || this.selectedSource);
    const routes = filtering ? views.sortedRoutes.filter(matchesFilter) : views.sortedRoutes;
    const inFlightAll = filtering ? routes.filter((r) => !r.done) : inFlightAllUnfiltered;
    const recentAll = filtering ? routes.filter((r) => r.done).slice(0, 40) : views.recentAll;
    const errorRoutes = recentAll === views.recentAll
      ? views.errorRoutes
      : recentAll.filter((r) => r.status && r.status >= 400);
    if ((this.statusFilter === "active" && !inFlightAll.length) || (this.statusFilter === "error" && !errorRoutes.length)) {
      this.statusFilter = null;
    }
    const activeFilter = this.statusFilter;
    const inFlight = activeFilter === "error" ? [] : inFlightAll;
    const recent = activeFilter === "active" ? [] : (activeFilter === "error" ? errorRoutes : recentAll);

    /** @param {any} r */
    const rowFor = (r) => {
      const seatKey = r.tries?.length ? this.resolveSeatKey(r, r.tries.length - 1) : null;
      const acctRow = seatKey ? this.acctOf(seatKey) : null;
      const expanded = this.expandedRouteId === r.id;
      const rowInnerW = Math.max(160, (g.W + 14) - 4);
      const doneModel = r.done ? this.doneRowModel(r, acctRow, g.W, rowInnerW, showRowSourceBar) : null;
      const agent = doneModel ? doneModel.agent : (r.agent || "?");
      const group = doneModel ? doneModel.group : (r.group?.ref || r.group?.id || "");
      const seat = doneModel ? null : (acctRow || this.seatEntry(r, r.tries?.at(-1)));
      const acct = doneModel ? doneModel.acct
        : (seat ? this.seatDisplayName(seat) : this.seatDisplayName(null, r.provider || "?"));
      const rawModel = (!doneModel && (r.served || r.model)) ? (r.served || r.model) : "";
      const displayModel = (rawModel && rawModel !== group) ? rawModel : (!doneModel ? ((acctRow || seat)?.model || "") : "");
      const model = doneModel ? doneModel.model : (displayModel || rawModel || "?");
      const cleanModel = doneModel ? doneModel.cleanModel : shortModelName(displayModel, r.provider, (acctRow || seat)?.name || r.provider);
      const badgeRaw = doneModel ? doneModel.badgeRaw
        : ((group && cleanModel && group !== cleanModel) ? `${group} · ${cleanModel}` : (cleanModel || group || ""));
      const time = doneModel ? doneModel.time
        : (() => {
          const d = r.time ? new Date(r.time) : null;
          return d ? [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join(":") : "";
        })();
      const tries = r.tries?.length || 0;
      const retry = tries > 1 ? `${tries} try · ` : "";
      const tps = (r.done && !doneModel) ? this.toksPerS(r) : "";
      const cache = (r.done && !doneModel) ? this.cacheHit(r) : null;
      const src = doneModel ? doneModel.src : routeSourceInfo(r);
      const failed = doneModel ? doneModel.failed : (r.done && r.status && r.status >= 400);
      const errLabel = (!doneModel && failed)
        ? `${r.status}${HTTP_REASONS[r.status] ? ` ${HTTP_REASONS[r.status]}` : ""}`
        : "";
      const stat = doneModel ? doneModel.stat
        : (r.done
          ? (failed
            ? `${retry}${errLabel}${r.tokens ? ` · ${this.fmtTok(r.tokens)} tok` : ""} · ${this.fmtMs(r.ms)}`
            : `${retry}${this.fmtTok(r.tokens)} tok · ${this.fmtMs(r.ms)}${tps && tps !== "—" ? ` · ${tps}` : ""}${cache != null ? ` · ${cache}% cached` : ""}`)
          : `${retry}${this.fmtElapsed(now - new Date(r.time).getTime())}`);
      const whoColor = !r.done ? pal.warn : failed ? pal.err : pal.ok;
      const dotColor = !r.done ? pal.pulse : failed ? pal.err : pal.ok;
      const whoSrc = acctRow || seat;
      const shown = doneModel ? doneModel.shown
        : (!this.masked && whoSrc?.who && whoSrc.who !== whoSrc.name ? whoSrc.who : null);
      const modelDiff = (!doneModel && r.model && r.served && r.served !== r.model && !r.model.endsWith(`/${r.served}`));
      const modelLabel = doneModel ? doneModel.modelLabel : (modelDiff ? `${r.model} → ${r.served}` : model);
      const metrics = doneModel ? doneModel.metrics : [
        r.ttft != null ? `TTFT ${this.fmtMs(r.ttft)}` : null,
        r.in ? `in ${this.fmtTok(r.in)}` : null,
        r.out ? `out ${this.fmtTok(r.out)}` : null,
        cache != null ? `cache hit ${cache}%` : null,
      ].filter(Boolean).join(" · ");
      const ruleIntent = (!doneModel && r.rule?.classified?.intent) ? String(r.rule.classified.intent).trim() : "";
      const ruleNum = (r.rule && r.rule.n != null && r.rule.n !== "" && Number.isFinite(Number(r.rule.n)))
        ? Number(r.rule.n)
        : null;
      const detailRuleText = doneModel ? doneModel.detailRuleText
        : ((!this.masked && ruleIntent)
          ? `Rule: ${ruleIntent}`
          : ((this.masked && ruleIntent && ruleNum != null) ? `Rule #${ruleNum}` : ""));
      const detailRuleTooltip = doneModel ? doneModel.detailRuleTooltip : ((!this.masked && ruleIntent) ? ruleIntent : "");

      const detailBarW = Math.max(120, Math.round(rowInnerW - 22));
      /**
       * @param {any[]} segs
       * @param {number} totalVal
       * @param {number} hPx
       */
      const buildSegBar = (segs, totalVal, hPx) => {
        if (!segs.length || totalVal <= 0) return null;
        const segSum = segs.reduce((s, x) => s + x.val, 0);
        if (segSum <= 0) return null;
        const targetFillW = segSum >= totalVal
          ? detailBarW
          : Math.min(detailBarW, Math.max(segs.length * 2, Math.round((segSum / totalVal) * detailBarW)));
        let usedW = 0;
        const bars = segs.map((seg, idx) => {
          const remaining = Math.max(0, targetFillW - usedW);
          const minReserve = (segs.length - 1 - idx) * 2;
          let wPx;
          if (idx === segs.length - 1) {
            wPx = remaining;
          } else {
            const rawW = Math.max(2, Math.round((seg.val / totalVal) * detailBarW));
            wPx = Math.min(rawW, Math.max(2, remaining - minReserve));
          }
          usedW += wPx;
          return div().w(wPx).h(hPx).bg(seg.color).flex_none();
        });
        return h_flex().w(detailBarW).h(hPx).rounded(hPx / 2).overflow_hidden().bg(t.border).children(bars);
      };

      /** @type {any} */
      let ctxBlock = null;
      /** @type {any} */
      let timingBlock = null;
      /** @type {any} */
      let diagBadges = null;
      /** @type {any} */
      let diagFooter = null;
      if (expanded) {
        if (r.prompt?.tokens > 0) {
          const pTok = r.prompt.tokens;
          const pWin = r.prompt.window || 0;
          const pPct = pWin > 0 ? Math.min(100, Math.round((pTok / pWin) * 100)) : null;
          const pCol = pPct == null ? t.muted : pPct >= 85 ? pal.err : pPct >= 60 ? pal.warn : pal.ok;
          const parts = (r.prompt.parts || []).filter((/** @type {any} */ p) => p?.tokens > 0);
          const partSum = parts.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + p.tokens, 0);
          const ctxDenom = Math.max(pTok, partSum);
          const partSegs = parts.map((/** @type {any} */ p) => ({
            val: p.tokens,
            color: PROMPT_PART_COLORS[p.kind] || "#94a3b8",
            kind: PROMPT_PART_NAMES[p.kind] || p.kind,
            pct: Math.max(1, Math.round((p.tokens / ctxDenom) * 100)),
          }));
          const topLegend = [...partSegs].sort((a, b) => b.val - a.val).slice(0, 3);
          const barEl = buildSegBar(partSegs, ctxDenom, 5);
          const showTurns = Boolean(r.prompt.turns) && detailBarW >= 150;
          ctxBlock = v_flex().gap(4).mt(2).pt(5).border_t(1).border_color(t.border)
            .child(h_flex().items_center().justify_between().text_size(9.5).min_w(0).gap(6)
              .child(div().font_semibold().text_color(t.foreground).flex_none().child(pWin > 0 ? "Context" : "Prompt"))
              .child(h_flex().items_center().justify_end().flex_1().min_w(0).overflow_hidden()
                .child(div().text_color(t.dim).min_w(0).truncate().child(pWin > 0
                  ? `${this.fmtTok(pTok)} / ${this.fmtTok(pWin)}`
                  : this.fmtTok(pTok)))
                .when(pPct != null, el => el
                  .child(div().text_color(t.dim).flex_none().child(" · "))
                  .child(div().text_color(pCol).font_semibold().flex_none().child(`${pPct}%`)))
                .when(showTurns, el => el
                  .child(div().text_color(t.dim).flex_none().child(` · ${r.prompt.turns}t`)))))
            .when(Boolean(barEl), (el) => el.child(barEl))
            .when(topLegend.length > 0, (el) => el.child(h_flex().gap(8).items_center().flex_wrap()
              .children(topLegend.map((lg) => h_flex().gap(3).items_center().text_size(8.5).text_color(t.dim)
                .child(div().size(5).rounded(2.5).bg(lg.color).flex_none())
                .child(`${lg.kind} ${lg.pct}%`)))));
        }
        const phases = computeTimingPhases(r, pal.light);
        if (phases.length > 0) {
          const pSegs = phases.map((p) => ({ val: p.ms, color: p.color, label: p.label, ms: p.ms }));
          const tDenom = Math.max(Math.round(r.ms || 0), pSegs.reduce((s, x) => s + x.val, 0));
          const tBar = buildSegBar(pSegs, tDenom, 5);
          timingBlock = v_flex().gap(4).mt(2).pt(5).border_t(1).border_color(t.border)
            .child(h_flex().items_center().justify_between().text_size(9.5).min_w(0).gap(6)
              .child(div().font_semibold().text_color(t.foreground).flex_none().child("Timing"))
              .child(div().text_color(t.dim).flex_none().child(`${this.fmtMs(Math.round(r.ms))} total`)))
            .when(Boolean(tBar), (el) => el.child(tBar))
            .child(h_flex().gap(8).items_center().flex_wrap()
              .children(phases.map((p) => h_flex().gap(3).items_center().text_size(8.5).text_color(t.dim)
                .child(div().size(5).rounded(2.5).bg(p.color).flex_none())
                .child(`${p.label} ${this.fmtMs(p.ms)}`))));
        }
        const bList = [];
        if (r.affinity) {
          const affText = r.affinity.kept
            ? `Affinity kept${r.affinity.cacheRead > 0 ? ` (${this.fmtTok(r.affinity.cacheRead)})` : ""}`
            : `Affinity: ${r.affinity.why || "rerouted"}`;
          bList.push(div().px(5).py(1).rounded(4).text_size(8.5)
            .bg(sf.innerChipBg).border(1).border_color(t.border)
            .text_color(r.affinity.kept ? pal.ok : pal.warn)
            .child(affText));
        }
        if (r.masked?.n > 0) {
          const kinds = Object.entries(r.masked.kinds || {})
            .sort((a, b) => b[1] - a[1]).slice(0, 2)
            .map(([k, v]) => `${v} ${k}`).join(" · ");
          bList.push(div().px(5).py(1).rounded(4).text_size(8.5)
            .bg(sf.innerChipBg).border(1).border_color(t.border)
            .text_color(t.accent)
            .child(`${r.masked.n} masked${kinds ? ` (${kinds})` : ""}`));
        }
        if (r.effort) {
          const eff = effortTone(r.effort, pal.light);
          bList.push(div().id(`detail-effort-${r.id}`).px(5).py(1).rounded(4).text_size(8.5)
            .bg(rgba(eff.color, pal.light ? 0.08 : 0.14))
            .border(1).border_color(rgba(eff.color, pal.light ? 0.34 : 0.44))
            .text_color(eff.color)
            .when(eff.bold, el => el.font_semibold())
            .child(`effort ${r.effort}`));
        }
        if (src.isFast) {
          /** @type {import("gpui-kit").Color} */
          const fastCol = pal.light ? "#0891B2" : "#22D3EE";
          bList.push(div().px(5).py(1).rounded(4).text_size(8.5).font_semibold()
            .bg(rgba(fastCol, pal.light ? 0.08 : 0.14))
            .border(1).border_color(rgba(fastCol, pal.light ? 0.34 : 0.44))
            .text_color(fastCol)
            .child("Fast"));
        }
        if (src.kind) {
          bList.push(div().px(5).py(1).rounded(4).text_size(8.5)
            .bg(sf.innerChipBg).border(1).border_color(t.border)
            .text_color(t.muted)
            .child(src.kind));
        }
        if (src.rawId) {
          const srcFiltered = this.selectedSource === src.rawId;
          const srcTxt = `${src.isSession ? "session" : "conv"}${src.turn > 1 ? ` · T${src.turn}` : ""}`;
          const detailSrcTip = this.masked
            ? `${src.isSession ? "Session" : "Conv"} (${srcFiltered ? "click to clear filter" : "click to filter"})`
            : `${src.rawId} (${srcFiltered ? "click to clear filter" : "click to filter"})`;
          bList.push(h_flex().id(`detail-src-${r.id}`).gap(4).items_center().px(5).py(1).rounded(4).text_size(8.5).cursor_pointer()
            .bg(rgba(src.color, srcFiltered ? 0.20 : 0.08))
            .border(1).border_color(rgba(src.color, srcFiltered ? 0.85 : 0.35))
            .text_color(src.color)
            .when(srcFiltered, el => el.font_semibold())
            .hover(s => s.opacity(0.85))
            .tooltip(detailSrcTip)
            .on_click((_e, cx2) => {
              cx2.stop_propagation();
              this.selectedSource = srcFiltered ? null : src.rawId;
              this.selectedAgent = null;
              this.selectedAcct = null;
              cx2.notify();
            })
            .child(div().w(3).h(9).rounded(2).bg(src.color).flex_none())
            .child(srcTxt));
        }
        if (bList.length) diagBadges = h_flex().gap(4).items_center().flex_wrap().pt(1).children(bList);
        const tryRows = (r.tries || []).map((/** @type {any} */ tr, /** @type {number} */ idx) => {
          const entry = this.seatEntry(r, tr);
          const tSeat = (entry?.key ? this.acctOf(entry.key) : this.acctOf(tr.id)) || entry;
          const tName = tSeat ? this.seatDisplayName(tSeat) : this.seatDisplayName(null, provLabel(tr.name || tr.id || "?"));
          const tFail = tr.done && tr.status && tr.status >= 400;
          const tCol = !tr.done ? pal.pulse : tFail ? pal.err : pal.ok;
          const tStat = !tr.done ? "active" : `${tr.status || "ok"}${tr.ms ? ` · ${this.fmtMs(tr.ms)}` : ""}`;
          return h_flex().gap(6).items_center().text_size(9.5).min_w(0)
            .child(div().text_color(t.dim).flex_none().child(`#${idx + 1}`))
            .child(div().size(4).rounded(2).bg(tCol).flex_none())
            .child(div().text_color(t.foreground).truncate().flex_1().min_w(0).child(tName))
            .child(div().text_color(tFail ? pal.err : t.dim).flex_none().child(tStat));
        });
        if (diagBadges || tryRows.length) {
          diagFooter = v_flex().gap(3)
            .when(Boolean(ctxBlock || timingBlock), el => el.mt(2).pt(5).border_t(1).border_color(t.border))
            .when(Boolean(diagBadges), el => el.child(diagBadges))
            .children(tryRows);
        }
      }

      const detailBlock = expanded ? v_flex().id(`req-detail-${r.id}`).mt(5).px(8).py(6).gap(3).rounded(6).min_w(0).overflow_hidden()
        .bg(sf.cardBg).border(1).border_color(t.border)
        .child(div().text_size(9.5).text_color(t.muted).min_w(0).truncate().child(modelLabel))
        .when(Boolean(metrics), el => el.child(div().text_size(9.5).text_color(t.dim).min_w(0).truncate().child(metrics)))
        .when(Boolean(detailRuleText), el => el.child(div().id(`detail-rule-${r.id}`).text_size(8.5).text_color(t.dim).min_w(0).truncate()
          .when(Boolean(detailRuleTooltip), rEl => rEl.tooltip(detailRuleTooltip))
          .child(detailRuleText)))
        .when(Boolean(ctxBlock), el => el.child(ctxBlock))
        .when(Boolean(timingBlock), el => el.child(timingBlock))
        .when(Boolean(diagFooter), el => el.child(diagFooter)) : null;

      let agentTxt = "", acctTxt = "", badgeTxt = "", shownDoneTxt = "", plW = 0, rowSrcTip = "", srcFilteredRow = false, showSrcBar = false;
      let fallbackBadge = "", showPhase = false, activePhase = "", activeMetaTxt = "";
      if (doneModel) {
        agentTxt = doneModel.agentTxt;
        acctTxt = doneModel.acctTxt;
        badgeTxt = doneModel.badgeTxt;
        shownDoneTxt = doneModel.shownDoneTxt;
        plW = doneModel.plW;
        rowSrcTip = doneModel.rowSrcTip;
        srcFilteredRow = doneModel.srcFilteredRow;
        showSrcBar = doneModel.showSrcBar;
      } else {
        const timeW = this.estTextW(time, 10, false);
        const topAvail = Math.max(80, rowInnerW - 48 - timeW);
        const agentMax = Math.min(84, Math.max(32, Math.floor(topAvail * 0.34)));
        agentTxt = this.fitText(agentLabel(agent), 11.5, agentMax, true);
        const afterAgent = Math.max(24, topAvail - this.estTextW(agentTxt, 11.5, true));
        const acctNeed = this.estTextW(acct, 11, true);
        const minBadgeTotal = badgeRaw ? 64 : 0;
        const acctMax = acctNeed + minBadgeTotal <= afterAgent
          ? acctNeed
          : Math.max(28, Math.min(110, afterAgent - minBadgeTotal));
        acctTxt = this.fitText(acct, 11, acctMax, true);
        const badgeRem = afterAgent - this.estTextW(acctTxt, 11, true) - 13;
        const groupPrefixW = (group && cleanModel && group !== cleanModel) ? this.estTextW(`${group} · `, 9.5, false) : 0;
        const preferModelOnly = Boolean(group && cleanModel && group !== cleanModel
          && badgeRem - groupPrefixW < Math.min(this.estTextW(cleanModel, 9.5, false), 26));
        const badgeChosen = preferModelOnly ? cleanModel : badgeRaw;
        badgeTxt = (badgeChosen && badgeRem >= 20) ? this.fitText(badgeChosen, 9.5, badgeRem, false) : "";

        plW = g.W < 270 ? 15 : 17;
        const line2W = Math.max(100, rowInnerW - plW);
        srcFilteredRow = Boolean(src.rawId && this.selectedSource === src.rawId);
        showSrcBar = showRowSourceBar && Boolean(src.rawId);
        const srcTagW = (showSrcBar ? 8 : 0)
          + (src.kindLabel ? (this.estTextW(src.kindLabel, 8, false) + 12) : 0);
        const line2AvailW = Math.max(76, line2W - srcTagW);
        const statW = this.estTextW(stat, 10, false);
        const fbRem = line2AvailW - statW - 14;
        const fbPreferModelOnly = Boolean(group && cleanModel && group !== cleanModel
          && fbRem - groupPrefixW < Math.min(this.estTextW(cleanModel, 9.5, false), 26));
        const fbChosen = fbPreferModelOnly ? cleanModel : badgeRaw;
        fallbackBadge = (!badgeTxt && fbChosen && fbRem >= 20)
          ? this.fitText(fbChosen, 9.5, Math.max(20, fbRem), false) : "";

        activePhase = (r.firstReasoning && !r.firstText)
          ? "Thinking"
          : ((r.estTok > 0 || r.firstText || r.bytes > 0) ? "Streaming" : "Waiting");
        const promptTok = r.prompt?.tokens || r.in || 0;
        const estOut = r.estTok || r.out || 0;
        /** @param {number} n */
        const fmtEstOut = (n) => n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
        const activeMetaParts = [];
        if (promptTok > 0) activeMetaParts.push(`${this.fmtTok(promptTok)} in`);
        if (estOut > 0) activeMetaParts.push(`~${fmtEstOut(estOut)} out`);
        if (!this.masked && shown) activeMetaParts.push(shown);
        const activeMetaRaw = activeMetaParts.length ? `· ${activeMetaParts.join(" · ")}` : "";

        const activeLeftW = Math.max(0, line2AvailW - statW - 10);
        const phaseW = activePhase ? this.estTextW(activePhase, 10, true) : 0;
        showPhase = !fallbackBadge && activeLeftW >= phaseW;
        const activeMetaBudget = showPhase ? (activeLeftW - phaseW - 4) : 0;
        activeMetaTxt = (activeMetaRaw && activeMetaBudget >= 24)
          ? this.fitText(activeMetaRaw, 10, activeMetaBudget, false) : "";

        rowSrcTip = this.masked
          ? `${src.isSession ? "Session" : "Conversation"} (${srcFilteredRow ? "click to clear filter" : "click to filter"})`
          : `${src.isSession ? "Session" : "Conv"}: ${src.rawId} (${srcFilteredRow ? "click to clear filter" : "click to filter"})`;
      }

      const rowSrcBadges = (showSrcBar || src.kindLabel)
        ? h_flex().gap(3).items_center().flex_none()
          .when(showSrcBar, el => el.child(
            div().id(`req-src-${r.id}`).px(2).py(1).cursor_pointer().flex_none()
              .hover(s => s.opacity(0.8))
              .tooltip(rowSrcTip)
              .on_click((_e, cx2) => {
                cx2.stop_propagation();
                this.selectedSource = srcFilteredRow ? null : src.rawId;
                this.selectedAgent = null;
                this.selectedAcct = null;
                cx2.notify();
              })
              .child(div().w(srcFilteredRow ? 4 : 3).h(10).rounded(2).bg(src.color).flex_none())))
          .when(Boolean(src.kindLabel), el => el.child(
            div().px(4).py(0.5).rounded(3).text_size(8).flex_none()
              .bg(sf.chipBg).border(1).border_color(t.border)
              .text_color(t.muted)
              .child(src.kindLabel)))
        : null;

      return v_flex().id(`req-row-${r.id}`).flex_none().w_full().gap(3).px(2).py(7).min_w(0).overflow_hidden().border_b(1).border_color(t.border)
        .cursor_pointer().hover(s => s.bg(t.hover))
        .on_click((_, cx2) => {
          this.expandedRouteId = expanded ? null : r.id;
          cx2.notify();
        })
        .child(h_flex().items_center().gap(3).min_w(0).overflow_hidden()
          .child(iconEl(agent, 13, t.muted, this.providerIcons))
          .child(div().text_size(11.5).font_semibold().text_color(t.foreground).flex_none().whitespace_nowrap().child(agentTxt))
          .child(div().text_size(10).text_color(t.dim).flex_none().child("→"))
          .when(Boolean(acctTxt), row => row.child(
            div().text_size(11).font_semibold().text_color(whoColor).flex_none().whitespace_nowrap().child(acctTxt)))
          .when(Boolean(badgeTxt), row => row.child(
            div().px(4).py(1).rounded(5).flex_none()
              .bg(sf.chipBg).border(1).border_color(t.border)
              .text_size(9.5).text_color(t.foreground)
              .overflow_hidden().whitespace_nowrap()
              .when(badgeTxt !== badgeRaw, el => el.tooltip(badgeRaw))
              .child(badgeTxt)))
          .child(div().flex_1().min_w(2))
          .child(div().id(`req-dot-${r.id}`).size(5).rounded(3).bg(dotColor).flex_none()
            .when(!r.done, el => el.loop("opacity", { from: 1, to: .35, period: 1100 })))
          .child(div().text_size(10).text_color(t.dim).flex_none().whitespace_nowrap().child(time)))
        .when(r.done, el => el.child(h_flex().items_center().gap(5).pl(plW).min_w(0).overflow_hidden()
          .when(Boolean(rowSrcBadges), row => row.child(rowSrcBadges))
          .child(div().text_size(10).text_color(failed ? pal.err : t.dim).min_w(0).overflow_hidden().whitespace_nowrap().child(stat))
          .when(Boolean(shownDoneTxt), row => row
            .child(div().flex_1().min_w(4))
            .child(div().text_size(10).text_color(t.dim).flex_none().whitespace_nowrap().child(shownDoneTxt)))))
        .when(!r.done, el => el.child(h_flex().items_center().gap(5).pl(plW).min_w(0).overflow_hidden()
          .when(Boolean(rowSrcBadges), row => row.child(rowSrcBadges))
          .when(Boolean(fallbackBadge), row => row.child(
            div().px(4).py(1).rounded(5).flex_none()
              .bg(sf.chipBg).border(1).border_color(t.border)
              .text_size(9.5).text_color(t.foreground)
              .overflow_hidden().whitespace_nowrap()
              .when(fallbackBadge !== badgeRaw, el => el.tooltip(badgeRaw))
              .child(fallbackBadge)))
          .when(showPhase, row => row.child(h_flex().items_center().gap(4).min_w(0).overflow_hidden()
            .child(div().text_size(10).font_medium().text_color(pal.warn).flex_none().whitespace_nowrap().child(activePhase))
            .when(Boolean(activeMetaTxt), meta => meta.child(
              div().text_size(10).text_color(t.dim).flex_none().whitespace_nowrap().child(activeMetaTxt)))))
          .child(div().flex_1().min_w(6))
          .child(div().text_size(10).text_color(t.dim).flex_none().whitespace_nowrap().child(stat))))
        .when(Boolean(detailBlock), el => el.child(detailBlock));
    };

    const filterLabel = this.selectedAgent ? agentLabel(this.selectedAgent) : (this.selectedAcct
      ? this.seatDisplayName(this.acctOf(this.selectedAcct) || { key: this.selectedAcct })
      : "");
    const sourceOnlyFilter = !this.selectedAgent && !this.selectedAcct && Boolean(this.selectedSource);
    const hasFilter = Boolean(filterLabel) || sourceOnlyFilter;
    /** @type {import("gpui-kit").Element[]} */
    const listRows = [];
    for (const r of inFlight) listRows.push(rowFor(r));
    for (const r of recent) listRows.push(rowFor(r));
    if (!inFlight.length && !recent.length) {
      listRows.push(div().flex_none().px(2).py(12).text_size(11).text_color(t.dim).child((hasFilter || activeFilter) ? "No matching requests." : "No request yet."));
    }
    const list = div().id("requests-wrap").relative().flex_1().min_h(0)
      .child(
        v_flex().id("requests-list").absolute().inset_0()
          .overflow_y_scroll().track_scroll(this.requestsScroll)
          .px(10).pb(4).gap(0)
          .children(listRows),
      )
      .child(Scrollbar.vertical("requests-list").absolute().inset_0());

    const cliCtrl = this.cliControlState();
    const hasProfiles = cliCtrl.writable && this.profiles.length > 0;
    const rawRemote = String(this.remoteLabel || "");
    const showQuotaHover = !this.quotaOpen && Boolean(this.hoveredQuotaProv && this.quotas?.[this.hoveredQuotaProv]) && !this.agentMenu && !this.profileMenuOpen;
    const hoveredSeat = (!this.agentMenu && !this.profileMenuOpen && !showQuotaHover && this.hoveredAcct) ? this.acctOf(this.hoveredAcct) : null;
    const hoveredAgentObj = (!this.agentMenu && !this.profileMenuOpen && !showQuotaHover && !hoveredSeat && this.hoveredAgent) ? (this.agents.find((a) => a.id === this.hoveredAgent) || null) : null;
    const popoverChildren = (!this.offline && ((cliCtrl.writable && (this.agentMenu || this.profileMenuOpen)) || showQuotaHover || Boolean(hoveredSeat) || Boolean(hoveredAgentObj))) ? this.renderPopovers(t, g, bare, sf) : [];
    const brandZone = this.renderBrandZone(t, cliCtrl, rawRemote, bare, sf);
    const showBrandNotes = this.brandStage === "card" && !this.demo && Boolean(this.modVersion);
    const refreshBusy = Boolean(this.traceBusy || this.quotaBusy);
    const showRemote = Boolean(this.remote) && !hasProfiles;
    const syncBtn = !this.offline
      ? h_flex().id("refresh-all").size(20).rounded(5).items_center().justify_center().flex_none()
        .cursor_pointer()
        .hover(s => s.bg(t.hover).text_color(t.foreground))
        .on_click((_, cx2) => {
          cx2.stop_propagation();
          this.spawnAction(cx2, async (/** @type {any} */ cx3) => {
            const trace = this.refreshAll(cx3);
            await Promise.allSettled([trace, this.quotaInFlight]);
          });
        })
        .tooltip(refreshBusy ? "Refreshing…" : "Refresh trace & quotas")
        .child(svg("mods/routing/icons/sync.svg").size(11.5).flex_none()
          .text_color(refreshBusy ? t.accent : t.dim)
          .when(refreshBusy, ic => ic.loop("opacity", { from: 0.4, to: 1.0, period: 800 })))
      : null;
    return div().relative().size_full().min_h(0).overflow_hidden().text_color(t.foreground)
      .when(!bare, el => el.bg(t.surface))
      .on_hover((isOn, cx2) => {
        if (!isOn) {
          let changed = false;
          if (this.stageHovered) { this.stageHovered = false; changed = true; }
          if (this.hoveredAgent !== null) { this.hoveredAgent = null; changed = true; }
          if (this.hoveredAcct !== null) { this.hoveredAcct = null; changed = true; }
          if (this.hoveredQuotaProv !== null) { this.hoveredQuotaProv = null; changed = true; }
          if (this.brandStage || this.brandHovered.size) { this.resetBrandZone(); changed = true; }
          if (changed) cx2.notify();
        }
      })
      .on_mouse_down("left", (_e, cx2) => {
        if (this.brandStage || this.brandHovered.size) {
          this.resetBrandZone();
          cx2.notify();
        }
      })
      .on_mouse_up("left", (_e, cx2) => { this.clearDragState(cx2); })
      .on_window_mouse_up("left", (_e, cx2) => {
        if (this.dragProvider === null && this.dragAcct === null) return;
        const seq = this.dragSeq || 0;
        cx2?.timer?.after?.(0, (cx3) => {
          if ((this.dragSeq || 0) === seq) this.clearDragState(cx3);
        });
      })
      .child(v_flex().id("routing-main").size_full()
        .child((bare
          ? h_flex().h(32).flex_none().px(HEADER_GUTTER).gap(8).items_center()
          : h_flex().px(HEADER_GUTTER).pt(HEADER_TOP).pb(6).gap(8).items_center())
          .child(brandZone)
          .child(div().flex_1().min_w(6))
          .child(h_flex().id("header-actions").items_center().gap(6).min_w(0)
            .when(!showRemote, el => el.flex_none())
            .when(Boolean(syncBtn), el => el.child(syncBtn))
            .when(showRemote, el => el
              .child(div().id("remote-host-tag").text_size(9.5).text_color(t.dim)
                .min_w(0).max_w(g.W <= 280 ? 96 : 120).truncate().child(this.remote)))
            .when(hasProfiles, el => el
              .child(h_flex().id("profile-toggle").px(5).py(1).gap(3).rounded(4).items_center().flex_none()
                .cursor_pointer().bg(this.profileMenuOpen ? t.selected : sf.chipBg)
                .border(1).border_color(this.profileMenuOpen ? t.accent : t.border)
                .hover(s => s.bg(t.hover))
                .tooltip("Switch Magpie routing profile")
                .on_click((_, cx2) => {
                  cx2.stop_propagation();
                  this.agentMenu = null;
                  this.hoveredQuotaProv = null;
                  this.hoveredAcct = null;
                  this.hoveredAgent = null;
                  const nextOpen = !this.profileMenuOpen;
                  this.profileMenuOpen = nextOpen;
                  if (nextOpen) this.spawnAction(cx2, (/** @type {any} */ cx3) => this.loadProfiles(cx3));
                  cx2.notify();
                })
                .child(div().text_size(9).font_medium().text_color(t.muted).max_w(g.W <= 280 ? 84 : 120).truncate().child(this.activeProfile || "Profile"))
                .child(div().text_size(8.5).text_color(t.dim).flex_none().child("▾"))))))
        .when(Boolean(this.offline), el => {
          const showRecovery = this.hasRecoverableFault();
          const canStartLocal = this.cliControlState().targetOk;
          const startErrText = this.formatStartGatewayError();
          const startErrColor = this.startGatewayError?.kind === "pending" ? pal.warn : pal.err;
          return el.child(v_flex().px(12).py(16).gap(10)
            .child(div().text_size(11.5).text_color(t.muted).child(this.offline))
            .when(showRecovery, box => box.child(h_flex().gap(6).items_center().flex_wrap()
              .child(div().id("offline-retry").px(8).py(3).rounded(5).text_size(10.5).font_medium()
                .bg(sf.chipBg).border(1).border_color(t.border).text_color(t.foreground)
                .cursor_pointer().hover(s => s.bg(t.hover).border_color(t.selected))
                .tooltip(this.demo
                  ? "Reload demo.json"
                  : (this.configError || this.explicitBaseUrl
                    ? "Retry trace connection"
                    : "Re-discover gateway.json & retry trace connection"))
                .on_click((_, cx2) => { cx2.stop_propagation(); this.spawnRecovery(cx2, (/** @type {any} */ cx3) => this.retryGateway(cx3)); })
                .child("Retry"))
              .when(canStartLocal, row => row
                .child(div().id("start-magpie").px(8).py(3).rounded(5).text_size(10.5).font_medium()
                  .bg(t.accent).text_color(t.canvas)
                  .when(this.startingGateway, btn => btn.opacity(0.55))
                  .when(!this.startingGateway, btn => btn.cursor_pointer().hover(s => s.opacity(0.85)))
                  .tooltip("Start local Magpie gateway (daemon / tray)")
                  .on_click((_, cx2) => { cx2.stop_propagation(); this.spawnRecovery(cx2, (/** @type {any} */ cx3) => this.startMagpie(cx3), { local: true }); })
                  .child(this.startingGateway ? "Starting…" : "Start Magpie")))))
            .when(Boolean(startErrText), box => box.child(
              div().id("start-magpie-error").text_size(10).text_color(startErrColor).child(startErrText))));
        })
        .when(!this.offline, (/** @type {import("gpui-kit").NativeElement} */ el) => el
          .child(div().id("stage-card").relative().mx(10).mb(8).p(6).rounded(10).bg(sf.cardBg).border(1).border_color(t.border)
            .on_hover((isOn, cx2) => {
              let changed = false;
              if (this.stageHovered !== isOn) { this.stageHovered = isOn; changed = true; }
              if (!isOn) {
                if (this.hoveredAgent !== null) { this.hoveredAgent = null; changed = true; }
                if (this.hoveredAcct !== null) { this.hoveredAcct = null; changed = true; }
              }
              if (changed) cx2.notify();
            })
            .child(div().relative().w_full().h(g.H)
              .id("stage").on_size_change((size, cx2) => {
                const sObj = /** @type {any} */ (settings);
                const zoom = Number(typeof sObj === "function" ? sObj()?.zoom : sObj?.zoom) || 1;
                const w = size.width / zoom, h = size.height / zoom;
                const widthChanged = Math.abs(w - this.size.width) >= 0.5;
                this.size = { width: w, height: h };
                if (widthChanged) cx2.notify();
              })
              .children(children))
            .when(this.stageHovered, el2 => el2.child(
              h_flex().id("stage-style-toggle").absolute().right(6).bottom(3)
                .px(6).py(1).gap(4).rounded(5).items_center().cursor_pointer()
                .bg(sf.innerChipBg).border(1).border_color(t.border)
                .hover(s => s.bg(t.hover).border_color(t.selected))
                .tooltip(`Stage style: ${STAGE_STYLE_LABELS[this.stageStyle]} (click to switch)`)
                .on_click((_, cx2) => { cx2.stop_propagation(); this.cycleStageStyle(cx2); })
                .child(this.stageStyle === "magpie"
                  ? svg("mods/routing/icons/magpie.svg").size(10).flex_none().text_color(t.accent)
                  : this.stageStyle === "stream"
                    ? svg("mods/routing/route.svg").size(10).flex_none().text_color(t.accent)
                    : div().size(6).rounded(3).bg(t.muted).flex_none())
                .child(div().text_size(9).font_medium().text_color(t.muted)
                  .child(STAGE_STYLE_LABELS[this.stageStyle])))))
          .child(this.quotaPanel(t, sf))
          .child(h_flex().id("requests-header").px(12).pt(2).pb(2).gap(5).items_center().min_w(0).overflow_hidden()
            .child(div().text_size(11).font_semibold().flex_none().child("Requests"))
            .when(hasFilter, el => el.child(h_flex().id("clear-filter").px(5).py(1).gap(4).rounded(4).min_w(0)
              .bg(sf.chipBg).border(1).border_color(t.border).items_center().cursor_pointer()
              .hover(s => s.bg(t.hover))
              .on_click((_, cx2) => { this.selectedAgent = null; this.selectedAcct = null; this.selectedSource = null; this.statusFilter = null; cx2.notify(); })
              .when(!sourceOnlyFilter, chip => chip.child(
                div().text_size(9.5).text_color(t.accent).max_w(g.W < 300 ? 64 : 88).min_w(0).truncate().child(filterLabel)))
              .when(sourceOnlyFilter, chip => chip.child(
                div().id("clear-filter-source-swatch").w(3.5).h(10).rounded(2).bg(hueOf(this.selectedSource)).flex_none()
                  .tooltip(this.masked
                    ? "Conversation (click to clear filter)"
                    : `${this.selectedSource} (click to clear filter)`)))
              .child(div().text_size(9.5).text_color(t.dim).flex_none().child("×"))))
            .when(inFlightAll.length > 0, el => el
              .child(div().id("filter-active").px(4).py(0.5).rounded(4).text_size(9.5).flex_none().cursor_pointer()
                .bg(rgba(pal.warn, activeFilter === "active" ? 0.14 : 0.08))
                .border(1).border_color(activeFilter === "active" ? pal.warn : rgba(pal.warn, 0.28))
                .text_color(pal.warn)
                .hover(s => s.opacity(0.85))
                .on_click((_, cx2) => { this.statusFilter = activeFilter === "active" ? null : "active"; cx2.notify(); })
                .child(`${inFlightAll.length} active`)))
            .when(recentAll.length > 0 && ((g.W >= 300 && !(hasFilter && ((inFlightAll.length > 0 && errorRoutes.length > 0 && g.W < 360) || ((inFlightAll.length > 0 || errorRoutes.length > 0) && g.W < 325)))) || (inFlightAll.length === 0 && errorRoutes.length === 0)), el => el
              .child(div().text_size(9.5).text_color(t.dim).flex_none().child(`${recentAll.length} recent`)))
            .when(errorRoutes.length > 0, el => el
              .child(div().id("filter-errors").px(4).py(0.5).rounded(4).text_size(9.5).flex_none().cursor_pointer()
                .bg(rgba(pal.err, activeFilter === "error" ? 0.14 : 0.08))
                .border(1).border_color(activeFilter === "error" ? pal.err : rgba(pal.err, 0.28))
                .text_color(pal.err)
                .hover(s => s.opacity(0.85))
                .on_click((_, cx2) => { this.statusFilter = activeFilter === "error" ? null : "error"; cx2.notify(); })
                .child(`${errorRoutes.length} err`)))
            .child(div().flex_1())
            .child(h_flex().id("toggle-masked").gap(4).items_center().flex_none()
              .cursor_pointer()
              .tooltip(this.masked ? "Privacy masking ON — click to reveal account names" : "Privacy masking OFF — click to mask account names")
              .on_click((_, cx2) => { this.masked = !this.masked; cx2.notify(); })
              .child(svg(`mods/routing/icons/${this.masked ? "eye-off" : "eye"}.svg`).size(11)
                .text_color(this.masked ? t.muted : t.accent))
              .child(div().text_size(9.5)
                .text_color(this.masked ? t.muted : t.accent)
                .child(this.masked ? "Masked" : "Shown"))))
          .child(list)
          .child(h_flex().px(12).py(6).gap(6).items_center().border_t(1).border_color(t.border)
            .child(div().text_size(10).text_color(t.dim).truncate().flex_1().min_w(0)
              .child(`${this.totals.requests} calls`
                + (this.totals.rerouted > 0 ? ` · ${this.totals.rerouted} retried` : "")))
            .child(h_flex().id("toggle-alerts").px(5).py(1).gap(3.5).rounded(4).items_center().flex_none()
              .cursor_pointer()
              .bg(this.alertsEnabled ? sf.chipBg : sf.panelBg)
              .border(1).border_color(this.alertsEnabled ? t.border : sf.panelBg)
              .text_color(this.alertsEnabled ? t.accent : t.dim)
              .hover(s => s.bg(t.hover).text_color(t.foreground))
              .tooltip(this.alertsEnabled ? "Quota & error notifications ON (click to mute)" : "Notifications muted (click to enable)")
              .on_click((_, cx2) => { cx2.stop_propagation(); this.toggleAlerts(cx2); })
              .child(svg(`mods/routing/icons/${this.alertsEnabled ? "bell" : "bell-off"}.svg`).size(10.5).flex_none()
                .text_color(this.alertsEnabled ? t.accent : t.dim))
              .child(div().text_size(9.5).child(this.alertsEnabled ? "Alerts" : "Muted"))))))
      .when(showBrandNotes, el => el.child(this.renderBrandNotesCard(t, g, this.brandHasUpdate(), bare, sf)))
      .children(popoverChildren);
  }
}

Object.assign(
  Routing.prototype,
  gatewayMethods,
  quotaMethods,
  stageMethods,
  updaterMethods,
  popoverMethods,
);
