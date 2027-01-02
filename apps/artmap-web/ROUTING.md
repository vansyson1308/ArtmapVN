# Optional private routing: OSRM + OpenStreetMap

ArtmapVN starts normally without routing. Journey uses dashed **air-distance** connections. No public Nominatim/router API is included. To opt into estimated car routing, run an authorized OSRM car-profile graph, then configure the local ArtmapVN server. Only the user's explicit Calculate button sends stop coordinates to that configured service. No live traffic, road-closure feed, GPS-guided navigation, traffic predictions, or verified on-road testing. R10 supports a separate motorcycle route and manual maneuver preview below.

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

## R10: address-first motorcycle directions (Hanoi preview)

Start the optional ArtmapVN-Hanoi-Motorcycle package using START-ROUTER.cmd (Windows) or sh START-ROUTER.sh (Linux x86_64), then use start-artmap-motorcycle.cmd or sh start-artmap-motorcycle.sh. The server uses ARTMAP_MOTORCYCLE_ROUTE_BASE separately from ARTMAP_ROUTE_BASE. Never point it at the car graph. The supplied motorcycle profile is a conservative OSRM 26.4.0 car-profile derivative which applies motorcycle access and one-way tags, excludes motorways and motorroads, and caps modeled speed at 45 km/h. Build with tools/motorcycle-artmapvn.lua in the matching OSRM profiles directory; use the same MLD steps above, port 5001. Missing services never fall back to a different mode.

Search a destination, choose Chỉ đường, enter an origin and select Xe máy. The supported Hanoi address index contains 26,941 actual addresses/institutions. See public/data/HANOI-ADDRESSES.md for provenance and the two specific corroborated aliases. Route overview and ordered maneuver preview derive from the actual OSRM steps. The preview does not track GPS position, automatically progress, reroute, give voice prompts, or know live traffic/restrictions. Follow actual road signs and applicable restrictions; estimates and mapped access are not verified road instructions.

## R11: dedicated mobile directions and experimental GPS route tracking

On a phone-width viewport (up to 760 px), the successful route opens a dedicated map-first surface with time/distance, explicit route mode and destination, a readable thick route line, large current maneuver and next maneuver, a collapsible full step list, and previous/next/overview/edit controls. Preview remains manual and clearly identified. The artist studio is not visible during this focused mode and returns when editing.

An optional, separately confirmed **GPS route tracking (beta)** mode can process browser geolocation fixes against the already calculated route. It requires a secure context (localhost on the device or HTTPS) and explicit browser location permission. The progress estimator projects position onto ordered geometry, rejects stale, poor-accuracy, implausible or ambiguous observations and marks off-route instead of inventing instructions; no automatic rerouting. Route progress and watch fixes remain in browser memory, tracking stops when editing/clearing/changing the route, page hiding, or on exit, and share/hash updates pause while tracking. Tile requests still reveal the viewed map areas to the configured tile provider. The Android/iOS permission flow, GNSS accuracy, changing road conditions and real journeys are NOT validated; first use only while stationary in a safe setting. This is experimental guidance, not a validated production navigation service.
