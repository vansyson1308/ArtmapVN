// PMTiles random access on the reserved Android secure origin, using explicit
// bounded offsets rather than HTTP Range headers (WebView may strip Range).
import {PMTiles} from 'pmtiles';
import {androidAssetMode,androidAssetBytes} from './android-asset-fetch.js';
class AndroidPackSource{
 constructor(name){this.name=name;}
 getKey(){return 'android-local:'+this.name;}
 async getBytes(offset,length,signal){
  signal?.throwIfAborted();
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(length)||length<=0||length>16*1024*1024)throw Error('Invalid pack read');
  const bytes=await androidAssetBytes('/api/archive/'+this.name+'?offset='+offset+'&length='+length);
  signal?.throwIfAborted();
  if(!bytes?.byteLength)throw Error('Archive read failed');
  return {data:bytes.buffer};
 }
}
const archives=androidAssetMode()?['hanoi','vietnam'].map(name=>new PMTiles(new AndroidPackSource(name))):[];
let ready,remoteReady;
const remoteArchive=androidAssetMode()?new PMTiles(new AndroidPackSource('vietnam-online')):null;
export const androidTiles=androidAssetMode;
export async function readAndroidTile(z,x,y){
 ready??=Promise.all(archives.map(async pm=>{try{return {pm,h:await pm.getHeader()};}catch(e){console.warn('Local PMTiles header:',String(e));return null;}}));
 const available=(await ready).filter(Boolean);
 if(!available.length)throw Error('No readable local map archive');
 for(const {pm,h} of available){
  if(z<h.minZoom||z>h.maxZoom)continue;
  const result=await pm.getZxy(z,x,y);
  if(result){if(result.data.byteLength>4*1024*1024)throw Error('Tile too large');return new Uint8Array(result.data);}
 }
 // The shipped overview gives instant startup; only street-level tiles outside
 // the local area trigger HTTP ranges of our official national PMTiles archive.
 if(remoteArchive&&z>12){
  remoteReady??=remoteArchive.getHeader().catch(e=>{remoteReady=null;throw e;});
  const h=await remoteReady;
  if(z>=h.minZoom&&z<=h.maxZoom){const tile=await remoteArchive.getZxy(z,x,y);if(tile){if(tile.data.byteLength>4*1024*1024)throw Error('Tile too large');return new Uint8Array(tile.data);}}
 }
 return null;
}
