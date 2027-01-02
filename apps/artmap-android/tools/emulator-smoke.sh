#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root/apps/artmap-android"
adb shell cmd location set-location-enabled true
adb emu geo fix 105.854041 21.028333 | tee gps-injection.txt
grep -F OK gps-injection.txt
(while true; do adb emu geo fix 105.854041 21.028333 >/dev/null 2>&1 || true; sleep 3; done) &
gps_pid=$!
trap 'kill "$gps_pid" 2>/dev/null || true; adb logcat -d > android-logcat.txt || true; adb exec-out screencap -p > device-failure.png || true' EXIT
./gradlew --no-daemon :app:connectedDebugAndroidTest
if [[ "${1:-}" == national ]]; then
  adb install -r app/build/outputs/apk/debug/app-debug.apk
  adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
  adb shell run-as vn.artmap.app mkdir -p cache
  adb shell -T 'run-as vn.artmap.app sh -c "cat > cache/candidate-map.pmtiles"' < "$root/android-national-data/ArtmapVN-Vietnam-Map.pmtiles"
  adb shell -T 'run-as vn.artmap.app sh -c "cat > cache/candidate-routes.tar"' < "$root/android-national-data/ArtmapVN-Vietnam-Routes.tar"
  adb shell run-as vn.artmap.app ls -lh cache/candidate-map.pmtiles cache/candidate-routes.tar
  adb shell am instrument -w -r -e class vn.artmap.app.NationalPackTest vn.artmap.app.test/androidx.test.runner.AndroidJUnitRunner | tee national-instrumentation.txt
  grep -F 'OK (1 test)' national-instrumentation.txt
fi
