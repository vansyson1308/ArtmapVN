# R2 — Geographic discovery and Vietnamese map labels (02/01/2027)

Builds on R1 b78f70823b88e224c7c639541fa6ccf4e04cf57c; the upstream Rust engine is unchanged.

- Reuses already-fetched vector tile bytes and the published Ezu WASM feature query API. Named point features from actual `places` and `pois` layers are filtered to tile bounds and zoom, deduplicated and bounded. A feature-query failure does not discard a painted tile.
- Nearby lists actual visible map features and calculates geographic distance from the map center. Search combines the curated destinations, coordinates and nearby visible features. Results do not claim verified operating hours or comprehensive global address search.
- Art styles have optional collision-managed geographic labels, carried into poster export as canvas text. Atlas names use real Vietnamese or English attributes with fallback. No separate search-service requests, database scraping or fabricated map data.

## Test evidence

- Node 24.24.0, Debian Linux: **12/12 Node tests passed**. Four additional tests cover native MVT feature extraction from the upstream fixture, coordinate/zoom filtering and fallback, collision bounds, and genuine WASM Atlas pixels changing with the requested language. Production Vite build: 24 modules.
- Production browser, Chrome for Testing 159: **4/4 offline fixture flows passed (35.9 s)**. The fixture is a renderer/UI test only, never used as city geography in the application.
- **1/1 targeted actual-provider browser flow passed (20.6 s)** at 1080×720, independent of offline fixture: Hanoi watercolor with optional labels, actual named Khu phố cổ result from the visible vector data (not the curated destinations), source card, POI filtering and actual English vs Vietnamese Atlas visuals. Label overlay toggle preserves underlying map pixels. Final real screenshots reviewed: genuine Hanoi geometry and Vietnamese labels. Previously independently fetched Hanoi tile z13/x6504/y3606: 166,778 bytes, 45 named places and 148 named POIs in the probe.
- R1 web app workflow push 53189783134 and PR 53189800655 passed on exact R1 SHA; inherited Rust CI 53189800730 was still queued with several jobs passing when R2 local QC completed. R2 GitHub CI is separate from local QC.

## Limits

Visible tile discovery is intentionally limited to source coverage, current viewport and displayed zoom (z2–15), not a worldwide geocoder. OSM feature names may be old or incomplete. Distances are straight-line from the center, never driving/walking distances. No business status, street view, live traffic, navigation, public service deployment, physical phone testing or production-capacity claims. Preview tile service requires an authorized source for sustained production use.
