#!/usr/bin/env bash
# Builds the downloadable offline basemap tiers into tiles/ (skips tiers that already exist; FORCE=1 rebuilds).
#   basemap-world     z3   whole world   ~2 MB     (smallest)
#   basemap-country   z5   whole world   ~15 MB
#   basemap-state     z7   whole world   ~190 MB
# Other regions: NAME=basemap-<x> MAXZOOM=n BBOX=minlon,minlat,maxlon,maxlat bash scripts/build-basemap.sh
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; ROOT="$(cd "$HERE/.." && pwd)"
WORLD="-180,-85,180,85"; INDIA="67.5,5.5,98.0,37.5"   # for other regions: NAME=basemap-<x> MAXZOOM=n BBOX=... bash scripts/build-basemap.sh
mkdir -p "$ROOT/tiles"
build() {  # name maxzoom bbox
  if [ -s "$ROOT/tiles/$1.pmtiles" ] && [ "${FORCE:-0}" != 1 ]; then echo "== $1 exists, skipping"; return; fi
  echo "== $1 z$2 bbox $3"
  free=$(df -BG --output=avail "$ROOT" | tail -n1 | tr -dc 0-9)
  [ "$free" -ge 6 ] || { echo "only ${free} GB free, stopping"; exit 1; }
  NAME="$1" MAXZOOM="$2" BBOX="$3" bash "$HERE/build-basemap.sh" || echo "!! $1 failed"
}
build basemap-world 3 "$WORLD"
build basemap-country 5 "$WORLD"
build basemap-state 7 "$WORLD"
ls -lh "$ROOT"/tiles/ | tail -n 12
