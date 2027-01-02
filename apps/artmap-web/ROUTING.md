# Optional private routing: OSRM + OpenStreetMap

ArtmapVN starts normally without routing. Journey uses dashed **air-distance** connections. No public Nominatim/router API is included. To opt into estimated car routing, run an authorized OSRM car-profile graph, then configure the local ArtmapVN server. Only the user's explicit Calculate button sends stop coordinates to that configured service. No live traffic, road-closure feed, turn-by-turn guidance, traffic predictions, or verified on-road testing.

## Route preparation
Official [OSRM tools](https://github.com/Project-OSRM/osrm-backend/blob/master/docs/tools.md) and [OSRM HTTP API](https://github.com/Project-OSRM/osrm-backend/blob/master/docs/http.md). Use a car.lua profile matching the exact OSRM binary version. Source map data: [Geofabrik Vietnam download](https://download.geofabrik.de/asia/vietnam/), verify provided checksum and record data timestamp. Do not download on every app start. On a small VM, a whole-country graph can exceed RAM; first extract an area of interest.

Hanoi central demonstration extent: longitude 105.70–106.00, latitude 20.94–21.14. This is not all Hanoi or all Vietnam. Extract road/ferry ways intersecting nodes in that bbox, associated restriction relations, and their reference-complete nodes/ways. The original OSM database is ODbL 1.0. The derived extract and route database remain ODbL 1.0 ([license](https://opendatacommons.org/licenses/odbl/1-0/); [attribution](https://www.openstreetmap.org/copyright)). The ArtmapVN application source remains MIT/Apache-2.0. If redistributing derived route data, include source extract, extraction method, metadata, required ODbL notice and access to the derived database.

```sh
# Python 3.12, official pyosmium, source Vietnam PBF already downloaded and verified.
python -m pip install osmium==4.2.0
python tools/extract-hanoi-roads.py ./vietnam-latest.osm.pbf ./hanoi-road-extract.osm.pbf

# Matching official OSRM binary and car.lua; these commands use the MLD graph.
osrm-extract -p /path/to/matching/profiles/car.lua hanoi-road-extract.osm.pbf
osrm-partition hanoi-road-extract.osrm
osrm-customize hanoi-road-extract.osrm
osrm-routed --verbosity WARNING --ip 127.0.0.1 --port 5000 --algorithm mld hanoi-road-extract.osrm
```

The route server must bind loopback for this local preview. For a remotely managed authorized HTTPS OSRM endpoint, configure its own security/usage rules and disclose that it receives stop coordinates. Do not point ArtmapVN at a third-party demo endpoint without explicit service permission.

## Connect ArtmapVN
Linux/macOS:
```sh
export ARTMAP_ROUTE_BASE=http://127.0.0.1:5000
export ARTMAP_ROUTE_COVERAGE="Hanoi central region"
export ARTMAP_ROUTE_DATA_DATE=2026-12-31  # replace with your dataset date
npm start
```

Windows Command Prompt (the matching OSRM server must already be running):
```bat
set "ARTMAP_ROUTE_BASE=http://127.0.0.1:5000"
set "ARTMAP_ROUTE_COVERAGE=Hanoi central region"
set "ARTMAP_ROUTE_DATA_DATE=2026-12-31"
start-artmap.cmd
```
The provided compiled web app needs Node.js 24.5+; no Docker or routing server needed for default map/artist workflows. When enabled, add two or more journey stops and press Calculate car route. It estimates a car route within the graph scope; original stops may snap to mapped roads within 100m. If OSRM reports no route, the app shows the error and retains the air-distance journey. Editing any stop invalidates the previous road route; route geometry is not persisted or embedded in a share-view link. Route prints explicitly distinguish road estimates from air-distance paths.

The gateway has a fixed operator endpoint, no arbitrary destination URL, validates 2–16 geographic points, limits upstream queries to one per second and two concurrent, bounds returned JSON/geometry, uses 12-second timeout, rejects cross-origin JSON/non-JSON callers and does not retain route query logs or cache in ArtmapVN. OSRM itself can log request URLs/coordinates at its default INFO verbosity; the local example runs at WARNING. Any remote operator may have separate retention practices. No user names are included in requests.
