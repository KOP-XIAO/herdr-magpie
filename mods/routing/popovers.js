import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  UPDATE_REPO, HEADER_GUTTER, HEADER_TOP, BRAND_HEIGHT, RELEASE_NOTES_BULLETS,
  resolveCliAgent, shortQuotaError, shortModelName, agentLabel, quotaWindowBarSpec,
  provLabel, resolveIconName, iconNamed, iconEl, hueOf, rgba,
  isLightTheme, statusPalette, surfaceTokens, effortTone,
} from "./utils.js";
import { computeBurnRate } from "./quota.js";

/**
 * Clamp overlay `top` and vertical budget (`maxH`) against live panel height `panelH`.
 * Keeps `desiredTop` unchanged whenever the viewport is tall enough or unmeasured (`panelH <= 0`).
 * @param {number} panelH
 * @param {number} desiredTop
 * @param {number} estH
 * @param {number} minTop
 * @param {number} [minMaxH]
 */
function clampPopoverLayout(panelH, desiredTop, estH, minTop, minMaxH = 120) {
  if (!(panelH > 0)) return { top: desiredTop, maxH: /** @type {number | null} */ (null) };
  const effMin = Math.min(minMaxH, Math.max(48, Math.floor(panelH - minTop - 10)));
  const availBelow = panelH - desiredTop - 10;
  if (availBelow >= estH) {
    return { top: desiredTop, maxH: Math.max(effMin, Math.floor(availBelow)) };
  }
  const fitEst = Math.min(estH, Math.max(effMin, panelH - minTop - 10));
  const top = Math.max(minTop, Math.min(desiredTop, Math.floor(panelH - fitEst - 10)));
  const maxH = Math.max(effMin, Math.floor(panelH - top - 10));
  return { top, maxH };
}

/**
 * Position a passive hover card strictly outside `[triggerTop - 4, triggerBottom + 4]`
 * so the overlay never covers its own hover trigger and causes 60Hz oscillation.
 * Returns `null` when neither side has at least `48px` of readable vertical room.
 * @param {number} panelH
 * @param {number} triggerTop
 * @param {number} triggerBottom
 * @param {number} estH
 * @param {number} minTop
 * @param {number} [desiredBelow]
 * @param {number} [minFlipH]
 * @param {number} [minBelowH]
 * @returns {{ top: number, maxH: number | null } | null}
 */
function placeHoverCard(
  panelH,
  triggerTop,
  triggerBottom,
  estH,
  minTop,
  desiredBelow = triggerBottom + 6,
  minFlipH = 104,
  minBelowH = 64,
) {
  const belowTop = Math.max(desiredBelow, triggerBottom + 6);
  if (!(panelH > 0)) return { top: belowTop, maxH: /** @type {number | null} */ (null) };
  if (panelH - belowTop - 10 >= estH) {
    return { top: belowTop, maxH: Math.floor(panelH - belowTop - 8) };
  }
  const aboveBottom = Math.min(triggerTop - 6, panelH - 8);
  const availAbove = Math.max(0, aboveBottom - minTop);
  const availBelow = Math.max(0, panelH - belowTop - 8);
  const tightTop = triggerBottom + 6;
  const tightAvail = Math.max(0, panelH - tightTop - 8);
  const bestBelowTop = availBelow >= minBelowH ? belowTop : tightTop;
  const bestBelowAvail = availBelow >= minBelowH ? availBelow : tightAvail;
  const MIN_H = 48;
  const flipAbove = () => {
    const fitH = Math.min(estH, availAbove);
    const top = Math.max(minTop, Math.floor(aboveBottom - fitH));
    return { top, maxH: Math.floor(aboveBottom - top) };
  };
  if (availAbove >= Math.min(estH, minFlipH) && availAbove >= bestBelowAvail) return flipAbove();
  if (bestBelowAvail >= Math.max(MIN_H, Math.min(estH, minBelowH))) {
    return { top: bestBelowTop, maxH: Math.floor(bestBelowAvail) };
  }
  if (availAbove >= MIN_H && availAbove >= bestBelowAvail) return flipAbove();
  if (bestBelowAvail >= MIN_H) {
    return { top: bestBelowTop, maxH: Math.floor(bestBelowAvail) };
  }
  return null;
}

/**
 * Normalize GPUI key event into a lowercase key name.
 * @param {any} e
 */
function keyNameOf(e) {
  return String(e?.keystroke || e?.key || "").trim().toLowerCase();
}

/**
 * Brand version capsule, release notes card, and interactive popover overlays.
 * @type {Record<string, (...args: any[]) => any> & ThisType<import("./main.js").RoutingInstance>}
 */
export const popoverMethods = {
  brandHasUpdate() {
    return !this.demo && Boolean(this.upd.latest) && Boolean(this.modVersion)
      && this.newerThan(this.upd.latest, this.modVersion);
  },

  cancelBrandTransition(field) {
    const task = this[field];
    if (task && task.cancel) task.cancel();
    this[field] = null;
  },

  resetBrandZone() {
    this.brandLeaveSeq += 1;
    this.brandCardSeq += 1;
    this.brandFadeSeq += 1;
    this.cancelBrandTransition("_brandLeaveTimer");
    this.cancelBrandTransition("_brandCardTimer");
    this.cancelBrandTransition("_brandFadeTimer");
    this.brandHovered.clear();
    this.brandStage = "";
    this.brandFadeVisible = false;
  },

  hoverBrand(zone, isOn, cx) {
    if (isOn) this.enterBrandZone(zone, cx);
    else this.leaveBrandZone(zone, cx);
  },

  enterBrandZone(zone, cx) {
    if (this.brandHovered.has(zone)) return;
    if (zone !== "slot" && this.brandHovered.has("slot")) {
      this.brandCardSeq += 1;
      this.cancelBrandTransition("_brandCardTimer");
    }
    this.brandHovered.clear();
    this.brandHovered.add(zone);
    this.brandLeaveSeq += 1;
    this.cancelBrandTransition("_brandLeaveTimer");
    if (!this.brandStage) this.fadeInBrandStage("ver", cx);
    if (zone !== "slot") return;
    if (this.brandStage === "ver") this.fadeInBrandStage("pill", cx);
    if (this.demo) return;
    if (this.brandStage !== "card") this.openBrandCard(cx);
    cx.stop_propagation();
    this.spawnAction(cx, (/** @type {any} */ cx2) => this.maybeFetchReleaseNotes(cx2));
  },

  leaveBrandZone(zone, cx) {
    if (!this.brandHovered.delete(zone)) return;
    if (zone === "slot") {
      this.brandCardSeq += 1;
      this.cancelBrandTransition("_brandCardTimer");
    }
    if (this.brandHovered.size) return;
    const seq = ++this.brandLeaveSeq;
    this._brandLeaveTimer = cx.timer.after(180, (/** @type {any} */ cx2) => {
      if (seq !== this.brandLeaveSeq) return;
      this.resetBrandZone();
      cx2.notify();
    });
  },

  openBrandCard(cx) {
    const seq = ++this.brandCardSeq;
    this._brandCardTimer = cx.timer.after(250, (/** @type {any} */ cx2) => {
      if (seq !== this.brandCardSeq) return;
      this._brandCardTimer = null;
      this.brandStage = "card";
      cx2.notify();
    });
  },

  fadeInBrandStage(stage, cx) {
    this.brandStage = stage;
    this.brandFadeVisible = false;
    this.cancelBrandTransition("_brandFadeTimer");
    const seq = ++this.brandFadeSeq;
    this._brandFadeTimer = cx.timer.after(16, (/** @type {any} */ cx2) => {
      if (seq !== this.brandFadeSeq) return;
      this._brandFadeTimer = null;
      this.brandFadeVisible = true;
      cx2.notify();
    });
    cx.notify();
  },

  // The click keeps the intent shown by the capsule when it was rendered.
  brandPillAction(cx, intent) {
    if (this.demo || !this.configReady || this.updateBusy) return;
    if (intent === "check") return this.manualCheckUpdate(cx);
    if (intent === "install" && this.brandHasUpdate()) return this.updateMod(cx);
  },

  renderBrandZone(t, cliCtrl, rawRemote, bare, sf) {
    const hasUpdate = this.brandHasUpdate();
    const showVersion = Boolean(this.brandStage && this.modVersion);
    return h_flex().id("brand-zone").items_center().flex_none().relative().h(BRAND_HEIGHT)
      .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
      .child(this.renderBrandTitle(t, cliCtrl, rawRemote, bare))
      .when(hasUpdate && !showVersion, el => el.child(
        div().id("brand-dot").absolute().right(-1).top(-1).size(5).rounded_full()
          .bg(isLightTheme(t) ? "#2563eb" : "#60a5fa").border(1).border_color(sf.panelBg).flex_none()))
      .when(showVersion, el => el.child(this.renderBrandVersionSlot(t, hasUpdate, sf)));
  },

  renderBrandTitle(t, cliCtrl, rawRemote, bare) {
    const canOpenLocal = !this.remote && cliCtrl.targetOk;
    return div().id("open-magpie").px(2).h(BRAND_HEIGHT).rounded(4).flex_none().flex().items_center()
      .text_color(t.foreground)
      .on_hover((isOn, cx2) => this.hoverBrand("title", isOn, cx2))
      .when(canOpenLocal, el => el
        .cursor_pointer()
        .hover((s) => s.text_color(t.accent))
        .tooltip("Open Magpie ↗")
        .on_click((_, cx2) => {
          cx2.stop_propagation();
          this.spawnAction(cx2, (/** @type {any} */ cx3) => this.openMagpiePanel(cx3));
        }))
      .when(!canOpenLocal, el => el
        .tooltip(cliCtrl.reason ? `${rawRemote} · ${cliCtrl.reason}` : rawRemote))
      .child(bare
        ? div().text_size(12.5).font_medium().child("Magpie")
        : div().text_size(13).font_semibold().child("Magpie"));
  },

  renderBrandVersionSlot(t, hasUpdate, sf = surfaceTokens(t, false)) {
    const version = this.brandStage === "ver"
      ? this.renderBrandVersion(t)
      : this.renderBrandCapsule(t, hasUpdate, sf);
    return h_flex().id("brand-version-slot").absolute().left("100%").top(0).h(BRAND_HEIGHT)
      .pl(2).items_center()
      .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
      .on_hover((isOn, cx2) => this.hoverBrand("slot", isOn, cx2))
      .child(version);
  },

  brandVersionNode(id, opacity = 1) {
    return div().id(id).h(BRAND_HEIGHT).flex().items_center().flex_none().whitespace_nowrap()
      .opacity(this.brandFadeVisible ? opacity : 0)
      .transition("opacity", { duration: 150 });
  },

  renderBrandVersion(t) {
    return this.brandVersionNode("brand-version").px(3).rounded(4)
      .text_size(11).font_medium().text_color(t.muted)
      .tooltip(this.versionTooltip())
      .child(`v${this.modVersion}`);
  },

  brandCapsuleState(hasUpdate) {
    const interactive = !this.demo && this.configReady;
    if (!this.demo && this.updateBusy) {
      return { label: "Updating…", tooltip: "Installing the new release…", interactive: false, opacity: 0.55 };
    }
    if (interactive && this.updateChecking) {
      return { label: "Checking…", tooltip: "Checking for updates…", interactive: false, opacity: 0.55 };
    }
    return {
      label: `↑ v${this.modVersion}`,
      tooltip: hasUpdate ? `Click to install ${this.upd.latest}` : "Click to check for updates",
      interactive,
      opacity: 1,
    };
  },

  renderBrandCapsule(t, hasUpdate, sf = surfaceTokens(t, false)) {
    const { label, tooltip, interactive, opacity } = this.brandCapsuleState(hasUpdate);
    const intent = hasUpdate ? "install" : "check";
    return this.brandVersionNode("brand-pill", opacity).px(6).rounded_full()
      .text_size(10.5).font_semibold()
      .bg(hasUpdate ? rgba(t.accent, 0.14) : sf.chipBg)
      .border(1).border_color(hasUpdate ? rgba(t.accent, 0.45) : t.border)
      .text_color(hasUpdate ? t.accent : t.muted)
      .when(interactive, (/** @type {any} */ el) => el
        .cursor_pointer()
        .hover((/** @type {any} */ s) => s.bg(hasUpdate ? rgba(t.accent, 0.22) : t.hover))
        .on_click((/** @type {any} */ _, /** @type {any} */ cx2) => {
          cx2.stop_propagation();
          this.spawnAction(cx2, (/** @type {any} */ cx3) => this.brandPillAction(cx3, intent));
        }))
      .tooltip(this.updateError ? `${tooltip}\nLast try failed: ${this.updateError}` : tooltip)
      .child(label);
  },

  // Read-only release notes. The capsule above owns the install action.
  renderBrandNotesCard(t, g, hasUpdate, bare, sf) {
    const headerTop = bare ? 6 : HEADER_TOP;
    const items = (this.relNotes.items || []).slice(0, RELEASE_NOTES_BULLETS);
    const notesRows = items.map((it) => {
      const first = (it.notes || [])[0] || "";
      const line = `v${it.version}${first ? ` · ${first}` : ""}`;
      return h_flex().items_center().gap(5).min_w(0)
        .child(div().size(4).rounded_full().bg(t.border).flex_none())
        .child(div().text_size(9).text_color(t.muted).min_w(0).truncate().flex_1().child(line));
    });
    const cardW = Math.min(264, Math.max(1, g.W - 20));
    const card = v_flex().id("brand-notes-card").w(cardW).overflow_hidden()
      .p(9).gap(5).rounded(9).bg(sf.popBg).border(1).border_color(t.border)
      .child(h_flex().items_center().gap(6)
        .child(div().text_size(10.5).font_semibold().text_color(t.foreground).child(`v${this.modVersion}`))
        .when(hasUpdate, el => el.child(div().px(5).py(0.5).rounded(4).flex_none()
          .bg(rgba(t.accent, 0.14)).border(1).border_color(rgba(t.accent, 0.4))
          .text_size(8.5).font_semibold().text_color(t.accent).child(`${this.upd.latest} available`)))
        .child(div().flex_1().min_w(4)))
      .when(notesRows.length > 0, el => el.child(v_flex().gap(2).children(notesRows)))
      .when(notesRows.length === 0 && this.releaseNotesLoading, el => el
        .child(div().text_size(9).text_color(t.dim).child("Loading release notes…")))
      .when(notesRows.length === 0 && !this.releaseNotesLoading, el => el
        .child(div().text_size(9).text_color(t.dim).child("No release notes cached.")))
      .child(h_flex().items_center()
        .child(div().id("brand-notes-link").text_size(9).font_medium().text_color(t.accent).flex_none()
          .cursor_pointer().hover(s => s.text_color(t.foreground))
          .tooltip(`github.com/${UPDATE_REPO}/releases`)
          .on_click((_, cx2) => {
            cx2.stop_propagation();
            cx2.open_url(`https://github.com/${UPDATE_REPO}/releases`);
          })
          .child("Release notes ↗")))
      .when(Boolean(this.updateError), el => el.child(div().text_size(9)
        .text_color(statusPalette(t).err).child(`Last try failed: ${this.updateError}`)));
    return v_flex().id("brand-notes-zone").absolute().left(HEADER_GUTTER).top(headerTop + BRAND_HEIGHT)
      .w(cardW).gap(0)
      .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
      .on_hover((isOn, cx2) => this.hoverBrand("card", isOn, cx2))
      .child(div().id("brand-notes-bridge").w(cardW).h(8).flex_none())
      .child(card);
  },

  renderPopovers(t, g, bare, sf) {
    const out = [];
    const pal = statusPalette(t);
    // The bare header is 32px (was 36px): lift the root-level overlays by 4px.
    const dy = bare ? -4 : 0;
    const panelH = this.viewportHeight?.() || 0;
    const cliCtrl = this.cliControlState();
    const showAgentMenu = Boolean(this.agentMenu && cliCtrl.writable);
    const showProfileMenu = Boolean(this.profileMenuOpen && cliCtrl.writable);
    if (showAgentMenu || showProfileMenu) {
      out.push(div().id("popover-backdrop").absolute().inset_0()
        .on_mouse_down("left", (_e, cx2) => { cx2.stop_propagation(); this.closeMenus(cx2); }));
    }
    if (showAgentMenu) {
      const m = this.agentMenu;
      const cliAgent = m.cliAgent || resolveCliAgent(m.agent);
      const isBusy = Boolean(m.busy || this.profileBusy || (cliAgent && this.agentWrites.has(cliAgent)));
      const models = m.models || [];
      const activeModel = models.find((/** @type {any} */ x) =>
        m.currentModel && (x.id === m.currentModel || x.id.endsWith(`/${m.currentModel}`)));
      const efforts = activeModel?.efforts?.length
        ? activeModel.efforts
        : (m.currentEffort ? ["low", "medium", "high", "xhigh", "max"] : []);
      const desiredTop = Math.min(240, 88 + dy + (m.rowIndex || 0) * 28);
      const agentPos = clampPopoverLayout(panelH, desiredTop, 260, 34 + dy);
      const modelsMaxH = agentPos.maxH != null
        ? Math.min(190, Math.max(48, agentPos.maxH - (efforts.length ? 112 : 64) - (m.error ? 22 : 0)))
        : 190;
      out.push(v_flex().id("agent-menu-popover").absolute().left(10).right(10).max_w(312).top(agentPos.top).overflow_hidden()
        .when(agentPos.maxH != null, el => el.max_h(agentPos.maxH))
        .p(8).gap(6).rounded(8).bg(sf.popBg).border(1).border_color(t.accent)
        .when(Boolean(this._menuFocus), el => el.track_focus(this._menuFocus))
        .on_key_down((e, cx2) => {
          if (keyNameOf(e) === "escape") {
            cx2.stop_propagation();
            this.closeMenus(cx2);
          }
        })
        .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
        .child(h_flex().items_center().gap(6)
          .child(iconEl(m.agent, 13, hueOf(m.agent), this.providerIcons))
          .child(div().text_size(11).font_semibold().flex_1().truncate()
            .child(`${agentLabel(m.agent)} Quick Switch`))
          .when(isBusy, el => el.child(div().text_size(9).text_color(t.accent).child("Applying…")))
          .child(div().id("agent-menu-close").px(4).text_size(11).text_color(t.dim).cursor_pointer()
            .hover(s => s.text_color(t.foreground))
            .on_click((_, cx2) => { cx2.stop_propagation(); this.closeMenus(cx2); })
            .child("×")))
        .when(m.loading, el => el.child(div().text_size(9.5).text_color(t.dim).py(4).child("Loading agent config…")))
        .when(Boolean(m.error), el => el.child(div().text_size(9.5).text_color(pal.err).child(m.error)))
        .when(!m.loading && efforts.length > 0, el => el
          .child(v_flex().gap(3)
            .child(div().text_size(9).text_color(t.dim).child("Effort"))
            .child(h_flex().gap(4).items_center().flex_wrap()
              .children(efforts.map((/** @type {string} */ eff) => {
                const cur = m.currentEffort === eff;
                const tone = effortTone(eff, pal.light);
                return div().id(`effort-${eff}`).px(6).py(2).rounded(4).text_size(9.5)
                  .bg(cur ? rgba(tone.color, pal.light ? 0.14 : 0.22) : rgba(tone.color, pal.light ? 0.05 : 0.09))
                  .border(1).border_color(cur ? tone.color : rgba(tone.color, pal.light ? 0.28 : 0.35))
                  .text_color(tone.color)
                  .when(cur || tone.bold, e => e.font_semibold())
                  .when(isBusy, e => e.opacity(0.55))
                  .when(!isBusy, e => e.cursor_pointer().hover(s => s.bg(rgba(tone.color, 0.18)))
                    .on_click((_, cx2) => { cx2.stop_propagation(); this.spawnAction(cx2, (/** @type {any} */ cx3) => this.setAgentEffort(m.agent, eff, cx3)); }))
                  .child(eff);
              })))))
        .when(!m.loading && models.length > 0, el => el
          .child(v_flex().gap(3).min_h(0).flex_shrink(1)
            .child(div().text_size(9).text_color(t.dim).child("Model"))
            .child(v_flex().id("agent-models-list").max_h(modelsMaxH).min_h(0).flex_shrink(1).overflow_y_scroll().gap(2)
              .children(models.map((/** @type {any} */ mod) => {
                const isCur = Boolean(m.currentModel && (mod.id === m.currentModel || mod.id.endsWith(`/${m.currentModel}`)));
                return h_flex().id(`pick-model-${mod.id}`).flex_none().px(6).py(4).gap(6).rounded(5).items_center()
                  .bg(isCur ? t.selected : sf.popWellBg)
                  .border(1).border_color(isCur ? t.accent : t.border)
                  .when(isBusy, e => e.opacity(0.55))
                  .when(!isBusy, e => e.cursor_pointer().hover(s => s.bg(t.hover))
                    .on_click((_, cx2) => { cx2.stop_propagation(); this.spawnAction(cx2, (/** @type {any} */ cx3) => this.setAgentModel(m.agent, mod.id, cx3)); }))
                  .child(div().size(5).rounded(2.5).bg(isCur ? t.accent : t.dim).flex_none())
                  .child(div().text_size(10).when(isCur, e => e.font_semibold()).text_color(isCur ? t.foreground : t.muted).truncate().flex_1().min_w(0)
                    .child(mod.label || shortModelName(mod.id)))
                  .child(div().text_size(8.5).text_color(t.dim).max_w(118).truncate().flex_none().child(mod.id));
              }))))));
    }
    if (showProfileMenu) {
      const popW = Math.min(264, Math.max(200, g.W - 20));
      const profs = this.profiles || [];
      const writeInFlight = this.agentWrites.size > 0 || Boolean(this.profileBusy);
      const profEstH = Math.min(280, 44 + profs.length * 42);
      const profPos = clampPopoverLayout(panelH, 34 + dy, profEstH, 34 + dy);
      const profListMaxH = profPos.maxH != null ? Math.min(240, Math.max(48, profPos.maxH - 42)) : 240;
      out.push(v_flex().id("profile-menu-popover").absolute().right(10).top(profPos.top).w(popW).overflow_hidden()
        .when(profPos.maxH != null, el => el.max_h(profPos.maxH))
        .p(8).gap(4).rounded(8).bg(sf.popBg).border(1).border_color(t.accent)
        .when(Boolean(this._menuFocus), el => el.track_focus(this._menuFocus))
        .on_key_down((e, cx2) => {
          if (keyNameOf(e) === "escape") {
            cx2.stop_propagation();
            this.closeMenus(cx2);
          }
        })
        .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
        .child(h_flex().items_center().justify_between()
          .child(div().text_size(10.5).font_semibold().child("Switch Profile"))
          .when(Boolean(this.profileBusy), el => el.child(div().text_size(9).text_color(t.accent).child(`Switching ${this.profileBusy}…`))))
        .child(v_flex().id("profile-menu-list").max_h(profListMaxH).min_h(0).flex_shrink(1).overflow_y_scroll().gap(4)
          .children(profs.map((p) => {
            const isCur = p.name === this.activeProfile;
            return v_flex().id(`pick-profile-${p.name}`).flex_none().px(6).py(4).gap(2).rounded(5)
              .bg(isCur ? t.selected : sf.popWellBg)
              .border(1).border_color(isCur ? t.accent : t.border)
              .when(writeInFlight, el => el.opacity(0.55))
              .when(!writeInFlight, el => el.cursor_pointer().hover(s => s.bg(t.hover))
                .on_click((_, cx2) => { cx2.stop_propagation(); this.spawnAction(cx2, (/** @type {any} */ cx3) => this.applyProfile(p.name, cx3)); }))
              .child(h_flex().items_center().justify_between()
                .child(div().text_size(10).font_semibold().text_color(isCur ? t.foreground : t.muted).child(p.name))
                .when(isCur, el => el.child(div().text_size(9).text_color(t.accent).child("active"))))
              .when(Boolean(p.summary), el => el.child(div().text_size(8.5).text_color(t.dim).truncate().child(p.summary)));
          }))));
    }
    const quotasMap = /** @type {Record<string, any>} */ (this.quotas);
    const showQuotaHover = !this.quotaOpen && Boolean(this.hoveredQuotaProv && quotasMap?.[this.hoveredQuotaProv]) && !this.agentMenu && !this.profileMenuOpen;
    if (showQuotaHover) {
      const provId = /** @type {string} */ (this.hoveredQuotaProv);
      const group = quotasMap[provId];
      const accts = this.orderedAccounts(provId, group.accounts || []);
      const rate = computeBurnRate(this.quotaHistory.get(provId), Date.now());
      const acctCards = accts.slice(0, 4).map((/** @type {any} */ q, /** @type {number} */ idx) => {
        const lbl = this.safeAcctAlias(q) || (!this.masked && q.user ? q.user : (accts.length > 1 ? `Account ${q.num || idx + 1}` : "Account"));
        const planTxt = q.plan ? String(q.plan).replace(/\b([a-z])([a-z]*)\b/g, (_, a, b) => a.toUpperCase() + b) : "";
        const showPlan = planTxt && planTxt.toLowerCase() !== lbl.toLowerCase();
        const dotCol = q.left != null
          ? (q.left < 10 ? pal.err : q.left < 30 ? pal.warn : pal.ok)
          : (q.error && !q.balance ? pal.err : pal.ok);
        const wins = (q.windows || []).filter((/** @type {any} */ w) => !w.text).slice(0, 4);
        const winRows = wins.map((/** @type {any} */ w) => {
          const { frac, color: col, valText: valTxt } = quotaWindowBarSpec(w, pal);
          const resetTxt = w.resetsAt ? this.fmtUntil(w.resetsAt) : "";
          return h_flex().items_center().gap(5)
            .child(div().w(68).text_size(8.5).text_color(t.muted).flex_none().truncate().child(w.name || "Window"))
            .child(div().w(64).h(4).rounded(2).bg(t.border).flex_none()
              .when(frac > 0, (el) => el.child(div().h_full().rounded(2).w(Math.max(2, Math.round(64 * frac))).bg(col))))
            .child(div().text_size(8.5).font_semibold().text_color(col).flex_none().child(valTxt))
            .child(div().flex_1().min_w(2))
            .when(Boolean(resetTxt), (el) => el.child(div().text_size(8).text_color(t.dim).flex_none().child(resetTxt)));
        });
        return v_flex().flex_none().p(6).gap(3).rounded(6).bg(sf.popWellBg).border(1).border_color(t.border)
          .child(h_flex().items_center().gap(5)
            .child(div().size(5).rounded(2.5).bg(dotCol).flex_none())
            .child(div().text_size(9.5).font_semibold().text_color(t.foreground).truncate().child(lbl))
            .when(Boolean(showPlan), (el) => el.child(div().text_size(8.5).text_color(t.dim).flex_none().child(`· ${planTxt}`)))
            .child(div().flex_1().min_w(4))
            .when(Boolean(q.balance), (el) => el.child(div().text_size(8.5).text_color(pal.ok).flex_none().child(String(q.balance)))))
          .children(winRows)
          .when(!wins.length && Boolean(q.error) && !q.balance, (el) => el.child(div().text_size(8.5).text_color(pal.err).truncate().child(shortQuotaError(q.error, this.masked))))
          .when(!wins.length && !q.error && !q.balance && typeof q.left === "number" && Number.isFinite(q.left), (el) => {
            const pct = Math.round(q.left);
            const exhausted = pct <= 0;
            const col = exhausted ? pal.err : q.left < 10 ? pal.err : q.left < 30 ? pal.warn : pal.ok;
            return el.child(div().text_size(8.5).font_semibold().text_color(col).child(exhausted ? "Exhausted" : `${pct}% left`));
          })
          .when(!wins.length && !q.error && !q.balance && !(typeof q.left === "number" && Number.isFinite(q.left)), (el) => el.child(div().text_size(8.5).text_color(pal.ok).child("Ready")));
      });
      const quotaTop = 56 + dy + g.H;
      const quotaBottom = g.H + 114 + dy;
      const qEstH = Math.min(320, 52 + acctCards.length * 76);
      const qPos = placeHoverCard(panelH, quotaTop, quotaBottom, qEstH, 34 + dy, g.H + 120 + dy, 116, 72);
      if (qPos) {
        out.push(v_flex().id("quota-hover-card").absolute().left(10).right(10).max_w(312).top(qPos.top).overflow_hidden()
          .when(qPos.maxH != null, el => el.max_h(qPos.maxH))
          .p(8).gap(6).rounded(8).bg(sf.popBg).border(1).border_color(t.border)
          .child(h_flex().items_center().gap(6)
            .child(iconEl(provId, 13, t.muted, this.providerIcons))
            .child(div().text_size(11).font_semibold().truncate().flex_1().min_w(0).child(provLabel(group.name || provId)))
            .when(accts.length > 1, (el) => el.child(div().text_size(8.5).text_color(t.dim).flex_none().child(`×${accts.length}`)))
            .when(Boolean(rate), (el) => el.child(div().px(5).py(1).rounded(4).bg(sf.popWellBg).border(1).border_color(t.border)
              .text_size(8.5).text_color(rate.estHoursLeft < 4 ? pal.warn : t.accent).flex_none()
              .child(`~${rate.pctPerHr}%/h · ~${rate.estHoursLeft}h`))))
          .children(acctCards));
      }
    }
    const hoveredSeat = (!this.agentMenu && !this.profileMenuOpen && !showQuotaHover && this.hoveredAcct) ? this.acctOf(this.hoveredAcct) : null;
    const hoveredAgentObj = (!this.agentMenu && !this.profileMenuOpen && !showQuotaHover && !hoveredSeat && this.hoveredAgent) ? (this.agents.find((a) => a.id === this.hoveredAgent) || null) : null;
    if (hoveredSeat || hoveredAgentObj) {
      const b = hoveredSeat
        ? g.acct(Math.max(0, this.acctIndex(hoveredSeat.key)))
        : g.agent(Math.max(0, this.agentIndex(/** @type {any} */ (hoveredAgentObj).id)));
      const pillTop = 42 + dy + b.cy - 13;
      const pillBottom = 42 + dy + b.cy + 13;
      const desiredBelow = Math.max(g.H + 54 + dy, pillBottom + 8);
      /**
       * @param {string} lbl
       * @param {any} [color]
       */
      const tagBadge = (lbl, color = t.muted) => div().px(5).py(1).rounded(4).bg(sf.popWellBg).border(1).border_color(t.border)
        .text_size(8.5).text_color(color).flex_none().child(lbl);
      /**
       * @param {string} label
       * @param {any} valEl
       */
      const infoRow = (label, valEl) => h_flex().items_center().gap(6).min_w(0)
        .child(div().w(44).text_size(8.5).text_color(t.dim).flex_none().child(label))
        .child(valEl);
      /**
       * @param {string} id
       * @param {any} headerRow
       * @param {any[]} detailRows
       * @param {string} hintTxt
       */
      const pushStageHoverCard = (id, headerRow, detailRows, hintTxt) => {
        const cardPos = placeHoverCard(panelH, pillTop, pillBottom, 128, 34 + dy, desiredBelow, 104, 64);
        if (!cardPos) return;
        out.push(v_flex().id(id).absolute().left(10).right(10).max_w(312).top(cardPos.top).overflow_hidden()
          .when(cardPos.maxH != null, el => el.max_h(cardPos.maxH))
          .p(8).gap(5).rounded(8).bg(sf.popBg).border(1).border_color(t.border)
          .child(headerRow)
          .when(detailRows.length > 0, el => el.child(v_flex().p(6).gap(3).rounded(6).bg(sf.popWellBg).border(1).border_color(t.border)
            .children(detailRows)))
          .child(div().text_size(8.5).text_color(t.dim).child(hintTxt)));
      };

      if (hoveredSeat) {
        const info = this.seatHoverInfo(hoveredSeat, pal);
        const detailRows = [];
        if (info.rawModel) {
          detailRows.push(infoRow("Model",
            div().text_size(9.5).text_color(t.foreground).truncate().min_w(0).flex_1().child(info.rawModel)));
        }
        if (info.acctDisplay) {
          detailRows.push(infoRow("Account",
            div().text_size(9.5).text_color(info.acctIsHidden ? t.dim : t.foreground).truncate().min_w(0).flex_1().child(info.acctDisplay)));
        }
        if (info.statsTxt || info.quotaBadge) {
          detailRows.push(infoRow("Traffic",
            h_flex().items_center().gap(6).min_w(0).flex_1()
              .child(div().text_size(9).text_color(t.muted).truncate().min_w(0).flex_1().child(info.statsTxt || "Idle"))
              .when(Boolean(info.quotaBadge), row => row.child(
                div().text_size(8.5).font_semibold().text_color(info.quotaBadge.color).flex_none().child(info.quotaBadge.text)))));
        }
        pushStageHoverCard(
          "acct-hover-card",
          h_flex().items_center().gap(6).min_w(0)
            .when(info.seatIcon !== "generic", el => el.child(iconNamed(info.seatIcon, 13, t.muted)))
            .child(div().text_size(11).font_semibold().text_color(t.foreground).truncate().min_w(0).child(info.safeName))
            .when(info.showProv, el => el.child(div().text_size(8.5).text_color(t.dim).flex_none().child(info.safeProv)))
            .child(div().flex_1().min_w(4))
            .when(Boolean(info.planTxt), el => el.child(tagBadge(info.planTxt)))
            .when(Boolean(info.kindTxt), el => el.child(tagBadge(info.kindTxt))),
          detailRows,
          this.selectedAcct === hoveredSeat.key ? "Click pill to clear filter" : "Click pill to filter requests",
        );
      } else if (hoveredAgentObj) {
        const info = this.agentHoverInfo(hoveredAgentObj);
        const detailRows = [];
        if (info.routeTxt) {
          detailRows.push(infoRow("Route",
            div().text_size(9.5).text_color(t.foreground).truncate().min_w(0).flex_1().child(info.routeTxt)));
        }
        if (info.statsTxt) {
          detailRows.push(infoRow("Traffic",
            div().text_size(9).text_color(t.muted).truncate().min_w(0).flex_1().child(info.statsTxt)));
        }
        const leadIcon = info.iconName !== "generic"
          ? iconNamed(info.iconName, 13, info.color)
          : div().size(6).rounded(3).bg(info.color).flex_none();
        pushStageHoverCard(
          "agent-hover-card",
          h_flex().items_center().gap(6).min_w(0)
            .child(leadIcon)
            .child(div().text_size(11).font_semibold().text_color(t.foreground).truncate().min_w(0).child(info.label))
            .child(div().flex_1().min_w(4))
            .child(tagBadge(info.activeCount > 0 ? "Active" : "Idle", info.activeCount > 0 ? pal.ok : t.dim)),
          detailRows,
          info.hint,
        );
      }
    }
    return out;
  },
};
