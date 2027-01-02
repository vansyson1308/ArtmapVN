/** Windows OSRM 26.4.0 can reject Unicode in its working directory even when
 * given a relative graph path. Stage a checksum-verified graph in a unique
 * private temp folder when the installed path is Unicode or unusually long. */
import path from 'node:path';
import os from 'node:os';
import {access,copyFile,mkdir,mkdtemp,readFile,realpath,rm} from 'node:fs/promises';
import {createReadStream,constants} from 'node:fs';
import {createHash} from 'node:crypto';
const ascii=p=>/^[\x20-\x7e]+$/.test(p);
export const requiresRouterStage=(root,windows=process.platform==='win32')=>windows&&(!ascii(root)||root.length>170);
async function digest(file){
 const sha=createHash('sha256');
 for await(const buf of createReadStream(file))sha.update(buf);
 return sha.digest('hex');
}
export async function prepareRouterStage({root,router,graph,tempBase=process.env.ARTMAP_OSRM_TEMP||os.tmpdir()}){
 let base;
 try{
  if(!path.isAbsolute(tempBase))throw Error();
  base=await realpath(tempBase);
  if(!ascii(base)||base.length>140)throw Error();
  await access(base,constants.W_OK);
 }catch{
  throw Error('OSRM needs a short writable ASCII-only temporary folder on Windows. Set ARTMAP_OSRM_TEMP to a private folder you own without accents, or extract ArtmapVN to a short ASCII path; see RELEASE-START.md.');
 }
 const graphName=path.basename(graph);
 if(!['hanoi-motorcycle.osrm','vietnam-motorcycle.osrm'].includes(graphName))throw Error('Unsupported graph name');
 const dir=await mkdtemp(path.join(base,'ArtmapVN-OSRM-'));
 try{
  const destData=path.join(dir,'data');
  await mkdir(destData);
  const lines=(await readFile(path.join(root,'router','SHA256SUMS'),'utf8')).split(/\r?\n/).filter(Boolean);
  const seen=new Set();
  for(const line of lines){
   const match=line.match(/^([\da-f]{64})  data\/((?:hanoi|vietnam)-motorcycle\.osrm\.[A-Za-z0-9_.-]+)$/);
   if(!match)continue; // the provenance PBF is not needed by the running router
   const [,expected,name]=match;
   if(!name.startsWith(graphName+'.'))continue;
   if(seen.has(name))throw Error('Duplicate OSRM graph manifest entry');
   seen.add(name);
   const dest=path.join(destData,name);
   await copyFile(path.join(root,'router','data',name),dest,constants.COPYFILE_EXCL);
   if(await digest(dest)!==expected)throw Error('Staged OSRM graph checksum mismatch: '+name);
  }
  for(const suffix of ['mldgr','geometry','cell_metrics'])if(!seen.has(graphName+'.'+suffix))throw Error('OSRM graph manifest is incomplete');
  const exe=path.join(dir,path.basename(router));
  await copyFile(router,exe,constants.COPYFILE_EXCL);
  if(await digest(router)!==await digest(exe))throw Error('Staged OSRM executable checksum mismatch');
  return {exe,cwd:dir,graph:path.join('data',path.basename(graph)),dir};
 }catch(e){
  await rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:150});
  throw e;
 }
}
