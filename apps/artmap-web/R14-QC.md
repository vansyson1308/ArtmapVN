# R14 — release security hardening

- Loopback service now rejects unrecognized HTTP Host headers to block local DNS-rebinding host spoofing. Integrated supervisor ignores inherited external allowed-host settings and still binds both services to 127.0.0.1. Advanced explicit operator allowlist supported only for standalone server.
- Added no-referrer, same-origin resource policy, frame denial and own-origin geolocation permissions headers, retaining MIME nosniff and no-store for routing; no new network dependency.
- 35/35 unit tests passed, including actual requests with hostile Host (403), normal localhost/127.0.0.1 (200) and response security headers.
- Actual integrated offline browser acceptance with the updated server passed: dedicated motorcycle route 6079.9m, 11 maneuvers, Sơn mài PNG 495659 bytes, zero external browser requests, graceful launcher shutdown. Mobile viewport test and GPS override are not physical phone/road validation.
- Full underlying app fixture suite is checked separately below. Existing release candidate workflow must pass on exact head; this is not a release authorization by test result alone. Public release held until platform-specific packaging and remote checks pass.
- Final full production Chromium fixture run after host/header change: 12/12 passed in 1.6 minutes, one genuine-archive-only test intentionally skipped in fixture mode. Prior actual integrated browser acceptance above covers genuine archives.
