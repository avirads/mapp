#!/usr/bin/env bash
set -euo pipefail
# Build an offline Protomaps basemap (a PMTiles file mapp can import):
#   tiles/basemap.pmtiles   (an extract of the daily Protomaps build for one bounding box)
#   tiles/basemap.json      ({"maxzoom": N, "build": "...", "bbox": "..."})
#
# Run it wherever the files should be made (re-run whenever you want fresher map data):
#   bash scripts/build-basemap.sh
#
# Env overrides:
#   MAXZOOM=10      deepest zoom stored; each extra level roughly 3-4x the size
#                   (z10 for the India bbox is a few hundred MB). The map
#                   overzooms past it, so labels/roads just stop getting finer.
#   BBOX=...        minlon,minlat,maxlon,maxlat (default: India + margin)
#   OUT_DIR=path    where the files go (default: tiles/ next to scripts/)
#   BUILD=YYYYMMDD  pin a specific Protomaps daily build (default: newest found)
#   PMTILES=path    use an existing pmtiles CLI instead of downloading one

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT_DIR="${OUT_DIR:-$ROOT/tiles}"
MAXZOOM="${MAXZOOM:-10}"
NAME="${NAME:-basemap}"        # output file: tiles/$NAME.pmtiles (+ $NAME.json); tiers use basemap-<tier>
BBOX="${BBOX:-67.5,5.5,98.0,37.5}"
BIN_DIR="$ROOT/.bin"
mkdir -p "$OUT_DIR" "$BIN_DIR"

# --- 1) pmtiles CLI (go-pmtiles, single static binary) -----------------------
PMTILES="${PMTILES:-$(command -v pmtiles || true)}"
if [ -z "$PMTILES" ]; then
  PMTILES="$BIN_DIR/pmtiles"
  if [ ! -x "$PMTILES" ]; then
    case "$(uname -m)" in
      x86_64|amd64) ARCH=x86_64 ;;
      aarch64|arm64) ARCH=arm64 ;;
      *) echo "unsupported arch $(uname -m); install pmtiles and set PMTILES=" >&2; exit 1 ;;
    esac
    # .../releases/latest redirects to .../releases/tag/vX.Y.Z; read the tag from
    # the final URL (no API rate limit, and no early-closing pipe under pipefail)
    LATEST="$(curl -fsSL -o /dev/null -w '%{url_effective}' https://github.com/protomaps/go-pmtiles/releases/latest)"
    TAG="${LATEST##*/}"; TAG="${TAG#v}"
    case "$TAG" in [0-9]*) ;; *) echo "could not find latest go-pmtiles release (got: $LATEST); set PMTILES=/path/to/pmtiles" >&2; exit 1 ;; esac
    URL="https://github.com/protomaps/go-pmtiles/releases/download/v${TAG}/go-pmtiles_${TAG}_Linux_${ARCH}.tar.gz"
    echo "[1/3] downloading pmtiles CLI v$TAG"
    curl -fsSL "$URL" | tar xz -C "$BIN_DIR" pmtiles
    chmod +x "$PMTILES"
  fi
fi
echo "[1/3] pmtiles: $("$PMTILES" version 2>/dev/null | head -n1 || echo "$PMTILES")"

# --- 2) pick a Protomaps daily build -----------------------------------------
# Builds are published as https://build.protomaps.com/YYYYMMDD.pmtiles. Walk back
# from today until one exists (builds are daily but occasionally skipped).
if [ -z "${BUILD:-}" ]; then
  for i in $(seq 0 21); do
    d="$(date -u -d "-$i day" +%Y%m%d)"
    if curl -fsI "https://build.protomaps.com/$d.pmtiles" >/dev/null 2>&1; then BUILD="$d"; break; fi
  done
fi
[ -n "${BUILD:-}" ] || { echo "no Protomaps build found in the last 3 weeks; set BUILD=YYYYMMDD" >&2; exit 1; }
SRC="https://build.protomaps.com/$BUILD.pmtiles"
echo "[2/3] source: $SRC  bbox=$BBOX  maxzoom=$MAXZOOM"

# DRY=1: only report how big the extract would be (no download, nothing written)
if [ "${DRY:-0}" = 1 ]; then
  "$PMTILES" extract "$SRC" /dev/null --bbox="$BBOX" --maxzoom="$MAXZOOM" --dry-run 2>&1 | tail -n 4
  exit 0
fi

# --- 3) extract (only the byte ranges for this bbox are downloaded) -----------
TMP="$OUT_DIR/$NAME.pmtiles.tmp"
nice -n 19 "$PMTILES" extract "$SRC" "$TMP" --bbox="$BBOX" --maxzoom="$MAXZOOM"
mv -f "$TMP" "$OUT_DIR/$NAME.pmtiles"
printf '{"maxzoom": %d, "build": "%s", "bbox": "%s"}\n' "$MAXZOOM" "$BUILD" "$BBOX" > "$OUT_DIR/$NAME.json"
echo "[3/3] wrote $OUT_DIR/$NAME.pmtiles ($(du -h "$OUT_DIR/$NAME.pmtiles" | cut -f1)) + $NAME.json"
