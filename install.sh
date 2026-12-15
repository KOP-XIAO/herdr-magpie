#!/usr/bin/env bash
set -euo pipefail

# Where herdr-app looks for mods, in the order its own src/mods.rs resolves it:
#   1. a non-empty HERDR_APP_HOME
#   2. a non-empty XDG_CONFIG_HOME -> "$XDG_CONFIG_HOME/herdr-app"
#   3. "$HOME/.config/herdr-app"
if [ -n "${HERDR_APP_HOME:-}" ]; then
  HERDR_HOME="$HERDR_APP_HOME"
elif [ -n "${XDG_CONFIG_HOME:-}" ]; then
  HERDR_HOME="$XDG_CONFIG_HOME/herdr-app"
else
  if [ -z "${HOME:-}" ] || [ "${HOME:-}" = "/" ]; then
    echo "install.sh: HOME is unset or '/' and neither HERDR_APP_HOME nor XDG_CONFIG_HOME is set." >&2
    echo "Refusing to install into '/.config/herdr-app': set HOME or HERDR_APP_HOME and run again." >&2
    exit 1
  fi
  HERDR_HOME="$HOME/.config/herdr-app"
fi

TMP_DIR=""
cleanup_install() {
  if [ -n "$TMP_DIR" ]; then
    chmod -R u+w "$TMP_DIR" 2>/dev/null || true
    rm -rf "$TMP_DIR" 2>/dev/null || true
  fi
  rm -f "$HERDR_HOME/mods/tabs-routing/.main.js.new" "$HERDR_HOME/mods/routing/.main.js.new" "$HERDR_HOME/mods/routing/.VERSION.new"
}
# INT and TERM must end the script: a bare cleanup trap would delete the staged
# files and then let the install carry on from them. exit runs the EXIT trap.
trap cleanup_install EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

NO_SWITCH=false
case "${HERDR_MAGPIE_NO_SWITCH:-}" in
  1|[Tt][Rr][Uu][Ee]) NO_SWITCH=true ;;
esac
while [ $# -gt 0 ]; do
  case "$1" in
    --no-switch) NO_SWITCH=true ;;
  esac
  shift
done

# Where the files to install come from. Two modes:
#
#   local   run from a clone or an unpacked release archive: the script sits
#           next to layouts/, mods/routing/ and mods/tabs-routing/, and those
#           are what gets installed.
#   remote  piped into bash (curl -fsSL https://dorokuma.github.io/hm | bash):
#           there is no script file and no tree beside it, so the release
#           archive is downloaded, its SHA-256 verified against the .sha256
#           published next to it, and only then unpacked. Nothing is touched
#           before the checksum passes. HERDR_MAGPIE_RELEASE_BASE overrides
#           the release server (its layout is GitHub's), and
#           HERDR_MAGPIE_VERSION pins the version instead of resolving
#           releases/latest.
SRC_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [ -d "$SCRIPT_DIR/layouts" ] && [ -d "$SCRIPT_DIR/mods/routing" ] && [ -d "$SCRIPT_DIR/mods/tabs-routing" ]; then
    SRC_DIR="$SCRIPT_DIR"
  fi
fi

if [ -z "$SRC_DIR" ]; then
  RELEASE_BASE="${HERDR_MAGPIE_RELEASE_BASE:-https://github.com/dorokuma/herdr-magpie/releases}"
  CURL_PROTO_ARGS=()
  case "$RELEASE_BASE" in
    https://*) CURL_PROTO_ARGS=(--proto =https --proto-redir =https) ;;
  esac
  V="${HERDR_MAGPIE_VERSION:-}"
  if [ -z "$V" ]; then
    if ! command -v curl >/dev/null 2>&1; then
      echo "install.sh: curl is needed to download the release, and is not on PATH." >&2
      exit 1
    fi
    # three tries, like the downloads below: one dropped connection must not
    # turn into "could not resolve a valid release version"
    for _try in 1 2 3; do
      LATEST="$(curl -fsSLI ${CURL_PROTO_ARGS[@]+"${CURL_PROTO_ARGS[@]}"} -o /dev/null -w '%{url_effective}' --max-time 30 -- "$RELEASE_BASE/latest" 2>/dev/null || true)"
      case "$LATEST" in
        */tag/v*) V="${LATEST##*/tag/v}"; break ;;
      esac
      if [ "$_try" -lt 3 ]; then sleep 2; fi
    done
  fi
  if ! [[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "install.sh: could not resolve a valid release version (got '${V}')." >&2
    echo "Set HERDR_MAGPIE_VERSION=X.Y.Z and run again." >&2
    exit 1
  fi
  if ! command -v curl >/dev/null 2>&1; then
    echo "install.sh: curl is needed to download the release, and is not on PATH." >&2
    exit 1
  fi

  # a connection to GitHub that drops mid-handshake is common on some
  # networks; three tries each
  get() {
    n=0
    until curl -fsSL ${CURL_PROTO_ARGS[@]+"${CURL_PROTO_ARGS[@]}"} --max-time "$1" -o "$2" -- "$3"; do
      n=$((n + 1))
      [ "$n" -lt 3 ] || return 1
      sleep 2
    done
  }

  TMP_DIR="$(mktemp -d)"

  TARBALL_URL="$RELEASE_BASE/download/v${V}/herdr-magpie-${V}.tar.gz"
  if ! get 120 "$TMP_DIR/pkg.tgz" "$TARBALL_URL" || ! get 30 "$TMP_DIR/pkg.sha256" "$TARBALL_URL.sha256"; then
    echo "install.sh: download failed: $TARBALL_URL (or its .sha256)" >&2
    exit 1
  fi

  WANT="$(awk '{print $1; exit}' "$TMP_DIR/pkg.sha256" | tr -d '[:space:]' | tr 'A-F' 'a-f')"
  if command -v sha256sum >/dev/null 2>&1; then
    GOT="$(sha256sum "$TMP_DIR/pkg.tgz" | cut -d' ' -f1 | tr 'A-F' 'a-f')"
  else
    GOT="$(shasum -a 256 "$TMP_DIR/pkg.tgz" | cut -d' ' -f1 | tr 'A-F' 'a-f')"
  fi
  # the checksum gates everything below: a mismatch stops the install before
  # the archive is unpacked and long before HERDR_HOME is touched
  if [ -z "$WANT" ] || [ "$WANT" != "$GOT" ]; then
    echo "install.sh: checksum mismatch for herdr-magpie-${V}.tar.gz" >&2
    echo "  published: ${WANT:-<empty>}" >&2
    echo "  actual:    $GOT" >&2
    echo "Nothing was installed; refusing to unpack an archive that fails verification." >&2
    exit 1
  fi

  # a verified archive is still only unpacked if every entry stays inside the
  # target folder and every entry is a plain file or folder
  tar tzf "$TMP_DIR/pkg.tgz" > "$TMP_DIR/entries"
  tar tvzf "$TMP_DIR/pkg.tgz" > "$TMP_DIR/ventries"
  BAD_ENTRY="$(awk '/^\// || /\\/ || /^[A-Za-z]:/ || /(^|\/)\.\.(\/|$)/ { print; exit }' "$TMP_DIR/entries")"
  BAD_TYPE="$(awk '!/^[-d]/ { print; exit }' "$TMP_DIR/ventries")"
  if [ -n "$BAD_ENTRY" ] || [ -n "$BAD_TYPE" ]; then
    echo "install.sh: the release archive has an unsafe entry (${BAD_ENTRY:-$BAD_TYPE}); nothing was installed." >&2
    exit 1
  fi

  mkdir -p "$TMP_DIR/x"
  tar xzf "$TMP_DIR/pkg.tgz" -C "$TMP_DIR/x" --no-same-owner --no-same-permissions
  SRC_DIR="$TMP_DIR/x/herdr-magpie-${V}"
  if [ ! -d "$SRC_DIR/mods/routing" ] || [ ! -d "$SRC_DIR/mods/tabs-routing" ]; then
    echo "install.sh: the release is missing its mods; nothing was installed." >&2
    exit 1
  fi
fi

# Both entry points and the layout must be there before anything is copied: a
# tree missing one would otherwise fail halfway through the copy below.
for need in mods/routing/main.js mods/tabs-routing/main.js; do
  if [ ! -f "$SRC_DIR/$need" ]; then
    echo "install.sh: $need is missing from the files to install; nothing was installed." >&2
    exit 1
  fi
done
if [ ! -d "$SRC_DIR/layouts" ]; then
  echo "install.sh: layouts/ is missing from the files to install; nothing was installed." >&2
  exit 1
fi

# Inside WSL this install only ever reaches the Linux filesystem. When Herdr
# runs on the Windows host, it reads %USERPROFILE%\.config\herdr-app there,
# which no amount of installing here can fill -- say so, but go on: a Linux
# Herdr inside WSL is a real target too.
if [ -z "${HERDR_APP_HOME:-}" ] && { [ -n "${WSL_DISTRO_NAME:-}" ] || grep -qi microsoft /proc/version 2>/dev/null; }; then
  echo "install.sh: this looks like WSL. If your Herdr runs on the Windows host," >&2
  echo "install there instead: run install.ps1 in Windows PowerShell." >&2
  echo "(Continuing: this install is what a Herdr running inside WSL reads.)" >&2
fi

# The herdr-app binary, by PATH first (so a stand-in or a fresh install is
# honoured), then the spots the installers for Linux and macOS put it.
HERDR_APP_BIN=""
if command -v herdr-app >/dev/null 2>&1; then
  HERDR_APP_BIN="herdr-app"
else
  for c in "${HOME:-}/.local/bin/herdr-app" "/opt/homebrew/bin/herdr-app" "/usr/local/bin/herdr-app"; do
    # with HOME unset this first probe is '/.local/bin/herdr-app': not a real
    # install spot, simply absent on the machines it matters on
    if [ -x "$c" ]; then HERDR_APP_BIN="$c"; break; fi
  done
fi

# Validate staged mods before touching HERDR_HOME so a broken release never
# overwrites a working install.
if [ -n "$HERDR_APP_BIN" ]; then
  "$HERDR_APP_BIN" check "$SRC_DIR/mods/routing"
  "$HERDR_APP_BIN" check "$SRC_DIR/mods/tabs-routing"
fi

# Switch to Magpie automatically only on first install; upgrades preserve active/custom layouts.
FIRST_INSTALL=true
if [ -f "$HERDR_HOME/layouts/Magpie.json" ] || [ -f "$HERDR_HOME/mods/routing/VERSION" ]; then
  FIRST_INSTALL=false
fi

mkdir -p "$HERDR_HOME/layouts" "$HERDR_HOME/mods/routing" "$HERDR_HOME/mods/tabs-routing"

# Copy non-entry siblings first, prune removed .js files, swap both main.js atomically,
# and flip VERSION last so a running Herdr instance never hot-reloads an incomplete set
# of modules, while keeping any user-configured mods/routing/config.json or other personal files intact.
# Files a developer's clone carries that a release never does (they are in
# .gitignore): editor typings, backups, error dumps. They stay out of the install.
dev_artifact() {
  case "$1" in
    gpui-kit.d.ts|herdr.d.ts|.DS_Store|.state|*.bak*|*.error|*.reset-*|*.old-*) return 0 ;;
  esac
  return 1
}
for src in "$SRC_DIR/layouts/"*; do
  [ -e "$src" ] || continue
  base="$(basename "$src")"
  dev_artifact "$base" && continue
  cp -r "$src" "$HERDR_HOME/layouts/"
done
for src in "$SRC_DIR/mods/tabs-routing/"*; do
  base="$(basename "$src")"
  [ "$base" = "main.js" ] && continue
  dev_artifact "$base" && continue
  cp -r "$src" "$HERDR_HOME/mods/tabs-routing/"
done
for src in "$SRC_DIR/mods/routing/"*; do
  base="$(basename "$src")"
  if [ "$base" = "config.json" ] || [ "$base" = "main.js" ] || [ "$base" = "VERSION" ]; then continue; fi
  dev_artifact "$base" && continue
  cp -r "$src" "$HERDR_HOME/mods/routing/"
done
for mod in routing tabs-routing; do
  for dst in "$HERDR_HOME/mods/$mod/"*.js; do
    [ -e "$dst" ] || continue
    base="$(basename "$dst")"
    [ "$base" = "main.js" ] && continue
    [ -e "$SRC_DIR/mods/$mod/$base" ] || rm -f "$dst"
  done
done
cp "$SRC_DIR/mods/tabs-routing/main.js" "$HERDR_HOME/mods/tabs-routing/.main.js.new"
mv -f "$HERDR_HOME/mods/tabs-routing/.main.js.new" "$HERDR_HOME/mods/tabs-routing/main.js"
cp "$SRC_DIR/mods/routing/main.js" "$HERDR_HOME/mods/routing/.main.js.new"
mv -f "$HERDR_HOME/mods/routing/.main.js.new" "$HERDR_HOME/mods/routing/main.js"
if [ -f "$SRC_DIR/mods/routing/VERSION" ]; then
  cp "$SRC_DIR/mods/routing/VERSION" "$HERDR_HOME/mods/routing/.VERSION.new"
  mv -f "$HERDR_HOME/mods/routing/.VERSION.new" "$HERDR_HOME/mods/routing/VERSION"
fi

if [ -n "$HERDR_APP_BIN" ] && [ "$FIRST_INSTALL" = true ] && [ "$NO_SWITCH" != true ]; then
  "$HERDR_APP_BIN" do layout.switch '{"name":"Magpie"}' >/dev/null 2>&1 || true
fi

echo "Installed herdr-magpie into $HERDR_HOME"
