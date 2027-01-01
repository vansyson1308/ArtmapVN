import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {Renderer,SourceSet} from '@reearth/ezu/nodejs';
import {FeatureQuery,pointsFromFeatures,localSearch,nearby,distanceKm,selectMapLabels} from '../src/feature-query.js';
import {tileOf} from '../src/geo.js';

test('native ezu MVT feature extraction exposes named lonlat points in actual tile',()=>{
 const q=new FeatureQuery(Renderer,SourceSet);
 try{
  const points=q.read(fs.readFileSync(new URL('../../../go/testdata/basemap-14-14554-6454.mvt',import.meta.url)),14,14554,6454);
  assert.ok(points.length>0);
  assert.ok(points.length<=200);
  for(const p of points){assert.ok(p.vi&&p.en&&p.source==='osm');assert.deepEqual(tileOf(p.lat,p.lng,14),{z:14,x:14554,y:6454});assert.ok(p.minZoom<=14);}
  const name=points[0].vi;
  assert.ok(localSearch(name,points).some(p=>p.id===points[0].id));
 }finally{q.free();}
});

test('feature extraction validates coordinates, zoom and layer; chooses real locale fallback',()=>{
 const point=(name,lng,lat,properties={})=>({geometry:{type:'Point',coordinates:[lng,lat]},properties:{name,...properties}});
 const place=point('Hà Nội',105.8542,21.0285,{'name:vi':'Hà Nội','name:en':'Hanoi',kind:'locality',min_zoom:4});
 const collections=[{node:'places',geojson:JSON.stringify({features:[place,place,point('Hidden',105.855,21.029,{min_zoom:15}),point('Outside',110,21.029),point('',105.856,21.03),{geometry:{type:'Polygon',coordinates:[]},properties:{name:'Polygon'}}]})},{node:'pois',geojson:JSON.stringify({features:[point('Hồ Gươm',105.8523,21.028,{'name:en':'Hoan Kiem Lake',kind:'historic',min_zoom:12})]})}];
 const points=pointsFromFeatures(collections,13,6504,3606);
 assert.equal(points.length,2);
 assert.equal(points[0].vi,'Hà Nội');assert.equal(points[0].en,'Hanoi');
 assert.equal(localSearch('ho guom',points)[0].vi,'Hồ Gươm');
 assert.equal(localSearch('HANOI',points)[0].vi,'Hà Nội');
 assert.equal(nearby(points,{lat:21.028,lng:105.8523},'poi')[0].vi,'Hồ Gươm');
 assert.ok(distanceKm(points[0],points[1])>0.1&&distanceKm(points[0],points[1])<1);
});

test('art map labels are bounded and never occupy reserved controls or overlap',()=>{
 const p=(id,layer,minZoom)=>({id,layer,minZoom,vi:id,en:id,lat:0,lng:0});
 const points=[p('A','place',3),p('B','poi',10),p('C','place',13),p('D','place',2)];
 const positions={A:{x:150,y:90},B:{x:155,y:92},C:{x:225,y:110},D:{x:50,y:50}};
 const labels=selectMapLabels(points,{project:p=>positions[p.id],width:320,height:220,center:{lat:0,lng:0},keepOut:[{left:0,right:100,top:0,bottom:65}],limit:2});
 assert.deepEqual(labels.map(l=>l.point.id),['A','C']);
});

test('localized atlas gives real name precedence without mutating upstream recipe',async()=>{
 const {localizeAtlas}=await import('../src/feature-query.js');
 const recipe=JSON.parse(fs.readFileSync(new URL('../../../crates/ezu/examples/styles/atlas.json',import.meta.url),'utf8'));
 const vi=localizeAtlas(recipe,'vi'),en=localizeAtlas(recipe,'en');
 assert.deepEqual(vi.nodes.city_l.text,['coalesce',['get','name:vi'],['get','name'],['get','name:en']]);
 assert.deepEqual(en.nodes.road_l.text,['coalesce',['get','name:en'],['get','name'],['get','name:vi']]);
 assert.deepEqual(recipe.nodes.city_l.text,['get','name:en']);
 const data=fs.readFileSync(new URL('../../../go/testdata/basemap-14-14554-6454.mvt',import.meta.url));
 const font=fs.readFileSync(new URL('../src/assets/OpenSans-Regular.ttf',import.meta.url));
 const outputs=[];
 for(const style of [vi,en]){
  const r=new Renderer(JSON.stringify(style));
  try{r.bindSource('sans',font);r.bindSource('basemap',data);outputs.push(r.renderTile(14,14554,6454,{format:'rgba',tileSize:256}));}
  finally{r.free();}
 }
 assert.notDeepEqual(outputs[0],outputs[1],'actual source name language should change at least one pixel in fixture');
});
