/** Map tiles read from immutable local PMTiles archives. No outbound requests. */
import {open} from 'node:fs/promises';
import path from 'node:path';
import {gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import {PMTiles,TileType,Compression,SharedPromiseCache} from 'pmtiles';
const unzip=promisify(gunzip),MAX_READ=16*1024*1024,MAX_TILE=4*1024*1024;
const exactArray=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
async function decompress(buffer,compression){
 if(compression===Compression.None||compression===Compression.Unknown)return buffer;
 if(compression===Compression.Gzip)return exactArray(await unzip(Buffer.from(buffer),{maxOutputLength:MAX_READ}));
 throw new Error('Unsupported PMTiles compression');
}
class DiskSource{
 constructor(filename,handle,size){this.filename=filename;this.handle=handle;this.size=size;}
 getKey(){return this.filename;}
 async getBytes(offset,length,signal){
  signal?.throwIfAborted();
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<=0||length>MAX_READ||offset>=this.size)throw Error('Invalid PMTiles range');
  // The PMTiles reader reads the first 16 KiB. Tiny valid fixtures can be shorter.
  const count=Math.min(length,this.size-offset),out=Buffer.allocUnsafe(count);let total=0;
  while(total<count){const {bytesRead}=await this.handle.read(out,total,count-total,offset+total);if(!bytesRead)throw Error('Truncated PMTiles archive');total+=bytesRead;}
  signal?.throwIfAborted();return {data:exactArray(out)};
 }
}
export async function makeOfflineGateway(filenames){
 if(!Array.isArray(filenames)||!filenames.length||filenames.length>8)throw Error('Provide 1–8 local PMTiles archives');
 const sources=[],archives=[];const close=async()=>{await Promise.allSettled(sources.map(a=>a.handle.close()));};
 try{
  for(const filename of [...new Set(filenames.map(x=>path.resolve(x)))]){
   const handle=await open(filename,'r');sources.push({handle});
   const stat=await handle.stat();if(!stat.isFile())throw Error('PMTiles source must be a file');
   const src=new DiskSource(filename,handle,stat.size),pm=new PMTiles(src,new SharedPromiseCache(64,undefined,decompress),decompress);
   const h=await pm.getHeader();if(h.specVersion!==3||h.tileType!==TileType.Mvt||h.minZoom<0||h.maxZoom>15)throw Error('Expected PMTiles v3 MVT at zooms 0–15');
   const m=await pm.getMetadata();
   if(!m||!Array.isArray(m.vector_layers)||!m.vector_layers.some(l=>l.id==='roads')||!m.vector_layers.some(l=>l.id==='places'))throw Error('Expected compatible Protomaps basemap layers');
   archives.push({pm,h,info:{name:path.basename(filename),bounds:[h.minLon,h.minLat,h.maxLon,h.maxLat],minZoom:h.minZoom,maxZoom:h.maxZoom,dataDate:String(m['planetiler:osm:osmosisreplicationtime']||'').slice(0,10),schema:String(m.version||'').slice(0,20)}});
  }
 }catch(e){await close();throw e;}
 // Prefer smaller regional archive over a broader archive if both contain tile.
 archives.sort((a,b)=>((a.h.maxLon-a.h.minLon)*(a.h.maxLat-a.h.minLat))-((b.h.maxLon-b.h.minLon)*(b.h.maxLat-b.h.minLat)));
 return {info:{mode:'offline',archives:archives.map(a=>a.info)},close,async fetchTile(tile){
  for(const {h,pm} of archives){
   if(tile.z<h.minZoom||tile.z>h.maxZoom)continue;
   const result=await pm.getZxy(tile.z,tile.x,tile.y);
   if(!result)continue;
   const body=Buffer.from(result.data);
   if(body.length===0||body.length>MAX_TILE)return {status:502,body:Buffer.from('Invalid local tile size')};
   return {status:200,body};
  }
  return {status:404,body:Buffer.from('Outside installed map data')};
 }};
}
