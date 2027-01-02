# ArtmapVN Vietnam Offline Edition — map and search data

The required local archive is `vietnam-mainland-20270101.pmtiles` (932,020,744 bytes / about 889 MiB), shared between Windows and Linux. SHA-256 `1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a`. Place it in the extracted `ArtmapVN/data` directory. The launcher verifies the exact hash before opening the app. No public map tile server is used at runtime.

Public Protomaps Basemap v4.15.2 (OpenStreetMap replication at 2027-01-01T04:00:00Z), extracted from https://build.protomaps.com/20270101.pmtiles with official go-pmtiles v1.31.2 from https://github.com/protomaps/go-pmtiles/releases/tag/v1.31.2:
```sh
pmtiles extract https://build.protomaps.com/20270101.pmtiles vietnam-mainland-20270101.pmtiles --bbox=102.05,8.25,109.75,23.45 --maxzoom=15
pmtiles verify vietnam-mainland-20270101.pmtiles
```
861,434 entries, z0–15. The bounding box is a geographic extent; it includes neighboring-area buffer and not all offshore areas, and is not a territorial definition. It does not assert all current administrative boundaries or labels are correct. OpenStreetMap geographic data retains ODbL 1.0; Natural Earth public-domain data also contributes to basemap. Attribution: © OpenStreetMap contributors https://www.openstreetmap.org/copyright, Protomaps and Natural Earth. See https://docs.protomaps.com/basemaps/downloads and https://docs.protomaps.com/pmtiles/cli. Do not hotlink example services at runtime.

Named place search uses the 2026-12-31 OSM gazetteer (26,594 named nodes) plus visible-map POIs. The additional 2027-01-01 index includes 76,997 explicitly mapped addresses/universities/aliases, generated from the same pinned Geofabrik PBF, with decoded JSON SHA-256 `78a4358c257b4fc050bc27910ee36c9858bc406005a7075bdc1f02879d83c0a3`. The official-name province list is based on 34 current names but representative OSM coordinates are not boundaries or official centroids. This is not a complete address or business directory. See dist/data/README.md, VIETNAM-ADDRESSES.md and HANOI-ADDRESSES.md for provenance, aliases and license. Hanoi detailed address aliases are approximate building centroid or mapped gate, not independently checked road entrances.

Road routing uses a separate regional OSM extract (see router/README.md). Having map data does not guarantee an interconnected or legally passable road route. The software remains MIT/Apache-2.0, map and derived OSM geographic data retain ODbL. PMTiles decoder and fflate notices are included in licenses/.
