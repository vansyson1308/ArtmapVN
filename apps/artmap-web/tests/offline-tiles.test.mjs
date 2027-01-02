import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {makeOfflineGateway} from '../offline-tiles.mjs';
import {createServer} from '../server.mjs';
const file=fileURLToPath(new URL('fixtures/one-tile.pmtiles',import.meta.url));
test('local PMTiles yields exact MVT bytes and explicit out-of-coverage without network',async()=>{
 const gateway=await makeOfflineGateway([file]);
 const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Unexpected outbound fetch');};
 try{
  let expected=await readFile(new URL('../../../go/testdata/basemap-14-14554-6454.mvt',import.meta.url));
  if(expected[0]===31&&expected[1]===139)expected=gunzipSync(expected);
  const a=await gateway.fetchTile({z:14,x:14554,y:6454});assert.equal(a.status,200);assert.deepEqual(a.body,expected);
  assert.equal((await gateway.fetchTile({z:14,x:14555,y:6454})).status,404);
  assert.equal((await gateway.fetchTile({z:15,x:29108,y:12908})).status,404);
  assert.equal(gateway.info.mode,'offline');
  assert.deepEqual(gateway.info.archives.map(a=>a.maxZoom),[14]);
 }finally{globalThis.fetch=original;await gateway.close();}
});
test('server exposes local tile metadata, no file paths, and exact geo API',async()=>{
 const gateway=await makeOfflineGateway([file]);const server=createServer({gateway});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const root='http://127.0.0.1:'+server.address().port;
  const cap=await (await fetch(root+'/api/capabilities')).json();
  assert.equal(cap.tileSource.mode,'offline');assert.equal(cap.tileSource.archives[0].name,'one-tile.pmtiles');
  assert.equal((await fetch(root+'/api/tiles/14/14554/6454.mvt')).status,200);
  assert.equal((await fetch(root+'/api/tiles/14/14555/6454.mvt')).status,404);
  assert.equal((await fetch(root+'/api/tiles/15/99999/0.mvt')).status,400);
 }finally{await new Promise(resolve=>server.close(resolve));await gateway.close();}
});
test('invalid or missing archive never falls back to a remote service',async()=>{
 await assert.rejects(makeOfflineGateway([file+'-missing']));
 await assert.rejects(makeOfflineGateway([fileURLToPath(new URL('../package.json',import.meta.url))]));
 await assert.rejects(makeOfflineGateway([]));
});
