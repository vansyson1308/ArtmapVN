# ArtmapVN

**Bản đồ nghệ thuật tương tác · Artistic map studio**

ArtmapVN adds a Vietnamese-first web product on top of the ezu rendering engine. Explore real geography, switch between watercolor, graphite, risograph, stained glass, Vietnam-inspired lacquer and ink wash, and a labeled atlas; customize palette parameters, search 26,594 named OSM points in a Vietnam snapshot, discover real visible places and points of interest, toggle Vietnamese/English names, save places locally, share validated artistic settings and export a map artwork as PNG.

**Download:** [ArtmapVN 0.2.0 — Windows, Linux and Android beta](https://github.com/vansyson1308/ArtmapVN/releases/tag/artmapvn-v0.2.0).

**Run from source:** Node.js 24.5+, then:

```sh
cd apps/artmap-web
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173. See [ArtmapVN application guide](apps/artmap-web/README.md) for architecture, data attribution, usage, tests and limitations. The preview uses a limited, configurable upstream tile source; it is not a live traffic/business directory service; optional private OSRM estimates require a configured graph.

## Vietnam Offline Edition (0.2.0)

A standalone artistic map and offline motorcycle-route experience for mainland Vietnam and nearby map-buffer areas. Data snapshot: 2027-01-01. Seven artwork styles, search, saved places, PNG poster export, road-route comparison and manual maneuver preview; optional foreground GPS tracking is a beta. No live traffic, Street View, automatic rerouting, voice instructions or field-certified navigation.

**Released:** [ArtmapVN 0.2.0](https://github.com/vansyson1308/ArtmapVN/releases/tag/artmapvn-v0.2.0) is public for Windows/Linux x64 and Android beta. The existing 0.1.0 Hanoi release remains available. Installation and representative 34-province routing checks passed on [desktop](https://github.com/vansyson1308/ArtmapVN/actions/runs/53334416203) and [Android 15 emulator](https://github.com/vansyson1308/ArtmapVN/actions/runs/53335185889); physical phones and road use are not yet validated.

[Windows ZIP](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/ArtmapVN-Vietnam-Windows-x64-v0.2.0.zip) · [Linux ZIP](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/ArtmapVN-Vietnam-Linux-x64-v0.2.0.zip) · [Android APK](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/ArtmapVN-Android-v0.2.0-beta.apk) · [Shared map](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/vietnam-mainland-20270101.pmtiles) · [Android routes](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/ArtmapVN-Vietnam-Routes.tar) · [Vietnamese installation guide](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/RELEASE-GUIDE-VI.md) · [Checksums](https://github.com/vansyson1308/ArtmapVN/releases/download/artmapvn-v0.2.0/SHA256SUMS.txt)

### Windows / Linux (x64)

- Download `ArtmapVN-Vietnam-Windows-x64-v0.2.0.zip` or `ArtmapVN-Vietnam-Linux-x64-v0.2.0.zip` (approximately 1.76 GB) and the shared **`vietnam-mainland-20270101.pmtiles`** (932,020,744 bytes / 889 MiB). Extract the ZIP into a new writable folder, then place the downloaded PMTiles file into the resulting `ArtmapVN/data/` folder.
- Windows 10/11: double-click `START-ARTMAPVN.cmd`. Linux: run `sh START-ARTMAPVN.sh` inside the extracted folder. First run downloads checksum-pinned official Node.js and OSRM runtimes; thereafter the map, search and route calculations use local data. See [the full desktop installer guide](apps/artmap-web/tools/NATIONAL-RELEASE-START.md) for system prerequisites, disk space and Windows path caveats.
- For a sample, open Đại học Giao thông vận tải, choose Chỉ đường, set 40 Hai Bà Trưng as the origin, motorcycle mode, and calculate. Leave the launcher open while using the app.

### Android (beta, Android 7+; arm64-v8a / x86_64)

Test-signed APK for manual installation, not a Play Store production release. Download `ArtmapVN-Android-v0.2.0-beta.apk` **and both official data files** `vietnam-mainland-20270101.pmtiles` and `ArtmapVN-Vietnam-Routes.tar`. Install the APK, open **Dữ liệu** inside ArtmapVN, select **Cài bản đồ Việt Nam chi tiết (PMTiles)** and pick the PMTiles file, then select **Cài định tuyến toàn quốc (TAR)** and pick the TAR. The app verifies and imports each pack, reloads after success, and shows the active data scope. Without both imports, only the bundled Hanoi / Vietnam overview scope is available. See [Android guide](apps/artmap-android/README.md) for complete installation steps and constraints.

### Data and safety

The mainland map uses zoom 0–15 tiles across a fixed bounding rectangle, not official administrative or territorial boundaries. Desktop OSRM and Android Valhalla use separate native motorcycle routing graphs produced from the same OSM Vietnam extract, not identical routing models. Named-place search plus 76,997 explicitly tagged OSM-address records and documented Hanoi aliases is not a verified address directory. Disconnected roads, islands and incomplete/outdated OSM tags may prevent or change a route. GPS beta estimates position relative to a manually calculated route; no automatic rerouting. Use while stationary, obey traffic signs. The separately downloadable source `vietnam-270101.osm.pbf` is for reproduction/licensing, not app installation. OSM attribution and data licensing are preserved. See [data notes](apps/artmap-web/tools/NATIONAL-OFFLINE-DATA.md).

---

# ezu (upstream engine)

[![Crates.io](https://img.shields.io/crates/v/ezu.svg)](https://crates.io/crates/ezu)
[![docs.rs](https://img.shields.io/docsrs/ezu)](https://docs.rs/ezu)
[![CI](https://github.com/reearth/ezu/actions/workflows/ci.yml/badge.svg)](https://github.com/reearth/ezu/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)
[![Docs](https://img.shields.io/badge/docs-reearth.github.io%2Fezu-blue)](https://reearth.github.io/ezu/)

**Painterly cartography** — render vector tiles as paintings — on a
**pure-Rust, GPU-free CPU renderer** with **first-class MapLibre
compatibility**.

![ezu pencil-sketch render of central Japan — © OpenStreetMap contributors, © Protomaps](docs/src/assets/hero.webp)

`ezu` (絵図) is a Rust map rendering engine that turns vector tiles (MVT /
PMTiles) into raster tiles on the CPU — no GPU, no headless browser. It
does this two ways, and does both at once:

- **Painterly** — a style is a typed node graph, not an ordered layer list.
  It drives the [`hokusai`](https://github.com/reearth/hokusai) brush engine
  and ~80 image-processing ops to render watercolour, ink wash, ukiyo-e and
  beyond, with the geographic data intact underneath. Dab placement and
  label collision are deterministic in world space, so tile borders don't
  show.
- **MapLibre-compatible** — `ezu translate` lowers a MapLibre GL style into
  an ezu recipe, and any node field that varies per feature takes a raw
  MapLibre expression, evaluated by
  [`maplibre-expr`](https://github.com/reearth/maplibre-expr-rs) at 100 %
  conformance against MapLibre's official spec fixtures. A 68-layer
  Protomaps theme renders end to end, labels and icons included, at
  [SSIM 0.80–0.87](https://reearth.github.io/ezu/maplibre/compatibility/)
  against maplibre-gl-js.

## Documentation

**<https://reearth.github.io/ezu/>**

| | |
|---|---|
| [Render your first tile](https://reearth.github.io/ezu/guides/first-tile/) | from a flat colour to a watercolour wash, one node at a time |
| [Guides](https://reearth.github.io/ezu/guides/what-is-ezu/) | the CLI, the live editor, the Rust library, the browser, serving tiles |
| [Concepts](https://reearth.github.io/ezu/concepts/node-graph/) | the node graph, ports and types, determinism, padding, caching |
| [Style reference](https://reearth.github.io/ezu/style/overview/) | the spec, and a catalog of all 82 ops with a render of each |
| [MapLibre compatibility](https://reearth.github.io/ezu/maplibre/compatibility/) | layer mapping, measured fidelity, and the known gaps |
| [Gallery](https://reearth.github.io/ezu/gallery/) | what the example styles look like, with the recipes |

Rust API documentation is on [docs.rs](https://docs.rs/ezu).

## Quick start

```sh
brew install reearth/tap/ezu
```

On Windows, or anywhere without Homebrew, take a prebuilt `ezu` binary
from the [latest release](https://github.com/reearth/ezu/releases/latest).
Either way you need no Rust toolchain; with one, `cargo install ezu-cli`
builds it from source.

Then render a tile. This style keeps all of its data remote, so it needs
nothing but the CLI:

```sh
ezu tile \
  --style https://raw.githubusercontent.com/reearth/ezu/main/crates/ezu/examples/styles/hillshade.json \
  --tile 11/1813/807 --out fuji.png
```

The painterly example styles name their brushes by relative `file:` path,
so render those from a checkout:

```sh
git clone https://github.com/reearth/ezu && cd ezu
ezu tile --style crates/ezu/examples/styles/watercolor.json \
  --tile 13/7276/3225 --out tile.png
```

`ezu serve` starts the live editor — edit the style and watch the map
redraw, schema-validated as you type, with generated controls for the
style's `params`:

```sh
ezu serve crates/ezu/examples/styles/pencil-sketch.json
# → http://127.0.0.1:8080
```

`ezu bbox` stitches a lon/lat box into one image, `ezu frame` renders a page
at a print scale and paper size, `ezu tiles` bulk-renders
an XYZ pyramid, `ezu translate` converts a MapLibre style, `ezu check`
validates one, and `ezu schema` prints the style JSON Schema. Full
reference: [CLI](https://reearth.github.io/ezu/reference/cli/).

## Workspace

| Crate | crates.io | Description |
|---|---|---|
| [`ezu`](https://github.com/reearth/ezu/tree/main/crates/ezu) | [![](https://img.shields.io/crates/v/ezu.svg)](https://crates.io/crates/ezu) | Umbrella crate, re-exports + feature flags, and `ezu::renderer` — bind tiles, render one or a print frame, as the JS and Go packages do |
| [`ezu-core`](https://github.com/reearth/ezu/tree/main/crates/ezu-core) | [![](https://img.shields.io/crates/v/ezu-core.svg)](https://crates.io/crates/ezu-core) | Tile / world coordinates, deterministic seeding |
| [`ezu-features`](https://github.com/reearth/ezu/tree/main/crates/ezu-features) | [![](https://img.shields.io/crates/v/ezu-features.svg)](https://crates.io/crates/ezu-features) | GIS feature parsing (MVT via `geozero`, GeoJSON) — no remote fetch |
| [`ezu-style`](https://github.com/reearth/ezu/tree/main/crates/ezu-style) | [![](https://img.shields.io/crates/v/ezu-style.svg)](https://crates.io/crates/ezu-style) | Style spec parser (`serde`) — pure data, no rendering |
| [`ezu-graph`](https://github.com/reearth/ezu/tree/main/crates/ezu-graph) | [![](https://img.shields.io/crates/v/ezu-graph.svg)](https://crates.io/crates/ezu-graph) | Typed node-DAG evaluator (cache, pad propagation, Rayon) |
| [`ezu-paint`](https://github.com/reearth/ezu/tree/main/crates/ezu-paint) | [![](https://img.shields.io/crates/v/ezu-paint.svg)](https://crates.io/crates/ezu-paint) | Painting primitives, the built-in ops, host glue |
| [`ezu-translate`](https://github.com/reearth/ezu/tree/main/crates/ezu-translate) | [![](https://img.shields.io/crates/v/ezu-translate.svg)](https://crates.io/crates/ezu-translate) | Lower other engines' styles into ezu recipes — MapLibre GL is the first frontend |
| [`ezu-cli`](https://github.com/reearth/ezu/tree/main/crates/ezu-cli) | [![](https://img.shields.io/crates/v/ezu-cli.svg)](https://crates.io/crates/ezu-cli) | The `ezu` binary — rendering, `translate`, `check`, `graph`, `legend`, `schema`, `serve` |
| [`ezu-wasm`](https://github.com/reearth/ezu/tree/main/crates/ezu-wasm) | [npm](https://www.npmjs.com/package/@reearth/ezu) | WebAssembly bindings — scalar / SIMD / threads builds for in-browser rendering |

The expression engine lives in its own repository,
[`reearth/maplibre-expr-rs`](https://github.com/reearth/maplibre-expr-rs).
`ezu-compare` (internal, unpublished) converts a MapLibre style, renders it
with ezu, and pixel-compares against a maplibre-gl-js reference.

## Performance

On an Apple M1, a converted Protomaps basemap at 512 px evaluates in
**~13–30 ms per tile** single-threaded across z12–z15, and a full 68-layer
theme with labels in **~42–105 ms**. End to end, a 251-tile z13–z14 pyramid
renders in **~9 s** across 8 cores — ~37 ms/tile including HTTP fetch, MVT
decode and PNG encode.

A style's *first* render is far slower than that, because lazily fetched
glyphs and neighbour tiles land inside evaluation. Methodology, the per-op
breakdown, and what to tune are in
[performance](https://reearth.github.io/ezu/performance/benchmarks/).

## In the browser

```sh
npm install @reearth/ezu
```

The renderer compiles to WebAssembly, in scalar, SIMD and Web-Worker
threads builds. The JS side owns all I/O and hands decoded bytes to a
stateful `Renderer`, which returns PNG, lossless WebP, or raw RGBA to blit
onto a canvas. See
[use in the browser](https://reearth.github.io/ezu/guides/browser-wasm/).

## Contributing

Repository layout, how the tests are structured, and how the docs site's
generated pages and images are produced:
[contributing](https://reearth.github.io/ezu/reference/contributing/).
Bugs and design questions are both welcome as
[issues](https://github.com/reearth/ezu/issues).

## License

Licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or
[MIT license](LICENSE-MIT) at your option.

**ArtmapVN R10:** address-first Hanoi search, optional separate motorcycle router, and manual route maneuver preview. See [run instructions](apps/artmap-web/START-HERE.txt) and [routing limits](apps/artmap-web/ROUTING.md). This is a local preview, not live GPS navigation.

**ArtmapVN R11:** focused phone directions workspace with a large map, maneuver arrow, leg distance and compact controls. Optional secure-context GPS route-tracking beta has conservative uncertainty handling and no automatic rerouting; not physically road tested. [R11 QC](apps/artmap-web/R11-QC.md).

**ArtmapVN R12:** local PMTiles basemap support, no automatic public tile-provider fallback. Download/install maps for the chosen geographic scope; details and licensing: [offline data](apps/artmap-web/OFFLINE-DATA.md).

**ArtmapVN R13 release candidate:** one-click local Hanoi edition with offline map and motorcycle router data; [portable launcher](apps/artmap-web/RELEASE-START.md). First-run official runtime downloads, no hosted tile API or account needed. Public release only after actual candidate QA.
