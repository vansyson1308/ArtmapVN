import osmium, json, gzip, unicodedata, collections, time, sys
S='vietnam-latest.osm.pbf';t=time.monotonic();bbox=(105.70,20.94,106.00,21.14)
def norm(s):return ' '.join(''.join(c for c in unicodedata.normalize('NFD',str(s).lower().replace('đ','d')) if unicodedata.category(c)!='Mn').split())
rows=[];matches=[];seen=set()
fp=osmium.FileProcessor(S,osmium.osm.NODE|osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter('addr:housenumber','name','name:vi','name:en'))
for o in fp:
 tags=o.tags;number=tags.get('addr:housenumber');street=tags.get('addr:street')
 name=tags.get('name:vi') or tags.get('name') or tags.get('name:en') or ''
 special=('giao thong van tai' in norm(name) or 'university of transport and communications' in norm(name) or 'naforimex' in norm(name) or 'gpbank' in norm(name))
 institution=tags.get('amenity')=='university' and bool(name)
 if not (number and street or institution or special):continue
 if o.is_node():
  if not o.location.valid():continue
  lat,lng=o.lat,o.lon; typ='node';nodes=None
 else:
  points=[(n.lat,n.lon,n.ref) for n in o.nodes if n.location.valid()]
  if not points:continue
  if len(points)>1 and points[0][2]==points[-1][2]:points.pop()
  lat=sum(p[0] for p in points)/len(points);lng=sum(p[1] for p in points)/len(points);typ='way';nodes=points
 if not (bbox[0]<=lng<=bbox[2] and bbox[1]<=lat<=bbox[3]):continue
 if number and street and len(number)<=30 and len(street)<=120:
  label=number+' '+street;kind='address'
 elif institution:label=name;kind='university'
 elif special:label=name;kind='place'
 else:continue
 key=(typ,o.id)
 if key in seen:continue
 seen.add(key)
 rows.append([typ+':'+str(o.id),round(lat,6),round(lng,6),label,kind,'centroid' if typ=='way' else 'point'])
 if institution and kind=='address':
  rows.append([typ+':'+str(o.id)+':name',round(lat,6),round(lng,6),name+' · '+label,'university','centroid' if typ=='way' else 'point'])
 if special or (number=='40' and 'hai ba trung' in norm(street or '')):
  matches.append(dict(id=typ+':'+str(o.id),lat=lat,lng=lng,name=name,number=number,street=street,kind=kind,nodes=nodes))
# Two documented cross-reference aliases; exact OSM way/node geometry is used.
naforimex=next(p for p in matches if p['id']=='way:701882888' and 'naforimex' in norm(p['name']))
campus=next(p for p in matches if p['id']=='way:826346237' and 'dai hoc giao thong van tai' in norm(p['name']))
assert any(n[2]==7715460674 for n in campus['nodes'])
gate=next(n for n in campus['nodes'] if n[2]==7715460674)
rows.append(['way:701882888:alias',round(naforimex['lat'],6),round(naforimex['lng'],6),'40 Hai Bà Trưng · Tòa nhà Naforimex','address','alias-centroid'])
rows.append(['node:7715460674:alias',round(gate[0],6),round(gate[1],6),'Đại học Giao thông Vận tải · cổng (3 Cầu Giấy)','university','gate'])
rows.sort(key=lambda x:x[0])
json.dump(matches,open('matches.json','w'),ensure_ascii=False,indent=2)
data={'source':'OpenStreetMap contributors; Geofabrik Vietnam region','license':'ODbL-1.0','extent':bbox,'dataDate':'2027-01-01','rows':rows,'aliases':[{'id':'way:701882888:alias','source':'https://www.ccifv.org/en/the-chamber/how-to-find-us.html','basis':'Official address matches OSM Naforimex building; alternate 19 Phố Bà Triệu in OSM; building centroid, not entrance.'},{'id':'node:7715460674:alias','source':'https://tuyensinh.utc.edu.vn/lien-he','basis':'Official campus address 3 Cầu Giấy; gate is OSM node 7715460674 on campus way 826346237, access not independently verified.'}]}
with gzip.open('hanoi-addresses.json.gz','wt',encoding='utf8',compresslevel=9) as f:json.dump(data,f,ensure_ascii=False,separators=(',',':'))
print('rows',len(rows),'matches',len(matches),'seconds',round(time.monotonic()-t,1))
