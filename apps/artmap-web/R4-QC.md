# R4 — ArtmapVN print atelier

Parent R3 853261ff7303dd1ed1ac1c6f80dba65cdffa5741. Original viewport export remains backward compatible. New presets center-crop the current geographic viewport to exact **finished artwork** ratios: square 1:1, portrait 4:5, landscape 3:2, retaining required provider credit. Paper cream, charcoal or white, custom title/subtitle, current layout preview and pixel-size estimate. Narrow/mobile dialog scrolls with sticky action buttons. Preview composites existing ready tile canvases only and does not trigger network requests; export draws true 1× or 2× Ezu-rendered tiles within the crop, not an upscaled preview. Labels falling partly outside the crop are suppressed rather than truncated. Controls lock during export, cancellation is possible. 18 Mpx / 40 tile hard bounds remain.

## Verified
- Node 24.24.0 Debian, **16/16** unit tests including exact finished-aspect ratios, crop bounds + center, original viewport compatibility, narrow format/invalid viewport behavior. Vite production build 27 modules.
- Chromium 159 actual live geographic provider: final targeted print-studio flow passed **1/1 in 11.4 s (13.1 s total)** on 1080×720. Preview showed genuine lacquer map and charcoal frame. PNG header dimensions matched live preview exactly: **1312 × 1640** at 2× density and 4:5 ratio. Inspected artifact confirmed Hà Nội map geometry, title, full labels within crop, coordinate footer and provider attribution. Actual untouched delivered file SHA-256: `001e7d6505f0fb662eb7fe88952d2f49299f3783208568cb6a274e0229681ffc`, size 3,248,876 bytes.
- Final exact-source production-browser fixture suite **6/6 passed (57.9 s)**. Offline fixture is never used as Hanoi geographic proof.
- No physical printer or real phone validation; pixels are stated, no physical DPI/print-size quality claim. The source remains limited preview coverage with licensing/attribution requirements.

R3 GitHub web push 53195964387, pull request 53195972937, inherited CI 53195972923 were queued at start of R4. R4 stored on working branch while R3 checks run.
