import {parseRoute,validateRouteStops} from '../routing.mjs';
export const isAndroid=()=>typeof window!=='undefined'&&window.location.hostname==='appassets.androidplatform.net'&&!!window.ArtmapAndroid;
let sequence=0;
const pending=new Map();
if(typeof window!=='undefined')window.__artmapRouteResult=(id,json)=>{
 const request=pending.get(id);if(!request)return;
 try{request.finish(null,JSON.parse(json));}catch(e){request.finish(e);}
};
export function nativeRoute(stops,signal,mode){
 const safe=validateRouteStops(stops);if(!safe||!['car','motorcycle'].includes(mode))return Promise.reject(new Error('InvalidStops'));
 if(signal?.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'));
 return new Promise((resolve,reject)=>{
  const id=String(++sequence);
  const onAbort=()=>{try{window.ArtmapAndroid.cancelRoute?.();}catch{}finish(new DOMException('Cancelled','AbortError'));};
  const finish=(error,raw)=>{
   clearTimeout(timer);signal?.removeEventListener('abort',onAbort);pending.delete(id);
   if(error){reject(error);return;}
   // Native OSRM-compatible Valhalla responses must pass the same geometry and step gates as desktop.
   if(raw?.routes?.[0]?.legs?.some(leg=>leg.steps?.some(step=>step.driving_side!=='right'))){reject(new Error('InvalidRoute'));return;}
   const result=parseRoute(raw,safe.length,mode);
   if(result.status!==200){reject(new Error(raw?.code==='NoRoute'||typeof raw?.code==='number'?'NoRoute':raw?.code==='Unavailable'?'Unavailable':result.data.code));return;}
   resolve(result.data);
  };
  const timer=setTimeout(()=>{try{window.ArtmapAndroid.cancelRoute?.();}catch{}finish(new Error('Unavailable'));},100000);
  pending.set(id,{finish});signal?.addEventListener('abort',onAbort,{once:true});
  try{window.ArtmapAndroid.route(id,JSON.stringify({stops:safe,mode}));}catch(e){finish(e);}
 });
}
export async function saveNativePng(blob,name){
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
 if(!window.ArtmapAndroid.savePng(String(data).split(',')[1],name))throw new Error('PNG too large or invalid');
}
