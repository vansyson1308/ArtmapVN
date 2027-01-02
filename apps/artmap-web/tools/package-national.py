#!/usr/bin/env python3
"""Build stream-verified desktop package for the separate national map/source assets."""
import argparse, gzip, hashlib, json, re, shutil, zipfile
from pathlib import Path
APP=Path(__file__).resolve().parents[1]
REPO=APP.parents[1]
MAP_NAME="vietnam-mainland-20270101.pmtiles"
MAP_SHA="1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a"
MAP_BYTES=932020744
PBF_SHA="bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617"
def sha(p):
    with p.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output",type=Path)
    cli.add_argument("--commit",required=True)
    cli.add_argument("--tree",required=True)
    cli.add_argument("--map-archive",type=Path,required=True)
    cli.add_argument("--router-platform",choices=["linux-x64","windows-x64"],required=True)
    cli.add_argument("--router-dir",type=Path,required=True)
    a=cli.parse_args()
    if a.output.exists():cli.error("Use a fresh destination.")
    if not (APP/"dist/index.html").is_file():cli.error("Run npm run build first")
    if any(not re.fullmatch(r'[0-9a-f]{40}',v) for v in (a.commit,a.tree)):cli.error("Invalid source provenance.")
    if a.map_archive.stat().st_size!=MAP_BYTES or sha(a.map_archive)!=MAP_SHA:cli.error("Map asset does not match pinned data.")
    root=a.router_dir.resolve()
    if sha(root/"data/vietnam-motorcycle.osm.pbf")!=PBF_SHA:cli.error("Unexpected regional source PBF.")
    graph_names=set()
    paths={file.relative_to(APP).as_posix():file for file in (APP/"dist").rglob("*") if file.is_file()}
    for name in ["server.mjs","routing.mjs","launch.mjs","osrm-stage.mjs","START-ARTMAPVN.cmd","START-ARTMAPVN.sh"]:
        paths[name]=APP/name
    paths["START-HERE.txt"]=APP/"tools/NATIONAL-START.md"
    paths["README.md"]=APP/"tools/NATIONAL-START.md"
    paths["ROUTING.md"]=APP/"tools/NATIONAL-ROUTING.md"
    paths["OFFLINE-DATA.md"]=APP/"tools/NATIONAL-OFFLINE-DATA.md"
    paths["RELEASE-START.md"]=APP/"tools/NATIONAL-RELEASE-START.md"
    paths["offline-tiles.mjs"]=APP/"runtime/offline-tiles.mjs"
    for line in (root/"SHA256SUMS").read_text().splitlines():
        match=re.fullmatch(r"([0-9a-f]{64})  data/(vietnam-motorcycle\.osrm\.[A-Za-z0-9_.-]+)",line)
        if not match:cli.error("Unexpected graph manifest entry: "+line)
        digest,name=match.groups()
        file=root/"data"/name
        if name in graph_names or not file.is_file() or not file.resolve().is_relative_to(root) or sha(file)!=digest:
            cli.error("Graph manifest checksum or path mismatch: "+name)
        graph_names.add(name)
        paths["router/data/"+name]=file
    if graph_names!={p.name for p in (root/"data").glob("vietnam-motorcycle.osrm.*") if p.is_file()}:cli.error("Graph files missing from manifest.")
    if not {"vietnam-motorcycle.osrm."+n for n in ["mldgr","geometry","cell_metrics"]}<=graph_names:cli.error("Required graph members absent.")
    for name in ["LICENSE-ODbL-1.0.txt","OSRM-LICENSE.txt","README.md","motorcycle-artmapvn.lua","SHA256SUMS"]:
        paths["router/"+name]=root/name
    if (root/"motorcycle-artmapvn.lua").read_bytes()!=(APP/"tools/motorcycle-artmapvn.lua").read_bytes():cli.error("Route profile differs.")
    for name in ["PMTiles-LICENSE.txt","fflate-LICENSE.txt"]:paths["licenses/"+name]=APP/"licenses"/name
    for name in ["LICENSE-APACHE","LICENSE-MIT"]:paths["licenses/"+name]=REPO/name
    paths["licenses/Leaflet-LICENSE.txt"]=APP/"node_modules/leaflet/LICENSE"
    paths["licenses/Brush-CREDITS.md"]=REPO/"crates/ezu/examples/styles/brushes/CREDITS.md"
    for name in ["LICENSE-MIT","LICENSE-APACHE"]:paths["licenses/Ezu-"+name]=APP/"node_modules/@reearth/ezu"/name
    for name in ["extract-vietnam-gazetteer.py","extract-hanoi-addresses.py","motorcycle-artmapvn.lua"]:paths["tools/"+name]=APP/"tools"/name
    address_file=APP/"dist/data/vietnam-addresses.json.gz"
    with gzip.open(address_file,"rb") as stream:
        address_sha=hashlib.file_digest(stream,"sha256").hexdigest()
    if address_sha!="78a4358c257b4fc050bc27910ee36c9858bc406005a7075bdc1f02879d83c0a3":cli.error("Wrong national address index")
    for name in ["build-vietnam-address-db.py","export-vietnam-addresses.py"]:paths["tools/"+name]=REPO/"apps/artmap-android/tools"/name
    manifest={"product":"ArtmapVN","edition":"vietnam-mainland","sourceCommit":a.commit,"sourceTree":a.tree,"nodeMinimum":"24.5.0","testedNode":"24.24.0","routerDefault":True,"mapTilesRequireInternet":False,"offlineMapDataRequired":True,"requiredMap":{"name":MAP_NAME,"sha256":MAP_SHA,"bytes":MAP_BYTES},"bundledMapArchives":[],"bundledRouterData":True,"addressIndex":{"dataDate":"2027-01-01","rows":76997,"decodedSha256":address_sha},"routerBuildPlatform":a.router_platform,"routerGraph":"vietnam-motorcycle.osrm","routeCoverage":"Vietnam regional extract (road network)","routeDataDate":"2027-01-01","integratedLauncher":True,"firstRunOfficialRuntimeDownload":True,"routeSource":{"asset":"vietnam-270101.osm.pbf","sha256":PBF_SHA}}
    metadata={"BUILD.json":(json.dumps(manifest,indent=2)+"\n").encode(),"data/PLACE-MAP-HERE.txt":(f"Place the verified {MAP_NAME} asset in this directory.\nSHA256: {MAP_SHA}\n").encode()}
    checks={n:sha(p) for n,p in paths.items()}
    checks.update({n:hashlib.sha256(v).hexdigest() for n,v in metadata.items()})
    metadata["SHA256SUMS"]="".join(f"{digest}  {n}\n" for n,digest in sorted(checks.items())).encode()
    with zipfile.ZipFile(a.output,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
        for name in sorted(set(paths)|set(metadata)):
            zi=zipfile.ZipInfo("ArtmapVN/"+name,(2027,1,2,0,0,0))
            zi.compress_type=zipfile.ZIP_DEFLATED
            zi.external_attr=(0o755 if name.endswith(".sh") else 0o644)<<16
            if name in metadata:z.writestr(zi,metadata[name],compresslevel=6)
            else:
                zi.file_size=paths[name].stat().st_size
                with paths[name].open("rb") as inp,z.open(zi,"w",force_zip64=zi.file_size>=2**31) as out:
                    shutil.copyfileobj(inp,out,4*1024*1024)
    with zipfile.ZipFile(a.output) as z:
        if z.testzip() is not None:cli.error("Package ZIP CRC failure")
    size=a.output.stat().st_size
    if size>=2*1024**3:cli.error("Package exceeds single release-asset limit; split before release.")
    print(a.output,size,sha(a.output),f"members={len(checks)+1}")
if __name__=="__main__":main()
