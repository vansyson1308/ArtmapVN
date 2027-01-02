import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdir,mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareRouterStage,requiresRouterStage} from '../osrm-stage.mjs';
const sha=v=>createHash('sha256').update(v).digest('hex');
test('Windows-only routing stage is needed on Unicode/long installed paths',()=>{
 assert.equal(requiresRouterStage('C:\\Users\\Sơn\\ArtmapVN',true),true);
 assert.equal(requiresRouterStage('C:\\ArtmapVN',true),false);
 assert.equal(requiresRouterStage('C:\\'+ 'a'.repeat(180),true),true);
 assert.equal(requiresRouterStage('/tmp/Hà Nội',false),false);
});
test('session stage verifies graph data, copies executable and rejects mismatches',async()=>{
 const base=await mkdtemp(path.join(os.tmpdir(),'artmap-stage-test-'));
 try{
  const original=path.join(base,'Hà Nội');
  await mkdir(path.join(original,'router','data'),{recursive:true});
  const router=path.join(original,'osrm-routed.exe'),graph='router/data/hanoi-motorcycle.osrm';
  await writeFile(router,'runtime fixture');
  const lines=[];
  for(const suffix of ['mldgr','geometry','cell_metrics']){
   const name='hanoi-motorcycle.osrm.'+suffix;
   await writeFile(path.join(original,'router','data',name),suffix);
   lines.push(sha(suffix)+'  data/'+name);
  }
  await writeFile(path.join(original,'router','SHA256SUMS'),lines.join('\r\n')+'\r\n');
  const stage=await prepareRouterStage({root:original,router,graph,tempBase:base});
  assert.notEqual(stage.cwd,original);
  assert.equal(stage.graph,path.join('data','hanoi-motorcycle.osrm'));
  assert.equal(await readFile(stage.exe,'utf8'),'runtime fixture');
  assert.equal(await readFile(path.join(stage.dir,'data','hanoi-motorcycle.osrm.geometry'),'utf8'),'geometry');
  await rm(stage.dir,{recursive:true});
  await writeFile(path.join(original,'router','data','hanoi-motorcycle.osrm.geometry'),'changed');
  await assert.rejects(prepareRouterStage({root:original,router,graph,tempBase:base}),/checksum mismatch/);
  assert.deepEqual(await readdir(base),['Hà Nội']);
  await assert.rejects(prepareRouterStage({root:original,router,graph,tempBase:original}),/ASCII-only/);
 }finally{await rm(base,{recursive:true,force:true});}
});
