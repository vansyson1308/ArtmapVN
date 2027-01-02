#!/usr/bin/env bash
# Reproduce the pinned public release data on Linux x64. Never hotlink tiles at runtime.
set -euo pipefail
APP=$(cd "$(dirname "$0")/.." && pwd)
OUT=$(realpath -m "${1:?Pass a fresh output directory}")
SEED="${2:-}"
if [ -n "$SEED" ]; then SEED=$(realpath "$SEED"); fi
mkdir -p "$OUT"
cd "$OUT"
if [ -e hanoi-20270101.pmtiles ] || [ -e router/data/hanoi-motorcycle.osrm.mldgr ]; then echo "Use a fresh output directory." >&2; exit 1; fi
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
./pmtiles extract https://build.protomaps.com/20270101.pmtiles hanoi-20270101.pmtiles --bbox=105.55,20.8,106.15,21.3 --maxzoom=15
printf '%s\n' '0f742449dd82405460f84987b200870d7400a5c33aceab00e339ddbb72b277af  hanoi-20270101.pmtiles' | sha256sum -c -
./pmtiles verify hanoi-20270101.pmtiles
if [ -z "$SEED" ]; then
  fetch https://download.geofabrik.de/asia/vietnam/vietnam-261231.osm.pbf vietnam-261231.osm.pbf 384444c62350cbe06de56f58e70aefc5309a145e764534c97068fecb2af8c854
fi
fetch https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-linux-x64-Release.tar.gz osrm.tar.gz 361520ceea47d6973ab59d37b63dc1379f650a00baae158a70254d113b3f2b1f
mkdir osrm; tar xzf osrm.tar.gz -C osrm
fetch https://registry.npmjs.org/@project-osrm/osrm/-/osrm-26.4.0.tgz osrm-profiles.tgz 0a2591de275e734d73c02d291ac179c3338688721713a1e22d6ec7df5b74fa11
tar xzf osrm-profiles.tgz
cp "$APP/tools/motorcycle-artmapvn.lua" package/profiles/
mkdir -p router/data
if [ -n "$SEED" ]; then
  echo "Using the byte-pinned, previously reproduced Hanoi extract (original Geofabrik source provenance retained)."
  cp "$SEED" router/data/hanoi-motorcycle.osm.pbf
else
  python3 -m venv py
  py/bin/pip install osmium==4.2.0
  py/bin/python "$APP/tools/extract-hanoi-roads.py" vietnam-261231.osm.pbf router/data/hanoi-motorcycle.osm.pbf
fi
printf '%s\n' '60adf0ea4d7117d555f575382eae0f825a381d00daade7b20e91470940b91fd2  router/data/hanoi-motorcycle.osm.pbf' | sha256sum -c -
osrm/binding_napi_v8/osrm-extract --threads 2 -p package/profiles/motorcycle-artmapvn.lua router/data/hanoi-motorcycle.osm.pbf
osrm/binding_napi_v8/osrm-partition --threads 2 router/data/hanoi-motorcycle.osrm
osrm/binding_napi_v8/osrm-customize --threads 2 router/data/hanoi-motorcycle.osrm
cp "$APP/tools/motorcycle-artmapvn.lua" router/
cp "$APP/public/data/LICENSE-ODbL-1.0.txt" router/
cp "$APP/licenses/OSRM-LICENSE.txt" router/
cp "$APP/tools/ROUTER-RELEASE-NOTICE.md" router/README.md
(cd router; find data -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
echo "Prepared: $OUT/hanoi-20270101.pmtiles and $OUT/router"
