import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseTile,makeGateway} from '../server.mjs';
test('gateway accepts only bounded tile coordinates and fixed endpoint',()=>{
 assert.deepEqual(parseTile('/api/tiles/13/6504/3606.mvt'),{z:13,x:6504,y:3606,key:'13/6504/3606'});
 for(const p of ['/api/tiles/16/1/1.mvt','/api/tiles/2/4/1.mvt','/api/tiles/2/1/-1.mvt','/api/tiles/https://evil.test','/api/tiles/2/0/0.mvt/extra'])assert.equal(parseTile(p),null);
});
test('gateway deduplicates, caches and bounds concurrent fetches; propagates source backoff',async()=>{
 let total=0,active=0,peak=0;
 const gateway=makeGateway({maxConcurrent:2,template:'https://example.test/{z}/{x}/{y}.mvt',fetcher:async url=>{
  total++;active++;peak=Math.max(peak,active);assert.equal(url.hostname,'example.test');
  await new Promise(r=>setTimeout(r,15));active--;
  if(url.pathname==='/2/3/3.mvt')return new Response('',{status:429});
  return new Response(new Uint8Array([1,2,3]),{status:200});
 }});
 const a=parseTile('/api/tiles/2/1/1.mvt');
 const r=await Promise.all([gateway.fetchTile(a),gateway.fetchTile(a),gateway.fetchTile(parseTile('/api/tiles/2/2/1.mvt')),gateway.fetchTile(parseTile('/api/tiles/2/3/1.mvt'))]);
 assert.equal(total,3);assert.equal(peak,2);assert.equal(r[0].status,200);assert.equal((await gateway.fetchTile(a)).status,200);assert.equal(total,3);
 assert.equal((await gateway.fetchTile(parseTile('/api/tiles/2/3/3.mvt'))).status,429);assert.equal(gateway.stats().tiles,3);
});
