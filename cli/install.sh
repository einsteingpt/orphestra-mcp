#!/usr/bin/env bash
# Orphestra Drop — Idempotent Zero-Dependency Sound-Engineer Installer
# https://orphestra.io/cli/install.sh
#
# Usage:
#   curl -fsSL https://orphestra.io/cli/install.sh | bash -s -- --daw all --studio "My Studio" --price 350
#   curl -fsSL https://orphestra.io/cli/install.sh | bash -s -- --daw reaper --dry-run
#
# Flags:
#   --daw <reaper|soundflow|macos-action|cli|all>  Component to install (default: cli)
#   --studio <name>                                Default studio name (default: "My Studio")
#   --price <usd>                                  Default invoice price USD (default: 350)
#   --dry-run                                      Print planned actions without writing files
#   --help                                         Show usage

set -euo pipefail

ORIGIN="https://orphestra.io"
DAW="cli"
STUDIO="My Studio"
PRICE="350"
DRY_RUN=0

while [ $# -gt 0 ]; do
  case "$1" in
    --daw)
      DAW="${2:-cli}"
      shift 2
      ;;
    --studio)
      STUDIO="${2:-My Studio}"
      shift 2
      ;;
    --price)
      PRICE="${2:-350}"
      shift 2
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --help|-h)
      sed -n '2,15p' "$0" 2>/dev/null || echo "Usage: install.sh [--daw cli|reaper|soundflow|macos-action|all] [--studio NAME] [--price USD] [--dry-run]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1 (try --help)" >&2
      exit 1
      ;;
  esac
done

case "${DAW}" in
  cli|reaper|soundflow|macos-action|all) ;;
  *)
    echo "Unsupported --daw value: ${DAW}. Choose cli, reaper, soundflow, macos-action, or all." >&2
    exit 1
    ;;
esac

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js 18+ is required (https://nodejs.org)." >&2
  exit 1
fi

ORPH_HOME="${HOME}/.orphestra"
CLI_DEST="${ORPH_HOME}/orphestra-drop.mjs"

run_or_echo() {
  if [ "${DRY_RUN}" -eq 1 ]; then
    printf '[dry-run] %s\n' "$*"
  else
    "$@"
  fi
}

echo "Orphestra Installer (target=${DAW}, studio=${STUDIO}, price=\$${PRICE}, dry_run=${DRY_RUN})"

# 1. Always install CLI
run_or_echo mkdir -p "${ORPH_HOME}"
run_or_echo curl -fsSL "${ORIGIN}/cli/orphestra-drop.mjs" -o "${CLI_DEST}"
run_or_echo chmod +x "${CLI_DEST}"
echo "  [ok] CLI -> ${CLI_DEST}"

# 2. REAPER Lua ReaScript + ReaPack index
if [ "${DAW}" = "reaper" ] || [ "${DAW}" = "all" ]; then
  REAPER_DIR="${ORPH_HOME}/reaper"
  if [ -d "${HOME}/Library/Application Support/REAPER/Scripts" ]; then
    REAPER_DIR="${HOME}/Library/Application Support/REAPER/Scripts/Orphestra"
  elif [ -d "${HOME}/.config/REAPER/Scripts" ]; then
    REAPER_DIR="${HOME}/.config/REAPER/Scripts/Orphestra"
  fi
  run_or_echo mkdir -p "${REAPER_DIR}"
  run_or_echo curl -fsSL "${ORIGIN}/integrations/reaper/Orphestra_Upload_And_Paywall.lua" -o "${REAPER_DIR}/Orphestra_Upload_And_Paywall.lua"
  run_or_echo curl -fsSL "${ORIGIN}/integrations/reaper/index.xml" -o "${REAPER_DIR}/index.xml"
  echo "  [ok] REAPER Lua + ReaPack -> ${REAPER_DIR}"
  echo "       Load via Actions -> Show action list -> Load ReaScript, or add ${ORIGIN}/integrations/reaper/index.xml in ReaPack."
fi

# 3. Pro Tools SoundFlow package
if [ "${DAW}" = "soundflow" ] || [ "${DAW}" = "all" ]; then
  SF_DIR="${ORPH_HOME}/soundflow"
  run_or_echo mkdir -p "${SF_DIR}"
  run_or_echo curl -fsSL "${ORIGIN}/integrations/soundflow/package.json" -o "${SF_DIR}/package.json"
  run_or_echo curl -fsSL "${ORIGIN}/integrations/soundflow/Orphestra_Bounce_To_Paywall.js" -o "${SF_DIR}/Orphestra_Bounce_To_Paywall.js"
  run_or_echo curl -fsSL "${ORIGIN}/integrations/soundflow/Orphestra_Fetch_Room_Markers.js" -o "${SF_DIR}/Orphestra_Fetch_Room_Markers.js"
  echo "  [ok] SoundFlow Pro Tools package -> ${SF_DIR}"
  echo "       Import these 2 commands into a SoundFlow deck for 1-button bounce upload & MIDI marker download."
fi

# 4. macOS Finder Right-Click Quick Action
if [ "${DAW}" = "macos-action" ] || [ "${DAW}" = "all" ]; then
  if [ "$(uname -s)" = "Darwin" ]; then
    run_or_echo node "${CLI_DEST}" install-macos-action --studio "${STUDIO}" --price "${PRICE}"
    echo "  [ok] macOS Finder Quick Action installed (Right-click any .wav -> Quick Actions -> Send via Orphestra)"
  else
    echo "  [skip] macOS Finder Quick Action requires macOS (current OS: $(uname -s))."
  fi
fi

echo ""
echo "Next steps:"
echo "  • Watch Bounces folder: node \"${CLI_DEST}\" watch ~/Music/Logic/Bounces --studio \"${STUDIO}\" --price ${PRICE} --pass-fee"
echo "  • Export DAW markers:   curl -fsSL \"${ORIGIN}/api/orphestra/v1/rooms/ROOM_ID/markers?format=midi&bpm=120\" -o markers.mid"
echo "  • Full docs & UI hub:   ${ORIGIN}/integrations"
