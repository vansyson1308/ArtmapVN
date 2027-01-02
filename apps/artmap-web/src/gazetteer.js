import {normalize} from './geo.js';
import {distanceKm} from './feature-query.js';
export const GAZETTEER_DATE='2026-12-31';
const MAX_ROWS=50000,MAX_COMPRESSED=2*1024*1024,MAX_DECODED=8*1024*1024;
const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const settlement=new Set(['city','town','village','hamlet','suburb','neighbourhood','quarter','locality','municipality']);
const priority={city:0,town:1,municipality:1,village:2,suburb:3,quarter:4,neighbourhood:4,hamlet:4,locality:5};
export function searchKey(value){return normalize(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function buildGazetteerIndex(data){
 if(!data||data.license!=='ODbL-1.0'||data.dataDate!==GAZETTEER_DATE||!Array.isArray(data.rows)||data.rows.length>MAX_ROWS)throw new Error('Invalid gazetteer metadata');
 const seen=new Set(),index=[];
 for(const row of data.rows){
  if(!Array.isArray(row)||row.length!==6)continue;
  const [id,lat,lng,vi,en,kind]=row;
  if(!Number.isSafeInteger(id)||id<=0||seen.has(id)||!valid(lat,-85.0511,85.0511)||!valid(lng,-180,180)||typeof vi!=='string'||typeof en!=='string'||typeof kind!=='string'||vi.length>120||en.length>120||kind.length>40)continue;
  const a=searchKey(vi),b=searchKey(en);if(!a&&!b)continue;
  seen.add(id);index.push({id:'vn:'+id,osmId:id,lat,lng,vi,en,kind,source:'gazetteer',layer:settlement.has(kind)?'place':'poi',zoom:kind==='city'?12:kind==='town'?13:14,a,b,rank:priority[kind]??6});
 }
 if(!index.length)throw new Error('Empty gazetteer');return index;
}
export function searchGazetteer(query,index,center,limit=12){
 const q=searchKey(query);if(q.length<2||q.length>120||!Array.isArray(index))return [];
 const words=q.split(' ').filter(Boolean);if(words.length>12)return [];
 const score=name=>name===q?0:name.startsWith(q)?1:(' '+name+' ').includes(' '+q+' ')?2:name.includes(q)?3:words.every(w=>name.includes(w))?4:99;
 const matches=[];
 for(const p of index){const match=Math.min(score(p.a),score(p.b));if(match!==99)matches.push({p,match,distance:distanceKm(center,p)});}
 matches.sort((a,b)=>a.match-b.match||a.p.rank-b.p.rank||a.distance-b.distance||a.p.osmId-b.p.osmId);
 return matches.slice(0,Math.min(30,limit)).map(({p,distance})=>{const {a,b,rank,...point}=p;return {...point,distance};});
}
async function readBounded(stream,limit){
 if(!stream)throw new Error('No gazetteer data');const reader=stream.getReader();let size=0;const parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw new Error('Gazetteer too large');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}return bytes;
}
export async function loadGazetteer(url){
 const response=await fetch(url,{credentials:'same-origin',cache:'force-cache',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Gazetteer unavailable');
 const compressed=await readBounded(response.body,MAX_COMPRESSED);
 const decoded=compressed[0]===0x1f&&compressed[1]===0x8b?await readBounded(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),MAX_DECODED):compressed;
 return buildGazetteerIndex(JSON.parse(new TextDecoder().decode(decoded)));
}
