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
