# herdr-magpie Rules
档位：L2

## Release & Versioning

- `Magpie` layout, `routing`, and `tabs-routing` release together at one version. Write versions only in `VERSION`, `mods/routing/VERSION`, and `CHANGELOG.md`. Docs/`tests/`/`scripts/`-only edits skip version bumps (log under `[Unreleased]`).
- Gate & publish: run `scripts/release-check.sh --out <dir>` (`READY`), push, annotated tag `vX.Y.Z` (immutable), non-draft Release with all 4 exported assets (`tar.gz`, `.sha256`, `install.sh`, `install.ps1`), then `scripts/release-check.sh --published` (`PUBLISHED`).
- Before release, verify `herdr-app check` on both mods on a real Herdr machine and visually inspect the GUI (`Magpie` Look thumbnail, smooth S-curves, Quota scroll, inline request expand without horizontal overflow).

## Host & GPUI Watch out

- Requires `Herdr >= 0.1.19` (`Magpie.json` uses `v0.1.20` Sheet). Keep `mods/` pure QuickJS ESM (no `node:`, `require(`, `Buffer`).
- Scroll: `quota-body` uses `relative().max_h(360)` + `overflow_y_scroll()` + `Scrollbar.vertical("quota-body")`, never `overflow_y_scrollbar()` (breaks `max_h`). Keep stable `.id()` on `quota-body` and `requests-list`.
- Icons: `svg().text_color()` for monochrome icons; `64×64` PNG + `image()` for multi-color brand icons.
- StageView cross-view tasks: any cx.spawn() or cx.timer.after() triggered from StageView that mutates root Routing state (popovers, menus) MUST pass { owner: this } (root Routing) so cx.notify() redraws Routing instead of StageView.

## Testing & Fixtures

- Run `HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs`. Non-`live/` tests must stay offline; update `tests/` in the same commit as `mods/` behavior changes.
- Keep `tests/fixtures/quotas.json` synthetic; never paste real addresses.

## PR Review & Merge

- Any external PR containing non-bugfix changes (new features, UI/visual styling, interaction, layout, behavior changes, or refactors — including non-bugfix changes bundled inside a bugfix PR) MUST be explicitly explained to the repository owner and approved before merging.
