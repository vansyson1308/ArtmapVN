#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
export ARTMAP_ROUTE_BASE=http://127.0.0.1:5000
export ARTMAP_ROUTE_COVERAGE="Hanoi central region"
export ARTMAP_ROUTE_DATA_DATE=2026-12-31
echo 'Start the optional Hanoi router first. Without it, car route requests fail safely.'
exec sh start-artmap.sh
