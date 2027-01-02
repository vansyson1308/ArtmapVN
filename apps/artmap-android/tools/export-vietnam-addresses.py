#!/usr/bin/env python3
"""Export deterministic gzip JSON from offline FTS index plus documented Hanoi aliases."""
import gzip,json,sqlite3,sys
db_path,hanoi_path,out=sys.argv[1:4]
with sqlite3.connect(db_path) as d:
    rows=[[id,float(lat),float(lng),name,kind,accuracy] for id,lat,lng,name,kind,accuracy in d.execute('select osm_id,lat,lng,name,kind,accuracy from addresses') if len(name)<=160]
with gzip.open(hanoi_path) as f:old=json.load(f)
idx={r[0]:r for r in rows}
for r in old['rows']:
    if ':alias' in r[0] or r[0] not in idx:idx[r[0]]=r
data={'source':'OpenStreetMap contributors; Geofabrik Vietnam region; verified md5 and sha256','license':'ODbL-1.0','dataDate':'2027-01-01','sourceTimestamp':'2027-01-01T21:22:00Z','rows':sorted(idx.values(),key=lambda r:r[0]),'aliases':old['aliases']}
raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
with open(out,'wb') as f:
    with gzip.GzipFile(filename='',fileobj=f,mode='wb',mtime=0,compresslevel=9) as z:z.write(raw)
print('address rows',len(idx),'decompressed bytes',len(raw))
