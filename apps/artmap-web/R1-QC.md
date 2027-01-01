# R1 — ArtmapVN browser product baseline (02/01/2027)

Base fork commit `70dc9e805e326d8f1cb193bd76351fc19ca1c84b` (upstream ezu). No modification to the Rust engine or upstream style files; the app imports five genuine upstream recipes and the published 0.15.0 WASM module.

## Reproduced and verified

- VM Debian Linux x86-64, Node 24.24.0, Chrome for Testing headless 159.0.8154.112, downloaded from its official distribution and matched measured SHA256 `698e182d4e1144476a76e1453057a7cd8b4a5532270ff8813942df620b02a802`.
- Real source: fetched upstream TileJSON and Hanoi z13/x6504/y3606 MVT, 166,778 bytes, HTTP 200. Native browser external tile requests hit the VM's network limitation (20 errors, `ERR_EMPTY_RESPONSE`). Implemented a bounded fixed-provider local HTTP gateway; Node fetch with supported environment proxy and browser loopback worked. This preserves actual tile bytes and is a functional product local launch path. Not an invented map.
- Node WASM direct tests: 5 genuinely distinct images from actual MVT geometry, determinism and non-flat response, blank control different; one palette change alters output; true 2x pixel count. Eight tests overall pass (also coordinate/wrap/share, gateway input validation, cache/coalescing/concurrency/backoff).
- Production Vite build: 23 modules; Ezu Wasm 5.64 MB (2.12 MB gzip); app JavaScript ~205 KB (62 KB gzip). Assets bundled locally, including brush packs and OFL font.
- Actual live-source production browser (not fixtures): 2/2 targeted flows, 37 seconds total (local preview gateway). 1080×720 Hanoi watercolor→riso→atlas, successful actual color change, city search to Hội An, bookmark, actual PNG export; mobile 320×568 bilingual, coordinate search, zoom and graphite. No browser page errors. Screenshots reviewed: real river network/road topology with distinct styles, actual Hội An poster with visible attribution. Exported 1x poster 810×810; subsequent exact code includes attribution line wrapping.
- Deterministic browser tests with existing upstream fixture, not live-source geography: 3/3 final production tests: five-style engine/UI, palette, search, save, PNG, responsive bilingual and true 2x PNG, error and retry. One initially failing test selected the save button instead of the saved tab; corrected ambiguous test selector, no false claim of product failure. Actual live-source check used real data separately, fixture never shipped.
- No geographic bulk download, no API token, no publishing; actual preview source needs operator-owned authorized provider for production-volume usage.

## Open issues and next iteration

R2 should make the app more than an artistic background: add optional localized labels and useful nearby feature/place discovery from actual MVT geometry, improve Vietnamese label names rather than using the upstream atlas's English-only name field, share the actual artistic recipe customization, and investigate style switching/loading and visual seams. R1 screenshot shows side-by-side different styles genuinely paint the same Hanoi geography; watercolor omits many fine local roads in upstream recipe and user should be able to toggle more information. High-zoom ordnance/routing/traffic/live business data are not implemented and must not be invented. Test user-facing controls and actual browser screenshots on both desktop/mobile before claiming readiness.
