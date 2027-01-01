import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {Renderer} from '@reearth/ezu/nodejs';
import {createHash} from 'node:crypto';

const repo=new URL('../../../',import.meta.url);
const load=p=>fs.readFileSync(new URL(p,repo));
const tile=load('go/testdata/basemap-14-14554-6454.mvt');
const recipes=['watercolor','pencil-sketch','risograph','stained-glass','atlas'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
test('five upstream recipes paint actual MVT geometry, with genuine distinct outputs',()=>{
 const hashes=new Set();
 for(const style of recipes){
   const r=new Renderer(load('crates/ezu/examples/styles/'+style+'.json').toString());
   try{
     for(const s of r.sources()){
       if(s.type==='brush')r.bindSource(s.name,load('crates/ezu/examples/styles/brushes/'+s.url.split('/').at(-1)));
       if(s.type==='font')r.bindSource(s.name,load('apps/artmap-web/src/assets/OpenSans-Regular.ttf'));
       if(s.type==='mvt')r.bindSource(s.name,tile);
     }
     const rgba=r.renderTile(14,14554,6454,{format:'rgba',tileSize:128});
     assert.equal(rgba.length,128*128*4);
     hashes.add(digest(rgba));
     assert.equal(digest(r.renderTile(14,14554,6454,{format:'rgba',tileSize:128})),digest(rgba),'deterministic '+style);
     assert.ok(new Set(rgba).size>20,'non-flat pixels '+style);
     r.clearSources();
     const blank=r.renderTile(14,14554,6454,{format:'rgba',tileSize:128});
     assert.notEqual(digest(blank),digest(rgba),'geodata must affect '+style);
   }finally{r.free();}
 }
 assert.equal(hashes.size,recipes.length);
});
test('real ezu parameter changes and high-density export changes pixel dimensions',()=>{
 const r=new Renderer(load('crates/ezu/examples/styles/risograph.json').toString());
 try{
 r.bindSource('basemap',tile);
 const one=r.renderTile(14,14554,6454,{format:'rgba',tileSize:64});
 const two=r.renderTile(14,14554,6454,{format:'rgba',tileSize:64,params:{'ink-pink':'#223344'}});
 assert.notEqual(digest(one),digest(two));
 const hi=r.renderTile(14,14554,6454,{format:'rgba',tileSize:64,pixelRatio:2});
 assert.equal(hi.length,128*128*4);
 }finally{r.free();}
});

test('Vietnam-inspired original lacquer and ink DAGs paint real data and respond to their controls',()=>{
 const hashes=new Set();
 for(const style of ['lacquer','ink']){
  const r=new Renderer(load('apps/artmap-web/src/recipes/'+style+'.json').toString());
  try{
   r.bindSource('basemap',tile);
   const opts={tileSize:128,format:'rgba'};
   const bytes=r.renderTile(14,14554,6454,opts);
   const hash=digest(bytes);hashes.add(hash);
   assert.ok(new Set(bytes).size>30);
   assert.equal(digest(r.renderTile(14,14554,6454,opts)),hash);
   const changed=r.renderTile(14,14554,6454,{...opts,params:style==='lacquer'?{gold:'#ffffff'}:{ink:'#e12825'}});
   assert.notEqual(digest(changed),hash);
   r.clearSources();
   assert.notEqual(digest(r.renderTile(14,14554,6454,opts)),hash);
  }finally{r.free();}
 }
 assert.equal(hashes.size,2);
});
