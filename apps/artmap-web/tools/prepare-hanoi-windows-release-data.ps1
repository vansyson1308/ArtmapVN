# Build a genuinely Windows-native OSRM MLD graph from the byte-pinned source.
# This is a CI builder, not a runtime download or user-side install requirement.
param(
  [Parameter(Mandatory=$true)][string]$OutputDirectory,
  [Parameter(Mandatory=$true)][string]$SeedPbf,
  [switch]$Vietnam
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
  if ($LASTEXITCODE -ne 0) { throw ("{0} failed ({1}, 0x{1:X8})" -f $Exe, $LASTEXITCODE) }
}
function Fetch-Verified([string]$Url,[string]$File,[string]$Expected) {
  Run-Native 'curl.exe' @('-fL','--retry','4','--retry-all-errors','--connect-timeout','20','--max-time','240','-o',($File+'.part'),$Url)
  Assert-Sha ($File+'.part') $Expected
  Move-Item -LiteralPath ($File+'.part') -Destination $File
}
$PbfSha = if ($Vietnam) { 'bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617' } else { '60adf0ea4d7117d555f575382eae0f825a381d00daade7b20e91470940b91fd2' }
$Graph = if ($Vietnam) { 'vietnam-motorcycle' } else { 'hanoi-motorcycle' }
$GraphPbf = "router/data/$Graph.osm.pbf"
$GraphBase = "router/data/$Graph.osrm"
Assert-Sha $Seed $PbfSha
New-Item -ItemType Directory -Path $Out | Out-Null
Push-Location -LiteralPath $Out
try {
  Fetch-Verified 'https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-win32-x64-Release.tar.gz' 'osrm-win.tar.gz' '56d98df8a5217baed89c1f0f621fb9b9fbec3204c9ae4c3330f72d343789aa76'
  New-Item -ItemType Directory -Path 'osrm' | Out-Null
  Run-Native 'tar.exe' @('-xf','osrm-win.tar.gz','-C','osrm')
  # The upstream Windows Node archive omits DLLs imported by its CLI builders.
  # Match upstream v26.4.0 conanfile.py: oneTBB 2021.12.0, bzip2 1.0.8.
  # These build-only dependencies are not shipped in the ArtmapVN release ZIP.
  Fetch-Verified 'https://github.com/oneapi-src/oneTBB/releases/download/v2021.12.0/oneapi-tbb-2021.12.0-win.zip' 'tbb-win.zip' '4dc8c86fd308af6f0339d256ee0649e6e59a30872cf912e9000b1ca84442b3f6'
  Expand-Archive -LiteralPath 'tbb-win.zip' -DestinationPath 'tbb'
  $bin = Join-Path $Out 'osrm/binding_napi_v8'
  foreach ($dll in @('tbb12.dll','tbbmalloc.dll','tbbmalloc_proxy.dll','tbbbind.dll','tbbbind_2_0.dll','tbbbind_2_5.dll')) {
    Copy-Item -LiteralPath "tbb/oneapi-tbb-2021.12.0/redist/intel64/vc14/$dll" -Destination $bin
  }
  Fetch-Verified 'https://sourceware.org/pub/bzip2/bzip2-1.0.8.tar.gz' 'bzip2-1.0.8.tar.gz' 'ab5a03176ee106d3f0fa90e381da478ddae405918153cca248e682cd0c4a2269'
  Run-Native 'tar.exe' @('-xf','bzip2-1.0.8.tar.gz')
  # Build the stock C sources with the stock export list (only DLL name changes).
  # Use the MSVC C runtime, matching the official extractor's imported ABI.
  $def = (Get-Content -Raw -LiteralPath 'bzip2-1.0.8/libbz2.def') -replace '(?im)^LIBRARY\s+LIBBZ2', 'LIBRARY bz2'
  [IO.File]::WriteAllText((Join-Path $Out 'bzip2-1.0.8/bz2.def'), $def, [Text.Encoding]::ASCII)
  @'
cmake_minimum_required(VERSION 3.21)
project(ArtmapBzip2 C)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreadedDLL")
add_library(bz2 SHARED blocksort.c huffman.c crctable.c randtable.c compress.c decompress.c bzlib.c bz2.def)
target_compile_definitions(bz2 PRIVATE _CRT_SECURE_NO_WARNINGS)
'@ | Set-Content -Encoding ascii -LiteralPath 'bzip2-1.0.8/CMakeLists.txt'
  Run-Native 'cmake.exe' @('-S','bzip2-1.0.8','-B','bzip2-build','-A','x64')
  Run-Native 'cmake.exe' @('--build','bzip2-build','--config','Release','--parallel','2')
  Copy-Item -LiteralPath 'bzip2-build/Release/bz2.dll' -Destination $bin
  foreach ($exe in @('osrm-extract.exe','osrm-partition.exe','osrm-customize.exe','osrm-routed.exe')) {
    Run-Native (Join-Path $bin $exe) @('--version')
  }

  Fetch-Verified 'https://registry.npmjs.org/@project-osrm/osrm/-/osrm-26.4.0.tgz' 'osrm-profiles.tgz' '0a2591de275e734d73c02d291ac179c3338688721713a1e22d6ec7df5b74fa11'
  Run-Native 'tar.exe' @('-xf','osrm-profiles.tgz')
  Copy-Item -LiteralPath (Join-Path $App 'tools/motorcycle-artmapvn.lua') -Destination 'package/profiles/'
  New-Item -ItemType Directory -Path 'router/data' -Force | Out-Null
  Copy-Item -LiteralPath $Seed -Destination $GraphPbf
  Assert-Sha $GraphPbf $PbfSha
  Run-Native './osrm/binding_napi_v8/osrm-extract.exe' @('--threads','2','-p','package/profiles/motorcycle-artmapvn.lua',$GraphPbf)
  Run-Native './osrm/binding_napi_v8/osrm-partition.exe' @('--threads','2',$GraphBase)
  Run-Native './osrm/binding_napi_v8/osrm-customize.exe' @('--threads','2',$GraphBase)
  foreach($rel in @('tools/motorcycle-artmapvn.lua','public/data/LICENSE-ODbL-1.0.txt','licenses/OSRM-LICENSE.txt')) {
    Copy-Item -LiteralPath (Join-Path $App $rel) -Destination 'router/'
  }
  $Notice = if ($Vietnam) { 'tools/ROUTER-VIETNAM-NOTICE.md' } else { 'tools/ROUTER-RELEASE-NOTICE.md' }
  Copy-Item -LiteralPath (Join-Path $App $Notice) -Destination 'router/README.md'
  $lines = @(Get-ChildItem -LiteralPath 'router/data' -File | Where-Object { -not $Vietnam -or $_.Name -like "$Graph.osrm.*" } | Sort-Object Name | ForEach-Object {
    $h=(Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant()
    "$h  data/$($_.Name)"
  })
  [IO.File]::WriteAllLines((Join-Path $Out 'router/SHA256SUMS'),[string[]]$lines,[Text.UTF8Encoding]::new($false))
  Write-Host "Prepared Windows-native graph: $Out/router"
} finally { Pop-Location }
