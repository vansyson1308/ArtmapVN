#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo 'ArtmapVN needs Node.js 24.5 or later.' >&2; exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>24||a===24&&b>=5?0:1)'; then
  echo 'Please install Node.js 24.5 or later.' >&2; exit 1
fi
if [ ! -f routing.mjs ]; then
  echo 'Missing routing.mjs; extract the complete app package.' >&2; exit 1
fi
if [ ! -f dist/index.html ]; then
  echo 'Run npm ci and npm run build first.' >&2; exit 1
fi
exec node --use-env-proxy server.mjs
