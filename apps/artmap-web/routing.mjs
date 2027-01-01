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
 url.search=new URLSearchParams({overview:'full',geometries:'geojson',steps:'false',alternatives:'false',radiuses:stops.map(()=>100).join(';')}).toString();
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
export function parseRoute(data,count){
 if(data?.code==='NoRoute'||data?.code==='NoSegment')return {status:422,data:{code:'NoRoute'}};
 const r=data?.routes?.[0],coords=r?.geometry?.coordinates,waypoints=data?.waypoints;
 const validCoord=p=>Array.isArray(p)&&p.length>=2&&bounded(p[0],-180,180)&&bounded(p[1],-85.0511,85.0511);
 if(data?.code!=='Ok'||r?.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length<2||coords.length>MAX_GEOMETRY||!coords.every(validCoord)||!bounded(r.distance,0,40000000)||!bounded(r.duration,0,31536000)||!Array.isArray(waypoints)||waypoints.length!==count||!waypoints.every(w=>validCoord(w.location)&&bounded(w.distance,0,100.1)))return {status:502,data:{code:'InvalidRoute'}};
 return {status:200,data:{code:'Ok',mode:'car',distanceMeters:r.distance,durationSeconds:r.duration,geometry:coords.map(([lng,lat])=>[lat,lng]),waypoints:waypoints.map(w=>({lat:w.location[1],lng:w.location[0],snapMeters:w.distance}))}};
}
export function makeRouter({base=process.env.ARTMAP_ROUTE_BASE||'',coverage=process.env.ARTMAP_ROUTE_COVERAGE||'',dataDate=process.env.ARTMAP_ROUTE_DATA_DATE||'',fetcher=fetch}={}){
 if(base)routeURL(base,[{lat:0,lng:0},{lat:1,lng:1}]); // fail fast on invalid operator config
 let active=0,last=0;
 const safeLabel=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100):'';
 return {enabled:!!base,coverage:safeLabel(coverage),dataDate:/^\d{4}-\d{2}-\d{2}$/.test(dataDate)?dataDate:'',async route(raw){
  const stops=validateRouteStops(raw);
  if(!base)return {status:503,data:{code:'Disabled'}};
  if(!stops)return {status:400,data:{code:'InvalidStops'}};
  const now=Date.now();
  if(active>=2||now-last<1000)return {status:429,data:{code:'RateLimited'}};
  active++;last=now;
  try{
   const response=await fetcher(routeURL(base,stops),{signal:AbortSignal.timeout(12000),redirect:'error',headers:{'User-Agent':'ArtmapVN/0.1 (operator-configured OSRM; https://github.com/vansyson1308/ArtmapVN)'}});
   if(response.status===429)return {status:429,data:{code:'RateLimited'}};
   const data=await boundedJson(response);
   if(data?.code==='NoRoute'||data?.code==='NoSegment')return {status:422,data:{code:'NoRoute'}};
   if(!response.ok)return {status:502,data:{code:'Unavailable'}};
   return parseRoute(data,stops.length);
  }catch{return {status:502,data:{code:'Unavailable'}};}
  finally{active--;}
 }};
}
