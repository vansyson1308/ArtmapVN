#!/usr/bin/env bash
# Reproduce pinned nationwide route data on Linux x64. Never hotlink tiles at runtime.
set -euo pipefail
APP=$(cd "$(dirname "$0")/.." && pwd)
OUT=$(realpath -m "${1:?Pass a fresh output directory}")
SEED="${2:-}"
MAP_SEED="${3:-}"
if [ -n "$SEED" ]; then SEED=$(realpath "$SEED"); fi
if [ -n "$MAP_SEED" ]; then MAP_SEED=$(realpath "$MAP_SEED"); fi
mkdir -p "$OUT"
cd "$OUT"
if [ -e vietnam-mainland-20270101.pmtiles ] || [ -e router/data/vietnam-motorcycle.osrm.mldgr ]; then echo "Use a fresh output directory." >&2; exit 1; fi
fetch() {
  if [ ! -f "$2" ]; then
    curl -fL --retry 4 --retry-all-errors --connect-timeout 20 --max-time 600 "$1" -o "$2.part"
    printf '%s  %s\n' "$3" "$2.part" | sha256sum -c -
    mv "$2.part" "$2"
  fi
  printf '%s  %s\n' "$3" "$2" | sha256sum -c -
}
fetch https://github.com/protomaps/go-pmtiles/releases/download/v1.31.2/go-pmtiles_1.31.2_Linux_x86_64.tar.gz pmtiles.tar.gz 3ed7dbf4ec2e6dfe5e25b6f70d1ffc932729f93c86db353bf514dd71010a312f
tar xzf pmtiles.tar.gz
if [ -n "$MAP_SEED" ]; then
  cp "$MAP_SEED" vietnam-mainland-20270101.pmtiles
else
  ./pmtiles extract https://build.protomaps.com/20270101.pmtiles vietnam-mainland-20270101.pmtiles --bbox=102.05,8.25,109.75,23.45 --maxzoom=15
fi
printf '%s\n' '1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a  vietnam-mainland-20270101.pmtiles' | sha256sum -c -
./pmtiles verify vietnam-mainland-20270101.pmtiles
if [ -z "$SEED" ]; then
  fetch https://download.geofabrik.de/asia/vietnam/vietnam-270101.osm.pbf vietnam-270101.osm.pbf bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617
  SEED="$OUT/vietnam-270101.osm.pbf"
fi
printf '%s  %s\n' bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617 "$SEED" | sha256sum -c -
fetch https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-linux-x64-Release.tar.gz osrm.tar.gz 361520ceea47d6973ab59d37b63dc1379f650a00baae158a70254d113b3f2b1f
mkdir osrm; tar xzf osrm.tar.gz -C osrm
fetch https://registry.npmjs.org/@project-osrm/osrm/-/osrm-26.4.0.tgz osrm-profiles.tgz 0a2591de275e734d73c02d291ac179c3338688721713a1e22d6ec7df5b74fa11
tar xzf osrm-profiles.tgz
cp "$APP/tools/motorcycle-artmapvn.lua" package/profiles/
mkdir -p router/data
# Use source PBF without filtering away turn restrictions or disconnected islands.
# Link the pinned input on the same filesystem; copy only if necessary.
ln "$SEED" router/data/vietnam-motorcycle.osm.pbf 2>/dev/null || cp "$SEED" router/data/vietnam-motorcycle.osm.pbf
osrm/binding_napi_v8/osrm-extract --threads 2 -p package/profiles/motorcycle-artmapvn.lua router/data/vietnam-motorcycle.osm.pbf
osrm/binding_napi_v8/osrm-partition --threads 2 router/data/vietnam-motorcycle.osrm
osrm/binding_napi_v8/osrm-customize --threads 2 router/data/vietnam-motorcycle.osrm
cp "$APP/tools/motorcycle-artmapvn.lua" router/
cp "$APP/public/data/LICENSE-ODbL-1.0.txt" router/
cp "$APP/licenses/OSRM-LICENSE.txt" router/
cp "$APP/tools/ROUTER-VIETNAM-NOTICE.md" router/README.md
(cd router; find data -type f -name 'vietnam-motorcycle.osrm.*' -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
echo "Prepared: $OUT/vietnam-mainland-20270101.pmtiles and $OUT/router"
