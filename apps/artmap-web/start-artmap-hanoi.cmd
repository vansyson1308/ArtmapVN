@echo off
setlocal
cd /d "%~dp0"
set "ARTMAP_ROUTE_BASE=http://127.0.0.1:5000"
set "ARTMAP_ROUTE_COVERAGE=Hanoi central region"
set "ARTMAP_ROUTE_DATA_DATE=2026-12-31"
echo Start the optional Hanoi router first. Without it, car route requests fail safely.
call start-artmap.cmd
