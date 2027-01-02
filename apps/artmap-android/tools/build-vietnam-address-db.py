#!/usr/bin/env python3
"""Derive a compact SQLite FTS4 index of explicitly mapped OSM addresses, no geocoding invention."""
import os,sys,sqlite3,unicodedata,re
import osmium
src,out=sys.argv[1:3]
if os.path.exists(out):raise SystemExit('Output exists')
def norm(s):
    return ' '.join(re.findall(r'[^\W_]+',''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('đ','d')) if unicodedata.category(c)!='Mn')))
db=sqlite3.connect(out)
db.executescript('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; CREATE VIRTUAL TABLE addresses USING fts4(key, name, lat, lng, osm_id, kind, accuracy, notindexed=name, notindexed=lat, notindexed=lng, notindexed=osm_id, notindexed=kind, notindexed=accuracy, tokenize=unicode61);')
batch=[];count=0
for obj in osmium.FileProcessor(src,osmium.osm.NODE|osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter('addr:housenumber','amenity')):
    tags=obj.tags
    number=tags.get('addr:housenumber','').strip(); street=tags.get('addr:street','').strip()
    name=tags.get('name:vi') or tags.get('name') or ''
    if number and street and len(number)<=30 and len(street)<=120:label=number+' '+street;kind='address'
    elif tags.get('amenity')=='university' and name:label=name;kind='university'
    else:continue
    locality=', '.join(dict.fromkeys(tags[k] for k in ['addr:suburb','addr:district','addr:city','addr:province'] if k in tags and tags[k]))
    if locality and len(locality)<90:label+=', '+locality
    if obj.is_node():
        if not obj.location.valid():continue
        lat,lng=obj.lat,obj.lon;typ='node';accuracy='point'
    else:
        points=[(n.lat,n.lon,n.ref) for n in obj.nodes if n.location.valid()]
        if not points:continue
        if len(points)>1 and points[0][2]==points[-1][2]:points.pop()
        lat=sum(p[0] for p in points)/len(points);lng=sum(p[1] for p in points)/len(points);typ='way';accuracy='centroid'
    if not (8<=lat<=24 and 101<=lng<=110) or len(label)>200:continue
    key=norm(label)
    if not key:continue
    batch.append((key,label,round(lat,6),round(lng,6),typ+':'+str(obj.id),kind,accuracy));count+=1
    if len(batch)>=10000:
        db.executemany('INSERT INTO addresses VALUES (?,?,?,?,?,?,?)',batch);db.commit();batch=[]
if batch:db.executemany('INSERT INTO addresses VALUES (?,?,?,?,?,?,?)',batch);db.commit()
db.execute("INSERT INTO addresses(addresses) VALUES('optimize')");db.commit()
print('rows',count,'bytes',os.path.getsize(out),'check',db.execute('PRAGMA quick_check').fetchone())
db.close()
