import assert from 'node:assert/strict';
import {test} from 'node:test';
import {printLayout,PRINT_FORMATS} from '../src/print-layout.js';
const bounds={min:{x:1300,y:2400},max:{x:2030,y:3052}},creditLines=w=>w<280?['A','B','C']:['A','B'];
test('each finished print preset is exact ratio and center-crops within view',()=>{
 for(const [format,r] of Object.entries(PRINT_FORMATS)){
  for(const subtitle of ['', 'Hà Nội qua nét sơn']){
   const l=printLayout(bounds,{format,subtitle,creditLines});
   if(r)assert.equal(l.fullW*r[1],l.fullH*r[0],format);
   assert.ok(l.bounds.min.x>=bounds.min.x&&l.bounds.min.y>=bounds.min.y);
   assert.ok(l.bounds.max.x<=bounds.max.x&&l.bounds.max.y<=bounds.max.y);
   assert.ok(Math.abs((l.bounds.min.x+l.bounds.max.x)-(bounds.min.x+bounds.max.x))<=1);
   assert.ok(Math.abs((l.bounds.min.y+l.bounds.max.y)-(bounds.min.y+bounds.max.y))<=1);
  }
 }
});
test('viewport backward-compatible and narrow view fits or rejects explicitly',()=>{
 assert.deepEqual(printLayout(bounds,{creditLines}).bounds,bounds);
 assert.equal(printLayout(bounds,{creditLines}).fullW,810);
 const mobile={min:{x:0,y:0},max:{x:320,y:290}};
 for(const f of ['square','portrait','landscape']){const l=printLayout(mobile,{format:f,subtitle:'A',creditLines});assert.ok(l.width<=320&&l.height<=290);}
 assert.throws(()=>printLayout({min:{x:0,y:0},max:{x:40,y:35}},{format:'portrait'}),/too small/);
});

test('journey legend reserves additional footer while maintaining the requested ratio',()=>{
 const plain=printLayout(bounds,{format:'square',creditLines});
 const journey=printLayout(bounds,{format:'square',creditLines,journeyLegend:'Not directions'});
 assert.equal(journey.fullW,journey.fullH);
 assert.equal(journey.footer,plain.footer+17);
 assert.ok(journey.bounds.max.y<=bounds.max.y);
});
