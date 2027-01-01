#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo 'ArtmapVN needs Node.js 24 or later.' >&2; exit 1
fi
if [ ! -f dist/index.html ]; then
  echo 'Run npm ci and npm run build first.' >&2; exit 1
fi
exec node --use-env-proxy server.mjs
