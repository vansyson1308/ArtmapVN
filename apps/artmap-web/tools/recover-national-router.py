#!/usr/bin/env python3
"""Recover a graph from an exact prior native candidate; verify archive/member provenance before reuse."""
import argparse,hashlib,json,re,shutil,zipfile
from pathlib import Path,PurePosixPath
SEED_COMMIT="7f6b13af0466c93c027b9ae27dc3eb3c65b020e3"
SEED_TREE="261e689f07b4ef02542d55f72d5b008e7ba4576f"
PBF_SHA="bbb05050d16ee7089fcc69a3f4e7b6259644da50eee3460f4d464d236d50f617"
MAP_SHA="1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a"
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--platform",required=True,choices=["linux-x64","windows-x64"])
    parser.add_argument("--source-pbf",type=Path,required=True)
    args=parser.parse_args()
    if args.output.exists():parser.error("Use a fresh output folder.")
    with args.source_pbf.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!=PBF_SHA:parser.error("Wrong pinned OSM source")
    with zipfile.ZipFile(args.archive) as z:
        names=[x.filename for x in z.infolist()]
        if len(names)!=len(set(names)):parser.error("Duplicate ZIP member")
        prefix="ArtmapVN/"
        if any(not n.startswith(prefix) or PurePosixPath(n).is_absolute() or ".." in PurePosixPath(n).parts or "\\" in n for n in names):parser.error("Unsafe archive path")
        build=json.loads(z.read(prefix+"BUILD.json"))
        for key,value in {"product":"ArtmapVN","edition":"vietnam-mainland","sourceCommit":SEED_COMMIT,"sourceTree":SEED_TREE,"routerBuildPlatform":args.platform,"routerGraph":"vietnam-motorcycle.osrm"}.items():
            if build.get(key)!=value:parser.error("Unexpected source graph provenance: "+key)
        if build.get("requiredMap",{}).get("sha256")!=MAP_SHA or build.get("routeSource",{}).get("sha256")!=PBF_SHA:parser.error("Unexpected map or OSM graph source provenance")
        manifest={}
        for line in z.read(prefix+"SHA256SUMS").decode("utf-8").splitlines():
            match=re.fullmatch(r"([0-9a-f]{64})  (.+)",line)
            if not match:parser.error("Bad prior package manifest")
            digest,name=match.groups()
            if name in manifest:parser.error("Duplicate prior package manifest")
            manifest[name]=digest
        if (set(manifest)|{"SHA256SUMS"})!={n.removeprefix(prefix) for n in names}:parser.error("Prior package member set does not match manifest")
        args.output.mkdir(parents=True)
        for name,digest in manifest.items():
            sha=hashlib.sha256()
            target=None
            if name.startswith("router/"):
                relative=PurePosixPath(name.removeprefix("router/"))
                if relative.is_absolute() or ".." in relative.parts:parser.error("Unsafe router member")
                target=args.output.joinpath(*relative.parts)
                target.parent.mkdir(parents=True,exist_ok=True)
            with z.open(prefix+name) as src:
                if target:
                    with target.open("xb") as dst:
                        while chunk:=src.read(4*1024*1024):
                            sha.update(chunk);dst.write(chunk)
                else:
                    while chunk:=src.read(4*1024*1024):sha.update(chunk)
            if sha.hexdigest()!=digest:parser.error("Prior package member hash mismatch: "+name)
        shutil.copyfile(args.source_pbf,args.output/"data/vietnam-motorcycle.osm.pbf")
    print("ARTMAPVN_ROUTER_REUSED",args.platform,SEED_COMMIT,SEED_TREE)
if __name__=="__main__":main()
