import {expect,test} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const live=process.env.ARTMAP_LIVE==='1';
// This existing licensed upstream fixture is used ONLY for deterministic
// offline interaction checks. It is not asserted to depict the selected city.
// ARTMAP_LIVE=1 runs against the actual permitted preview provider via gateway.
const fixture=fs.readFileSync(new URL('../../../go/testdata/basemap-14-14554-6454.mvt',import.meta.url));
const tilePattern=/\/api\/tiles\/\d+\/\d+\/\d+\.mvt$/;
async function setup(page,viewport){
 if(!live)await page.route(tilePattern,route=>route.fulfill({status:200,contentType:'application/vnd.mapbox-vector-tile',body:fixture}));
 await page.setViewportSize(viewport);
 await page.goto('/');
}
async function waitPaint(page){
 await expect(page.locator('canvas[data-status=ready]').first()).toBeAttached({timeout:90000});
 await expect(page.locator('#map-status')).not.toHaveClass(/loading/,{timeout:90000});
 await expect(page.locator('#map-status')).not.toHaveClass(/error/);
}
async function shot(page,name){if(process.env.ARTMAP_OUTPUT_DIR){fs.mkdirSync(process.env.ARTMAP_OUTPUT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.ARTMAP_OUTPUT_DIR,name)});}}
async function pixel(page){return await page.locator('canvas[data-status=ready]').first().evaluate(c=>c.toDataURL());}
test('real Wasm paint, style and parameter change, search, pin, saved place, PNG export',async({page},testInfo)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await setup(page,{width:1080,height:720});
 await waitPaint(page);
 await expect(page.getByText('Hà Nội',{exact:true}).first()).toBeVisible();
 await shot(page,"hanoi-watercolor.png");
 const watercolor=await pixel(page);
 expect(watercolor.length).toBeGreaterThan(5000);
 await page.getByRole('button',{name:'Phong cách',exact:true}).click();
 await page.locator('[data-style="riso"]').click();
 await waitPaint(page);
 await shot(page,"hanoi-riso.png");
 const riso=await pixel(page);expect(riso).not.toBe(watercolor);
 await page.locator('[data-param="paper"]').evaluate(e=>{e.value='#ffffff';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForTimeout(450);
 await waitPaint(page);expect(await pixel(page)).not.toBe(riso);
 await page.locator('[data-style="atlas"]').click();
 await waitPaint(page);expect(await pixel(page)).not.toBe(riso);
 await shot(page,'hanoi-atlas.png');
 await page.getByRole('button',{name:'Khám phá',exact:true}).click();
 await page.locator('#search').fill('Hoi An');
 await expect(page.locator('#search-results')).toContainText('Hội An');
 await page.locator('[data-result="hoian"]').click();
 await expect(page.locator('#place-name')).toHaveText('Hội An');
 await waitPaint(page);
 await shot(page,'hoian-atlas.png');
 await page.locator('#save-place').click();
 await page.locator('[data-tab=saved]').click();
 await expect(page.locator('#saved-places')).toContainText('Hội An');
 await page.locator('#export').click();
 const pending=page.waitForEvent('download',{timeout:120000});
 await page.locator('#download').click();
 const download=await pending;
 const file=await download.path();const png=fs.readFileSync(file);
 expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect(png.readUInt32BE(16)).toBeGreaterThan(500);expect(png.readUInt32BE(20)).toBeGreaterThan(500);
 if(process.env.ARTMAP_OUTPUT_DIR){fs.mkdirSync(process.env.ARTMAP_OUTPUT_DIR,{recursive:true});await download.saveAs(path.join(process.env.ARTMAP_OUTPUT_DIR,'Hoi-An-Atlas.png'));}
 await page.locator('#close-export').click();
 await expect(page.locator('#source-link')).toContainText('OpenStreetMap');
 expect(errors).toEqual([]);
});
test('320×568 mobile bilingual, no horizontal overflow, map controls, coordinate query',async({page})=>{
 await setup(page,{width:320,height:568});
 await waitPaint(page);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await expect(page.locator('#search')).toBeVisible();
 await page.locator('#language').click();
 await expect(page.locator('#search')).toHaveAttribute('placeholder','Find a place or coordinates');
 await page.locator('#search').fill('21.0285, 105.8542');
 await page.locator('#search-form button').click();
 await expect(page.locator('#place-name')).toHaveText('Selected coordinates');
 await page.locator('#zoom-in').click();
 await waitPaint(page);
 await page.locator('[data-tab="style"]').click();
 await page.locator('[data-style="pencil"]').click();
 await waitPaint(page);
 await expect(page.locator('#source-link')).toContainText('OpenStreetMap');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 if(process.env.ARTMAP_OUTPUT_DIR){fs.mkdirSync(process.env.ARTMAP_OUTPUT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.ARTMAP_OUTPUT_DIR,'mobile-pencil.png')});}
 await page.locator('#export').click();
 await page.locator('#resolution').selectOption('2');
 const downloadPromise=page.waitForEvent('download',{timeout:120000});
 await page.locator('#download').click();
 const download=await downloadPromise;
 const image=fs.readFileSync(await download.path());
 expect(image.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect(image.readUInt32BE(16)).toBe((320+80)*2);
 expect(image.readUInt32BE(20)).toBeGreaterThan(700);
 if(process.env.ARTMAP_OUTPUT_DIR)await download.saveAs(path.join(process.env.ARTMAP_OUTPUT_DIR,'Hanoi-Graphite-2x.png'));
});
test('provider failure is honest and retry can recover',async({page})=>{
 let failed=true;
 await page.route(tilePattern,route=>failed?route.fulfill({status:503,body:'unavailable'}):route.fulfill({status:200,contentType:'application/vnd.mapbox-vector-tile',body:fixture}));
 await page.setViewportSize({width:500,height:600});await page.goto('/');
 await expect(page.locator('#map-status')).toHaveClass(/error/,{timeout:60000});
 await expect(page.locator('#retry')).toBeVisible({timeout:60000});
 expect(await page.locator('canvas[data-status=ready]').count()).toBe(0);
 failed=false;await page.locator('#retry').click();await waitPaint(page);
});

test('actual map-derived nearby discovery, local search and artistic labels',async({page})=>{
 await setup(page,{width:1080,height:720});await waitPaint(page);
 await page.locator('[data-tab=nearby]').click();
 await expect(page.locator('#nearby-points .nearby-row').first()).toBeVisible({timeout:25000});
 await expect(page.locator('#nearby-panel')).toContainText('OpenStreetMap');
 const item=page.locator('#nearby-points .nearby-row').first();
 const name=await item.locator('b').innerText();
 await item.click();
 await expect(page.locator('#place-name')).toHaveText(name);
 await expect(page.locator('#place-source')).toContainText('OSM');
 await page.locator('#search').fill(live?'Khu phố cổ':name);
 const match=page.locator('#search-results [data-result^="osm:"]').first();
 await expect(match).toBeVisible({timeout:15000});
 if(live)await expect(page.locator('#search-results')).toContainText('Khu phố cổ');
 await match.click();
 await expect(page.locator('#place-source')).toContainText('OSM');
 await waitPaint(page);
 // Optional overlay is real names; toggling doesn't repaint the tiles.
 const toggle=page.locator('#toggle-labels');
 await expect(toggle).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.art-place-label').first()).toBeAttached({timeout:10000});
 const before=await pixel(page);
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('.art-place-label')).toHaveCount(0);
 expect(await pixel(page)).toBe(before);
 await toggle.click();
 await expect(page.locator('.art-place-label').first()).toBeAttached();
 if(process.env.ARTMAP_OUTPUT_DIR)await shot(page,'nearby-labeled.png');
 await page.locator('[data-filter=poi]').click();
 await expect(page.locator('[data-filter=poi]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#language').click();
 await expect(page.locator('#nearby-panel')).toContainText('Explore nearby places');
 await page.locator('[data-tab=style]').click();
 await page.locator('[data-style=atlas]').click();
 await waitPaint(page);await page.waitForTimeout(350);
 await expect(page.locator('#toggle-labels')).toBeDisabled();
 await shot(page,'atlas-english.png');
 const en=await page.locator('#map').screenshot();
 await page.locator('#language').click();
 await waitPaint(page);await page.waitForTimeout(350);
 const vi=await page.locator('#map').screenshot();
 expect(vi.equals(en)).toBe(false);
 await shot(page,'atlas-vietnamese.png');
});

test('Vietnam-inspired real styles and share restores palette, language and labels',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await setup(page,{width:1080,height:720});await waitPaint(page);
 await page.locator('[data-tab=style]').click();
 await page.locator('[data-style=lacquer]').click();await waitPaint(page);
 const original=await pixel(page);await shot(page,'hanoi-lacquer.png');
 await page.locator('[data-param=gold]').evaluate(e=>{e.value='#fff4cc';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForTimeout(450);await waitPaint(page);
 const custom=await pixel(page);expect(custom).not.toBe(original);
 await page.locator('#toggle-labels').click();
 await page.locator('#language').click();
 await expect.poll(()=>new URL(page.url()).hash).toContain('p.gold=%23fff4cc');
 await expect.poll(()=>new URL(page.url()).hash).toContain('lang=en');
 await expect.poll(()=>new URL(page.url()).hash).toContain('labels=0');
 const link=page.url();
 // Simulate the recipient's different local preferences.
 await page.evaluate(()=>{localStorage.setItem('artmapvn.lang','"vi"');localStorage.setItem('artmapvn.labels','true');});
 await page.goto(link);await page.reload();await waitPaint(page);
 await expect(page.locator('#toggle-labels')).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#search')).toHaveAttribute('placeholder','Find a place or coordinates');
 await page.locator('[data-tab=style]').click();
 await expect(page.locator('[data-style=lacquer]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-param=gold]')).toHaveValue('#fff4cc');
 expect(await pixel(page)).toBe(custom);
 await shot(page,'hanoi-shared-lacquer.png');
 await page.locator('[data-style=ink]').click();await waitPaint(page);
 expect(await pixel(page)).not.toBe(custom);await shot(page,'hanoi-ink.png');
 expect(errors).toEqual([]);
});

test('print studio preview and actual high-density portrait lacquer PNG',async({page})=>{
 await setup(page,{width:1080,height:720});await waitPaint(page);
 await page.locator('[data-tab=style]').click();
 await page.locator('[data-style=lacquer]').click();await waitPaint(page);
 await page.locator('#export').click();
 await page.locator('#poster-title').fill('Hà Nội');
 await page.locator('#poster-subtitle').fill('Sông Hồng · nét son và vàng');
 await page.locator('#poster-format').selectOption('portrait');
 await page.locator('#poster-paper').selectOption('charcoal');
 await page.locator('#resolution').selectOption('2');
 const size=(await page.locator('#poster-size').innerText()).match(/(\d+) × (\d+) px/);
 expect(size).not.toBeNull();
 const w=Number(size[1]),h=Number(size[2]);expect(w*5).toBe(h*4);
 const preview=await page.locator('#poster-preview').evaluate(c=>{const x=c.getContext('2d');return {url:c.toDataURL(),corner:Array.from(x.getImageData(1,1,1,1).data)};});
 expect(preview.url.length).toBeGreaterThan(10000);expect(preview.corner).toEqual([32,38,36,255]);
 await shot(page,'print-studio.png');
 const promise=page.waitForEvent('download',{timeout:120000});await page.locator('#download').click();
 const file=await promise;const png=fs.readFileSync(await file.path());
 expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect(png.readUInt32BE(16)).toBe(w);expect(png.readUInt32BE(20)).toBe(h);
 if(process.env.ARTMAP_OUTPUT_DIR)await file.saveAs(path.join(process.env.ARTMAP_OUTPUT_DIR,'Ha-Noi-Son-Mai-2x.png'));
 await page.locator('#close-export').click();
});

test('journey adds real places, reorders, persists privately, fits and prints an explicit air-distance path',async({page})=>{
 await setup(page,{width:1080,height:720});await waitPaint(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.locator('#add-stop').click();
 await expect(page.locator('#journey-count')).toHaveText('1 / 16');
 await page.locator('#add-stop').click();await expect(page.locator('#journey-count')).toHaveText('1 / 16');
 await page.locator('#search').fill('Hoan Kiem');await page.locator('#search-results [data-result=hoankiem]').click();
 await page.locator('#add-stop').click();await expect(page.locator('#journey-count')).toHaveText('2 / 16');
 await page.locator('#search').fill('21.0355,105.8500');
 await page.locator('#search-form button').click();await page.locator('#add-stop').click();
 await expect(page.locator('#journey-count')).toHaveText('3 / 16');
 const old=await page.locator('#journey-total').innerText();
 await page.locator('[data-up="2"]').click();await expect(page.locator('#journey-stops li').nth(1)).toContainText('Tọa độ');expect(await page.locator('#journey-total').innerText()).not.toBe(old);
 await page.locator('#journey-fit').click();await waitPaint(page);
 await expect(page.locator('.journey-marker')).toHaveCount(3);
 await expect(page.locator('#journey-panel')).toContainText('không phải đường đi bộ/lái xe');
 await expect(page.locator('#journey-panel')).toContainText('Chỉ lưu trên thiết bị');
 const link=page.url();expect(link).not.toContain('journey');expect(link).not.toContain('21.0355');
 await page.reload();await waitPaint(page);await page.locator('[data-tab=journey]').click();
 await expect(page.locator('#journey-count')).toHaveText('3 / 16');
 await expect(page.locator('#journey-stops li').nth(1)).toContainText('Tọa độ');
 await shot(page,'hanoi-journey.png');
 await page.locator('#export').click();await expect(page.locator('#journey-print')).toBeChecked();
 await page.locator('#poster-title').fill('Hành trình Hà Nội');
 await page.locator('#poster-subtitle').fill('Ba điểm nhìn về thành phố');
 await page.locator('#poster-format').selectOption('square');
 const withPath=await page.locator('#poster-preview').evaluate(c=>c.toDataURL());
 await page.locator('#journey-print').uncheck();expect(await page.locator('#poster-preview').evaluate(c=>c.toDataURL())).not.toBe(withPath);
 await page.locator('#journey-print').check();expect(await page.locator('#poster-preview').evaluate(c=>c.toDataURL())).toBe(withPath);
 const download=page.waitForEvent('download',{timeout:120000});await page.locator('#download').click();
 const file=await download;const png=fs.readFileSync(await file.path());
 expect(png.readUInt32BE(16)).toBe(png.readUInt32BE(20));
 if(process.env.ARTMAP_OUTPUT_DIR)await file.saveAs(path.join(process.env.ARTMAP_OUTPUT_DIR,'Hanoi-Journey.png'));
 await page.locator('#close-export').click();
 await page.locator('[data-delete="1"]').click();await expect(page.locator('#journey-count')).toHaveText('2 / 16');
 page.once('dialog',d=>d.dismiss());await page.locator('#journey-clear').click();await expect(page.locator('#journey-count')).toHaveText('2 / 16');
 page.once('dialog',d=>d.accept());await page.locator('#journey-clear').click();await expect(page.locator('#journey-count')).toHaveText('0 / 16');
 expect(errors).toEqual([]);
});

test('optional car route only on explicit request and clears when stops change',async({page})=>{
 const liveRoad=process.env.ARTMAP_ROAD_LIVE==='1',sent=[];
 if(!liveRoad){
  await page.route('**/api/capabilities',r=>r.fulfill({json:{route:true,routeMode:'car'}}));
  await page.route('**/api/route',r=>{
   const body=r.request().postDataJSON();sent.push(body);
   return r.fulfill({json:{code:'Ok',mode:'car',distanceMeters:1500,durationSeconds:480,geometry:[[21.0285,105.8542],[21.0320,105.8542],[21.0355,105.85]],waypoints:body.stops.map(p=>({...p,snapMeters:1}))}});
  });
 }
 const requests=[];page.on('request',r=>{if(r.url().endsWith('/api/route'))requests.push(r.postDataJSON());});
 const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/route'),{timeout:120000});
 await setup(page,{width:1080,height:720});await waitPaint(page);
 await page.locator('#add-stop').click();
 await page.locator('#search').fill('21.0355,105.8500');await page.locator('#search-form button').click();await page.locator('#add-stop').click();
 await expect(page.locator('#road-calculate')).toBeEnabled({timeout:10000});
 expect(requests).toHaveLength(0);
 await page.locator('#road-calculate').click();
 await expect(page.locator('#journey-distance-label')).toContainText('OSRM',{timeout:20000});
 await expect(page.locator('#road-time')).toContainText('ước tính');
 await expect(page.locator('#journey-scope')).toContainText('Không có giao thông trực tiếp');
 expect(requests).toHaveLength(1);expect(requests[0]).toEqual({stops:[{lat:21.0285,lng:105.8542},{lat:21.0355,lng:105.85}]});
 if(!liveRoad)expect(sent).toEqual(requests);
 const data=await (await responsePromise).json();
 expect(data.distanceMeters).toBeGreaterThan(0);expect(data.geometry.length).toBeGreaterThan(2);
 await page.locator('#journey-fit').click();await waitPaint(page);
 await shot(page,'hanoi-road-route.png');
 await page.locator('#export').click();await expect(page.locator('#journey-print-row')).toContainText('OSRM');
 await page.locator('#poster-title').fill('Hà Nội · tuyến ô tô');await page.locator('#poster-subtitle').fill('Bản đồ hành trình từ OpenStreetMap');
 const result=page.waitForEvent('download',{timeout:120000});await page.locator('#download').click();const file=await result;
 if(process.env.ARTMAP_OUTPUT_DIR)await file.saveAs(path.join(process.env.ARTMAP_OUTPUT_DIR,'Hanoi-Road-Journey.png'));
 await page.locator('#close-export').click();
 await page.locator('[data-delete="1"]').click();await expect(page.locator('#road-time')).toBeHidden();
 await expect(page.locator('#journey-distance-label')).toContainText('đường chim bay');
 await expect(page.locator('#road-calculate')).toBeDisabled();
});

test('NoRoute does not masquerade as a road route',async({page})=>{
 await page.route('**/api/capabilities',r=>r.fulfill({json:{route:true,routeMode:'car'}}));
 await page.route('**/api/route',r=>r.fulfill({status:422,json:{code:'NoRoute'}}));
 await setup(page,{width:500,height:600});await waitPaint(page);
 await page.locator('#add-stop').click();
 await page.locator('#search').fill('21.0355,105.8500');await page.locator('#search-form button').click();
 await page.locator('#add-stop').click();await expect(page.locator('#road-calculate')).toBeEnabled();
 const distance=await page.locator('#journey-total').innerText();
 await page.locator('#road-calculate').click();
 await expect(page.locator('#road-status')).toContainText('Không tìm được tuyến');
 await expect(page.locator('#journey-distance-label')).toContainText('đường chim bay');
 await expect(page.locator('#journey-total')).toHaveText(distance);await expect(page.locator('#road-time')).toBeHidden();
});

test('offline Vietnam index searches beyond current view without external geocoder',async({page})=>{
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await setup(page,{width:1080,height:720});await waitPaint(page);
 expect(requests.some(x=>x.includes('vietnam-gazetteer.json.gz'))).toBe(false);
 await page.locator('#search').fill('con son kiep bac');
 const item=page.locator('[data-result="vn:5141145956"]');
 await expect(item).toBeVisible({timeout:20000});
 await expect(item).toContainText('Khu di tích Côn Sơn - Kiếp Bạc');
 await expect(page.locator('#search-results')).toContainText('2026-12-31');
 expect(requests.filter(x=>x.includes('vietnam-gazetteer.json.gz'))).toHaveLength(1);
 await item.click();await waitPaint(page);
 await expect(page.locator('#place-name')).toHaveText('Khu di tích Côn Sơn - Kiếp Bạc');
 await expect(page.locator('#place-coord')).toContainText('21.15100');
 await expect(page.locator('#place-source')).toContainText('2026-12-31');
 await shot(page,'con-son-index-map.png');
 await page.locator('#search').fill('dien bien phu');
 await expect(page.locator('[data-result="vn:428504674"]')).toBeVisible();
 expect(requests.filter(x=>x.includes('vietnam-gazetteer.json.gz'))).toHaveLength(1);
});
test('missing national index retains ordinary curated and coordinate search',async({page})=>{
 let attempts=0;await page.route('**/data/vietnam-gazetteer.json.gz',r=>{attempts++;return r.fulfill({status:503,body:'unavailable'});});
 await setup(page,{width:500,height:600});await waitPaint(page);
 await page.locator('#search').fill('Hoi An');await expect(page.locator('[data-result=hoian]')).toBeVisible();await expect(page.locator('#gazetteer-retry')).toBeVisible();
 expect(attempts).toBe(1);await page.locator('#gazetteer-retry').click();await expect(page.locator('#gazetteer-retry')).toBeVisible();expect(attempts).toBe(2);
 await page.locator('#search').fill('21.0285,105.8542');await page.locator('#search-form button').click();
 await expect(page.locator('#place-name')).toHaveText('Tọa độ đã chọn');expect(attempts).toBe(2);
});

test('motorcycle directions from verified address alias to mapped university gate on mobile',async({page})=>{
 const liveMotor=process.env.ARTMAP_MOTOR_LIVE==='1';
 if(!liveMotor){
  await page.route('**/api/capabilities',r=>r.fulfill({json:{route:true,routeMode:'motorcycle',routeModes:['motorcycle'],coverage:'Hanoi central region'}}));
  await page.route('**/api/route',r=>r.fulfill({json:{code:'Ok',mode:'motorcycle',distanceMeters:6079.9,durationSeconds:557.2,geometry:[[21.024789,105.851647],[21.026551,105.845023],[21.028853,105.803054]],waypoints:[{lat:21.024638,lng:105.851597,snapMeters:17.5},{lat:21.028853,lng:105.803054,snapMeters:0}],steps:[{type:'depart',name:'Phố Hai Bà Trưng',modifier:'right',distanceMeters:716,durationSeconds:60,lat:21.024638,lng:105.851597},{type:'turn',modifier:'right',name:'Phố Thợ Nhuộm',distanceMeters:188,durationSeconds:20,lat:21.026551,lng:105.845023},{type:'arrive',name:'',modifier:'',distanceMeters:0,durationSeconds:0,lat:21.028853,lng:105.803054}]}}));
 }
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await setup(page,{width:430,height:816});await waitPaint(page);
 await page.locator('#search').fill('Đại học giao thông vận tải');
 const campus=page.locator('[data-result="addr:node:7715460674:alias"]');
 await expect(campus).toBeVisible({timeout:20000});await campus.click();
 await expect(page.locator('#place-name')).toContainText('Đại học Giao thông Vận tải');
 await page.locator('#directions').click();
 await expect(page.locator('#planner-to')).toHaveValue(/Đại học Giao thông Vận tải/);
 await page.locator('#planner-from').fill('40 Hai Bà Trưng');
 const start=page.locator('#planner-from-results button').filter({hasText:'40 Hai Bà Trưng · Tòa nhà Naforimex'});
 await expect(start).toBeVisible({timeout:20000});await start.click();
 await expect(page.locator('#planner-from')).toHaveValue(/40 Hai Bà Trưng/);
 await expect(page.locator('[data-mode=motorcycle]')).toBeEnabled();
 await page.locator('[data-mode=motorcycle]').click();
 const req=page.waitForRequest(r=>r.url().endsWith('/api/route'));
 const res=page.waitForResponse(r=>r.url().endsWith('/api/route'));
 await page.locator('#planner-calculate').click();
 const body=(await req).postDataJSON();expect(body.mode).toBe('motorcycle');
 expect(body.stops).toEqual([{lat:21.024789,lng:105.851647},{lat:21.028853,lng:105.803054}]);
 const route=await (await res).json();expect(route.code).toBe('Ok');expect(route.mode).toBe('motorcycle');expect(route.steps.length).toBeGreaterThan(2);
 if(liveMotor){expect(route.geometry.length).toBeGreaterThan(200);expect(route.steps.length).toBe(11);expect(route.distanceMeters).toBeCloseTo(6079.9,1);}
 await expect(page.locator('#journey-distance-label')).toContainText('xe máy');
 await expect(page.locator('#route-step-list')).toContainText('Phố Thợ Nhuộm');await waitPaint(page);
 await shot(page,'motorcycle-route-overview.png');
 await page.locator('#mobile-preview').click();
 await expect(page.locator('#nav-banner')).toBeVisible();
 await expect(page.locator('#nav-text')).toContainText('Phố Hai Bà Trưng');
 await page.locator('#mobile-next').click();await expect(page.locator('#nav-text')).toContainText('Rẽ phải vào Phố Thợ Nhuộm');
 await expect(page.locator('#nav-banner')).toContainText('KHÔNG GPS TRỰC TIẾP');
 await waitPaint(page);await shot(page,'motorcycle-next-turn.png');
 // Navigation is a dedicated phone workspace, not a scrolled artist's panel.
 await expect(page.locator('body')).toHaveClass(/route-focus/);
 await expect(page.locator('.studio')).toBeHidden();
 await expect(page.locator('#mobile-route-nav')).toBeVisible();
 expect((await page.locator('#map').boundingBox()).height).toBeGreaterThan(480);
 expect((await page.locator('#nav-symbol').boundingBox()).width).toBeGreaterThan(45);
 await expect(page.locator('#source-link')).toBeVisible();
 await page.locator('#mobile-nav-list').click();
 await expect(page.locator('#mobile-step-sheet')).toBeVisible();
 await expect(page.locator('#mobile-step-list')).toContainText('Phố Thợ Nhuộm');
 await page.locator('[data-mobile-step="1"]').click();
 await expect(page.locator('#nav-text')).toContainText('Rẽ phải vào Phố Thợ Nhuộm');
 await page.locator('#mobile-overview').click();
 await expect(page.locator('#mobile-route-overview')).toBeVisible();
 await expect(page.locator('#nav-banner')).toBeHidden();
 await expect(page.locator('#mobile-time')).toHaveText('10 phút');
 // Chromium geolocation override: this is NOT a physical GNSS or road test.
 await page.context().grantPermissions(['geolocation']);
 await page.context().setGeolocation({latitude:route.geometry[0][0],longitude:route.geometry[0][1],accuracy:5});
 page.once('dialog',d=>d.accept());
 await page.locator('#mobile-gps').click();
 await expect(page.locator('#nav-mode')).toContainText('GPS THỬ NGHIỆM');
 await expect(page.locator('#nav-text')).toContainText('Phố Thợ Nhuộm',{timeout:15000});
 await page.context().setGeolocation({latitude:22,longitude:106,accuracy:5});
 await expect(page.locator('#nav-text')).toContainText('Ngoài tuyến',{timeout:15000});
 await expect(page.locator('#nav-distance')).toHaveText('');
 await page.locator('#mobile-overview').click();
 await expect(page.locator('#nav-banner')).toBeHidden();
 await expect(page.locator('#mobile-route-overview')).toBeVisible();
 await page.locator('#mobile-edit').click();
 await expect(page.locator('.studio')).toBeVisible();
 await expect(page.locator('#planner-editing')).toBeVisible();
 // Regression: after completing a route, switching styles and exporting,
 // a second map selection must expose directions and discard stale route/GPS on explicit request.
 await page.locator('[data-tab="style"]').click();await page.locator('[data-style="lacquer"]').click();await waitPaint(page);
 await page.locator('#export').click();
 const secondPoster=page.waitForEvent('download',{timeout:90000});await page.locator('#download').click();await secondPoster;
 await page.locator('#close-export').click();
 await page.locator('#search').fill('21.033,105.852');
 await page.locator('[data-result="coordinates"]').click();await expect(page.locator('#directions')).toBeVisible();
 await page.locator('#directions').click();
 await expect(page.locator('#planner-from')).toHaveValue('');
 await expect(page.locator('#planner-to')).toHaveValue('Tọa độ đã chọn');
 await expect(page.locator('#route-instructions')).toBeHidden();
 await expect(page.locator('#journey-distance-label')).not.toContainText('xe máy');
 expect(errors).toEqual([]);
});

test('installed offline map archives paint real Hanoi and Hội An without external browser requests',async({page})=>{
 test.skip(!process.env.ARTMAP_OFFLINE_ARCHIVES,'requires genuine local map archives');
 const external=[];
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['http:','https:'].includes(u.protocol)&&!['localhost','127.0.0.1'].includes(u.hostname)){external.push(u.hostname);return r.abort();}
  return r.continue();
 });
 await setup(page,{width:1000,height:720});
 await waitPaint(page);
 const cap=await page.request.get('/api/capabilities').then(r=>r.json());
 expect(cap.tileSource.mode).toBe('offline');
 await expect(page.locator('#source-link')).toContainText('Protomaps Basemap');
 await page.locator('#search').fill('Hội An');
 await page.locator('[data-result="hoian"]').click();
 await waitPaint(page);
 expect(await pixel(page)).not.toBe('');
 await expect(page.locator('#place-name')).toHaveText('Hội An');
 expect(external).toEqual([]);
 await shot(page,'offline-hoian-watercolor.png');
});
