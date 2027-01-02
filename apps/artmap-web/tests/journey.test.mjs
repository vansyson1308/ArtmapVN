import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readJourney,addStop,moveStop,journeyKm,greatCircle,journeyLegs,fitJourney,MAX_STOPS} from '../src/journey.js';
const point=(lat,lng)=>({lat,lng,vi:'Điểm',en:'Stop'});
test('journey validates and bounds local stops; returning to earlier locations is valid',()=>{
 assert.deepEqual(readJourney([{lat:Infinity,lng:4},{lat:21,lng:181},point(21,105)]),[point(21,105)]);
 let stops=addStop([],point(21,105));assert.equal(addStop(stops,point(21,105)),stops);
 stops=addStop(stops,point(21.1,105));stops=addStop(stops,point(21,105));
 assert.equal(stops.length,3);assert.deepEqual(moveStop(stops,2,-1),[stops[0],stops[2],stops[1]]);
 assert.equal(moveStop(stops,0,-1),stops);
 const max=readJourney(Array(MAX_STOPS+2).fill(point(21,105)));assert.equal(max.length,MAX_STOPS);assert.equal(addStop(max,point(21,106)),max);
});
test('geodesic distance and sampled dateline crossing are short rather than world-spanning',()=>{
 const a=point(0,179),b=point(0,-179);
 assert.ok(Math.abs(journeyKm([a,b])-222.39)<.1);
 const arc=greatCircle(a,b);assert.deepEqual(arc[0],[0,179]);assert.deepEqual(arc.at(-1),[0,181]);
 const pts=fitJourney([a,b],179);assert.equal(pts.at(-1)[1],181);
 const leg=journeyLegs([a,b],-179)[0];assert.equal(leg[0][1],-181);assert.equal(leg.at(-1)[1],-179);
});
test('great circles handle antipodes, repeated points and high latitude without NaN',()=>{
 for(const [a,b] of [[point(0,0),point(0,180)],[point(85,0),point(85,180)],[point(21,105),point(21,105)]]){
  const arc=greatCircle(a,b);assert.ok(arc.length>=2&&arc.length<=129);assert.ok(arc.every(p=>p.every(Number.isFinite)&&Math.abs(p[0])<=85.0511));
  assert.ok(arc.slice(1).every((p,i)=>Math.abs(p[1]-arc[i][1])<=180.00001));
 }
});
