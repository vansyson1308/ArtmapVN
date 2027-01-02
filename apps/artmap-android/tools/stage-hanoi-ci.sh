#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root"
work="$root/android-source-data"
mkdir -p "$work"
archive="$work/hanoi.zip"
curl -fLsS --retry 3 https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.1.0/ArtmapVN-Hanoi-Linux-x64-v0.1.0.zip -o "$archive"
echo "218559476769507a138c16fbabca674aca0371c03d1c2ca860d80d91aae60396  $archive" | sha256sum -c
unzip -p "$archive" ArtmapVN/router/data/hanoi-motorcycle.osm.pbf > "$work/hanoi.osm.pbf"
unzip -p "$archive" ArtmapVN/data/hanoi-20270101.pmtiles > "$work/hanoi.pmtiles"
echo "0f742449dd82405460f84987b200870d7400a5c33aceab00e339ddbb72b277af  $work/hanoi.pmtiles"|sha256sum -c
python -m pip install pyvalhalla==3.9.3 osmium==4.2.0
python apps/artmap-android/tools/prepare-vietnam-pbf.py "$work/hanoi.osm.pbf" "$work/hanoi-scooter.osm.pbf"
mkdir -p "$work/graph"
valhalla_build_config --mjolnir-tile-dir "$work/graph" --mjolnir-tile-extract "$work/hanoi-valhalla.tar" --mjolnir-concurrency 2 > "$work/config.json"
python - "$work/config.json" <<'PY'
import json,sys
path=sys.argv[1];d=json.load(open(path));d['mjolnir']['data_processing']['use_admin_db']=False
d['mjolnir']['max_cache_size']=128*1024*1024
json.dump(d,open(path,'w'))
PY
valhalla_build_tiles -c "$work/config.json" "$work/hanoi-scooter.osm.pbf"
valhalla_build_extract -c "$work/config.json"
curl -fLsS --retry 2 https://github.com/protomaps/go-pmtiles/releases/download/v1.31.2/go-pmtiles_1.31.2_Linux_x86_64.tar.gz -o "$work/pmtiles.tar.gz"
echo "3ed7dbf4ec2e6dfe5e25b6f70d1ffc932729f93c86db353bf514dd71010a312f  $work/pmtiles.tar.gz"|sha256sum -c
tar -xzf "$work/pmtiles.tar.gz" -C "$work"
"$work/pmtiles" extract https://build.protomaps.com/20270101.pmtiles "$work/vietnam.pmtiles" --bbox=102.05,8.25,109.75,23.45 --maxzoom=12
"$work/pmtiles" verify "$work/vietnam.pmtiles"
packs="$root/apps/artmap-android/app/build/generated/artmapAssets"
mkdir -p "$packs/packs"
cp -r "$root/apps/artmap-web/dist/." "$packs/"
cp "$work/hanoi.pmtiles" "$packs/packs/hanoi.pmtiles"
cp "$work/vietnam.pmtiles" "$packs/packs/vietnam.pmtiles"
cp "$work/hanoi-valhalla.tar" "$packs/packs/routes.tar"
cp "$work/config.json" "$packs/packs/valhalla.json"
# Reproduce nationally mapped street addresses from pinned regional source.
curl -fLsS --retry 2 https://download.geofabrik.de/asia/vietnam/vietnam-270101.osm.pbf -o "$work/vietnam-270101.osm.pbf"
echo "bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617  $work/vietnam-270101.osm.pbf"|sha256sum -c
python apps/artmap-android/tools/build-vietnam-address-db.py "$work/vietnam-270101.osm.pbf" "$work/addresses.sqlite"
python apps/artmap-android/tools/export-vietnam-addresses.py "$work/addresses.sqlite" "$root/apps/artmap-web/public/data/hanoi-addresses.json.gz" "$packs/data/vietnam-addresses.json.gz"
# Android AAPT strips the .gz suffix when packaging gzip assets. Preserve original
# gzip bytes under a neutral extension and serve the existing web URL explicitly.
for name in hanoi-addresses vietnam-addresses vietnam-gazetteer; do
    test -s "$packs/data/$name.json.gz"
    mv "$packs/data/$name.json.gz" "$packs/data/$name.json.pack"
done
sha256sum "$packs/packs/"* "$packs/data/"*.json.pack
