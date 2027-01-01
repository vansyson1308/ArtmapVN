import L from 'leaflet';
import {putPixels} from './painter.js';
import {wrapTile} from './geo.js';

export class ArtLayer extends L.GridLayer {
  constructor(painter,onState,options={}) {
    super({tileSize:256,noWrap:false,maxNativeZoom:15,maxZoom:15,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false,...options});
    this.painter=painter;this.onState=onState;
    this.style='watercolor';this.params={};this.generation=0;
    this.pending=new Set();this.stats={requested:0,ready:0,failed:0,empty:0,ms:0};
    this.on('tileunload',({tile})=>{
      tile.cancel?.abort();
      if(this.pending.delete(tile))this.emitState();
    });
  }
  setArt(style,params){
    this.style=style;this.params={...params};this.generation++;
    this.pending.forEach(tile=>tile.cancel?.abort());this.pending.clear();
    this.stats={requested:0,ready:0,failed:0,empty:0,ms:0};
    this.emitState();this.redraw();
  }
  emitState(){this.onState?.({...this.stats,pending:this.pending.size});}
  createTile(coords,done){
    const tile=document.createElement('canvas');
    tile.width=tile.height=256;tile.cancel=new AbortController();
    tile.dataset.status='painting';tile.setAttribute('aria-hidden','true');
    const ctx=tile.getContext('2d');ctx.fillStyle='#e9e6da';ctx.fillRect(0,0,256,256);
    const version=this.generation;
    const job={style:this.style,params:this.params,z:coords.z,x:wrapTile(coords.x,coords.z),y:coords.y,pixelRatio:1};
    this.pending.add(tile);this.stats.requested++;this.emitState();
    this.painter.request(job,tile.cancel.signal).then(result=>{
      if(version!==this.generation||tile.cancel.signal.aborted)return;
      putPixels(tile,result);tile.dataset.status='ready';
      this.stats.ready++;this.stats.ms+=result.renderMs;
      if(result.empty)this.stats.empty++;
      done(null,tile);
    }).catch(error=>{
      if(version!==this.generation||tile.cancel.signal.aborted)return;
      tile.dataset.status='error';this.stats.failed++;
      ctx.fillStyle='#e7dfca';ctx.fillRect(0,0,256,256);
      ctx.strokeStyle='#c5b89c';ctx.lineWidth=1;
      for(let i=-256;i<512;i+=24){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+256,256);ctx.stroke();}
      done(error,tile);
    }).finally(()=>{
      if(this.pending.delete(tile)&&version===this.generation)this.emitState();
    });
    return tile;
  }
}
