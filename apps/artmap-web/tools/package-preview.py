#!/usr/bin/env python3
"""Build a small portable production ZIP, including all runtime sibling files."""
import argparse, hashlib, json, zipfile
from pathlib import Path, PurePosixPath
APP=Path(__file__).resolve().parents[1]
REPO=APP.parents[1]
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output",type=Path)
    cli.add_argument("--commit",required=True)
    cli.add_argument("--tree",required=True)
    cli.add_argument("--map-archive",type=Path,help="Optional small regional .pmtiles archive to bundle; larger archives are separate")
    cli.add_argument("--router-platform",choices=["linux-x64","windows-x64"],default="linux-x64",help="Native build platform of the bundled routing graph")
    cli.add_argument("--router-dir",type=Path,help="Verified extracted Hanoi motorcycle addon with SHA256SUMS")
    args=cli.parse_args()
    if args.output.exists():cli.error("Use a fresh destination")
    if not (APP/"dist/index.html").is_file():cli.error("Run npm run build first")
    paths={}
    for file in (APP/"dist").rglob("*"):
        if file.is_file():paths[file.relative_to(APP).as_posix()]=file
    for name in ["server.mjs","routing.mjs","README.md","ROUTING.md"]:
        paths[name]=APP/name
    # Standalone source preview keeps advanced launch scripts; the integrated
    # download presents one entry point per OS and a current quick-start.
    if args.router_dir:
        paths["START-HERE.txt"]=APP/"START-HERE-RELEASE.txt"
    else:
        for name in ["start-artmap.cmd","start-artmap.sh","start-artmap-hanoi.cmd","start-artmap-hanoi.sh","start-artmap-motorcycle.cmd","start-artmap-motorcycle.sh","START-HERE.txt"]:
            paths[name]=APP/name
    paths["offline-tiles.mjs"]=APP/"runtime/offline-tiles.mjs"
    paths["OFFLINE-DATA.md"]=APP/"OFFLINE-DATA.md"
    for name in ["PMTiles-LICENSE.txt","fflate-LICENSE.txt"]:paths["licenses/"+name]=APP/"licenses"/name
    if args.map_archive:
        if args.map_archive.suffix!=".pmtiles" or not args.map_archive.is_file() or args.map_archive.stat().st_size>64*1024*1024:cli.error("Use a valid regional .pmtiles archive under 64 MiB")
        paths["data/"+args.map_archive.name]=args.map_archive
    if args.router_dir:
        if not args.map_archive:cli.error("The integrated launcher requires the regional map archive")
        root=args.router_dir.resolve()
        sums=root/"SHA256SUMS"
        if not sums.is_file():cli.error("Router data manifest missing")
        verified=set()
        for line in sums.read_text().splitlines():
            if not line.strip():continue
            digest,name=line.split("  ",1)
            rel=PurePosixPath(name)
            if rel.is_absolute() or ".." in rel.parts or chr(92) in name:cli.error("Bad router manifest path")
            file=root.joinpath(*rel.parts)
            if not file.is_file() or not file.resolve().is_relative_to(root) or hashlib.sha256(file.read_bytes()).hexdigest()!=digest:cli.error("Router checksum mismatch: "+name)
            paths["router/"+name]=file;verified.add(name)
        required={"data/hanoi-motorcycle.osm.pbf","data/hanoi-motorcycle.osrm.mldgr","data/hanoi-motorcycle.osrm.geometry","data/hanoi-motorcycle.osrm.cell_metrics"}
        if not required<=verified:cli.error("Router data manifest missing required files")
        if hashlib.sha256((root/"data/hanoi-motorcycle.osm.pbf").read_bytes()).hexdigest()!="60adf0ea4d7117d555f575382eae0f825a381d00daade7b20e91470940b91fd2":cli.error("Router source PBF mismatches the pinned reference")
        for name in ["LICENSE-ODbL-1.0.txt","OSRM-LICENSE.txt","README.md","motorcycle-artmapvn.lua"]:
            file=root/name
            if not file.is_file() or not file.resolve().is_relative_to(root):cli.error("Missing routing provenance: "+name)
            paths["router/"+name]=file
        if (root/"motorcycle-artmapvn.lua").read_bytes()!=(APP/"tools/motorcycle-artmapvn.lua").read_bytes():cli.error("Router profile mismatches source")
        paths["router/SHA256SUMS"]=sums
        for name in ["START-ARTMAPVN.sh","START-ARTMAPVN.cmd","launch.mjs","osrm-stage.mjs","RELEASE-START.md"]:paths[name]=APP/name
    for file in APP.glob("R*-QC.md"):paths["QC/"+file.name]=file
    for name in ["LICENSE-APACHE","LICENSE-MIT"]:paths["licenses/"+name]=REPO/name
    paths["licenses/Leaflet-LICENSE.txt"]=APP/"node_modules/leaflet/LICENSE"
    paths["licenses/Brush-CREDITS.md"]=REPO/"crates/ezu/examples/styles/brushes/CREDITS.md"
    paths["licenses/Ezu-LICENSE-MIT"]=APP/"node_modules/@reearth/ezu/LICENSE-MIT"
    paths["licenses/Ezu-LICENSE-APACHE"]=APP/"node_modules/@reearth/ezu/LICENSE-APACHE"
    paths["tools/extract-vietnam-gazetteer.py"]=APP/"tools/extract-vietnam-gazetteer.py"
    paths["tools/extract-hanoi-roads.py"]=APP/"tools/extract-hanoi-roads.py"
    paths["tools/extract-hanoi-addresses.py"]=APP/"tools/extract-hanoi-addresses.py"
    paths["tools/motorcycle-artmapvn.lua"]=APP/"tools/motorcycle-artmapvn.lua"
    missing=[n for n,p in paths.items() if not p.is_file()]
    if missing:cli.error("Missing: "+", ".join(missing))
    manifest={"product":"ArtmapVN","sourceCommit":args.commit,"sourceTree":args.tree,"nodeMinimum":"24.5.0","testedNode":"24.24.0","routerDefault":bool(args.router_dir),"mapTilesRequireInternet":False,"offlineMapDataRequired":True,"bundledMapArchives":[args.map_archive.name] if args.map_archive else [],"bundledRouterData":bool(args.router_dir),"routerBuildPlatform":args.router_platform if args.router_dir else None,"integratedLauncher":bool(args.router_dir),"firstRunOfficialRuntimeDownload":bool(args.router_dir)}
    files={n:p.read_bytes() for n,p in paths.items()}
    files["BUILD.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    files["SHA256SUMS"]="".join(f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name,data in sorted(files.items())).encode()
    with zipfile.ZipFile(args.output,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,data in sorted(files.items()):
            zi=zipfile.ZipInfo("ArtmapVN/"+name,(2027,1,2,0,0,0))
            zi.compress_type=zipfile.ZIP_DEFLATED
            zi.external_attr=(0o755 if name.endswith(".sh") else 0o644)<<16
            z.writestr(zi,data,compresslevel=9)
    with zipfile.ZipFile(args.output) as z:
        assert z.testzip() is None
    print(args.output,args.output.stat().st_size,hashlib.sha256(args.output.read_bytes()).hexdigest())
if __name__=="__main__":main()
