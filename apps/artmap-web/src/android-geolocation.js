import {isAndroid} from './android-route.js';
let sequence=0;
const listeners=new Map();
if(typeof window!=='undefined')window.__artmapLocationResult=(id,text)=>{
 const item=listeners.get(String(id));if(!item)return;
 try{
  const value=JSON.parse(text);
  if(value.error){listeners.delete(String(id));item.error?.(value.error);return;}
  if(!item.watch)listeners.delete(String(id));
  item.success(value);
 }catch(e){listeners.delete(String(id));item.error?.({code:2,message:'Invalid location'});}
};
function start(success,error,opts,watch){
 const id=String(++sequence);listeners.set(id,{success,error,watch});
 try{window.ArtmapAndroid.startLocation(id,watch,Math.max(1000,Math.min(60000,Number(opts?.timeout)||15000)));}catch(e){listeners.delete(id);error?.({code:2,message:'GPS unavailable'});}
 return Number(id);
}
export const localGeolocation={
 getCurrentPosition(success,error,opts){start(success,error,opts,false);},
 watchPosition(success,error,opts){return start(success,error,opts,true);},
 clearWatch(id){listeners.delete(String(id));window.ArtmapAndroid.stopLocation(String(id));}
};
export const getGeolocation=()=>isAndroid()?localGeolocation:navigator.geolocation;
