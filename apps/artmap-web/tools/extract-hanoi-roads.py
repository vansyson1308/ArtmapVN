#!/usr/bin/env python3
"""Create a bounded OSM road extract for the optional local OSRM test.
Requires pyosmium (tested 4.2.0). Source is a user-provided authorized
Geofabrik Vietnam PBF. Derived data remains OpenStreetMap ODbL 1.0.
No network operations; input is never modified.
"""
import argparse
from pathlib import Path
from time import monotonic
import osmium

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    if not args.source.is_file() or args.output.exists() or args.source.resolve()==args.output.resolve():
        parser.error("Provide existing input and a fresh output path")
    # Hanoi central region, not administrative coverage. Route network is
    # bounded, roads that leave this extract may produce incomplete routes.
    bbox=(105.70,20.94,106.00,21.14)
    start=monotonic()
    ids=set()
    for n in osmium.FileProcessor(args.source,osmium.osm.NODE):
        if n.location.valid() and bbox[0]<=n.lon<=bbox[2] and bbox[1]<=n.lat<=bbox[3]:
            ids.add(n.id)
    print(f"Nodes in bbox: {len(ids):,}",flush=True)
    ways=set()
    relations=0
    with osmium.BackReferenceWriter(args.output,args.source,overwrite=False,remove_tags=False,relation_depth=1) as writer:
        for obj in osmium.FileProcessor(args.source,osmium.osm.WAY|osmium.osm.RELATION):
            if obj.is_way():
                if ("highway" in obj.tags or obj.tags.get("route")=="ferry") and any(n.ref in ids for n in obj.nodes):
                    ways.add(obj.id)
                    writer.add_way(obj)
            elif obj.tags.get("type","").startswith("restriction") and any(m.type=="w" and m.ref in ways for m in obj.members):
                writer.add_relation(obj)
                relations+=1
    print(f"Road ways: {len(ways):,}; restriction relations: {relations:,}; seconds: {monotonic()-start:.1f}")

if __name__=="__main__":
    main()
