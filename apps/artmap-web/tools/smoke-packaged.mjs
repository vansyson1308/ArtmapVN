/** External QA harness; unpacked runtime does not rely on this repo's node_modules. */
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const [packageDir,outputDir,chrome]=process.argv.slice(2);
if(!packageDir||!outputDir)throw Error('Usage: node tools/smoke-packaged.mjs <unpacked ArtmapVN> <output dir> [chrome executable]');
const root=path.resolve(packageDir),out=path.resolve(outputDir);await fs.mkdir(out,{recursive:true});
assert.equal(await fs.stat(path.join(root,'node_modules')).then(()=>true).catch(()=>false),false,'Packaged runtime must not have node_modules');
const port=4197,base='http://127.0.0.1:'+port;
const env={...process.env,PORT:String(port),HOST:'127.0.0.1',ARTMAP_ROUTE_BASE:'',ARTMAP_OPEN_BROWSER:'0'};
const child=spawn('sh',['start-artmap.sh'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
let browser;
async function ready(){
 for(let i=0;i<100;i++){try{const r=await fetch(base+'/api/capabilities');if(r.ok){const data=await r.json();assert.equal(data.route,false);return;}}catch{}await new Promise(r=>setTimeout(r,100));}
 throw Error('Package startup failed: '+logs);
}
try{
 await ready();
 browser=await chromium.launch({executablePath:chrome||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1080,height:720},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const painted=async()=>{await page.locator('canvas[data-status=ready]').first().waitFor({state:'attached',timeout:90000});await page.waitForFunction(()=>!document.querySelector('#map-status').classList.contains('loading'),{},{timeout:90000});assert.equal(await page.locator('#map-status').evaluate(e=>e.classList.contains('error')),false);};
 await page.goto(base);await painted();
 await page.locator('[data-tab=style]').click();await page.locator('[data-style=lacquer]').click();await painted();
 await page.screenshot({path:path.join(out,'ArtmapVN-final-Hanoi.png')});
 await page.locator('#export').click();
 await page.locator('#poster-title').fill('Hà Nội');
 await page.locator('#poster-subtitle').fill('Sông Hồng · Sơn mài');
 await page.locator('#poster-format').selectOption('portrait');
 await page.locator('#poster-paper').selectOption('charcoal');
 await page.locator('#resolution').selectOption('2');
 const expected=(await page.locator('#poster-size').innerText()).match(/(\d+) × (\d+) px/);
 assert.ok(expected);const pending=page.waitForEvent('download',{timeout:120000});await page.locator('#download').click();
 const file=await pending,png=path.join(out,'ArtmapVN-final-Hanoi-Son-Mai.png');await file.saveAs(png);
 const bytes=await fs.readFile(png);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);assert.equal(w,Number(expected[1]));assert.equal(h,Number(expected[2]));assert.equal(w*5,h*4);
 await page.locator('#close-export').click();
 await page.locator('#search').fill('con son kiep bac');await page.locator('[data-result="vn:5141145956"]').click({timeout:20000});await painted();
 assert.match(await page.locator('#place-name').innerText(),/Côn Sơn/);
 await page.screenshot({path:path.join(out,'ArtmapVN-final-Con-Son.png')});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({routeDefault:false,actualMap:true,poster:{width:w,height:h,bytes:bytes.length},indexSelection:'Khu di tích Côn Sơn - Kiếp Bạc',errors},null,2));
}finally{
 if(browser)await browser.close();
 child.kill('SIGTERM');await fs.writeFile(path.join(out,'server.log'),logs);
}
