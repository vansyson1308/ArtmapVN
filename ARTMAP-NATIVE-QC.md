# ArtmapVN native engine compatibility repair — R9 follow-up

The web app intentionally uses the published @reearth/ezu WASM build, not this unreleased native build. The inherited native CI is independent of the tested web preview.

## Regression reproduced and fixed
- Stable Rust 1.101.0 links the WASI reactor CRT and therefore already defines `_initialize`. The original duplicated symbol fails the WASI build with the CI linker flags. Rust 1.89.0 does not link that startup object.
- Probe actual compiler linkage (`rustc --print link-args` for a small cdylib using the target and encoded compiler flags). Export the CRT's initialization symbol when it exists, otherwise retain the crate's own constructor entry point.
- Replace a lazy `bool.then` in sampling with explicit `if` to satisfy current clippy without evaluating the division for zero/NaN weights.

## Local evidence (Debian Linux x86_64)
- Full rustfmt --all -- --check passed.
- cargo clippy --workspace --all-targets --all-features -- -Dwarnings passed.
- Actual Rust 1.101.0 and 1.89.0 WASI builds with reactor exports `_initialize`, `__wasm_call_ctors`, `ezu_op_count` succeeded.
- Official Go 1.25.5 `go test ./...` succeeded against both the upstream checked-in blob and the freshly compiled/optimized WASI module (Binaryen 134); fresh run took 300.941 s.
- Generated modules are not committed. Upstream license and CI gates remain unchanged.
- The full remote CI matrix, macOS/Windows/native packaging are not asserted green by these local tests.
