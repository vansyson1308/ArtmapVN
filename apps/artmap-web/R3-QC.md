# R3 — Vietnam-inspired cartography and reproducible shared views

Parent R2 e4b62a6b53c37549d8ee73620c1d4d07f78ddbcd. The fork's Rust engine, upstream recipes and CI are unchanged. Two original Ezu recipe DAGs:
- **Sơn mài** (lacquer-inspired): deep vermilion land, jade water, gold road inlay, double-stroke main roads, landuse/building geometry and anchored texture. Four exposed palette/patina controls.
- **Mực tàu** (ink-inspired): warm paper, muted water, dark layered road strokes, building/green geometry and anchored paper texture. Five exposed controls.
- Do not trace clipped earth polygon boundaries in these new styles, which can create false tile outlines. Geographic fills themselves remain unchanged. Swatches are design illustrations, not geographic previews.
- Share/reload now serializes exposed controls (validated against recipe schema), language and overlay labels in a portable URL fragment. Old coordinate/style links remain supported. Unknown keys and malformed colors/numbers are discarded, finite numeric values bounded; long fragments rejected. The selected shared pin is the map center, not a serialized separate POI.

## Verified

- Node 24.24.0 on Debian x86-64, **14/14 unit tests**: both original recipes run through the real WASM engine on licensed MVT fixture data, deterministic distinct images, geometry-vs-empty checks, actual palette changes; full share serialization and invalid data handling. Production Vite build: 26 modules.
- Production Chromium 159 actual Hanoi map from preview provider: **1/1 targeted browser test passed, 14.1 s** (15.7 s total), after final recipe cleanup. Screenshot inspection of Sơn mài and Mực tàu in actual geographies, real color adjustment; a full reload under different local preferences restores English, labels off, gold color and exact same tested tile pixels. Fixture and live evidence are separated.
- Final full offline fixture production-browser rerun **5/5 passed (47.2 s)**, preserving R1/R2 interactions, mobile 320×568, PNG export, source failure/retry and nearby discovery.
- The artistic appearance is based on true geometry, not generated image or street-view data. Preview provider, zoom, routing and world-scale limits from earlier rounds still apply.

## CI investigation

Prior R1 exact dedicated web app workflows passed. Inherited Rust CI 53189800730 has unrelated failures in unchanged native sources: wasip1 and rebuilding committed Go module both duplicate symbol `_initialize` from Rust linker; clippy rejects an unnecessary closure in ezu-paint. The full inherited run finished failure: 8 successful jobs, 3 failed, macOS cancelled. These are actual CI errors, not web application test failures; no gate was removed or marked successful. The fork's native engine/Go package should be separately repaired and verified. Current browser uses the pinned published Ezu WASM, not a newly rebuilt Rust product.
