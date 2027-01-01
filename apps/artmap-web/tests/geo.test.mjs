import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalize,searchPlaces,coordinateQuery,tileOf,validTile,wrapTile,readView,encodeView,cleanParams} from '../src/geo.js';
test('Vietnamese search is accent-insensitive and ranks exact destinations',()=>{
 assert.equal(normalize('Đà Lạt'),'da lat');
 assert.equal(searchPlaces('hoi an')[0].id,'hoian');
 assert.equal(searchPlaces('SAI GON')[0].id,'hcm');
 assert.equal(searchPlaces('hai duong')[0].id,'haiduong');
 assert.equal(searchPlaces('Hà Nội')[0].id,'hanoi');
 assert.deepEqual(searchPlaces('does-not-exist'),[]);
});
test('coordinate input validates latitude and longitude',()=>{
 const p=coordinateQuery('21.0285, 105.8542');assert.equal(p.lat,21.0285);assert.equal(p.lng,105.8542);
 for(const value of ['90, 10','21, 200','Infinity, 2','21,','garbage','21,105,9'])assert.equal(coordinateQuery(value),null);
 assert.equal(searchPlaces('0, 0')[0].id,'coordinates');
});
test('map coordinates, world wrap and polar edges',()=>{
 assert.deepEqual(tileOf(21.0285,105.8542,13),{z:13,x:6504,y:3606});
 assert.equal(wrapTile(-1,3),7);assert.equal(wrapTile(8,3),0);
 assert.equal(validTile(3,0,-1),false);assert.equal(validTile(3,-1,4),true);
 assert.equal(tileOf(90,180,3).y,0);assert.equal(tileOf(-90,-180,3).y,7);
});
test('share state roundtrips and rejects malicious or invalid style values',()=>{
 const view={lat:21.0285,lng:105.8542,zoom:13,style:'watercolor'};
 assert.deepEqual(readView(encodeView(view),['watercolor']),view);
 for(const q of ['','#lat=NaN&lng=10&z=13&style=watercolor','#lat=21&lng=105&z=30&style=watercolor','#lat=21&lng=105&z=13&style=unknown','#lat=21&lng=999&z=13&style=watercolor'])assert.equal(readView(q,['watercolor']),null);
});

test('share preserves validated palette, locale and labels without accepting arbitrary recipe inputs',()=>{
 const schema={controls:['gold','patina'],recipe:{params:{gold:{type:'color'},patina:{type:'number',min:0,max:.5}}}};
 const schemas={lacquer:schema},view={lat:21.0285,lng:105.8542,zoom:13,style:'lacquer',language:'en',labels:false,params:{gold:'#DCBA98',patina:.37}};
 const encoded=encodeView(view,schema);
 assert.deepEqual(readView(encoded,['lacquer'],schemas),{...view,params:{gold:'#dcba98',patina:.37}});
 assert.deepEqual(cleanParams({gold:'url(javascript:alert(1))',patina:9,extra:1},schema),{patina:.5});
 assert.deepEqual(readView('#lat=21&lng=105&z=13&style=lacquer&p.gold=%3Cscript%3E&p.patina=Infinity&p.__proto__=1&lang=xx&labels=abc',['lacquer'],schemas),{lat:21,lng:105,zoom:13,style:'lacquer',params:{}});
 assert.equal(readView('#lat=&lng=105&z=13&style=lacquer',['lacquer'],schemas),null);
 assert.equal(readView('x'.repeat(4100),['lacquer'],schemas),null);
});
