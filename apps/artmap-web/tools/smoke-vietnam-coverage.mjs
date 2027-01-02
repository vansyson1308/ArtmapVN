/** Installed-app offline coverage matrix. One or more real named-node samples in each of 34 provincial-level units.
 * Samples verify geographic access, not boundary/official label accuracy or on-road safety. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {buildGazetteerIndex,searchGazetteer} from '../src/gazetteer.js';
const [directory,outArg]=process.argv.slice(2);assert.ok(directory,'Pass extracted national release folder');
const cwd=path.resolve(directory),out=path.resolve(outArg||'national-coverage.json');
const samples=JSON.parse(await fs.readFile(new URL('./vietnam-province-samples.json',import.meta.url),'utf8'));
assert.equal(samples.length,34);
const national=JSON.parse(gunzipSync(await fs.readFile(path.join(cwd,'dist/data/vietnam-gazetteer.json.gz'))));
const index=buildGazetteerIndex(national);
const points=new Map(index.map(p=>[p.osmId,p]));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const km=(a,b)=>{const rad=Math.PI/180,dlat=(a.lat-b.lat)*rad,dlon=(a.lng-b.lng)*rad;return 12742*Math.asin(Math.sqrt(Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2));};
function tile(p,z=15){const n=2**z,x=Math.floor((p.lng+180)/360*n),y=Math.floor((1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2*n);return '/api/tiles/'+z+'/'+x+'/'+y+'.mvt';}
const pick=p=>({id:p.osmId,name:p.vi,lat:p.lat,lng:p.lng,kind:p.kind});
const runtime=path.join(cwd,'runtime-cache',process.platform==='win32'?'node-v24.24.0-win-x64/node.exe':'node-v24.24.0-linux-x64/bin/node');
const proc=spawn(runtime,[path.join(cwd,'launch.mjs'),'--no-browser','--test-control'],{cwd,stdio:['pipe','pipe','pipe'],windowsHide:true});
let exit=null,log='';const listen=b=>{const s=b.toString();log+=s;process.stdout.write(s);};proc.stdout.on('data',listen);proc.stderr.on('data',listen);proc.on('error',e=>exit={error:e.message});proc.on('exit',(code,signal)=>exit={code,signal});
const result={kind:'ArtmapVN national installed-app sample matrix',dataDate:'2027-01-01',gazetteerDate:'2026-12-31',caveat:'Representative OSM points, not full boundary/address/legal routing or road-safety validation.',platform:process.platform,samples:[],crossProvince:[]};
let base;
async function route(a,b){
 await delay(1050); // same one-second rate limit as user traffic
 const res=await fetch(base+'/api/route',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'motorcycle',stops:[{lat:a.lat,lng:a.lng},{lat:b.lat,lng:b.lng}]}),signal:AbortSignal.timeout(30000)});
 const d=await res.json(),air=1000*km(a,b);
 return {origin:pick(a),destination:pick(b),status:res.status,code:d.code,distanceMeters:d.distanceMeters,durationSeconds:d.durationSeconds,steps:d.steps?.length,geometry:d.geometry?.length,snapMeters:d.waypoints?.map(p=>p.snapMeters),airMeters:air,pass:res.ok&&d.mode==='motorcycle'&&d.code==='Ok'&&d.distanceMeters>500&&d.distanceMeters>=air*.85&&d.distanceMeters<=air*12&&d.durationSeconds>0&&d.steps?.length>=2&&d.geometry?.length>=2&&d.waypoints?.length===2&&d.waypoints.every(p=>p.snapMeters>=0&&p.snapMeters<=100.1)};
}
try{
 for(let i=0;i<1000;i++){if(exit)throw Error('Launcher exited '+JSON.stringify(exit));const m=log.match(/ARTMAPVN_READY (http:\/\/127\.0\.0\.1:\d+)/);if(m){base=m[1];break;}await delay(400);}
 assert.ok(base,'No launcher readiness');
 const caps=await fetch(base+'/api/capabilities').then(r=>r.json());assert.equal(caps.tileSource.mode,'offline');assert.deepEqual(caps.routeModes,['motorcycle']);assert.equal(caps.dataDate,'2027-01-01');assert.match(caps.coverage,/Vietnam/);assert.equal(caps.tileSource.archives[0].name,'vietnam-mainland-20270101.pmtiles');
 result.capabilities=caps;
 const accepted=[];
 for(const [province,id] of samples){
  const center=points.get(id);assert.ok(center,'Missing real gazetteer node '+id);
  const data={province,id,center:pick(center),search:searchGazetteer(center.vi,index,center).some(p=>p.osmId===id),tiles:[],routes:[]};
  for(const z of [12,15]){const r=await fetch(base+tile(center,z)),bytes=(await r.arrayBuffer()).byteLength;data.tiles.push({zoom:z,status:r.status,bytes});}
  // Try actual nearby named OSM nodes; do not fabricate arbitrary destination addresses.
  const nearby=index.map(p=>({p,d:km(center,p)})).filter(x=>x.p.osmId!==id&&x.d>=.5&&x.d<=7).sort((a,b)=>Math.abs(a.d-2)-Math.abs(b.d-2)||a.p.osmId-b.p.osmId);
  const origins=[center,...nearby.filter(x=>x.d<2.0).slice(0,3).map(x=>x.p)];
  const destinations=nearby.filter(x=>x.d>=1.8&&x.d<=6).slice(0,10).map(x=>x.p);
  outer:for(const a of origins)for(const b of destinations){if(a.osmId===b.osmId||km(a,b)<.8)continue;const r=await route(a,b);data.routes.push(r);if(r.pass){accepted.push({province,p:a});break outer;}if(data.routes.length>=12)break outer;}
  data.pass=data.search&&data.tiles.every(t=>t.status===200&&t.bytes>100)&&data.routes.some(r=>r.pass);
  result.samples.push(data);console.log('ARTMAPVN_PROVINCE',JSON.stringify({province,place:center.vi,search:data.search,tiles:data.tiles.map(x=>x.bytes),attempts:data.routes.length,pass:data.pass,route:data.routes.find(r=>r.pass)}));
  await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');
 }
 for(const provinces of [['Hà Nội','Hải Phòng'],['Đà Nẵng','Huế'],['Thành phố Hồ Chí Minh','Tây Ninh']]){
  const a=accepted.find(p=>p.province===provinces[0])?.p,b=accepted.find(p=>p.province===provinces[1])?.p;
  if(a&&b)result.crossProvince.push({provinces,...await route(a,b)});
  else result.crossProvince.push({provinces,pass:false,error:'Local sample route failed'});
 }
 await delay(1050);
 const outRoute=await fetch(base+'/api/route',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'motorcycle',stops:[{lat:0,lng:0},{lat:0.1,lng:0.1}]})});result.outside={status:outRoute.status,code:(await outRoute.json()).code};assert.equal(result.outside.status,422);
 result.total={provincePassed:result.samples.filter(s=>s.pass).length,provinceCount:34,crossProvincePassed:result.crossProvince.filter(r=>r.pass).length,crossProvinceCount:3};
 console.log('ARTMAPVN_VIETNAM_COVERAGE',JSON.stringify(result.total));
 await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');
 assert.equal(result.total.provincePassed,34,'At least one provincial sample is not covered');
 assert.equal(result.total.crossProvincePassed,3,'Inter-province sample route failed');
}finally{
 if(!exit){proc.stdin.end('stop\n');let timer;await Promise.race([once(proc,'exit'),new Promise(r=>timer=setTimeout(r,15000))]);clearTimeout(timer);if(!exit){proc.kill();throw Error('Launcher shutdown timeout');}}
 assert.equal(exit?.code,0,'Launcher graceful shutdown');
}
