/** Optional, operator-configured OSRM car graph. No public router default.
 * No route cache or request logging; only explicit POSTs can send stops. */
const MAX_STOPS=16,MAX_GEOMETRY=50000,MAX_BODY=4*1024*1024;
const bounded=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export function validateRouteStops(value){
 if(!Array.isArray(value)||value.length<2||value.length>MAX_STOPS)return null;
 const result=[];
 for(const p of value){
  if(!p||!bounded(p.lat,-85.0511,85.0511)||!bounded(p.lng,-180,180))return null;
  result.push({lat:Number(p.lat.toFixed(6)),lng:Number(p.lng.toFixed(6))});
 }
 return result;
}
export function routeURL(base,stops){
 const url=new URL(base);
 if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))))throw new Error('Router must be an authorized HTTPS or local HTTP base URL');
 const coordinates=stops.map(p=>p.lng+','+p.lat).join(';');
 url.pathname=url.pathname.replace(/\/$/,'')+'/route/v1/driving/'+coordinates;
 url.search=new URLSearchParams({overview:'full',geometries:'geojson',steps:'true',alternatives:'false',radiuses:stops.map(()=>100).join(';')}).toString();
 return url;
}
async function boundedJson(response){
 if(Number(response.headers.get('content-length')||0)>MAX_BODY)throw new Error('Router response too large');
 if(!response.body)throw new Error('Missing router response');
 const reader=response.body.getReader();let n=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX_BODY){await reader.cancel();throw new Error('Router response too large');}chunks.push(Buffer.from(value));}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks,n).toString('utf8'));
}
export function parseRoute(data,count,mode='car'){
 if(!['car','motorcycle'].includes(mode))return {status:400,data:{code:'InvalidMode'}};
 if(data?.code==='NoRoute'||data?.code==='NoSegment')return {status:422,data:{code:'NoRoute'}};
 const r=data?.routes?.[0],coords=r?.geometry?.coordinates,waypoints=data?.waypoints;
 const validCoord=p=>Array.isArray(p)&&p.length>=2&&bounded(p[0],-180,180)&&bounded(p[1],-85.0511,85.0511);
 if(data?.code!=='Ok'||r?.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length<2||coords.length>MAX_GEOMETRY||!coords.every(validCoord)||!bounded(r.distance,0,40000000)||!bounded(r.duration,0,31536000)||!Array.isArray(waypoints)||waypoints.length!==count||!waypoints.every(w=>validCoord(w.location)&&bounded(w.distance,0,100.1)))return {status:502,data:{code:'InvalidRoute'}};
 const steps=[];
 if(Array.isArray(r.legs)){
  if(r.legs.length!==count-1)return {status:502,data:{code:'InvalidRoute'}};
  for(const leg of r.legs){
   if(!Array.isArray(leg.steps))return {status:502,data:{code:'InvalidRoute'}};
   for(const step of leg.steps){
    const m=step?.maneuver;
    if(steps.length>=500||!m||!validCoord(m.location)||typeof m.type!=='string'||m.type.length>40||!bounded(step.distance,0,40000000)||!bounded(step.duration,0,31536000))return {status:502,data:{code:'InvalidRoute'}};
    const clean=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,120):'';
    steps.push({type:clean(m.type),modifier:clean(m.modifier),name:clean(step.name),ref:clean(step.ref),distanceMeters:step.distance,durationSeconds:step.duration,lat:m.location[1],lng:m.location[0],exit:Number.isInteger(m.exit)&&m.exit>0&&m.exit<=30?m.exit:null});
   }
  }
 }
 if(mode==='motorcycle'&&steps.length<2)return {status:502,data:{code:'InvalidRoute'}};
 return {status:200,data:{code:'Ok',mode,distanceMeters:r.distance,durationSeconds:r.duration,geometry:coords.map(([lng,lat])=>[lat,lng]),waypoints:waypoints.map(w=>({lat:w.location[1],lng:w.location[0],snapMeters:w.distance})),steps}};

}
export function makeRouter({base=process.env.ARTMAP_ROUTE_BASE||'',motorcycleBase=process.env.ARTMAP_MOTORCYCLE_ROUTE_BASE||'',coverage=process.env.ARTMAP_ROUTE_COVERAGE||'',dataDate=process.env.ARTMAP_ROUTE_DATA_DATE||'',fetcher=fetch}={}){
 const endpoints={car:base,motorcycle:motorcycleBase};
 for(const endpoint of Object.values(endpoints))if(endpoint)routeURL(endpoint,[{lat:0,lng:0},{lat:1,lng:1}]); // fail fast on invalid operator config
 let active=0,last=0;
 const safeLabel=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100):'';
 return {enabled:!!(base||motorcycleBase),modes:Object.keys(endpoints).filter(k=>!!endpoints[k]),coverage:safeLabel(coverage),dataDate:/^\d{4}-\d{2}-\d{2}$/.test(dataDate)?dataDate:'',async route(raw,mode='car'){
  if(!Object.hasOwn(endpoints,mode))return {status:400,data:{code:'InvalidMode'}};
  const endpoint=endpoints[mode],stops=validateRouteStops(raw);
  if(!endpoint)return {status:503,data:{code:'Disabled'}};
  if(!stops)return {status:400,data:{code:'InvalidStops'}};
  const now=Date.now();
  if(active>=2||now-last<1000)return {status:429,data:{code:'RateLimited'}};
  active++;last=now;
  try{
   const response=await fetcher(routeURL(endpoint,stops),{signal:AbortSignal.timeout(12000),redirect:'error',headers:{'User-Agent':'ArtmapVN/0.1 (operator-configured OSRM; https://github.com/vansyson1308/ArtmapVN)'}});
   if(response.status===429)return {status:429,data:{code:'RateLimited'}};
   const data=await boundedJson(response);
   if(data?.code==='NoRoute'||data?.code==='NoSegment')return {status:422,data:{code:'NoRoute'}};
   if(!response.ok)return {status:502,data:{code:'Unavailable'}};
   return parseRoute(data,stops.length,mode);
  }catch{return {status:502,data:{code:'Unavailable'}};}
  finally{active--;}
 }};
}
