import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const [outArg,chrome,base='http://127.0.0.1:4198']=process.argv.slice(2);const out=path.resolve(outArg);await fs.mkdir(out,{recursive:true});
const viewport={width:430,height:816};
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--no-sandbox']});
const context=await browser.newContext({viewport,recordVideo:{dir:out,size:viewport}});
await context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
 const p=document.createElement('div');Object.assign(p.style,{position:'fixed',width:'20px',height:'20px',border:'2px solid #fffdf6',background:'#a84828aa',borderRadius:'50%',boxShadow:'0 0 0 2px #243a31',transform:'translate(-50%,-50%)',pointerEvents:'none',zIndex:'99999',display:'none'});document.body.append(p);
 addEventListener('mousemove',e=>{p.style.display='block';p.style.left=e.clientX+'px';p.style.top=e.clientY+'px'});addEventListener('mousedown',()=>p.style.transform='translate(-50%,-50%) scale(1.6)');addEventListener('mouseup',()=>p.style.transform='translate(-50%,-50%) scale(1)');
}));
const start=Date.now(),page=await context.newPage(),events=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
const mark=text=>{events.push({sec:(Date.now()-start)/1000,text});console.log(events.at(-1));};const pause=n=>page.waitForTimeout(n);
const click=async loc=>{await loc.scrollIntoViewIfNeeded();const b=await loc.boundingBox();if(!b)throw Error('Invisible control');await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});await pause(200);await loc.click();await pause(150);};
async function painted(){for(let i=0;i<3;i++){await page.waitForFunction(()=>!document.querySelector('#map-status').classList.contains('loading')&&(document.querySelector('canvas[data-status=ready]')||document.querySelector('#map-status').classList.contains('error')),{},{timeout:90000});if(!await page.locator('#map-status').evaluate(e=>e.classList.contains('error')))return;await pause(3000);if(i===0&&await page.locator('#retry').isVisible())await click(page.locator('#retry'));else if(i===1)await click(page.locator('#zoom-out'));}throw Error('Map tiles unavailable');}
let route,request;
try{
 await page.goto(base);await painted();
 mark('ArtmapVN · Giả định xuất phát: 40 Hai Bà Trưng, Hà Nội');await pause(2000);
 mark('Tìm Đại học Giao thông vận tải');
 await click(page.locator('#search'));await page.locator('#search').pressSequentially('Đại học Giao thông vận tải',{delay:75});
 const campus=page.locator('[data-result="addr:node:7715460674:alias"]');await campus.waitFor({state:'visible',timeout:20000});await pause(1500);
 await click(campus);await painted();await pause(1000);
 mark('Chọn Chỉ đường');
 await click(page.locator('#directions'));await pause(600);
 mark('Nhập địa chỉ đi: 40 Hai Bà Trưng');
 await click(page.locator('#planner-from'));await page.locator('#planner-from').pressSequentially('40 Hai Bà Trưng',{delay:100});
 const loc=page.locator('#planner-from-results button').filter({hasText:'40 Hai Bà Trưng · Tòa nhà Naforimex'});await loc.waitFor({state:'visible',timeout:20000});await pause(1400);await click(loc);await pause(800);
 mark('Chọn xe máy, bấm Tìm đường');
 await click(page.locator('[data-mode=motorcycle]'));
 const sent=page.waitForRequest(r=>r.url().endsWith('/api/route'));const received=page.waitForResponse(r=>r.url().endsWith('/api/route'),{timeout:20000});
 await click(page.locator('#planner-calculate'));request=(await sent).postDataJSON();route=await (await received).json();
 assert.equal(request.mode,'motorcycle');assert.equal(route.mode,'motorcycle');assert.equal(route.code,'Ok');assert.equal(route.steps.length,11);assert.ok(route.geometry.length>200);
 await painted();await page.locator('#journey-distance-label').waitFor({state:'visible'});await pause(1200);
 mark('Tuyến xe máy thực: 6,1 km · khoảng 10 phút');await pause(2500);
 mark('Bắt đầu xem trước chỉ dẫn từng bước');
 await click(page.locator('#route-preview'));await painted();await pause(2200);
 assert.match(await page.locator('#nav-text').innerText(),/Phố Hai Bà Trưng/);
 mark('Đi trên Hai Bà Trưng, tiếp theo rẽ phải Thợ Nhuộm');
 await click(page.locator('#step-next'));await painted();await pause(2000);
 assert.match(await page.locator('#nav-text').innerText(),/Rẽ phải vào Phố Thợ Nhuộm/);
 mark('Xem bước tiếp theo theo tuyến OSM thực');
 await click(page.locator('#step-next'));await painted();await pause(2000);
 assert.match(await page.locator('#nav-banner').innerText(),/KHÔNG GPS TRỰC TIẾP/);
 await page.screenshot({path:path.join(out,'next-turn.png')});
 mark('Đích đến: cổng Đại học GTVT · xem toàn tuyến');
 await click(page.locator('#nav-exit'));await click(page.locator('#journey-fit'));await painted();await pause(2200);
 await page.screenshot({path:path.join(out,'route-overview.png')});
 assert.deepEqual(errors,[]);
 console.log('TRUE MOTORCYCLE ROUTE',route.distanceMeters,route.durationSeconds,route.geometry.length,route.steps.length);
}finally{
 await fs.writeFile(path.join(out,'timeline.json'),JSON.stringify({events,elapsed:(Date.now()-start)/1000,route:route?{distanceMeters:route.distanceMeters,durationSeconds:route.durationSeconds,vertices:route.geometry.length,steps:route.steps}:null,request,errors},null,2));
 const video=page.video();await context.close();await video.saveAs(path.join(out,'screen.webm'));await browser.close();
}
