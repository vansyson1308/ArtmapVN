# ArtmapVN · Thế giới qua nét vẽ

ArtmapVN is a Vietnamese-first, bilingual artistic map explorer and print studio built in the owner's ezu fork. It paints real geographical geometry, not AI-generated map pictures. The application uses the published **@reearth/ezu 0.15.0** WASM build and the fork's original artistic style recipes, with a dedicated CPU Worker. The Rust engine and its existing API are retained. The pinned WASM package is upstream 0.15.0; the browser app does not require the native Rust/Go build. The native engine has a separate CI matrix; web success alone does not establish native success.

## Download and start (Hanoi Offline Edition)

Use the platform-specific release ZIP, not the GitHub source-code ZIP. Extract the complete archive and open the included `START-HERE.txt`. Windows x64: double-click `START-ARTMAPVN.cmd`; Linux x86_64: run `sh START-ARTMAPVN.sh`. The first launch downloads pinned and checksum-verified official Node/OSRM runtimes; subsequent launches use the cache. Maps and central Hanoi motorcycle routes work locally, with no account, npm install, or public tile service. See [RELEASE-START.md](RELEASE-START.md) for system requirements and troubleshooting.

The data pack covers Hanoi, not the full world. The separate GPS tracking beta has not been tested on the road or on a physical phone. The included turn-by-turn maneuver preview is manual, not live turn-by-turn guidance. No automatic rerouting, live traffic, or mobile APK.

The sections below document development and optional advanced modes; they are not the integrated download's launch instructions.

## Build the source / developer mode

Requires Node.js 24.5+ (tested 24.24.0); no API token or account required for a low-volume preview.

```sh
cd apps/artmap-web
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:4173**. The local server binds loopback only. On Windows, after building, double-click `start-artmap.cmd`; on Linux/macOS, run `sh start-artmap.sh`. A packaged preview containing `dist`, `server.mjs`, `routing.mjs` and launch scripts needs only Node.js 24.5+, not npm dependencies. To develop with live reload use `npm run dev`.

## What works in the release candidate

- Real map geometry using XYZ Web Mercator tiles plus Leaflet pan/zoom (z2–15), within the installed archive or an authorized configured provider.
- Vietnam-first destinations with accent-insensitive curated search, a locally served 26,594-record OSM Vietnam named-node index dated 2026-12-31, coordinate search and actual visible tile features, click-to-select, optional browser location permission and locally saved places. The Nearby tab lists places and points of interest indexed directly from the currently visible MVT geometry, with distance from the map center (not the user). The Vietnam index is loaded only on search; no public geocoder. It may include border-buffer nodes and is not a comprehensive address/POI directory or verified business listing. See public/data/README.md for data provenance.
- Seven styles: five ezu originals (watercolor, graphite, risograph, stained glass and atlas), plus two ArtmapVN original recipes inspired by Vietnamese lacquer and ink on paper. Both new recipes use real Ezu geometry, multi-pass strokes and world-anchored textures; they are artistic interpretations, not physical lacquer/ink simulations. Palette/brush params change the actual renderer, not just a CSS filter. Atlas uses actual Vietnamese/English MVT names with language fallback. Other artistic styles offer an optional collision-managed place-label overlay (Aa).
- One URL fragment carries lat/lng/zoom/style, exposed palette/texture overrides, language and the optional overlay label flag. A receiving browser reconstructs the same tile rendering, independent of its previous language/label preferences. Viewport size and local provider data can vary; selected pin becomes the shared map center. Old links still work. Unknown parameter names, malformed colors and invalid numbers never reach the renderer. Saved places remain local.
- Journey studio: add selected curated/actual MVT places or coordinates, reorder or remove up to 16 numbered stops, fit the journey, and calculate great-circle distances. Dashed connections are **not** walking/driving routes. Optionally configure a private OSRM car-route backend: explicit user-requested route estimates, no public router/API default, no live traffic; see [ROUTING.md](ROUTING.md). Journeys persist locally; share-view links exclude them. Explicitly include or exclude journeys on artwork exports, with non-navigation legend.
- Export a real map mosaic as a styled PNG, including coordinates and attribution. 1× and true 2× renderer density. Print studio includes exact finished-artwork aspect presets (1:1, 4:5, 3:2), original viewport, title/subtitle, cream/charcoal/white frame, live layout preview and pixel-size estimate. Presets center-crop only the current geographic view. Preview composites ready 1× tiles; export paints the actual geographic mosaic at selected density, not a DOM screenshot, and stops rather than silently export a failed tile.
- Responsive desktop and narrow mobile UI, Vietnamese/English switch, clear loading/error states and retry, browser keyboard focus and reduced-motion support.

## Architecture, data and privacy

```
Leaflet view → bounded Painter queue → ezu WASM in a Worker
                                       ↓ actual MVT bytes
                              local HTTP tile gateway
                                       ↓
                Re:Earth Papers preview source / Protomaps / OSM
```

Only when a developer explicitly sets ARTMAP_PREVIEW_TILES=1, the preview uses the same public tile service as upstream example styles, `https://papers.reearth.land/protomaps/{z}/{x}/{y}.mvt` (CORS publicly available, z0–15). This is a preview dependency, not an SLA or permission for bulk use. The gateway bounds concurrency to four, coalesces in-flight requests, caches 64 MiB / 220 tiles for one hour, returns 429 instead of retrying a throttled source, and accepts only validated z/x/y rather than arbitrary URLs. Source data may change. When the provider fails, ArtmapVN says so. It never draws fake geography.

For production or sustained use configure your own licensed, Protomaps-compatible MVT source:

- `ARTMAP_TILE_TEMPLATE=https://your-authorized-provider/{z}/{x}/{y}.mvt` at runtime for the gateway. It is a server-operator setting, not a public proxy.
- `VITE_ARTMAP_ATTRIBUTION` and `VITE_ARTMAP_SOURCE_LINK` during build to match your provider's required credit.
- Static-only hosting: set `VITE_ARTMAP_TILE_TEMPLATE` at build time to a permitted CORS-enabled compatible vector source. Default build expects the local server's /api/tiles endpoint. No public deployment is performed by this project.

Data: [Re:Earth Papers attribution](https://papers.reearth.land/attribution), [Protomaps](https://protomaps.com), [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Attribution is visible on the map and printed in exports. Map tiles in the integrated release are read from the local PMTiles archive; configured online providers are optional developer/operator modes. The small dated place-search index is bundled locally. Curated search destinations are approximate starting coordinates. Nearby and visible search use actual named point features at the current zoom from the tile bytes already fetched for rendering; coverage depends on the map source. Names and business status have not been independently verified. There is no live traffic, field-verified turn-by-turn GPS navigation or verified business opening-hours service. The integrated download enables the included estimated motorcycle routing by default; the standalone developer server enables routing only when configured. The supplied Hanoi add-on is central Hanoi, not nationwide. Mapping tiles reveal requested tile coordinates to the provider; rendering happens on-device. No analytics, logins, uploads, or location collection. Saved locations and language are local preferences; sharing a link is the user's action.

- Engine and styles: upstream [ezu](https://github.com/reearth/ezu), MIT OR Apache-2.0.
- Leaflet: BSD-2-Clause (package license).
- MyPaint brushes: David Revoy, CC0; upstream credits at `crates/ezu/examples/styles/brushes/CREDITS.md`.
- Open Sans Regular from [Google Fonts Open Sans repository](https://github.com/googlefonts/opensans/blob/main/fonts/ttf/OpenSans-Regular.ttf), SIL OFL 1.1; accompanying license `public/assets/OpenSans-OFL.txt`, SHA256 `c53aceea2dcf5b4098099c0c4d0a061d17e178a049317b42a422b1a9f7f8eb59`.

## Tests

```sh
npm test               # real Node WASM paint × five styles; geo/search/share and gateway
npm run build
npx playwright install chromium
npm run test:e2e       # production app, offline MVT test fixture
```

E2E default intercepts tile requests with the upstream test fixture: it verifies real WASM renderer and UI behavior, not the geography of the selected city. It is **only for tests**, never in the app. Set `ARTMAP_LIVE=1` for actual preview provider tests (low-volume manual verification). The live and offline checks are separately reported. To run against a local Chromium binary, set `ARTMAP_CHROME` to its executable.

## Product roadmap

The release candidate includes locally served search, seven renderer styles, print studio, and optional private road routing. Future work: additional authorized tile-source options, performance and broader validated routing coverage. The artistic rendering is real, but the current app is not a replacement for globally maintained Google Maps data, route planning or street-view functionality.

### R10 — address-first directions
Vietnamese local lookup now includes 26,941 Hanoi addresses and public institutions; select a destination, enter an origin, choose a configured vehicle mode, and calculate a real route. A separate optional motorcycle graph provides ordered OSRM maneuvers in a manual preview. See ROUTING.md, START-HERE.txt, and R10-QC.md. No GPS tracking, automatic rerouting, live traffic, or on-road verification.

### R11 — mobile directions as a dedicated experience
On a phone-width screen, successful route calculation opens a map-first view with a large clear path, large maneuver arrow and road name, leg distance, next maneuver, and compact summary/control sheet. Manual preview remains available without geolocation; a separate explicitly enabled GPS tracking beta estimates progress against the already computed road geometry, rejects uncertain/stale/off-route fixes, and never automatically reroutes. No physical GPS/device/road validation yet.

### R12 — local maps, independent of preview tile hosting
The production launcher automatically opens installed PMTiles archives in `data/`, with no public tile API request or fallback. Installation guidance and provenance: [OFFLINE-DATA.md](OFFLINE-DATA.md). The small Hanoi map and optional broader high-detail Vietnam mainland-region map are intentionally separate distribution assets (large datasets not committed to source). The default empty installation shows a clear missing-map notice. Development-only preview requires an explicit `ARTMAP_PREVIEW_TILES=1`.

### R13 — integrated download
The full Hanoi candidate combines compiled app, regional maps and a verified motorcycle data pack into a single archive. Start with START-ARTMAPVN.cmd (Windows x64) or sh START-ARTMAPVN.sh (Linux x64), see [RELEASE-START.md](RELEASE-START.md). First run fetches and verifies pinned official runtimes, subsequent use is local. The launch supervisor owns only its two child processes and performs startup self-checks. The release-candidate workflow builds pinned real data, verifies the package and exercises Linux/Windows smoke and real browser UI before public distribution.
