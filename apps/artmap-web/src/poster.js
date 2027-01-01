import {wrapTile,validTile} from './geo.js';
import {putPixels} from './painter.js';
import {CREDIT} from './tile-source.js';
import {printLayout,PAPER_THEMES} from './print-layout.js';

/** Exact painted mosaic from current geographic viewport; no DOM screenshot. */
export function viewportTiles(bounds,zoom){
  const left=Math.floor(bounds.min.x/256),right=Math.ceil(bounds.max.x/256)-1;
  const top=Math.floor(bounds.min.y/256),bottom=Math.ceil(bounds.max.y/256)-1;
  const tiles=[];
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)
    if(validTile(zoom,x,y))tiles.push({x,y,z:zoom,sourceX:wrapTile(x,zoom)});
  return tiles;
}
function creditLines(width){
 const ctx=document.createElement('canvas').getContext('2d');ctx.font='10px system-ui';
 const lines=[];let line='';
 for(const word of CREDIT.split(/\s+/)){
  const next=line?line+' '+word:word;
  if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}
  else line=next;
 }
 if(line)lines.push(line);
 return lines;
}
export function layoutFor(map,options){return printLayout(map.getPixelBounds(),{...options,creditLines});}
function startArt(canvas,layout,theme,ratio){
 canvas.width=Math.round(layout.fullW*ratio);canvas.height=Math.round(layout.fullH*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/layout.fullW,canvas.height/layout.fullH);
 const {frame,heading,width,height,fullW,fullH}=layout;
 ctx.fillStyle=theme.paper;ctx.fillRect(0,0,fullW,fullH);
 ctx.save();ctx.beginPath();ctx.rect(frame,heading,width,height);ctx.clip();
 ctx.fillStyle=theme.blank;ctx.fillRect(frame,heading,width,height);
 return ctx;
}
function finishArt(ctx,layout,theme,{labels=[],title,subtitle='',center,zoom,style,journey}){
 const {frame,heading,width,height,offsetX,offsetY}=layout;
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 11px system-ui';ctx.lineJoin='round';ctx.lineWidth=3.5;
 for(const label of labels){
  if(!Number.isFinite(label.x)||!Number.isFinite(label.y)||typeof label.name!=='string')continue;
  const x=label.x-offsetX,y=label.y-offsetY;
  const text=label.name.slice(0,40),half=Math.min(208,ctx.measureText(text).width)/2+3;
  if(x-half<0||x+half>width||y<9||y>height-9)continue;
  ctx.strokeStyle='#fffdf6';ctx.strokeText(text,frame+x,heading+y,208);
  ctx.fillStyle='#213d34';ctx.fillText(text,frame+x,heading+y,208);
 }
 if(journey){
  // Dashed connections deliberately distinct from roads. Canvas clip applies
  // to the whole path; only complete numbered stop badges are drawn.
  ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(journey.kind==='road'?[]:[7,8]);
  for(const leg of journey.legs??[]){
   if(leg.length<2)continue;
   ctx.beginPath();leg.forEach((p,i)=>{const x=frame+p.x-offsetX,y=heading+p.y-offsetY;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
   ctx.strokeStyle='#fffdf6';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=journey.kind==='road'?'#086b75':'#a84828';ctx.lineWidth=3;ctx.stroke();
  }
  ctx.setLineDash([]);ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const stop of journey.stops??[]){
   const x=stop.x-offsetX,y=stop.y-offsetY;
   if(x<14||x>width-14||y<14||y>height-14)continue;
   ctx.beginPath();ctx.arc(frame+x,heading+y,12,0,2*Math.PI);ctx.fillStyle='#a84828';ctx.fill();ctx.strokeStyle='#fffdf6';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fffdf6';ctx.fillText(String(stop.number),frame+x,heading+y);
  }
 }
 ctx.restore();ctx.textAlign='start';ctx.textBaseline='alphabetic';
 ctx.strokeStyle=theme.border;ctx.lineWidth=1;ctx.strokeRect(frame,heading,width,height);
 ctx.fillStyle=theme.ink;ctx.font='600 12px system-ui';ctx.letterSpacing='2px';ctx.fillText('ARTMAPVN / ATELIER',frame,29,width);
 ctx.letterSpacing='0px';ctx.font='bold 34px Georgia, serif';
 let label=String(title||'ArtmapVN').slice(0,100);
 while(ctx.measureText(label).width>width&&label.length>3)label=label.slice(0,-2)+'…';
 ctx.fillText(label,frame,69,width);
 if(subtitle.trim()){ctx.fillStyle=theme.muted;ctx.font='italic 14px Georgia, serif';ctx.fillText(subtitle.trim().slice(0,90),frame,91,width);}
 ctx.fillStyle=theme.muted;ctx.font='12px system-ui';
 ctx.fillText(center.lat.toFixed(4)+'°, '+center.lng.toFixed(4)+'°  /  Z'+zoom+'  /  '+style.toUpperCase(),frame,heading+height+22,width);
 if(journey?.legend){ctx.font='600 10px system-ui';ctx.fillText(journey.legend,frame,heading+height+39,width);}
 ctx.font='10px system-ui';layout.creditLines.forEach((line,i)=>ctx.fillText(line,frame,heading+height+41+i*13+(journey?.legend?17:0),width));
}
/** Lightweight live layout preview from ready canvas tiles only, not the export source.
 * It does not request extra tiles. Blank/error regions remain visibly blank. */
export function previewPoster({canvas,map,style,labels,title,subtitle='',format='viewport',paper='cream',journey=null}){
 const layout=layoutFor(map,{format,subtitle,journeyLegend:journey?.legend}),theme=PAPER_THEMES[paper]??PAPER_THEMES.cream;
 const ctx=startArt(canvas,layout,theme,Math.min(1,340/layout.fullW,200/layout.fullH));
 const root=map.getContainer(),rect=root.getBoundingClientRect();
 for(const tile of root.querySelectorAll('canvas[data-status="ready"].leaflet-tile-loaded')){
  const r=tile.getBoundingClientRect();
  if(r.width<=0||r.height<=0)continue;
  ctx.drawImage(tile,layout.frame+r.left-rect.left-layout.offsetX,layout.heading+r.top-rect.top-layout.offsetY,r.width,r.height);
 }
 finishArt(ctx,layout,theme,{labels,title,subtitle,style,center:map.getCenter(),zoom:map.getZoom(),journey});
 return layout;
}
export async function makePoster({map,painter,style,params,labels=[],title,subtitle='',format='viewport',paper='cream',language='vi',ratio=1,onProgress,signal,journey=null}){
 const zoom=map.getZoom(),center=map.getCenter(),layout=layoutFor(map,{format,subtitle,journeyLegend:journey?.legend}),theme=PAPER_THEMES[paper]??PAPER_THEMES.cream;
 const {bounds,frame,heading,fullW,fullH}=layout;
 const tiles=viewportTiles(bounds,zoom);
 if(!tiles.length||tiles.length>40)throw new Error(language==='vi'?'Khung bản đồ quá lớn. Thu nhỏ cửa sổ hoặc thử lại.':'The viewport is too large. Resize the window and try again.');
 if(![1,2].includes(ratio)||fullW*fullH*ratio*ratio>18000000)throw new Error('Poster exceeds 18 megapixels or invalid density');
 const canvas=document.createElement('canvas'),ctx=startArt(canvas,layout,theme,ratio);
 let progress=0,failed=0;
 // Two jobs at a time, not an unbounded tile scrape.
 for(let i=0;i<tiles.length;i+=2){
  await Promise.all(tiles.slice(i,i+2).map(async tile=>{
   if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
   const result=await painter.request({style,params,language,z:zoom,x:tile.sourceX,y:tile.y,pixelRatio:ratio},signal,10);
   if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
   if(result.empty)failed++;
   const c=document.createElement('canvas');putPixels(c,result);
   ctx.drawImage(c,frame+tile.x*256-bounds.min.x,heading+tile.y*256-bounds.min.y,256,256);
   onProgress?.(++progress,tiles.length);
  }));
 }
 if(failed===tiles.length)throw new Error(language==='vi'?'Không có dữ liệu địa lý trong khung này.':'No geographical data for this viewport.');
 finishArt(ctx,layout,theme,{labels,title,subtitle,center,zoom,style,journey});
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Export failed')),'image/png'));
 return {blob,width:canvas.width,height:canvas.height,empty:failed,tiles:tiles.length};
}
