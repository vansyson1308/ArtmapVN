// Approximate destination centers, not navigation-grade address data.
// Coordinates are curated starting views; actual map geometry is sourced separately.
export const PLACES = [
  ['hanoi','Hà Nội','Hanoi',21.0285,105.8542,13,'Vietnam','Thăng Long'],
  ['hoankiem','Hồ Hoàn Kiếm','Hoan Kiem Lake',21.0280,105.8523,15,'Vietnam','Hồ Gươm'],
  ['hcm','TP. Hồ Chí Minh','Ho Chi Minh City',10.7769,106.7009,13,'Vietnam','Sài Gòn Saigon'],
  ['hue','Huế','Hue',16.4637,107.5909,13,'Vietnam','Cố đô'],
  ['hoian','Hội An','Hoi An',15.8801,108.3380,14,'Vietnam','Phố cổ'],
  ['danang','Đà Nẵng','Da Nang',16.0471,108.2068,13,'Vietnam',''],
  ['halong','Hạ Long','Ha Long',20.9515,107.0808,12,'Vietnam','Quảng Ninh'],
  ['ninhbinh','Ninh Bình','Ninh Binh',20.2506,105.9745,12,'Vietnam','Tràng An'],
  ['haiduong','Hải Dương','Hai Duong',20.9389,106.3146,13,'Vietnam',''],
  ['haiphong','Hải Phòng','Hai Phong',20.8449,106.6881,13,'Vietnam',''],
  ['sapa','Sa Pa','Sa Pa',22.3360,103.8438,13,'Vietnam','Lào Cai Sapa'],
  ['mucangchai','Mù Cang Chải','Mu Cang Chai',21.8510,104.0876,12,'Vietnam','Yên Bái'],
  ['dalat','Đà Lạt','Da Lat',11.9404,108.4583,13,'Vietnam','Lâm Đồng'],
  ['nhatrang','Nha Trang','Nha Trang',12.2388,109.1967,13,'Vietnam','Khánh Hòa'],
  ['cantho','Cần Thơ','Can Tho',10.0452,105.7469,13,'Vietnam','Mekong'],
  ['phuquoc','Phú Quốc','Phu Quoc',10.2894,103.9840,11,'Vietnam','Kiên Giang'],
  ['quynhon','Quy Nhơn','Quy Nhon',13.7820,109.2196,13,'Vietnam','Bình Định'],
  ['vungtau','Vũng Tàu','Vung Tau',10.3460,107.0843,13,'Vietnam',''],
  ['buonmathuot','Buôn Ma Thuột','Buon Ma Thuot',12.6662,108.0378,13,'Vietnam','Đắk Lắk'],
  ['hagiang','Hà Giang','Ha Giang',22.8233,104.9836,12,'Vietnam',''],
  ['tokyo','Tokyo','Tokyo',35.6762,139.6503,12,'Japan','Nhật Bản'],
  ['kyoto','Kyoto','Kyoto',35.0116,135.7681,13,'Japan','Nhật Bản'],
  ['paris','Paris','Paris',48.8566,2.3522,13,'France','Pháp'],
  ['london','London','London',51.5074,-0.1278,13,'United Kingdom','Anh'],
  ['newyork','New York','New York',40.7128,-74.0060,12,'United States','Mỹ'],
  ['venice','Venice','Venice',45.4408,12.3155,14,'Italy','Ý Venezia'],
  ['singapore','Singapore','Singapore',1.3521,103.8198,12,'Singapore',''],
  ['bangkok','Bangkok','Bangkok',13.7563,100.5018,12,'Thailand','Thái Lan'],
].map(([id,vi,en,lat,lng,zoom,country,aliases])=>({id,vi,en,lat,lng,zoom,country,aliases}));

export function normalize(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,m=>m==='Đ'?'D':'d').toLowerCase().trim();
}
export function coordinateQuery(value) {
  const match=String(value).trim().match(/^([+-]?\d+(?:\.\d+)?)\s*[,; ]\s*([+-]?\d+(?:\.\d+)?)$/);
  if(!match)return null;
  const lat=Number(match[1]),lng=Number(match[2]);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=85.0511&&Math.abs(lng)<=180?{id:'coordinates',vi:'Tọa độ đã chọn',en:'Selected coordinates',lat,lng,zoom:13,country:'',aliases:''}:null;
}
export function searchPlaces(query, limit=8) {
  const coords=coordinateQuery(query);
  if(coords)return [coords];
  const q=normalize(query);
  if(!q)return PLACES.slice(0,limit);
  return PLACES.map(p=>({p,rank: normalize(p.vi)===q||normalize(p.en)===q?0:normalize(p.vi).startsWith(q)||normalize(p.en).startsWith(q)?1:normalize([p.vi,p.en,p.country,p.aliases].join(' ')).includes(q)?2:99}))
    .filter(x=>x.rank<99).sort((a,b)=>a.rank-b.rank).slice(0,limit).map(x=>x.p);
}
export function wrapTile(x,z) { const n=2**z; return ((x%n)+n)%n; }
export function validTile(z,x,y){return Number.isInteger(z)&&z>=0&&z<=15&&Number.isInteger(x)&&Number.isInteger(y)&&y>=0&&y<2**z;}
export function tileOf(lat,lng,z){const n=2**z;const c=Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180;return {z,x:wrapTile(Math.floor((lng+180)/360*n),z),y:Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(c))/Math.PI)/2*n)))};}
// Share only exposed, schema-validated artistic controls. Unknown/malformed
// values never reach Ezu. Explicit language/label flags override browser prefs.
export function cleanParams(input,style){
 const out={};
 if(!input||typeof input!=='object'||!style)return out;
 for(const k of style.controls??[]){
  const schema=style.recipe?.params?.[k],value=input[k];
  if(schema?.type==='color'&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))out[k]=value.toLowerCase();
  if(schema?.type==='number'&&typeof value==='number'&&Number.isFinite(value)){
   const bounded=Math.max(schema.min??0,Math.min(schema.max??100,value));
   out[k]=Math.round(bounded*1000)/1000;
  }
 }
 return out;
}
export function encodeView({lat,lng,zoom,style,params,language,labels},schema){
 const p=new URLSearchParams({lat:lat.toFixed(6),lng:lng.toFixed(6),z:String(Math.round(zoom)),style});
 if(language==='vi'||language==='en')p.set('lang',language);
 if(typeof labels==='boolean')p.set('labels',labels?'1':'0');
 for(const [k,v] of Object.entries(cleanParams(params,schema)))p.set('p.'+k,String(v));
 return p.toString();
}
export function readView(hash,styles,schemas={}){try{
 if(typeof hash!=='string'||hash.length>4096)return null;
 const p=new URLSearchParams(hash.replace(/^#/,''));
 if(!['lat','lng','z'].every(k=>p.has(k)&&p.get(k).trim()!==''))return null;
 const lat=Number(p.get('lat')),lng=Number(p.get('lng')),zoom=Number(p.get('z')),style=p.get('style');
 if(![lat,lng,zoom].every(Number.isFinite)||Math.abs(lat)>85.0511||Math.abs(lng)>180||zoom<2||zoom>15||!styles.includes(style))return null;
 const out={lat,lng,zoom:Math.round(zoom),style},lang=p.get('lang'),labels=p.get('labels');
 if(lang==='vi'||lang==='en')out.language=lang;
 if(labels==='1'||labels==='0')out.labels=labels==='1';
 const schema=schemas[style],raw={};
 if(schema){
  for(const k of schema.controls??[]){
   const v=p.get('p.'+k),type=schema.recipe?.params?.[k]?.type;
   if(v===null||v.trim()==='')continue;
   if(type==='color')raw[k]=v;
   else if(type==='number'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v))raw[k]=Number(v);
  }
  out.params=cleanParams(raw,schema);
 }
 return out;
 }catch{return null}
}
