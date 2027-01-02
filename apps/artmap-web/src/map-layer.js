import L from 'leaflet';
import {putPixels} from './painter.js';
import {wrapTile} from './geo.js';

export class ArtLayer extends L.GridLayer {
  constructor(painter,onState,options={}) {
    super({tileSize:256,noWrap:false,maxNativeZoom:15,maxZoom:15,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false,...options});
    this.painter=painter;this.onState=onState;
    this.style='watercolor';this.params={};this.language='vi';this.generation=0;
    this.featureTiles=new Map();
    this.pending=new Set();this.stats={requested:0,ready:0,failed:0,empty:0,ms:0};
    this.on('tileunload',({tile})=>{
      tile.cancel?.abort();
      if(this.featureTiles.delete(tile))this.fire('artfeatures');
      if(this.pending.delete(tile))this.emitState();
    });
  }
  setArt(style,params,language=this.language){
    this.style=style;this.params={...params};this.language=language;this.generation++;
    this.featureTiles.clear();this.fire('artfeatures');
    this.pending.forEach(tile=>tile.cancel?.abort());this.pending.clear();
    this.stats={requested:0,ready:0,failed:0,empty:0,ms:0};
    this.emitState();this.redraw();
  }
  featuresAt(z){return Array.from(this.featureTiles.values()).filter(t=>t.z===z);}
  emitState(){this.onState?.({...this.stats,pending:this.pending.size});}
  createTile(coords,done){
    const tile=document.createElement('canvas');
    tile.width=tile.height=256;tile.cancel=new AbortController();
    tile.dataset.status='painting';tile.setAttribute('aria-hidden','true');
    const ctx=tile.getContext('2d');ctx.fillStyle='#e9e6da';ctx.fillRect(0,0,256,256);
    const version=this.generation;
    const job={style:this.style,params:this.params,language:this.language,z:coords.z,x:wrapTile(coords.x,coords.z),y:coords.y,pixelRatio:1};
    this.pending.add(tile);this.stats.requested++;this.emitState();
    this.painter.request(job,tile.cancel.signal).then(result=>{
      if(version!==this.generation||tile.cancel.signal.aborted)return;
      putPixels(tile,result);tile.dataset.status='ready';tile.dataset.empty=String(!!result.empty);
      this.stats.ready++;this.stats.ms+=result.renderMs;
      if(result.empty)this.stats.empty++;
      this.featureTiles.set(tile,{z:coords.z,points:result.features??[],error:!!result.featureError});
      this.fire('artfeatures');
      done(null,tile);
    }).catch(error=>{
      if(version!==this.generation||tile.cancel.signal.aborted)return;
      tile.dataset.status='error';tile.dataset.error=String(error?.message??error).slice(0,160);this.stats.failed++;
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
