/** Local, conservative route-progress estimator. Never computes a new route.
 * Geometry and maneuver locations are [lat,lng] from validated OSRM.
 * GPS fixes stay in memory; uncertainty is represented instead of guessed.
 */
const R=6371008.8, rad=Math.PI/180;
const delta=(a,b)=>((a-b+540)%360)-180;
function xy(a,b){return [delta(a[1],b[1])*rad*R*Math.cos((a[0]+b[0])/2*rad),(a[0]-b[0])*rad*R];}
const norm=p=>Math.hypot(...p);
function project(point,a,b){
 const v=xy(b,a),w=xy(point,a),l2=v[0]**2+v[1]**2;
 const f=l2?Math.max(0,Math.min(1,(w[0]*v[0]+w[1]*v[1])/l2)):0;
 return {f,error:norm([w[0]-f*v[0],w[1]-f*v[1]])};
}
function candidates(shape,point){
 return shape.legs.map(s=>{const p=project(point,s.a,s.b);return {at:s.start+p.f*s.length,error:p.error};});
}
export function prepareProgress(road){
 if(!Array.isArray(road?.geometry)||road.geometry.length<2||!Array.isArray(road?.steps)||!road.steps.length)return null;
 // The current beta projects every maneuver against the full line: O(vertices × steps).
 // Refuse oversized shapes before any scan so a nationwide preview cannot freeze the UI.
 // The route geometry and manual instructions remain available unchanged.
 if(road.geometry.length>20000||road.steps.length>300||road.geometry.length*road.steps.length>2000000)return null;
 let length=0;const legs=[];
 for(let i=1;i<road.geometry.length;i++){
  const a=road.geometry[i-1],b=road.geometry[i],n=norm(xy(b,a));
  if(n<.01)continue;
  legs.push({a,b,start:length,length:n});length+=n;
 }
 if(!legs.length||!Number.isFinite(length))return null;
 const shape={legs,length,maneuvers:[]};let last=0;
 // Select ordered projected step locations; prefer expected cumulative distance.
 // Ambiguous geometry should disable GPS mode, rather than advance on a guess.
 let expected=0;
 for(const s of road.steps){
  const choices=candidates(shape,[s.lat,s.lng]).filter(p=>p.at>=last-3&&p.error<=25);
  choices.sort((a,b)=>a.error-b.error||Math.abs(a.at-expected)-Math.abs(b.at-expected));
  const best=choices[0];
  if(!best||choices.some(p=>p.error<=best.error+3&&Math.abs(p.at-best.at)>100&&Math.abs(p.at-expected)<Math.abs(best.at-expected)+25))return null;
  last=Math.max(last,best.at);shape.maneuvers.push(last);expected+=s.distanceMeters||0;
 }
 if(shape.maneuvers[0]>60||length-shape.maneuvers.at(-1)>50)return null;
 return shape;
}
export function updateProgress(shape,previous,fix,now=Date.now()){
 const p=fix?.coords,stamp=fix?.timestamp;
 if(!shape||!p||![p.latitude,p.longitude,p.accuracy,stamp,now].every(Number.isFinite)
  ||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180||p.accuracy<0||p.accuracy>35||now-stamp>15000||stamp>now+1000
  ||(previous&&stamp<=previous.stamp))return {status:'uncertain',progress:previous};
 const all=candidates(shape,[p.latitude,p.longitude]).sort((a,b)=>a.error-b.error);
 const limit=Math.max(22,Math.min(55,p.accuracy*1.4+12));
 if(all[0].error>limit)return {status:'offroute',progress:previous};
 // Do not jump from start to a distant crossing or across implausible gaps.
 const upper=previous?previous.at+45*Math.min(60,(stamp-previous.stamp)/1000)+55:140;
 const lower=previous?Math.max(0,previous.at-45):0;
 const viable=all.filter(q=>q.error<=limit&&q.at>=lower&&q.at<=upper);
 const best=viable[0];
 if(!best||best.error>all[0].error+Math.max(8,p.accuracy/2))return {status:'uncertain',progress:previous};
 if(all.some(q=>q.error<=best.error+Math.max(5,p.accuracy/3)&&Math.abs(q.at-best.at)>90))return {status:'uncertain',progress:previous};
 // Consecutive accepted fixes cannot claim progress backward.
 const at=Math.max(previous?.at||0,best.at);
 let next=shape.maneuvers.findIndex((v,i)=>i>0&&v>=at-10);
 if(next<0)next=shape.maneuvers.length-1;
 const remaining=Math.max(0,shape.maneuvers[next]-at);
 const arrival=next===shape.maneuvers.length-1&&shape.length-at<=Math.max(12,p.accuracy)&&norm(xy([p.latitude,p.longitude],shape.legs.at(-1).b))<=Math.max(12,p.accuracy);
 return {status:arrival?'arrived':'matched',progress:{at,stamp},next,remaining,accuracy:p.accuracy};
}
