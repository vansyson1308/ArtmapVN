import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const [outArg,chrome,layout='desktop']=process.argv.slice(2);
const out=path.resolve(outArg);await fs.mkdir(out,{recursive:true});
const mobile=layout==='mobile',viewport=mobile?{width:430,height:816}:{width:1200,height:648};
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--no-sandbox']});
const context=await browser.newContext({viewport,recordVideo:{dir:out,size:viewport},acceptDownloads:true});
await context.addInitScript(()=>{
  document.addEventListener('DOMContentLoaded',()=>{
    const pointer=document.createElement('div');pointer.id='demo-pointer-overlay';
    Object.assign(pointer.style,{position:'fixed',left:'50%',top:'50%',width:'20px',height:'20px',border:'2px solid #fffdf6',background:'#a84828aa',borderRadius:'50%',boxShadow:'0 0 0 2px #243a31',transform:'translate(-50%,-50%)',pointerEvents:'none',zIndex:'999999',transition:'none'});
    document.body.appendChild(pointer);
    addEventListener('mousemove',e=>{pointer.style.left=e.clientX+'px';pointer.style.top=e.clientY+'px'});
    addEventListener('mousedown',()=>pointer.style.transform='translate(-50%,-50%) scale(1.65)');
    addEventListener('mouseup',()=>pointer.style.transform='translate(-50%,-50%) scale(1)');
  });
});
const start=Date.now(),page=await context.newPage(),events=[];
const mark=text=>{events.push({sec:(Date.now()-start)/1000,text});console.log(events.at(-1));};
const pause=ms=>page.waitForTimeout(ms);
const click=async locator=>{
 await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();if(!b)throw Error('Invisible control');
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await pause(220);await locator.click();await pause(180);
};
const painted=async()=>{
 for(let i=0;i<3;i++){
  await page.waitForFunction(()=>!document.querySelector('#map-status').classList.contains('loading')&&(document.querySelector('canvas[data-status=ready]')||document.querySelector('#map-status').classList.contains('error')),{},{timeout:90000});
  if(!await page.locator('#map-status').evaluate(e=>e.classList.contains('error')))return;
  console.log('Tile preview provider failed; retrying once or zooming out');
  await pause(3500);
  if(i===0&&await page.locator('#retry').isVisible())await click(page.locator('#retry'));
  else if(i===1)await click(page.locator('#zoom-out'));
 }
 throw Error('Map preview provider failed after bounded retry');
};
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/api/tiles/')&&r.status()>=400)console.log('tile status',r.status(),r.url());});let route;
try{
 await page.goto('http://127.0.0.1:4198');await painted();
 mark('ArtmapVN • Một góc nhìn khác về bản đồ');
 await pause(1600);
 mark('Chọn điểm xuất phát ở trung tâm Hà Nội');
 await click(page.locator('#add-stop'));await pause(1200);
 mark('Tìm “Khu phố cổ” bằng tên địa danh');
 await click(page.locator('#search'));await page.locator('#search').pressSequentially('Khu phố cổ',{delay:95});
 const exact=page.locator('#search-results [data-result^="osm:"]').filter({hasText:'Khu phố cổ'}).first();
 await exact.waitFor({state:'visible',timeout:20000});await pause(1200);await click(exact);await painted();
 assert.match(await page.locator('#place-name').innerText(),/Khu phố cổ/i);
 mark('Lưu địa điểm, thêm vào hành trình');
 await click(page.locator('#save-place'));await pause(550);
 await click(page.locator('#add-stop'));await pause(1100);
 await page.locator('#road-calculate').waitFor({state:'visible'});
 mark('Tính tuyến ô tô bằng OSRM cục bộ');
 const routeResponse=page.waitForResponse(r=>r.url().endsWith('/api/route'),{timeout:20000});
 await click(page.locator('#road-calculate'));
 route=await (await routeResponse).json();assert.equal(route.code,'Ok');assert.ok(route.geometry.length>2);
 await page.locator('#road-time').waitFor({state:'visible'});await pause(1000);
 await click(page.locator('#journey-fit'));await painted();
 mark('Tuyến thực theo mạng đường OSM • Không có giao thông trực tiếp');await pause(2600);
 mark('Chuyển Atlas để nhìn đường phố và địa danh');
 await click(page.locator('[data-tab=style]'));await click(page.locator('[data-style=atlas]'));await painted();await pause(2300);
 mark('Cùng hành trình, biến thành bản đồ Sơn mài');
 await click(page.locator('[data-style=lacquer]'));await painted();await pause(2500);
 mark('Bật/tắt nhãn để ngắm bản đồ theo ý mình');
 await click(page.locator('#toggle-labels'));await pause(1200);await click(page.locator('#toggle-labels'));await pause(1100);
 mark('Xuất hành trình thành tranh cá nhân');
 await click(page.locator('#export'));
 await page.locator('#poster-title').fill('Hành trình phố cổ');
 await page.locator('#poster-subtitle').fill('Hà Nội · Sơn mài');
 await page.locator('#poster-format').selectOption('portrait');
 await page.locator('#poster-paper').selectOption('charcoal');
 await page.locator('#resolution').selectOption('2');
 await pause(2000);
 mark('Bản in 2× • Cùng dữ liệu địa lý thật');
 const pending=page.waitForEvent('download',{timeout:120000});await click(page.locator('#download'));const file=await pending;
 await file.saveAs(path.join(out,'Hanh-trinh-pho-co.png'));
 await pause(1600);await click(page.locator('#close-export'));await pause(1000);
 assert.deepEqual(errors,[]);
 console.log('ACTUAL ROUTE',route.distanceMeters,route.durationSeconds,route.geometry.length);
}finally{
 await fs.writeFile(path.join(out,'timeline.json'),JSON.stringify({events,elapsed:(Date.now()-start)/1000,route:route?{distanceMeters:route.distanceMeters,durationSeconds:route.durationSeconds,vertices:route.geometry.length}:null,errors},null,2));
 const video=page.video();await context.close();await video.saveAs(path.join(out,'screen.webm'));await browser.close();
}
