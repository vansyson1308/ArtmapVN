import {wrapTile,validTile} from './geo.js';
import {putPixels} from './painter.js';
import {CREDIT} from './tile-source.js';

/** Exact painted mosaic from current geographic viewport; no DOM screenshot. */
export function viewportTiles(bounds,zoom){
  const left=Math.floor(bounds.min.x/256),right=Math.ceil(bounds.max.x/256)-1;
  const top=Math.floor(bounds.min.y/256),bottom=Math.ceil(bounds.max.y/256)-1;
  const tiles=[];
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)
    if(validTile(zoom,x,y))tiles.push({x,y,z:zoom,sourceX:wrapTile(x,zoom)});
  return tiles;
}
export async function makePoster({map,painter,style,params,labels=[],title,language='vi',ratio=1,onProgress,signal}){
  const zoom=map.getZoom(),bounds=map.getPixelBounds(),width=Math.round(bounds.max.x-bounds.min.x),height=Math.round(bounds.max.y-bounds.min.y);
  const tiles=viewportTiles(bounds,zoom);
  if(!tiles.length||tiles.length>40)throw new Error(language==='vi'?'Khung bản đồ quá lớn. Thu nhỏ cửa sổ hoặc thử lại.':'The viewport is too large. Resize the window and try again.');
  const frame=40,heading=90;
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='10px system-ui';
  const creditLines=[];
  let line='';
  for(const word of CREDIT.split(/\s+/)){
    const next=line?line+' '+word:word;
    if(line&&measure.measureText(next).width>width){creditLines.push(line);line=word;}
    else line=next;
  }
  if(line)creditLines.push(line);
  const footer=60+Math.max(0,creditLines.length-1)*13,fullW=(width+frame*2)*ratio,fullH=(height+heading+footer)*ratio;
  if(fullW*fullH>18000000)throw new Error('Poster exceeds 18 megapixels');
  const canvas=document.createElement('canvas');canvas.width=fullW;canvas.height=fullH;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  ctx.fillStyle='#f8f4e9';ctx.fillRect(0,0,width+frame*2,height+heading+footer);
  ctx.save();ctx.beginPath();ctx.rect(frame,heading,width,height);ctx.clip();
  ctx.fillStyle='#eae7da';ctx.fillRect(frame,heading,width,height);
  let progress=0;let failed=0;
  // Two jobs at a time, not an unbounded tile scrape.
  for(let i=0;i<tiles.length;i+=2){
    const batch=tiles.slice(i,i+2);
    await Promise.all(batch.map(async tile=>{
      if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
      const result=await painter.request({style,params,language,z:zoom,x:tile.sourceX,y:tile.y,pixelRatio:ratio},signal,10);
      if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
      if(result.empty)failed++;
      const c=document.createElement('canvas');putPixels(c,result);
      ctx.drawImage(c,frame+tile.x*256-bounds.min.x,heading+tile.y*256-bounds.min.y,256,256);
      onProgress?.(++progress,tiles.length);
    }));
  }
  // Optional artistic labels exactly match the selected viewport snapshot.
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 11px system-ui';ctx.lineJoin='round';ctx.lineWidth=3.5;
  for(const label of labels){
    if(!Number.isFinite(label.x)||!Number.isFinite(label.y)||typeof label.name!=='string')continue;
    ctx.strokeStyle='#fffdf6';ctx.strokeText(label.name.slice(0,40),frame+label.x,heading+label.y,208);
    ctx.fillStyle='#213d34';ctx.fillText(label.name.slice(0,40),frame+label.x,heading+label.y,208);
  }
  ctx.restore();
  ctx.textAlign='start';ctx.textBaseline='alphabetic';
  if(failed===tiles.length)throw new Error(language==='vi'?'Không có dữ liệu địa lý trong khung này.':'No geographical data for this viewport.');
  ctx.strokeStyle='#b4a78e';ctx.lineWidth=1;ctx.strokeRect(frame,heading,width,height);
  ctx.fillStyle='#253b35';ctx.font='600 12px system-ui';ctx.letterSpacing='2px';ctx.fillText('ARTMAPVN / ATELIER',frame,29);
  ctx.letterSpacing='0px';ctx.font='bold 34px Georgia, serif';
  let label=String(title||'ArtmapVN').slice(0,100);
  while(ctx.measureText(label).width>width&&label.length>3)label=label.slice(0,-2)+'…';
  ctx.fillText(label,frame,69);
  const center=map.getCenter();
  ctx.fillStyle='#59645a';ctx.font='12px system-ui';
  ctx.fillText(center.lat.toFixed(4)+'°, '+center.lng.toFixed(4)+'°  /  Z'+zoom+'  /  '+style.toUpperCase(),frame,heading+height+22);
  ctx.font='10px system-ui';creditLines.forEach((line,i)=>ctx.fillText(line,frame,heading+height+41+i*13,width));
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Export failed')),'image/png'));
  return {blob,width:canvas.width,height:canvas.height,empty:failed,tiles:tiles.length};
}
