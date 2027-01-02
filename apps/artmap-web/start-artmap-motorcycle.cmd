@echo off
setlocal
cd /d "%~dp0"
set "ARTMAP_MOTORCYCLE_ROUTE_BASE=http://127.0.0.1:5001"
set "ARTMAP_ROUTE_COVERAGE=Hanoi central region"
set "ARTMAP_ROUTE_DATA_DATE=2026-12-31"
echo Start the optional Hanoi motorcycle router first. Directions are estimates, not live GPS navigation.
call start-artmap.cmd
