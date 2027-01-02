# Build a genuinely Windows-native OSRM MLD graph from the byte-pinned source.
# This is a CI builder, not a runtime download or user-side install requirement.
param(
  [Parameter(Mandatory=$true)][string]$OutputDirectory,
  [Parameter(Mandatory=$true)][string]$SeedPbf
)
$ErrorActionPreference = 'Stop'
$App = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Seed = (Resolve-Path -LiteralPath $SeedPbf).Path
$Out = [IO.Path]::GetFullPath($OutputDirectory)
if ($Out -match '[^ -~]' -or $Out.Length -gt 140) { throw 'Use a short ASCII-only build directory for native Windows OSRM.' }
if (Test-Path -LiteralPath $Out) { throw 'Use a fresh output directory.' }
function Assert-Sha([string]$File,[string]$Expected) {
  $Actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $File).Hash.ToLowerInvariant()
  if ($Actual -ne $Expected) { throw "Pinned SHA-256 mismatch: $File" }
}
function Run-Native([string]$Exe,[string[]]$Arguments) {
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Exe failed ($LASTEXITCODE)" }
}
function Fetch-Verified([string]$Url,[string]$File,[string]$Expected) {
  Run-Native 'curl.exe' @('-fL','--retry','4','--retry-all-errors','--connect-timeout','20','--max-time','240','-o',($File+'.part'),$Url)
  Assert-Sha ($File+'.part') $Expected
  Move-Item -LiteralPath ($File+'.part') -Destination $File
}
$PbfSha='60adf0ea4d7117d555f575382eae0f825a381d00daade7b20e91470940b91fd2'
Assert-Sha $Seed $PbfSha
New-Item -ItemType Directory -Path $Out | Out-Null
Push-Location -LiteralPath $Out
try {
  Fetch-Verified 'https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-win32-x64-Release.tar.gz' 'osrm-win.tar.gz' '56d98df8a5217baed89c1f0f621fb9b9fbec3204c9ae4c3330f72d343789aa76'
  New-Item -ItemType Directory -Path 'osrm' | Out-Null
  Run-Native 'tar.exe' @('-xf','osrm-win.tar.gz','-C','osrm')
  Fetch-Verified 'https://registry.npmjs.org/@project-osrm/osrm/-/osrm-26.4.0.tgz' 'osrm-profiles.tgz' '0a2591de275e734d73c02d291ac179c3338688721713a1e22d6ec7df5b74fa11'
  Run-Native 'tar.exe' @('-xf','osrm-profiles.tgz')
  Copy-Item -LiteralPath (Join-Path $App 'tools/motorcycle-artmapvn.lua') -Destination 'package/profiles/'
  New-Item -ItemType Directory -Path 'router/data' -Force | Out-Null
  Copy-Item -LiteralPath $Seed -Destination 'router/data/hanoi-motorcycle.osm.pbf'
  Assert-Sha 'router/data/hanoi-motorcycle.osm.pbf' $PbfSha
  Run-Native './osrm/binding_napi_v8/osrm-extract.exe' @('--threads','2','-p','package/profiles/motorcycle-artmapvn.lua','router/data/hanoi-motorcycle.osm.pbf')
  Run-Native './osrm/binding_napi_v8/osrm-partition.exe' @('--threads','2','router/data/hanoi-motorcycle.osrm')
  Run-Native './osrm/binding_napi_v8/osrm-customize.exe' @('--threads','2','router/data/hanoi-motorcycle.osrm')
  foreach($rel in @('tools/motorcycle-artmapvn.lua','public/data/LICENSE-ODbL-1.0.txt','licenses/OSRM-LICENSE.txt')) {
    Copy-Item -LiteralPath (Join-Path $App $rel) -Destination 'router/'
  }
  Copy-Item -LiteralPath (Join-Path $App 'tools/ROUTER-RELEASE-NOTICE.md') -Destination 'router/README.md'
  $lines = @(Get-ChildItem -LiteralPath 'router/data' -File | Sort-Object Name | ForEach-Object {
    $h=(Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant()
    "$h  data/$($_.Name)"
  })
  [IO.File]::WriteAllLines((Join-Path $Out 'router/SHA256SUMS'),[string[]]$lines,[Text.UTF8Encoding]::new($false))
  Write-Host "Prepared Windows-native graph: $Out/router"
} finally { Pop-Location }
