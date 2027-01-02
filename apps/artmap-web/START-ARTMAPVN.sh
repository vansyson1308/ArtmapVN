#!/usr/bin/env sh
# First-run verified official runtime download; subsequent use is offline.
set -eu
cd "$(dirname "$0")"
ROOT="$(pwd)"
[ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ] || { echo 'This launcher supports Linux x86_64 only.' >&2; exit 1; }
for c in curl tar sha256sum; do command -v "$c" >/dev/null || { echo "Install $c, then reopen ArtmapVN." >&2; exit 1; }; done
mkdir -p runtime-cache
fetch_verified() {
 url="$1"; file="$2"; hash="$3"
 if [ ! -f "$file" ]; then
  echo "Downloading verified official runtime: $(basename "$file")"
  curl -fL --retry 2 --max-time 240 -o "$file.part" "$url"
  printf '%s  %s\n' "$hash" "$file.part" | sha256sum -c -
  mv "$file.part" "$file"
 fi
 printf '%s  %s\n' "$hash" "$file" | sha256sum -c -
}
fetch_verified https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-x64.tar.xz runtime-cache/node-linux.tar.xz e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
NODE="$ROOT/runtime-cache/node-v24.24.0-linux-x64/bin/node"
if [ ! -x "$NODE" ]; then tar xJf runtime-cache/node-linux.tar.xz -C runtime-cache; fi
fetch_verified https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-linux-x64-Release.tar.gz runtime-cache/osrm-linux.tar.gz 361520ceea47d6973ab59d37b63dc1379f650a00baae158a70254d113b3f2b1f
ROUTER="$ROOT/runtime-cache/osrm/binding_napi_v8/osrm-routed"
if [ ! -x "$ROUTER" ]; then mkdir -p runtime-cache/osrm; tar xzf runtime-cache/osrm-linux.tar.gz -C runtime-cache/osrm; fi
if command -v ldd >/dev/null && ldd "$ROUTER" 2>/dev/null | grep -q 'not found'; then echo 'OSRM requires system libbz2, libtbb and compatible glibc. See RELEASE-START.md.' >&2; exit 1; fi
exec "$NODE" launch.mjs "$@"
