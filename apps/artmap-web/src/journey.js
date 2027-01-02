import {distanceKm} from './feature-query.js';
export const MAX_STOPS=16;
const MAX_LAT=85.0511,rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI;
export function cleanStop(p){
 if(!p||typeof p.lat!=='number'||typeof p.lng!=='number'||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>MAX_LAT||Math.abs(p.lng)>180)return null;
 const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100):'';
 return {lat:p.lat,lng:p.lng,vi:clean(p.vi)||'Điểm đã chọn',en:clean(p.en)||'Selected spot'};
}
export function readJourney(data){return Array.isArray(data)?data.slice(0,MAX_STOPS).map(cleanStop).filter(Boolean):[];}
export function addStop(stops,point){
 const p=cleanStop(point);if(!p||stops.length>=MAX_STOPS)return stops;
 // Duplicate consecutive stops add no distance; return to an earlier stop is allowed.
 if(stops.length&&distanceKm(stops.at(-1),p)<.001)return stops;
 return [...stops,p];
}
export function moveStop(stops,i,step){
 const j=i+step;if(!Number.isInteger(i)||![-1,1].includes(step)||i<0||j<0||i>=stops.length||j>=stops.length)return stops;
 const next=[...stops];[next[i],next[j]]=[next[j],next[i]];return next;
}
export function journeyKm(stops){return stops.slice(1).reduce((sum,p,i)=>sum+distanceKm(stops[i],p),0);}
export function nearLng(lng,anchor){return lng+360*Math.round((anchor-lng)/360);}
function vector(p){const a=rad(p.lat),b=rad(p.lng);return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)];}
/** Sample the shortest great-circle arc. Antipodes have no unique shortest
 * arc; use a deterministic orthogonal direction. Clamp to Mercator domain. */
export function greatCircle(a,b){
 const u=vector(a),v=vector(b),dot=Math.max(-1,Math.min(1,u.reduce((n,x,i)=>n+x*v[i],0))),angle=Math.acos(dot);
 if(angle<1e-9)return [[a.lat,a.lng],[b.lat,nearLng(b.lng,a.lng)]];
 let w=v.map((x,i)=>x-dot*u[i]),norm=Math.hypot(...w);
 if(norm<1e-9){const axis=Math.abs(u[2])<.9?[0,0,1]:[1,0,0],d=axis.reduce((n,x,i)=>n+x*u[i],0);w=axis.map((x,i)=>x-d*u[i]);norm=Math.hypot(...w);}
 w=w.map(x=>x/norm);
 const steps=Math.min(128,Math.max(2,Math.ceil(deg(angle)/2))),out=[[a.lat,a.lng]];
 for(let i=1;i<steps;i++){
  const q=u.map((x,j)=>x*Math.cos(angle*i/steps)+w[j]*Math.sin(angle*i/steps));
  const lat=Math.max(-MAX_LAT,Math.min(MAX_LAT,deg(Math.atan2(q[2],Math.hypot(q[0],q[1])))));
  const lng=nearLng(deg(Math.atan2(q[1],q[0])),out.at(-1)[1]);out.push([lat,lng]);
 }
 out.push([b.lat,nearLng(b.lng,out.at(-1)[1])]);return out;
}
export function journeyLegs(stops,centerLng){
 return stops.slice(1).map((b,i)=>{
  const leg=greatCircle(stops[i],b),lo=Math.min(...leg.map(p=>p[1])),hi=Math.max(...leg.map(p=>p[1]));
  const shift=360*Math.round((centerLng-(lo+hi)/2)/360);
  return leg.map(([lat,lng])=>[lat,lng+shift]);
 });
}
export function fitJourney(stops,centerLng){
 if(!stops.length)return [];
 const result=[[stops[0].lat,nearLng(stops[0].lng,centerLng)]];
 for(let i=1;i<stops.length;i++){
  const leg=greatCircle(stops[i-1],stops[i]),shift=result.at(-1)[1]-leg[0][1];
  result.push(...leg.slice(1).map(([lat,lng])=>[lat,lng+shift]));
 }
 return result;
}
export function formatKm(km,lang='vi'){
 const f=n=>new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-US',{maximumFractionDigits:1}).format(n);
 return km<1?f(Math.round(km*1000))+' m':f(km)+' km';
}
