/** One CPU paint worker, bounded queue and LRU result cache. */
export class Painter {
  constructor({concurrency=3,limit=100}={}) {
    this.worker=new Worker(new URL('./paint.worker.js',import.meta.url),{type:'module'});
    this.queue=[];this.active=new Map();this.seq=0;this.cache=new Map();this.limit=limit;this.concurrency=concurrency;
    this.worker.onmessage=({data})=>{
      const item=this.active.get(data.id);
      if(!item)return;
      this.active.delete(data.id);
      if(data.error)item.reject(new Error(data.error));
      else {
        this.cache.set(item.key,data);
        while(this.cache.size>this.limit)this.cache.delete(this.cache.keys().next().value);
        item.resolve(data);
      }
      this.drain();
    };
    this.worker.onerror=(e)=>{
      this.active.forEach(item=>item.reject(new Error(e.message||'Paint worker stopped')));
      this.active.clear();
      this.queue.splice(0).forEach(item=>item.reject(new Error('Paint worker stopped')));
      this.failed=true;
    };
  }
  request(job,signal,priority=0) {
    if(this.failed)return Promise.reject(new Error('Paint worker unavailable. Reload the app.'));
    if(signal?.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'));
    const key=JSON.stringify([job.style,job.z,job.x,job.y,job.style==='atlas'?(job.language||'vi'):'both',job.pixelRatio||1,Object.entries(job.params||{}).sort()]);
    if(this.cache.has(key)){
      const d=this.cache.get(key);this.cache.delete(key);this.cache.set(key,d);return Promise.resolve(d);
    }
    return new Promise((resolve,reject)=>{
      const item={id:++this.seq,job,key,signal,priority,resolve,reject};
      this.queue.push(item);this.queue.sort((a,b)=>b.priority-a.priority);
      this.drain();
    });
  }
  drain(){
    while(this.active.size<this.concurrency&&this.queue.length){
      const item=this.queue.shift();
      if(item.signal?.aborted){item.reject(new DOMException('Cancelled','AbortError'));continue;}
      this.active.set(item.id,item);
      this.worker.postMessage({id:item.id,job:item.job});
    }
  }
  destroy(){this.worker.terminate();this.failed=true;this.active.forEach(i=>i.reject(new Error('Closed')));this.active.clear();this.queue.splice(0).forEach(i=>i.reject(new Error('Closed')));}
}
export function putPixels(canvas,result){
  canvas.width=result.side;canvas.height=result.side;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.rgba),result.side,result.side),0,0);
}
