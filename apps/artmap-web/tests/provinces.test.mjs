import {test} from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/provinces.json' with {type:'json'};
import {searchProvinces} from '../src/provinces.js';
test('34 official provincial units map to distinct reference points, not administrative centroids',()=>{
 assert.equal(data.length,34);assert.equal(new Set(data.map(p=>p.id)).size,34);
 for(const p of data){const r=searchProvinces(p.label);assert.equal(r.length,1,p.label);assert.equal(r[0].source,'province');assert.equal(r[0].vi,p.label);assert.equal(r[0].lat,p.lat);assert.match(r[0].country,/Vị trí tham chiếu/);}
 assert.equal(searchProvinces('Tinh Khanh Hoa')[0].vi,'Tỉnh Khánh Hòa');
 assert.equal(searchProvinces('TP. Hồ Chí Minh')[0].vi,'Thành phố Hồ Chí Minh');
 assert.equal(searchProvinces('40 Hai Bà Trưng').length,0);
});
