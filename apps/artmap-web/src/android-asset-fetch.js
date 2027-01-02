// Android WebView workers ask their owning document to read local assets.
// This avoids WebView dedicated-worker network/Range handling differences.
const localAndroid=self.location.hostname==='appassets.androidplatform.net';
let sequence=0;
const pending=new Map();
export const androidAssetMode=()=>localAndroid;
export function acceptAndroidAsset(data){
 if(data?.kind!=='android-asset-response')return false;
 const entry=pending.get(data.request);if(!entry)return true;
 pending.delete(data.request);clearTimeout(entry.timer);
 if(data.error)entry.reject(new Error(data.error));
 else entry.resolve(data.bytes==null?null:new Uint8Array(data.bytes));
 return true;
}
export function androidAssetBytes(url){
 return new Promise((resolve,reject)=>{
  const request=++sequence;
  const timer=setTimeout(()=>{pending.delete(request);reject(Error('Local asset timed out'));},30000);
  pending.set(request,{resolve,reject,timer});
  self.postMessage({kind:'android-asset-request',request,url:new URL(url,self.location.href).href});
 });
}
