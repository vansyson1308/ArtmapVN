"""Representative OSM place-to-named-point pairs, not exhaustive routing validation."""
import csv,gzip,json,math,sys,time
from pathlib import Path
import valhalla
root=Path(__file__).resolve().parents[2]
rows=json.load(gzip.open(root/'artmap-web/public/data/vietnam-gazetteer.json.gz'))['rows']
by_id={r[0]:r for r in rows}
samples=json.load(open(Path(__file__).with_name('province-samples.json')))
actor=valhalla.Actor(sys.argv[1])
def km(a,b):
    lat1,lat2=math.radians(a[1]),math.radians(b[1])
    u=math.sin((lat2-lat1)/2)**2+math.cos(lat1)*math.cos(lat2)*math.sin(math.radians(b[2]-a[2])/2)**2
    return 12742*math.asin(min(1,math.sqrt(u)))
def route(a,b):
    q={'locations':[{'lat':p[1],'lon':p[2],'type':'break','radius':100,'search_cutoff':100} for p in (a,b)],'costing':'motor_scooter','costing_options':{'motor_scooter':{'top_speed':45,'use_primary':0.5}},'format':'osrm','shape_format':'geojson','language':'en-US','units':'kilometers'}
    r=actor.route(q);first=r['routes'][0]
    steps=[s for l in first['legs'] for s in l['steps']]
    if r.get('code')!='Ok' or len(first['geometry']['coordinates'])<2 or len(steps)<2 or any(s.get('driving_side')!='right' for s in steps) or any(w.get('distance',999)>100.1 for w in r['waypoints']):raise ValueError('invalid route or right-side/snap gate')
    return {'meters':round(first['distance'],1),'seconds':round(first['duration'],1),'steps':len(steps),'vertices':len(first['geometry']['coordinates']),'maxSnapMeters':max(w['distance'] for w in r['waypoints'])}
results=[]
for province,identifier in samples:
    start=by_id[identifier]
    points=sorted((r for r in rows if r[-1] in ('hospital','station','bus_station','university','museum','monument','attraction') and 0.6<=km(start,r)<=5),key=lambda r:km(start,r))
    if not points:points=sorted((r for r in rows if r[-1] in ('suburb','neighbourhood','town','village') and 0.6<=km(start,r)<=5),key=lambda r:km(start,r))
    record={'province':province,'start':start,'attempts':[]}
    for destination in points[:4]:
        t=time.monotonic()
        try:
            data=route(start,destination);record.update(status='pass',destination=destination,elapsedMs=round(1000*(time.monotonic()-t)),**data);break
        except Exception as e:record['attempts'].append({'destination':destination,'error':str(e)[:200]})
    else:record['status']='fail'
    results.append(record);print(province,record['status'],record.get('meters'),flush=True)
json.dump(results,open(sys.argv[2],'w'),ensure_ascii=False,indent=2)
print(sum(r['status']=='pass' for r in results),'/',len(results))
if any(r['status']!='pass' for r in results):sys.exit(1)
