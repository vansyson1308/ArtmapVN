# R10 — address-first navigation QC, 2027-01-02

## Exact acceptance case
- Assumed origin: 40 Hai Bà Trưng (Naforimex building centroid; OSM way 701882888, corroborated CCIFV address; not a surveyed entrance).
- Destination: mapped Đại học Giao thông Vận tải gate (OSM node 7715460674, campus address 3 Cầu Giấy; gate access not independently verified).
- Real dedicated motorcycle OSRM 26.4.0 graph built from Hanoi OSM extract, snapshot 2026-12-31, using actual road network with motorcycle-specific access and one-way hierarchy, no motorways and modeled speed cap.
- Real result: 6,079.9 m, 557.2 modeled seconds, 273 geometry coordinates and 11 genuine OSRM maneuver steps. Start snap ~17.5 m, destination snap 0 m. App rounds to 6.1 km and 10 minutes.
- Full operation passed in 430×816 Chromium mobile viewport using live map tiles and loopback motorcycle service: typing destination and origin, clicking Motorcycle, route calculation, fit, navigation step and next turn. This is not a physical phone or drive test.
- 29/29 Node tests and production Vite build passed; all 12/12 production-browser fixture tests passed on Chromium, plus separate 1/1 live motorcycle browser run. Existing artistic, print, search and journey features retained.
- National/local indexes are actual OSM data; see HANOI-ADDRESSES.md. Route estimate is not live location, traffic, legal road-access guarantee or GPS navigation. Manual step preview only. Windows and real phone untested. Local proof is not GitHub Actions proof.
