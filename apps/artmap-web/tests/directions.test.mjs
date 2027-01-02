import assert from 'node:assert/strict';
import {test} from 'node:test';
import {stepInstruction} from '../src/directions.js';
import {buildAddressIndex,searchAddresses} from '../src/address-index.js';
test('actual OSRM maneuver verbs localize without inventing roads',()=>{
 assert.deepEqual(stepInstruction({type:'turn',modifier:'right',name:'Phố Thợ Nhuộm'}),{symbol:'↱',text:'Rẽ phải vào Phố Thợ Nhuộm'});
 assert.match(stepInstruction({type:'turn',modifier:'slight left',name:'Phố Tràng Thi'}).text,/Rẽ nhẹ trái/);
 assert.match(stepInstruction({type:'arrive',modifier:''}).text,/Đến điểm đích/);
 assert.match(stepInstruction({type:'roundabout',exit:2,name:'Phố A'}).text,/lối ra 2/);
});
test('address search uses normalized full tokens and licensed source rows',()=>{
 const data={license:'ODbL-1.0',rows:[['way:1:alias',21.02,105.85,'40 Hai Bà Trưng','address','alias-centroid'],['node:2',21.03,105.84,'42 Phố Hai Bà Trưng','address','point']]};
 const index=buildAddressIndex(data);const hits=searchAddresses('40 hai ba trung',index,{lat:21,lng:105});
 assert.equal(hits[0].vi,'40 Hai Bà Trưng');assert.equal(hits[0].accuracy,'alias-centroid');
});

import {prepareProgress,updateProgress} from '../src/gps-progress.js';
test('GPS route progress requires a fresh accurate fix near the planned start',()=>{
 const route={geometry:[[21,105],[21,105.001],[21.001,105.001],[21.001,105.002]],steps:[{lat:21,lng:105,distanceMeters:104},{lat:21,lng:105.001,distanceMeters:111},{lat:21.001,lng:105.001,distanceMeters:104},{lat:21.001,lng:105.002,distanceMeters:0}]};
 const shape=prepareProgress(route);assert.ok(shape);
 const fix=(lat,lng,t,accuracy=5)=>({coords:{latitude:lat,longitude:lng,accuracy},timestamp:t});
 let r=updateProgress(shape,null,fix(21,105,1000),1000);assert.equal(r.status,'matched');assert.equal(r.next,1);assert.ok(r.remaining>100);
 r=updateProgress(shape,r.progress,fix(21,105.0008,5000),5000);assert.equal(r.status,'matched');assert.equal(r.next,1);assert.ok(r.remaining<25);
 r=updateProgress(shape,r.progress,fix(21.0003,105.001,9000),9000);assert.equal(r.status,'matched');assert.equal(r.next,2);
 const prev=r.progress;
 assert.equal(updateProgress(shape,prev,fix(21.01,105.02,10000),10000).status,'offroute');
 assert.equal(updateProgress(shape,prev,fix(21,105.001,10000,90),10000).status,'uncertain');
 assert.equal(updateProgress(shape,prev,fix(21,105.001,10000),30000).status,'uncertain');
 assert.equal(updateProgress(shape,null,fix(21.001,105.002,10000),10000).status,'uncertain');
 r=updateProgress(shape,prev,fix(21.001,105.002,20000),20000);assert.equal(r.status,'arrived');
});
test('GPS ambiguous crossing yields uncertainty, never a jump',()=>{
 const route={geometry:[[21,105],[21,105.003],[21.003,105.003],[21,105.001],[20.999,105.001]],steps:[{lat:21,lng:105,distanceMeters:900},{lat:20.999,lng:105.001,distanceMeters:0}]};
 const shape=prepareProgress(route);assert.ok(shape);
 const r=updateProgress(shape,null,{coords:{latitude:21,longitude:105.001,accuracy:5},timestamp:1000},1000);
 assert.equal(r.status,'uncertain');
});

test('house number is not a substring of another house number',()=>{
 const idx=buildAddressIndex({license:'ODbL-1.0',rows:[['node:1',21,105,'140 Hai Bà Trưng','address','point'],['node:2',21,105,'40 Hai Bà Trưng','address','point']]});
 assert.deepEqual(searchAddresses('40 Hai Ba Trung',idx,{lat:21,lng:105}).map(x=>x.id),['addr:node:2']);
});
