import data from './provinces.json' with {type:'json'};
import {normalize} from './geo.js';
/** Official names per QĐ 19/2025/QĐ-TTg; OSM representative place coordinates, not administrative centroids. */
export function searchProvinces(query){
 let q=normalize(query).replace(/^tp\.?\s+/, 'thanh pho ').replace(/^(tinh|thanh pho)\s+/,'').trim();
 if(q.length<2)return [];
 return data.filter(p=>normalize(p.name).replace(/^thanh pho /,'')===q).map(p=>({id:'province:'+p.id,source:'province',vi:p.label,en:p.name,lat:p.lat,lng:p.lng,zoom:12,country:'Vị trí tham chiếu: '+p.place,reference:p.place}));
}
