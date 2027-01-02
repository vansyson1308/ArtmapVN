/** Normalize validated road geometry into the world copy nearest the map. */
import {nearLng} from './journey.js';
import {isAndroid,nativeRoute} from './android-route.js';
export function roadGeometry(geometry,centerLng){
 if(!geometry?.length)return [];
 const out=[[geometry[0][0],nearLng(geometry[0][1],centerLng)]];
 for(const [lat,lng] of geometry.slice(1))out.push([lat,nearLng(lng,out.at(-1)[1])]);
 let lo=Infinity,hi=-Infinity;for(const p of out){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);}const shift=360*Math.round((centerLng-(lo+hi)/2)/360);
 return out.map(([lat,lng])=>[lat,lng+shift]);
}
export function routeTime(seconds,lang){
 const minutes=Math.max(1,Math.ceil(seconds/60)),h=Math.floor(minutes/60),m=minutes%60;
 return lang==='vi'?(h?h+' giờ '+m+' phút':m+' phút'):(h?h+' h '+m+' min':m+' min');
}
export async function routeCapability(){try{const r=await fetch('/api/capabilities',{cache:'no-store'});if(!r.ok)return {route:false};const data=await r.json();return data&&typeof data==='object'?data:{route:false};}catch{return {route:false};}}
export async function requestRoadRoute(stops,signal,mode='car'){
 if(isAndroid())return nativeRoute(stops,signal,mode);
 const r=await fetch('/api/route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stops:stops.map(p=>({lat:p.lat,lng:p.lng})),...(mode==='car'?{}:{mode})}),signal,cache:'no-store'});
 const data=await r.json();
 if(!r.ok||data.code!=='Ok')throw new Error(data.code||'Unavailable');
 return data;
}
