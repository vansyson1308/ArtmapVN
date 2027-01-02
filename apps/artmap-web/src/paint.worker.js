import init, { Renderer, SourceSet } from '@reearth/ezu/web';
import wasmUrl from '@reearth/ezu/web/ezu_bg.wasm?url';
import { brushAssets, recipeForLanguage } from './styles.js';
import {FeatureQuery} from './feature-query.js';
import fontUrl from './assets/OpenSans-Regular.ttf?url';
import { tileUrl } from './tile-source.js';
import {androidTiles,readAndroidTile} from './android-tiles.js';
import {acceptAndroidAsset,androidAssetBytes} from './android-asset-fetch.js';
import { validTile, wrapTile } from './geo.js';

const initPromise = (async()=>init({module_or_path:androidTiles()?await androidAssetBytes(wasmUrl):wasmUrl}))();
const renderers = new Map();
const rawTiles = new Map();
const assetBytes = new Map();
const featureCache = new Map();
let queryRenderer;
const queue = [];
let requests = 0;
const MAX_REQUESTS=4;
const MAX_TILES=128;

function limitedFetch(url) {
  if(androidTiles())return androidAssetBytes(url);
  return new Promise((resolve,reject)=>{
    queue.push(async()=>{
      try {
        const response=await fetch(url,{signal:AbortSignal.timeout(18000),credentials:'omit'});
        if(response.status===404){resolve(null);return;}
        if(!response.ok)throw new Error('HTTP '+response.status);
        resolve(new Uint8Array(await response.arrayBuffer()));
      }catch(e){reject(e);}
    });
    drain();
  });
}
function drain() {
  while(requests<MAX_REQUESTS&&queue.length) {
    requests++;
    queue.shift()().finally(()=>{requests--;drain();});
  }
}
function cached(map,key,load,max) {
  if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);return v;}
  const p=load().catch(e=>{if(map.get(key)===p)map.delete(key);throw e;});
  map.set(key,p);
  while(map.size>max)map.delete(map.keys().next().value);
  return p;
}
function mvt(z,x,y) {
  if(!validTile(z,x,y))return Promise.resolve(null);
  const wrapped=wrapTile(x,z),key=z+'/'+wrapped+'/'+y;
  return cached(rawTiles,key,()=>androidTiles()?readAndroidTile(z,wrapped,y):limitedFetch(tileUrl(z,wrapped,y)),MAX_TILES);
}
async function rendererFor(styleId,language) {
  const key=styleId==='atlas'?styleId+':'+language:styleId;
  const found=renderers.get(key);
  if(found)return found;
  const recipe=recipeForLanguage(styleId,language);
  if(!recipe)throw new Error('Unknown art style');
  const p=(async()=>{
    await initPromise;
    const r=new Renderer(JSON.stringify(recipe));
    r.setCacheBudget(4*1024*1024);
    try {
      for(const source of r.sources()) {
        let url=null;
        if(source.type==='brush') url=brushAssets[source.url.split('/').at(-1)];
        if(source.type==='font') url=new URL(fontUrl,self.location.href).href;
        if(!url)continue;
        const bytes=await cached(assetBytes,url,()=>limitedFetch(url),16);
        if(!bytes)throw new Error('Missing art asset '+source.name);
        r.bindSource(source.name,bytes);
      }
      return r;
    }catch(e){r.free();throw e;}
  })().catch(e=>{renderers.delete(key);throw e;});
  renderers.set(key,p);
  return p;
}
async function render(job) {
  const {style,z,x,y,params={},pixelRatio=1,language='vi'}=job;
  if(!validTile(z,x,y))throw new Error('Invalid map tile');
  const r=await rendererFor(style,language);
  const offsets=[[0,0],...r.requestedNeighborOffsets('basemap')];
  const tiles=await Promise.all(offsets.map(async([dx,dy])=>({dx,dy,bytes:await mvt(z,x+dx,y+dy)})));
  const center=tiles[0].bytes;
  const t=performance.now();
  r.clearSources();
  for(const {dx,dy,bytes} of tiles)if(bytes)r.bindSource('basemap',bytes,{coord:[dx,dy]});
  const rgba=r.renderTile(z,wrapTile(x,z),y,{format:'rgba',tileSize:256,pixelRatio,params});
  // Transfer a dedicated JS-owned buffer (not the Wasm heap).
  const copy=Uint8ClampedArray.from(rgba);
  const renderMs=Math.round(performance.now()-t);
  // Use the same centre bytes already fetched for painting, not another HTTP request.
  // Failure to index optional labels must not hide an otherwise valid tile.
  let features=[],featureError=false;
  if(center){
    const key=z+'/'+wrapTile(x,z)+'/'+y;
    if(featureCache.get(key)?.bytes===center){const entry=featureCache.get(key);features=entry.features;featureCache.delete(key);featureCache.set(key,entry);}
    else try{
      queryRenderer??=new FeatureQuery(Renderer,SourceSet);
      features=queryRenderer.read(center,z,x,y);
      featureCache.set(key,{bytes:center,features});
      while(featureCache.size>MAX_TILES)featureCache.delete(featureCache.keys().next().value);
    }catch{featureError=true;}
  }
  return {rgba:copy.buffer,side:Math.round(256*pixelRatio),empty:!center,renderMs,features,featureError};
}
self.onmessage=async({data})=>{
  if(acceptAndroidAsset(data))return;
  const {id,job}=data;
  try{const result=await render(job);self.postMessage({id,...result},[result.rgba]);}
  catch(e){self.postMessage({id,error:String(e?.message??e)});}
};
