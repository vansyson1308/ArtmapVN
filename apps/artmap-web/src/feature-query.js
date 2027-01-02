/** Read real place/POI geometry through ezu's own native MVT decoder. */
import {normalize,tileOf,wrapTile} from './geo.js';

export const MAX_POINTS_PER_TILE=200;
const QUERY_RECIPE={name:'artmap-places',version:'1',sources:{basemap:{type:'mvt',url:'https://papers.reearth.land/protomaps/tilejson.json'}},nodes:{places:{op:'features',source:'basemap',layer:'places'},pois:{op:'features',source:'basemap',layer:'pois'},background:{op:'solid',color:'#ffffff'}},output:'@background'};
const text=value=>typeof value==='string'?value.trim().slice(0,160):'';

export function pointsFromFeatures(collections,z,x,y){
 const result=[],seen=new Set();
 for(const item of collections){
  if(item.node!=='places'&&item.node!=='pois')continue;
  const parsed=JSON.parse(item.geojson);
  for(const feature of parsed.features??[]){
   const {geometry}=feature;const p=feature.properties??{};
   if(geometry?.type!=='Point'||!Array.isArray(geometry.coordinates))continue;
   const [lng,lat]=geometry.coordinates;
   if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85.0511||Math.abs(lng)>180)continue;
   // Buffered vector tiles may repeat points just across their boundary.
   const at=tileOf(lat,lng,z);if(at.x!==wrapTile(x,z)||at.y!==y)continue;
   const local=text(p.name),vi=text(p['name:vi'])||local||text(p['name:en']),en=text(p['name:en'])||local||vi;
   if(!vi||!en)continue;
   const min=typeof p.min_zoom==='number'&&Number.isFinite(p.min_zoom)?p.min_zoom:0;
   if(min>z+0.001)continue;
   const layer=item.node==='places'?'place':'poi',kind=text(p.kind)||layer;
   const key=[normalize(vi),lat.toFixed(5),lng.toFixed(5),layer].join('|');
   if(seen.has(key))continue;seen.add(key);
   result.push({id:'osm:'+key,vi,en,lat,lng,zoom:z,layer,kind,minZoom:min,country:'',source:'osm'});
  }
 }
 // Keep geographically important labels before the more numerous POIs.
 result.sort((a,b)=>(a.layer==='place'?0:1)-(b.layer==='place'?0:1)||a.minZoom-b.minZoom||a.vi.localeCompare(b.vi));
 return result.slice(0,MAX_POINTS_PER_TILE);
}

export class FeatureQuery {
 constructor(Renderer,SourceSet){
  this.renderer=new Renderer(JSON.stringify(QUERY_RECIPE));this.SourceSet=SourceSet;
  this.renderer.setCacheBudget(1024*1024);
 }
 read(bytes,z,x,y){
  if(!bytes)return [];
  const data=this.renderer.loadSource('basemap',bytes);let set;
  try{
   set=new this.SourceSet();set.bind(data);
   const result=this.renderer.renderTileWithFeatures(z,wrapTile(x,z),y,set,{nodes:['places','pois'],coords:'lonlat'},{format:'rgba',tileSize:16});
   return pointsFromFeatures(result.features,z,x,y);
  }finally{set?.free();data.free();}
 }
 free(){this.renderer.free();}
}

export function localizedName(point,language){return point[language]||point.vi||point.en;}
export function uniquePoints(points){
 const seen=new Set();return points.filter(p=>{const k=p.id;if(seen.has(k))return false;seen.add(k);return true;});
}
export function localSearch(query,points,limit=12){
 const q=normalize(query);if(!q)return [];
 return uniquePoints(points).map(p=>{
  const vi=normalize(p.vi),en=normalize(p.en);
  return {p,score:vi===q||en===q?0:vi.startsWith(q)||en.startsWith(q)?1:vi.includes(q)||en.includes(q)?2:99};
 }).filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.p.minZoom-b.p.minZoom).slice(0,limit).map(x=>x.p);
}
const rad=d=>d*Math.PI/180;
export function distanceKm(a,b){
 const dlat=rad(b.lat-a.lat),dlng=rad(b.lng-a.lng),v=Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlng/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,v))));
}
export function nearby(points,center,filter='all',limit=20){
 return uniquePoints(points).filter(p=>filter==='all'||p.layer===filter).map(p=>({...p,distance:distanceKm(center,p)})).sort((a,b)=>a.distance-b.distance||a.minZoom-b.minZoom).slice(0,limit);
}
export const KIND_LABELS={town:['Thị trấn / thị xã','Town'],village:['Làng / xã','Village'],hamlet:['Xóm','Hamlet'],suburb:['Khu đô thị','Suburb'],quarter:['Khu dân cư','Quarter'],municipality:['Đơn vị đô thị','Municipality'],station:['Ga','Station'],halt:['Điểm dừng tàu','Rail halt'],bus_station:['Bến xe','Bus station'],ferry_terminal:['Bến phà','Ferry terminal'],aerodrome:['Sân bay','Aerodrome'],viewpoint:['Điểm ngắm cảnh','Viewpoint'],monument:['Tượng đài','Monument'],memorial:['Đài tưởng niệm','Memorial'],
 locality:['Địa phương','Locality'],city:['Thành phố','City'],macrohood:['Khu vực','District'],neighbourhood:['Khu phố','Neighborhood'],region:['Vùng','Region'],country:['Quốc gia','Country'],historic:['Di tích / địa danh lịch sử','Historic feature'],retail:['Bán lẻ','Retail'],museum:['Bảo tàng','Museum'],park:['Công viên','Park'],attraction:['Điểm tham quan','Attraction'],place_of_worship:['Nơi thờ tự','Place of worship'],restaurant:['Nhà hàng','Restaurant'],cafe:['Quán cà phê','Café'],hotel:['Khách sạn','Hotel'],school:['Trường học','School'],university:['Đại học','University'],hospital:['Bệnh viện','Hospital'],administrative:['Địa danh hành chính','Administrative feature'],landmark:['Địa danh','Landmark'],poi:['Điểm quan tâm','Point of interest'],place:['Địa danh','Place']
};
export function categoryLabel(p,language){
 const label=(Object.hasOwn(KIND_LABELS,p.kind)&&KIND_LABELS[p.kind])||(Object.hasOwn(KIND_LABELS,p.layer)&&KIND_LABELS[p.layer])||KIND_LABELS.poi;
 return label[language==='vi'?0:1];
}

/** Choose non-overlapping labels from visible real points. All sizes are CSS pixels. */
export function selectMapLabels(points,{project,width,height,center,language='vi',limit=14,keepOut=[]}){
 const candidates=uniquePoints(points).map(p=>({p,screen:project(p),name:localizedName(p,language),d:distanceKm(center,p)}))
  .filter(q=>Number.isFinite(q.screen.x)&&Number.isFinite(q.screen.y)&&q.screen.x>=12&&q.screen.x<=width-12&&q.screen.y>=43&&q.screen.y<=height-32);
 candidates.sort((a,b)=>(a.p.layer==='place'?0:1)-(b.p.layer==='place'?0:1)||a.p.minZoom-b.p.minZoom||a.d-b.d);
 const occupied=[...keepOut],labels=[],usedNames=new Set();
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 for(const q of candidates){
  const name=q.name.length>32?q.name.slice(0,30)+'…':q.name;
  const nameKey=normalize(name);if(usedNames.has(nameKey)||!(/\p{L}/u.test(name)))continue;
  const half=Math.min(104,Math.max(20,name.length*3.7+10));
  const box={left:q.screen.x-half,right:q.screen.x+half,top:q.screen.y-11,bottom:q.screen.y+11};
  if(box.left<4||box.right>width-4||occupied.some(b=>overlap(box,b)))continue;
  occupied.push(box);usedNames.add(nameKey);labels.push({point:q.p,name,x:q.screen.x,y:q.screen.y,box,geometry:q.screen.geometry});
  if(labels.length>=limit)break;
 }
 return labels;
}


// Use the real same-source OSM name fields. Never fabricate translations.
export function localizeAtlas(base,language='vi'){
 const recipe=structuredClone(base);
 const fields=language==='vi'?['name:vi','name','name:en']:['name:en','name','name:vi'];
 for(const id of ['city_l','neigh_l','road_l'])if(recipe.nodes[id])recipe.nodes[id].text=['coalesce',...fields.map(field=>['get',field])];
 return recipe;
}
