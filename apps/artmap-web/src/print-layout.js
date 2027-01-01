/** Print presets specify the *finished* poster aspect, not the map alone.
 * Center-crop the current view; never fetch areas outside that footprint. */
export const PRINT_FORMATS={viewport:null,square:[1,1],portrait:[4,5],landscape:[3,2]};
export const PAPER_THEMES={
 cream:{paper:'#f8f4e9',ink:'#253b35',muted:'#59645a',border:'#b4a78e',blank:'#eae7da'},
 charcoal:{paper:'#202624',ink:'#f3e8ce',muted:'#d5cbb5',border:'#b69b68',blank:'#343b38'},
 ivory:{paper:'#ffffff',ink:'#292d2d',muted:'#555d5d',border:'#bbbfc0',blank:'#ededed'}
};
export function printLayout(bounds,{format='viewport',subtitle='',journeyLegend='',creditLines=()=>[]}={}){
 const vw=Math.round(bounds.max.x-bounds.min.x),vh=Math.round(bounds.max.y-bounds.min.y);
 if(vw<80||vh<80)throw new Error('Map viewport too small');
 const frame=40,heading=subtitle.trim()?109:90;
 const footerFor=lines=>60+Math.max(0,lines.length-1)*13+(journeyLegend?17:0);
 let width=vw,height=vh,lines=creditLines(width),footer=footerFor(lines);
 const target=PRINT_FORMATS[format];
 if(target){
  let found=false;
  for(let k=Math.floor((vw+2*frame)/target[0]);k>0;k--){
   const w=k*target[0]-2*frame;
   if(w<80)break;
   const l=creditLines(w),f=footerFor(l),h=k*target[1]-heading-f;
   if(h>=80&&h<=vh){width=w;height=h;lines=l;footer=f;found=true;break;}
  }
  if(!found)throw new Error('Map view too small for this print format');
 }
 const offsetX=Math.floor((vw-width)/2),offsetY=Math.floor((vh-height)/2);
 const min={x:bounds.min.x+offsetX,y:bounds.min.y+offsetY};
 return {width,height,frame,heading,footer,offsetX,offsetY,creditLines:lines,
  fullW:width+frame*2,fullH:height+heading+footer,bounds:{min,max:{x:min.x+width,y:min.y+height}}};
}
