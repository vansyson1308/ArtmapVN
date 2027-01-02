// Android assets share the reserved secure WebView origin; ranges read locally.
import {PMTiles} from 'pmtiles';
const localAndroid=self.location.hostname==='appassets.androidplatform.net';
const archives=localAndroid?['hanoi','vietnam'].map(name=>new PMTiles(new URL('/packs/'+name+'.pmtiles',self.location.href).href)):[];
let ready;
export const androidTiles=()=>localAndroid;
export async function readAndroidTile(z,x,y){
 ready??=Promise.all(archives.map(async pm=>{try{return {pm,h:await pm.getHeader()};}catch{return null;}}));
 for(const archive of await ready){
  if(!archive||z<archive.h.minZoom||z>archive.h.maxZoom)continue;
  const result=await archive.pm.getZxy(z,x,y);
  if(result){if(result.data.byteLength>4*1024*1024)throw Error('Tile too large');return new Uint8Array(result.data);}
 }
 return null;
}
