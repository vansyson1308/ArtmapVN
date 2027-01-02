// Representative places, not proof of every road/address or entire jurisdiction.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {makeOfflineGateway} from '../../artmap-web/offline-tiles.mjs';
const root=new URL('../',import.meta.url),sampleRows=JSON.parse(fs.readFileSync(new URL('tools/province-samples.json',root))),index=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../artmap-web/public/data/vietnam-gazetteer.json.gz',root))));
const rows=new Map(index.rows.map(row=>[row[0],row]));
const gateway=await makeOfflineGateway([process.argv[2]]);
const result=[];
try{
 for(const [province,id] of sampleRows){
  const [_,lat,lng,place]=rows.get(id);const zoom=15,n=2**zoom,x=Math.floor((lng+180)/360*n),y=Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n);
  const r=await gateway.fetchTile({z:zoom,x,y});
  result.push({province,place,id,lat,lng,tile:[zoom,x,y],bytes:r.status===200?r.body.length:0,status:r.status});
 }
}finally{await gateway.close();}
console.log(JSON.stringify(result,null,2));
if(result.length!==34||result.some(r=>r.status!==200||r.bytes===0))process.exitCode=1;
