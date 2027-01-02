# R12 — Independent local basemap distribution, 2027-01-02

## Outcome
- Replaced the default public preview tile backend with installed local PMTiles. No implicit online tile fallback, no account/API key. Explicit developer preview or operator-configured authorized template still supported. Missing archive/outside coverage returns explicit missing tiles. New offline attribution includes Protomaps, OpenStreetMap and Natural Earth. Data scope and original license documented in OFFLINE-DATA.md.
- Actual official Protomaps v4.15.2 regional archives from snapshot 2027-01-01T04:00Z: Hanoi 31 MiB, geographic Vietnam mainland region 889 MiB (including adjacent areas; not a territorial claim), zoom 0–15. Both extracted through documented official CLI, verified structurally, hashed. Actual local HTTP MVT bytes returned for Hanoi, Hội An and HCMC. No tile service required; routes use separate already-calculated Hanoi OSRM graph.
- Bounded immutable local file reads/decompression, no remote fallback, only valid MVT compatible archive, no path leaks in capabilities. The PMTiles decoder and bundled fflate notices are included. Test fixture wraps upstream licensed MVT losslessly.

## Tests
- Node tests: 34/34 passed (exact local MVT equality, 404 outside coverage, HTTP bounds/capabilities, invalid archive, plus prior engine/print/route/GPS tests).
- Production Vite + bundled offline Node runtime built successfully; full Chromium fixture suite 12 passed, 1 archive-specific test intentionally skipped.
- Separate actual local archive + actual self-hosted Hanoi motorcycle browser suite: 2/2 passed, 23 seconds total. Real map styles + Hội An PNG export, exact 6079.9m/557.2s/273 points/11 maneuvers, focused mobile overview and guidance controls, simulated GPS override only.
- Additional browser test with actual installed maps explicitly blocks all non-loopback HTTP requests: Hanoi and Hội An painted, proper attribution, 0 external browser requests, 1/1 passed (6.9 s).
- No GPS road-test, physical phone or Windows verification claimed. Public release still needs simplified install, clean artifact, exact CI and distribution review. Future region packs can use the documented format.
