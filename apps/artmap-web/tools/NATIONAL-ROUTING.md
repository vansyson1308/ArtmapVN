# ArtmapVN Vietnam Offline Edition — local motorcycle routing

The installed app starts its own loopback OSRM 26.4.0 engine and web application on localhost. It has no default online routing endpoint. Coordinates are sent only to that local router when the user explicitly calculates a route. No API key, public server, live traffic, voice navigation or auto-reroute. See RELEASE-START.md for setup and router/README.md for source/graph provenance and licenses.

Routing graph built natively from the 2027-01-01 Geofabrik Vietnam extract with the dedicated motorcycle profile. That profile explicitly excludes highways marked motorway or motorway_link, motorroad=yes and conditional way access/one-way restrictions rather than assuming current access, and uses OSM motorcycle/motor_vehicle/vehicle/access and turn-restriction tags. Modeled speed cap is 45 km/h. Source map accuracy and tagging gaps limit route correctness; no legal-access or safety guarantee. If stops cannot snap to a modeled road within 100 metres or the network cannot connect, the application may report no route rather than inventing a road journey. No car route is enabled by the default integrated launcher.

A separately consented GPS tracking beta can use available location fixes and warns about uncertainty and off-route states; large/complex routes support manual preview rather than running the beta's expensive initial projection. Not road-tested, does not automatically recalculate, and must not be operated while riding. Always follow traffic laws, road signs and real conditions.

Coverage testing uses selected real OSM points in each of 34 provincial-level units and a few inter-province routes. These checks neither validate every address or road nor assert accurate current administrative boundaries.
