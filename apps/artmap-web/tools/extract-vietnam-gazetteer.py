#!/usr/bin/env python3
"""Extract ODbL named-node gazetteer from authorized Geofabrik Vietnam PBF."""
import argparse, gzip, json
from datetime import date
from pathlib import Path
import osmium
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--date",required=True,type=date.fromisoformat)
    args=parser.parse_args()
    if not args.source.is_file() or args.output.exists():parser.error("Provide existing source and fresh output")
    types={'place':{'city','town','village','hamlet','suburb','neighbourhood','quarter','locality','municipality'},'tourism':{'attraction','museum','viewpoint','theme_park','zoo','gallery'},'amenity':{'bus_station','ferry_terminal','university','hospital'},'railway':{'station','halt'},'aeroway':{'aerodrome'},'historic':{'monument','memorial','archaeological_site','castle','ruins','fort','temple'}}
    rows=[]
    for n in osmium.FileProcessor(args.source,osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('name','name:vi','name:en')).with_filter(osmium.filter.KeyFilter(*types)):
        if not n.location.valid():continue
        for k,values in types.items():
            kind=n.tags.get(k)
            if kind in values:break
        else:continue
        name=n.tags.get('name') or n.tags.get('name:vi') or n.tags.get('name:en')
        if not name or len(name)>120:continue
        rows.append([n.id,round(n.lat,6),round(n.lon,6),(n.tags.get('name:vi') or name)[:120],(n.tags.get('name:en') or name)[:120],kind])
    rows.sort(key=lambda r:r[0])
    data={'source':'OpenStreetMap contributors; Geofabrik Vietnam extract','dataDate':args.date.isoformat(),'license':'ODbL-1.0','kind':'named-node subset','rows':rows}
    with args.output.open('xb') as f,gzip.GzipFile(filename='',fileobj=f,mode='wb',mtime=0,compresslevel=9) as g:g.write(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode('utf8'))
    print(len(rows))
if __name__=='__main__':main()
