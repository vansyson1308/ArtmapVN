/** Actual installed candidate UI acceptance using the cached official runtimes.
 * Pass the extracted ArtmapVN directory, then optional output screenshots directory.
 */
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const [folder,outArg]=process.argv.slice(2);assert.ok(folder,'Pass extracted release folder');
const cwd=path.resolve(folder),out=outArg?path.resolve(outArg):null;
const node=path.join(cwd,'runtime-cache',process.platform==='win32'?'node-v24.24.0-win-x64/node.exe':'node-v24.24.0-linux-x64/bin/node');
const proc=spawn(node,[path.join(cwd,'launch.mjs'),'--no-browser','--test-control'],{cwd,stdio:['pipe','pipe','pipe'],windowsHide:true});
let log='',exit=null;proc.on('error',e=>{exit={error:e.message};});proc.on('exit',(code,signal)=>{exit={code,signal};});
const listen=b=>{const s=b.toString();log+=s;process.stdout.write(s);};proc.stdout.on('data',listen);proc.stderr.on('data',listen);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let browser,proof;
try{
 let base;for(let i=0;i<(process.platform==='win32'?750:200);i++){if(exit)throw Error('Launcher exited '+JSON.stringify(exit));const m=log.match(/ARTMAPVN_READY (http:\/\/127\.0\.0\.1:\d+)/);if(m){base=m[1];break;}await delay(300);}assert.ok(base,'No launcher readiness');
 const external=[],errors=[];
 browser=await chromium.launch({headless:true,executablePath:process.env.ARTMAP_CHROME||undefined,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:430,height:816},acceptDownloads:true});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url());if(['http:','https:'].includes(u.protocol)&&u.hostname!=='127.0.0.1'){external.push(u.hostname);return r.abort();}return r.continue();});
 await page.goto(base);
 async function painted(){await page.waitForFunction(()=>!!document.querySelector('canvas[data-status=ready]')&&!document.querySelector('#map-status').classList.contains('loading')&&!document.querySelector('#map-status').classList.contains('error'),{},{timeout:90000});}
 await painted();const caps=await page.request.get(base+'/api/capabilities').then(r=>r.json());assert.equal(caps.tileSource.mode,'offline');assert.deepEqual(caps.routeModes,['motorcycle']);
 await page.locator('#search').fill('Đại học Giao thông vận tải');
 await page.locator('[data-result="addr:node:7715460674:alias"]').click();
 await painted();await page.locator('#directions').click();await page.locator('#planner-from').fill('40 Hai Bà Trưng');
 await page.locator('#planner-from-results button').filter({hasText:'40 Hai Bà Trưng · Tòa nhà Naforimex'}).click();
 const received=page.waitForResponse(r=>r.url().endsWith('/api/route'));
 await page.locator('#planner-calculate').click();
 const route=await (await received).json();assert.equal(route.mode,'motorcycle');assert.ok(Math.abs(route.distanceMeters-6079.9)<25);assert.equal(route.steps.length,11);
 await page.locator('#mobile-route-overview').waitFor({state:'visible'});await painted();
 assert.match(await page.locator('#mobile-distance').innerText(),/6,1 km/);
 if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,'release-route.png')});}
 await page.locator('#mobile-preview').click();await painted();assert.match(await page.locator('#nav-text').innerText(),/Hai Bà Trưng/);
 await page.locator('#mobile-next').click();await painted();assert.match(await page.locator('#nav-text').innerText(),/Rẽ phải vào Phố Thợ Nhuộm/);
 assert.ok((await page.locator('#map').boundingBox()).height>480);
 assert.equal(await page.locator('.studio').isVisible(),false);
 if(out)await page.screenshot({path:path.join(out,'release-next-turn.png')});
 await page.locator('#mobile-overview').click();await page.locator('#mobile-edit').click();
 await page.locator('[data-tab="style"]').click();await page.locator('[data-style="lacquer"]').click();await painted();
 await page.locator('#export').click();const pending=page.waitForEvent('download',{timeout:90000});await page.locator('#download').click();
 const download=await pending,bytes=await fs.readFile(await download.path());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 proof={routeMeters:route.distanceMeters,steps:route.steps.length,pngBytes:bytes.length,externalBrowserRequests:external.length};
}finally{
 console.log('Closing browser…');await browser?.close();
 console.log('Stopping local ArtmapVN services…');
 if(!exit){
  proc.stdin.end('stop\n');
  let timeout;await Promise.race([once(proc,'exit'),new Promise(r=>{timeout=setTimeout(r,7000);})]);clearTimeout(timeout);
  if(!exit){proc.kill();throw Error('Launcher did not shut down gracefully');}
 }
 assert.equal(exit?.code,0,'Launcher should shut down with code zero');
}
console.log('ARTMAPVN_BROWSER_OK',JSON.stringify(proof));
