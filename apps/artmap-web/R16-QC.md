# R16 — native graph per release platform (2027-01-02)

## R15 remote evidence
Workflow 53259830766: Linux job 164936073199 succeeded, including seed recovery, complete graph generation, two actual launch smokes and real browser (route/art export). Windows job 164936658996 verified archive/runtime digests and entered the ASCII-only staging code. It no longer emitted the R13 Unicode conversion exception, but the OSRM child did not expose its loopback route endpoint during the 45-second startup window (ECONNREFUSED, process still present). Root cause of the Windows startup stall is not yet established; the R15 package is **not** a Windows pass.

## R16 scope
- Build two platform artifacts rather than assuming the same OSRM binary data works on different operating systems. Native Windows extractor, partitioner and customizer build from the verified 6.3 MB Hanoi PBF extracted from the Linux candidate plus exactly the same pinned OSRM release and Lua profile. PMTiles map and PBF SHA pins are unchanged; no nationwide routing change. The ASCII temp preparation and graph digests remain in use for the real Windows start in an accented installation folder.
- Package records routerBuildPlatform in BUILD.json and refuses an explicitly mismatched platform, and each platform artifact must pass its own clean launcher and real browser QA. Windows startup allowed up to 150 seconds, with INFO diagnostics only for the fixed route smoke. Normal use remains WARNING. Browser smoke waits longer on Windows.
- Preserve Windows job failure as a failed gate; no skipping native browser, checksum checks or cleanup. No Windows success claimed until actual runner evidence.
- Local Node 24.24.0 suite remains 37/37, production web build passes; Windows-native graph generation/launcher/browser require actual Windows CI and are not represented by Linux unit tests.
