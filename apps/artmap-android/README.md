# ArtmapVN Android 0.2 candidate

**Android beta / bản thử nghiệm.** The APK is built for Android 7+ (minSdk 24) and contains arm64-v8a and x86_64 native libraries. It uses Android debug/test signing, not production signing or a Play Store distribution. Do not treat a candidate APK as generally released until the exact native QA gates pass and its files appear on the [official repository releases page](https://github.com/vansyson1308/ArtmapVN/releases).

## Cài đặt trên điện thoại (Install on a phone)

1. Download `ArtmapVN-Android-v0.2.0-beta.apk` plus both official data files from the same verified release: **`vietnam-mainland-20270101.pmtiles`** (932,020,744 bytes / 889 MiB) and **`ArtmapVN-Vietnam-Routes.tar`** (approximately 1.1 GiB; see final release checksums). Keep several GB of free storage for the downloaded files and their private copies during import. Do not unzip the TAR or rename its contents.
2. Open the APK from Downloads. Android may ask you to permit installation from the current source (browser or file manager); grant that permission only for the official release APK, and disable it after installation if no longer needed. If a previous build is signed with a different key, Android may refuse the update; do not bypass signature checking or uninstall until you have accounted for the loss of local app data.
3. Open ArtmapVN. Tap **Dữ liệu** → **Cài bản đồ Việt Nam chi tiết (PMTiles)**. In Android's file picker select the downloaded PMTiles file. Wait for the integrity check, import, success message and app reload.
4. Open **Dữ liệu** again. Tap **Cài định tuyến toàn quốc (TAR)** and select the downloaded TAR file. Again wait for completion. The status should read **Bản đồ Việt Nam chi tiết · Định tuyến toàn quốc**. Until each import succeeds, its active scope remains the bundled fallback.
5. Try the search and manual route preview while stationary. For example, search Đại học Giao thông vận tải, open Chỉ đường, set 40 Hai Bà Trưng as the origin, select motorcycle and calculate. Foreground location permissions are separate; search, map and manual routing do not require granting them.

The imported files are copied into app-private storage and checked against the pinned SHA-256 and size gate. A failed or mismatched import is not a verified data installation. Once both packs are fully imported, the app reads its private verified copies; the original downloaded map/TAR files may be retained for recovery or deleted from Downloads to recover space. Uninstalling the app removes its app-private data.

## Local architecture and scope

WebView serves bundled resources only on the reserved appassets.androidplatform.net origin; no INTERNET permission is requested. Ezu WASM renders actual local PMTiles, the same artistic styles and Vietnamese UI as desktop. The native Valhalla Mobile 0.6.6 actor calculates routes using imported local Valhalla tiles. Foreground Android location is separately permission-gated; no hosted tile, routing or live-traffic API.

- The bundled fallback is high-detail central Hanoi plus a mainland and neighboring-area overview z0–12, and a central-Hanoi route graph. Import the full PMTiles for mainland rectangle z0–15 (102.05–109.75 E and 8.25–23.45 N). This is not an official territorial or boundary definition, and does not prove offshore island coverage.
- The imported Vietnam graph is built from the pinned 2027-01-01 Geofabrik OSM extract; Valhalla graph builder 3.9.3 (native actor compatibility must be proved by actual emulator tests on the exact release). Conservative scooter costing, top speed 45 km/h; mandatory motorways/motorroads and explicit motorcycle-restricted ways annotated as moped=no. Not legal or physical road certification.
- Nationwide named-place search and the 76,997 explicitly tagged OSM address/alias entries are snapshot-based and incomplete. Province references are representative search coordinates, not verified boundaries or every commune/house number.
- Routing coverage varies with mapped and connected roads, access tags, direction restrictions and source accuracy. GPS tracking is experimental; manual step preview remains available, but there is no automatic rerouting, live traffic, Street View or voice guidance. Obey road signs; do not operate the app while riding.
- Android emulator QA is not a test on a physical Oppo or other phone. ARM64 ABI inclusion is not physical hardware validation.

OSM data remains ODbL; the source `vietnam-270101.osm.pbf` is offered for reproduction and licensing, not required for APK installation. © OpenStreetMap contributors, Protomaps and Natural Earth. Valhalla and wrapper MIT. See [Valhalla Mobile](https://github.com/Rallista/valhalla-mobile), [Protomaps data](https://docs.protomaps.com/basemaps/downloads), [OSM licensing](https://www.openstreetmap.org/copyright).
