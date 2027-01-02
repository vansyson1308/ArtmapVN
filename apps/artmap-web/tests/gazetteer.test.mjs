import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildGazetteerIndex,searchGazetteer,GAZETTEER_DATE,searchKey} from '../src/gazetteer.js';
const bytes=fs.readFileSync(new URL('../public/data/vietnam-gazetteer.json.gz',import.meta.url));
const data=JSON.parse(gunzipSync(bytes));
test('actual Geofabrik OSM named-node snapshot matches recorded hash and records',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'ebc3cb06fe9f57b15e1917286957eb3f70dd10ed16e44f040d0fea5fef6b85b0');
 assert.equal(data.dataDate,GAZETTEER_DATE);assert.equal(data.rows.length,26594);
 const index=buildGazetteerIndex(data);assert.equal(index.length,26594);
 const results=searchGazetteer('con son kiep bac',index,{lat:21.0285,lng:105.8542});
 assert.equal(results[0].osmId,5141145956);assert.equal(results[0].vi,'Khu di tích Côn Sơn - Kiếp Bạc');
 assert.equal(results[0].lat,21.150995);assert.equal(results[0].lng,106.381656);assert.ok(results[0].distance>40);
 assert.equal(searchGazetteer('dien bien phu',index,{lat:21.0285,lng:105.8542})[0].vi,'Điện Biên Phủ');
 assert.deepEqual(searchGazetteer('unlikely nonexistent xxxxxx',index,{lat:21,lng:105}),[]);
 assert.equal(searchGazetteer('a',index,{lat:21,lng:105}).length,0);
});
test('index validates source metadata, malformed coordinate and duplicate IDs',()=>{
 assert.throws(()=>buildGazetteerIndex({...data,license:'unknown'}));
 const small={...data,rows:[[1,21,105,'Điểm','Name','town'],[1,21,106,'Duplicate','Name','town'],[2,90,105,'Bad','Name','town'],[3,21,105,'','', 'town']]};
 assert.equal(buildGazetteerIndex(small).length,1);assert.equal(searchKey('Côn Sơn - Kiếp Bạc'),'con son kiep bac');
});
