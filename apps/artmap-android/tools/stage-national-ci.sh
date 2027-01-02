#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root"
work="$root/android-source-data"
packs="$root/apps/artmap-android/app/build/generated/artmapAssets/packs"
out="$root/android-national-data"
mkdir -p "$work/graph-vietnam" "$out"
test -s "$work/vietnam-270101.osm.pbf"
python apps/artmap-android/tools/prepare-vietnam-pbf.py "$work/vietnam-270101.osm.pbf" "$work/vietnam-scooter.osm.pbf" | tee "$out/transform.log"
valhalla_build_config --mjolnir-tile-dir "$work/graph-vietnam" --mjolnir-tile-extract "$out/ArtmapVN-Vietnam-Routes.tar" --mjolnir-concurrency 2 > "$work/vietnam-config.json"
python - "$work/vietnam-config.json" <<'PY'
import json,sys
path=sys.argv[1];d=json.load(open(path));d['mjolnir']['data_processing']['use_admin_db']=False
d['mjolnir']['max_cache_size']=128*1024*1024
d['service_limits']['motor_scooter']['max_distance']=2000000
d['service_limits']['auto']['max_distance']=2000000
json.dump(d,open(path,'w'))
PY
valhalla_build_tiles -c "$work/vietnam-config.json" "$work/vietnam-scooter.osm.pbf" > "$out/graph-build.log" 2>&1
valhalla_build_extract -c "$work/vietnam-config.json"
python apps/artmap-android/tools/test-province-routes.py "$work/vietnam-config.json" "$out/province-routes.json"
"$work/pmtiles" extract https://build.protomaps.com/20270101.pmtiles "$out/ArtmapVN-Vietnam-Map.pmtiles" --bbox=102.05,8.25,109.75,23.45 --maxzoom=15
"$work/pmtiles" verify "$out/ArtmapVN-Vietnam-Map.pmtiles"
echo "1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a  $out/ArtmapVN-Vietnam-Map.pmtiles" |sha256sum -c
node apps/artmap-android/tools/test-province-tiles.mjs "$out/ArtmapVN-Vietnam-Map.pmtiles" > "$out/province-tiles.json"
python - "$out" "$packs" <<'PY'
import hashlib,json,sys,pathlib
out,packs=map(pathlib.Path,sys.argv[1:]);route=out/'ArtmapVN-Vietnam-Routes.tar'
with route.open('rb') as f: sha=hashlib.file_digest(f,'sha256').hexdigest()
manifest={'routeSha256':sha,'routeSize':route.stat().st_size,'routeCoverage':'Vietnam mainland and mapped roads in Geofabrik regional extract','mapSha256':'1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a','sourcePbfSha256':'bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617','sourcePbfUrl':'https://download.geofabrik.de/asia/vietnam/vietnam-270101.osm.pbf','sourceTimestamp':'2027-01-01T21:22:00Z','dataLicense':'ODbL-1.0','routeBuilder':'pyvalhalla 3.9.3','costing':'motor_scooter'}
(packs/'manifest.json').write_text(json.dumps(manifest,indent=2))
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
PY
cp "$out/province-routes.json" "$packs/province-routes.json"
cp apps/artmap-web/public/data/LICENSE-ODbL-1.0.txt "$out/"
cp apps/artmap-web/public/data/VIETNAM-ADDRESSES.md "$out/"
cp "$work/vietnam-config.json" "$out/valhalla-build-config.json"
(cd "$out"; sha256sum ArtmapVN-Vietnam-Routes.tar ArtmapVN-Vietnam-Map.pmtiles > SHA256SUMS.txt)
cat "$out/manifest.json"
