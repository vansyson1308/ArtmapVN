import {searchKey} from './gazetteer.js';
import {distanceKm} from './feature-query.js';
export function buildAddressIndex(data){
 if(data?.license!=='ODbL-1.0'||!Array.isArray(data.rows)||data.rows.length>100000)throw Error('Invalid address index');
 return data.rows.flatMap(r=>{
  if(!Array.isArray(r)||r.length!==6)return [];
  const [id,lat,lng,name,kind,accuracy]=r;
  if(typeof id!=='string'||! /^(node|way):\d+(?::(?:alias|name))?$/.test(id)||!Number.isFinite(lat)||Math.abs(lat)>85.0511||!Number.isFinite(lng)||Math.abs(lng)>180||typeof name!=='string'||name.length>160||!['address','university','place'].includes(kind))return [];
  return [{id:'addr:'+id,lat,lng,vi:name,en:name,kind,accuracy,source:'address',layer:'poi',zoom:15,key:searchKey(name)}];
 });
}
export function searchAddresses(query,index,center,limit=8){
 const q=searchKey(query);if(q.length<2||!index)return [];
 const tokens=q.split(' ').filter(Boolean);
 const hits=[];
 for(const p of index){
  const k=p.key;
  if(/^\d+$/.test(tokens[0])&&p.kind==='address'&&k.split(' ',1)[0]!==tokens[0])continue;
  const rank=k===q?0:k.startsWith(q)?1:k.includes(q)?2:tokens.every(t=>(' '+k+' ').includes(' '+t+' '))?3:99;
  if(rank<99)hits.push({p,rank,distance:distanceKm(center,p)});
 }
 return hits.sort((a,b)=>a.rank-b.rank||a.distance-b.distance).slice(0,limit).map(({p,distance})=>({...p,distance}));
}
export async function loadAddressIndex(url){
 const r=await fetch(url,{credentials:'same-origin',cache:'force-cache',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Address index unavailable');
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length>4*1024*1024)throw Error('Address index too big');
 const decoded=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes;
 if(decoded.byteLength>12*1024*1024)throw Error('Address index too big');
 return buildAddressIndex(JSON.parse(new TextDecoder().decode(decoded)));
}
