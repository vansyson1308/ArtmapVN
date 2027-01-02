#!/usr/bin/env python3
"""Build a small portable production ZIP, including all runtime sibling files."""
import argparse, hashlib, json, zipfile
from pathlib import Path
APP=Path(__file__).resolve().parents[1]
REPO=APP.parents[1]
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output",type=Path)
    cli.add_argument("--commit",required=True)
    cli.add_argument("--tree",required=True)
    cli.add_argument("--map-archive",type=Path,help="Optional small regional .pmtiles archive to bundle; larger archives are separate")
    args=cli.parse_args()
    if args.output.exists():cli.error("Use a fresh destination")
    if not (APP/"dist/index.html").is_file():cli.error("Run npm run build first")
    paths={}
    for file in (APP/"dist").rglob("*"):
        if file.is_file():paths[file.relative_to(APP).as_posix()]=file
    for name in ["server.mjs","routing.mjs","start-artmap.cmd","start-artmap.sh","start-artmap-hanoi.cmd","start-artmap-hanoi.sh","start-artmap-motorcycle.cmd","start-artmap-motorcycle.sh","START-HERE.txt","README.md","ROUTING.md"]:
        paths[name]=APP/name
    paths["offline-tiles.mjs"]=APP/"runtime/offline-tiles.mjs"
    paths["OFFLINE-DATA.md"]=APP/"OFFLINE-DATA.md"
    for name in ["PMTiles-LICENSE.txt","fflate-LICENSE.txt"]:paths["licenses/"+name]=APP/"licenses"/name
    if args.map_archive:
        if args.map_archive.suffix!=".pmtiles" or not args.map_archive.is_file() or args.map_archive.stat().st_size>64*1024*1024:cli.error("Use a valid regional .pmtiles archive under 64 MiB")
        paths["data/"+args.map_archive.name]=args.map_archive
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
    manifest={"product":"ArtmapVN","sourceCommit":args.commit,"sourceTree":args.tree,"nodeMinimum":"24.5.0","testedNode":"24.24.0","routerDefault":False,"mapTilesRequireInternet":False,"offlineMapDataRequired":True,"bundledMapArchives":[args.map_archive.name] if args.map_archive else []}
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
