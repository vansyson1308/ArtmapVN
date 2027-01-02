#!/usr/bin/env node
/** Supervise only the two child processes launched for this local app.
 * The verified official runtimes are fetched by the platform bootstrap.
 */
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {access,readdir,rm,readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareRouterStage,requiresRouterStage} from './osrm-stage.mjs';
import net from 'node:net';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const root=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2);
const smoke=args.includes('--smoke'),noBrowser=smoke||args.includes('--no-browser');
const win=process.platform==='win32';
const router=path.join(root,'runtime-cache','osrm','binding_napi_v8',win?'osrm-routed.exe':'osrm-routed');
const HANOI_GRAPH='hanoi-motorcycle.osrm',NATIONAL_GRAPH='vietnam-motorcycle.osrm';
const NATIONAL_MAP={name:'vietnam-mainland-20270101.pmtiles',sha256:'1fbbd2ce7288b0ff0eba1c5e97132444b875bee46111c1f90e94c346fc9e734a',bytes:932020744};
const stops=[{lat:21.024789,lng:105.851647},{lat:21.028853,lng:105.803054}];
const children=[];let stopping=false,stagePromise=null,stagedRouter=null,routerState=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort(preferred){
 const server=net.createServer();
 try{server.listen(preferred,'127.0.0.1');await once(server,'listening');}
 catch(e){if(e.code!=='EADDRINUSE')throw e;return freePort(0);}
 const port=server.address().port;await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));return port;
}
function start(exe,argv,env,cwd=root){
 if(stopping)throw Error('Launch interrupted');
 const child=spawn(exe,argv,{cwd,env,stdio:'inherit',windowsHide:true});
 const state={child,error:null,exit:null};
 child.on('error',e=>{state.error=e;});
 child.on('exit',(code,signal)=>{state.exit={code,signal};});
 children.push(state);return state;
}
function check(state){if(state.error)throw state.error;if(state.exit){const hint=win&&(state.exit.code>>>0)===0xc0000135?' Windows may need the official Visual C++ x64 redistributable; see RELEASE-START.md.':'';throw Error('A local service exited: '+JSON.stringify(state.exit)+hint);}}
function request(port,pathname,body){
 return new Promise((resolve,reject)=>{
  const payload=body?JSON.stringify(body):null;
  const req=http.request({hostname:'127.0.0.1',port,path:pathname,method:payload?'POST':'GET',headers:payload?{'content-type':'application/json','content-length':Buffer.byteLength(payload)}:{},timeout:4000},res=>{
   const chunks=[];let n=0;res.on('data',c=>{n+=c.length;if(n>8*1024*1024)req.destroy(Error('Response exceeds limit'));else chunks.push(c);});res.on('error',reject);res.on('end',()=>resolve({status:res.statusCode,data:Buffer.concat(chunks)}));
  });req.on('timeout',()=>req.destroy(Error('Local service timeout')));req.on('error',reject);req.end(payload);
 });
}
async function ready(state,port,pathname,validate,timeout=45000){
 const end=Date.now()+timeout;let last;
 while(Date.now()<end){check(state);try{const r=await request(port,pathname);if(r.status===200&&validate(r.data)){check(state);return;}}catch(e){last=e;}await sleep(350);}
 throw Error('Local service did not become ready: '+(last?.message||pathname));
}
async function cleanup(){
 if(stopping)return;stopping=true;
 for(const {child,exit,error} of children)if(!exit&&!error)child.kill();
 await sleep(350);
 for(const {child,exit,error} of children)if(!exit&&!error)child.kill('SIGKILL');
 if(stagePromise)await stagePromise.catch(()=>{});
 if(stagedRouter){
  for(let i=0;i<30&&routerState&&!routerState.exit&&!routerState.error;i++)await sleep(100);
  if(!routerState||routerState.exit||routerState.error)try{await rm(stagedRouter.dir,{recursive:true,force:true,maxRetries:3,retryDelay:150});}catch{console.error('Could not remove this session’s temporary OSRM folder: '+stagedRouter.dir);}
  else console.error('Router exit not confirmed; retained temporary OSRM folder: '+stagedRouter.dir);
 }
}
async function shutdown(code){await cleanup();process.exitCode=code;}
for(const [event,code] of [['SIGINT',0],['SIGTERM',0]])process.once(event,()=>{void shutdown(code);});
if(args.includes('--test-control')){process.stdin.setEncoding('utf8');process.stdin.once('data',data=>{if(data.trim()==='stop'){process.stdin.pause();process.stdin.destroy();void shutdown(0);}});process.stdin.resume();}
function openBrowser(url){
 try{const child=win?spawn('cmd.exe',['/d','/c','start','',''+url],{detached:true,stdio:'ignore',windowsHide:true}):spawn('xdg-open',[url],{detached:true,stdio:'ignore'});child.on('error',()=>console.log('Open '+url+' manually.'));child.unref();}catch{console.log('Open '+url+' manually.');}
}
async function main(){
 const manifest=JSON.parse(await readFile(path.join(root,'BUILD.json'),'utf8'));
 const platform=win?'windows-x64':'linux-x64';
 const national=manifest.edition==='vietnam-mainland';
 const graph=path.join('router','data',national?NATIONAL_GRAPH:HANOI_GRAPH);
 let mapPath;
 if(national){
  if(manifest.routerGraph!==NATIONAL_GRAPH||manifest.requiredMap?.name!==NATIONAL_MAP.name||manifest.requiredMap?.sha256!==NATIONAL_MAP.sha256||manifest.requiredMap?.bytes!==NATIONAL_MAP.bytes)throw Error('Invalid national package manifest');
  mapPath=path.join(root,'data',NATIONAL_MAP.name);
  const info=await stat(mapPath).catch(()=>null);
  if(!info?.isFile()||info.size!==NATIONAL_MAP.bytes)throw Error('Missing or incomplete national map. Place '+NATIONAL_MAP.name+' in the data folder; see START-HERE.txt.');
  console.log('Verifying the shared national map archive…');
  const sha=createHash('sha256');for await(const chunk of createReadStream(mapPath))sha.update(chunk);
  if(sha.digest('hex')!==NATIONAL_MAP.sha256)throw Error('National map SHA-256 mismatch; download the verified map asset again.');
  if(stopping)return;
 }
 if(manifest.routerBuildPlatform&&manifest.routerBuildPlatform!==platform)throw Error('This package contains a '+manifest.routerBuildPlatform+' graph. Download the '+platform+' ArtmapVN release.');
 await access(router);await access(path.join(root,graph+'.mldgr'));await access(path.join(root,'dist','index.html'));
 if(!(await readdir(path.join(root,'data'))).some(n=>n.endsWith('.pmtiles')))throw Error('No local PMTiles map. Extract the complete ArtmapVN release.');
 const routerPort=await freePort(5001),port=await freePort(4173);
 if(stopping)return;
 if(requiresRouterStage(root,win)){
  console.log('Preparing verified OSRM graph in an ASCII-only session folder.');
  stagePromise=prepareRouterStage({root,router,graph}).then(stage=>{stagedRouter=stage;return stage;});
  await stagePromise;
  if(stopping)return;
 }
 const routingRuntime=stagedRouter||{exe:router,cwd:root,graph};
 routerState=start(routingRuntime.exe,['--verbosity',smoke?'INFO':'WARNING','--ip','127.0.0.1','--port',String(routerPort),'--algorithm','mld','--threads','2','--max-viaroute-size','16',routingRuntime.graph],process.env,routingRuntime.cwd);
 const probe='/route/v1/driving/105.851647,21.024789;105.803054,21.028853?overview=false&steps=false';
 await ready(routerState,routerPort,probe,b=>{const r=JSON.parse(b);return r.code==='Ok'&&r.routes[0].distance>(national?5000:5900)&&r.routes[0].distance<(national?9000:6300);},national?240000:win?150000:45000);
 const env={...process.env,HOST:'127.0.0.1',PORT:String(port),ARTMAP_MOTORCYCLE_ROUTE_BASE:'http://127.0.0.1:'+routerPort,ARTMAP_ROUTE_COVERAGE:national?'Vietnam regional extract (road network)':'Hanoi central region',ARTMAP_ROUTE_DATA_DATE:national?'2027-01-01':'2026-12-31',ARTMAP_PREVIEW_TILES:'0'};
 for(const key of ['ARTMAP_ROUTE_BASE','ARTMAP_TILE_TEMPLATE','ARTMAP_OFFLINE_ARCHIVES','ARTMAP_OPEN_BROWSER','ARTMAP_ALLOWED_HOSTS','NODE_OPTIONS','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete env[key];
 if(mapPath)env.ARTMAP_OFFLINE_ARCHIVES=mapPath;
 const appState=start(process.execPath,[path.join(root,'server.mjs')],env);
 await ready(appState,port,'/api/capabilities',b=>{const d=JSON.parse(b);return d.routeModes?.includes('motorcycle')&&d.tileSource?.mode==='offline';});
 const url='http://127.0.0.1:'+port;console.log('ARTMAPVN_READY '+url);
 if(smoke){
  const tile=await request(port,'/api/tiles/13/6504/3606.mvt');
  const route=await request(port,'/api/route',{stops,mode:'motorcycle'});const r=JSON.parse(route.data);
  if(tile.status!==200||tile.data.length<1000||route.status!==200||r.code!=='Ok'||r.mode!=='motorcycle'||(national?!(r.distanceMeters>5000&&r.distanceMeters<9000&&r.steps?.length>=3):Math.abs(r.distanceMeters-6079.9)>25||r.steps?.length!==11)||r.geometry?.length<200)throw Error('Release smoke acceptance failed');
  console.log('ARTMAPVN_SMOKE_OK',JSON.stringify({tileBytes:tile.data.length,distanceMeters:r.distanceMeters,durationSeconds:r.durationSeconds,steps:r.steps.length,geometry:r.geometry.length}));
  await cleanup();return;
 }
 if(!noBrowser)openBrowser(url);
 console.log('Keep this window open. Press Ctrl+C to stop ArtmapVN and its own router.');
 while(!stopping){check(routerState);check(appState);await sleep(750);}
}
try{await main();}catch(e){console.error('ArtmapVN could not start: '+e.message);await shutdown(1);}
