/**
 * ArtmapVN local preview server. Fixed upstream template configured by the
 * server operator; no arbitrary URL proxy. The browser paints the MVT bytes.
 * Intended for local/private evaluation; use a permitted provider for production.
 */
import http from 'node:http';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {makeRouter} from './routing.mjs';
import { fileURLToPath } from 'node:url';

const appDir=path.dirname(fileURLToPath(import.meta.url));
const root=path.join(appDir,'dist');
const PREVIEW_TEMPLATE='https://papers.reearth.land/protomaps/{z}/{x}/{y}.mvt';
const TEMPLATE=process.env.ARTMAP_TILE_TEMPLATE || PREVIEW_TEMPLATE;
const tilePattern=/^\/api\/tiles\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.mvt$/;
const MAX_BYTES=64*1024*1024,MAX_TILES=220,MAX_TILE_BYTES=4*1024*1024,TTL=60*60*1000;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.gz':'application/gzip','.md':'text/plain; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.myb':'application/json','.png':'image/png','.svg':'image/svg+xml'};
export function parseTile(p){
 const m=p.match(tilePattern);if(!m)return null;
 const [z,x,y]=m.slice(1).map(Number);if(z<0||z>15||x>=2**z||y>=2**z)return null;
 return {z,x,y,key:z+'/'+x+'/'+y};
}
function upstream(template,tile){
 const url=new URL(template.replace('{z}',tile.z).replace('{x}',tile.x).replace('{y}',tile.y));
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw new Error('Tile provider must be HTTPS or local HTTP');
 return url;
}
function respond(res,status,body,type='text/plain; charset=utf-8',extra={}){
 res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Permissions-Policy':'geolocation=(self)','Cache-Control':'no-store',...extra});res.end(body);
}
export function makeGateway({template=TEMPLATE,fetcher=fetch,maxConcurrent=4}={}){
 const cache=new Map(),inFlight=new Map(),queue=[];let active=0,bytes=0;
 function trim(){while(cache.size>MAX_TILES||bytes>MAX_BYTES){const key=cache.keys().next().value;bytes-=cache.get(key).body.length;cache.delete(key);}}
 function queued(fn){return new Promise((resolve,reject)=>{if(queue.length>80){resolve({status:503,body:Buffer.from('Tile queue full; try again')});return;}queue.push(()=>fn().then(resolve,reject).finally(()=>{active--;drain();}));drain();});}
 function drain(){while(active<maxConcurrent&&queue.length){active++;queue.shift()();}}
 async function fetchTile(tile){
  const old=cache.get(tile.key);
  if(old&&Date.now()-old.time<TTL){cache.delete(tile.key);cache.set(tile.key,old);return old;}
  if(old){bytes-=old.body.length;cache.delete(tile.key);}
  if(inFlight.has(tile.key))return inFlight.get(tile.key);
  const promise=queued(async()=>{
   let r;try{r=await fetcher(upstream(template,tile),{signal:AbortSignal.timeout(18000),redirect:'error',headers:{'User-Agent':'ArtmapVN/0.1 (local map preview; https://github.com/vansyson1308/ArtmapVN)'}});}
   catch{return {status:502,body:Buffer.from('Tile provider unavailable')};}
   if(r.status===404)return {status:404,body:Buffer.from('No tile')};
   if(!r.ok)return {status:r.status===429?429:502,body:Buffer.from('Tile provider HTTP '+r.status)};
   const size=Number(r.headers.get('content-length')||0);
   if(size>MAX_TILE_BYTES)return {status:502,body:Buffer.from('Tile exceeds limit')};
   const body=Buffer.from(await r.arrayBuffer());
   if(body.length===0||body.length>MAX_TILE_BYTES)return {status:502,body:Buffer.from('Invalid tile size')};
   const result={status:200,body,time:Date.now()};cache.set(tile.key,result);bytes+=body.length;trim();return result;
  }).finally(()=>inFlight.delete(tile.key));
  inFlight.set(tile.key,promise);return promise;
 }
 return {info:{mode:template===PREVIEW_TEMPLATE?'preview':'custom'},fetchTile,stats:()=>({tiles:cache.size,bytes,inFlight:inFlight.size,queued:queue.length})};
}
const LOCAL_HOSTS=['127.0.0.1','localhost','[::1]'];
function hostAllowed(header,allowed){
 if(typeof header!=='string'||!/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::[0-9]{1,5})?$/i.test(header))return false;
 try{return allowed.has(new URL('http://'+header).hostname.toLowerCase());}catch{return false;}
}
export function createServer({gateway=makeGateway(),router=makeRouter(),staticRoot=root,allowedHosts=LOCAL_HOSTS}={}){
 const allowed=new Set(allowedHosts.map(s=>String(s).toLowerCase()));
 const json=(res,status,data)=>respond(res,status,JSON.stringify(data),'application/json; charset=utf-8');

 return http.createServer(async(req,res)=>{
  // Protect a loopback service against hostile Host headers / DNS rebinding.
  if(!hostAllowed(req.headers.host,allowed))return respond(res,403,'Unrecognized host');
  let p;try{p=new URL(req.url,'http://localhost').pathname;}catch{return respond(res,400,'Invalid URL');}
  if(p==='/api/capabilities'){
   if(req.method!=='GET')return json(res,405,{code:'MethodNotAllowed'});
   return json(res,200,{route:router.enabled,routeMode:router.enabled?(router.modes?.[0]||'car'):null,routeModes:router.enabled?(router.modes||['car']):[],coverage:router.enabled?router.coverage||'':'',dataDate:router.enabled?router.dataDate||'':'',tileSource:gateway.info||{mode:'unknown'}});
  }
  if(p==='/api/route'){
   if(req.method!=='POST')return json(res,405,{code:'MethodNotAllowed'});
   if(!router.enabled)return json(res,503,{code:'Disabled'});
   // JSON-only and reject cross-origin callers. Local preview is not an open routing proxy.
   const origin=req.headers.origin,host=req.headers.host;
   if(origin&&origin!=='http://'+host&&origin!=='https://'+host)return json(res,403,{code:'Origin'});
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return json(res,415,{code:'ContentType'});
   if(Number(req.headers['content-length']||0)>4096)return json(res,413,{code:'TooLarge'});
   try{
    let n=0;const parts=[];
    for await(const chunk of req){n+=chunk.length;if(n>4096)return json(res,413,{code:'TooLarge'});parts.push(chunk);}
    const input=JSON.parse(Buffer.concat(parts,n).toString('utf8'));
    const result=await router.route(input?.stops,input?.mode??'car');return json(res,result.status,result.data);
   }catch{return json(res,400,{code:'InvalidStops'});}
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return respond(res,405,'Method not allowed');
  if(p.startsWith('/api/tiles/')){
   const tile=parseTile(p);if(!tile)return respond(res,400,'Invalid tile');
   try{const result=await gateway.fetchTile(tile);return respond(res,result.status,req.method==='HEAD'?undefined:result.body,result.status===200?'application/vnd.mapbox-vector-tile':'text/plain; charset=utf-8',result.status===200?{'Cache-Control':'public,max-age=3600','Content-Length':result.body.length}:{});}catch{return respond(res,502,'Unable to fetch tile');}
  }
  let relative;try{relative=decodeURIComponent(p==='/'?'/index.html':p).replace(/^\/+/, '');}catch{return respond(res,400,'Invalid path');}
  const filename=path.resolve(staticRoot,relative);
  if(!filename.startsWith(path.resolve(staticRoot)+path.sep))return respond(res,403,'Forbidden');
  try{
   const body=await fs.readFile(filename);
   return respond(res,200,req.method==='HEAD'?undefined:body,types[path.extname(filename)]||'application/octet-stream',{'Content-Length':body.length,'Cache-Control':relative.startsWith('assets/')?'public,max-age=604800':'no-cache'});
  }catch{return respond(res,404,'Not found');}
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4173);
 const host=process.env.HOST||'127.0.0.1';
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
 const localNames=await fs.readdir(path.join(appDir,'data')).catch(()=>[]);
 const configured=process.env.ARTMAP_OFFLINE_ARCHIVES?.split(path.delimiter).filter(Boolean);
 const filenames=configured?.length?configured:localNames.filter(n=>n.endsWith('.pmtiles')).sort().map(n=>path.join(appDir,'data',n));
 let gateway;
 if(filenames.length){const {makeOfflineGateway}=await import('./offline-tiles.mjs');gateway=await makeOfflineGateway(filenames);console.log('Local PMTiles:',gateway.info.archives.map(a=>a.name).join(', '));}
 else if(process.env.ARTMAP_TILE_TEMPLATE||process.env.ARTMAP_PREVIEW_TILES==='1')gateway=makeGateway();
 else gateway={info:{mode:'none'},fetchTile:async()=>({status:404,body:Buffer.from('Install local PMTiles map data or configure an authorized tile source')})};
 const allowedHosts=[...LOCAL_HOSTS,...(process.env.ARTMAP_ALLOWED_HOSTS||'').split(',').map(s=>s.trim()).filter(Boolean)];
 const server=createServer({gateway,allowedHosts});
 server.on('close',()=>gateway.close?.());
 server.on('error',error=>{console.error('ArtmapVN could not start:',error.message);process.exitCode=1;});
 server.listen(port,host,()=>{
  const url='http://'+host+':'+port;
  console.log('ArtmapVN: '+url+' (tile source: '+gateway.info.mode+')');
  if(process.env.ARTMAP_OPEN_BROWSER==='1'&&process.platform==='win32'&&['127.0.0.1','localhost'].includes(host)){
   const child=spawn('cmd.exe',['/d','/c','start','','http://127.0.0.1:'+port],{detached:true,stdio:'ignore',windowsHide:true});
   child.on('error',()=>console.log('Open '+url+' manually.'));child.unref();
  }
 });
}
