import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateRouteStops,routeURL,parseRoute,makeRouter} from '../routing.mjs';
import {createServer} from '../server.mjs';
const stops=[{lat:21.0285,lng:105.8542},{lat:21.0355,lng:105.85}];
const raw={code:'Ok',routes:[{distance:1200,duration:480,geometry:{type:'LineString',coordinates:[[105.8542,21.0285],[105.85,21.0355]]}}],waypoints:[{distance:1,location:[105.8542,21.0285]},{distance:2,location:[105.85,21.0355]}]};
test('router only accepts bounded stop arrays and fixed authorized endpoint',()=>{
 assert.deepEqual(validateRouteStops(stops),stops);
 for(const input of [[stops[0]],Array(17).fill(stops[0]),[{lat:90,lng:0},stops[0]],[{lat:'21',lng:105},stops[0]]])assert.equal(validateRouteStops(input),null);
 assert.throws(()=>routeURL('http://example.org',stops));assert.throws(()=>routeURL('https://user:pw@example.org',stops));
 const u=routeURL('http://127.0.0.1:5000',stops);assert.equal(u.pathname,'/route/v1/driving/105.8542,21.0285;105.85,21.0355');assert.equal(u.searchParams.get('radiuses'),'100;100');
});
test('router rejects malformed geometry, route modes and distant snapping',()=>{
 assert.equal(parseRoute(raw,2).status,200);assert.deepEqual(parseRoute(raw,2).data.geometry,[[21.0285,105.8542],[21.0355,105.85]]);
 assert.equal(parseRoute({code:'NoSegment'},2).status,422);
 assert.equal(parseRoute({...raw,waypoints:[{...raw.waypoints[0],distance:500},raw.waypoints[1]]},2).status,502);
 assert.equal(parseRoute({...raw,routes:[{...raw.routes[0],geometry:{type:'LineString',coordinates:[[0,90],[1,2]]}}]},2).status,502);
});
test('optional gateway disabled by default; configured requests validated and rate bounded',async()=>{
 assert.equal((await makeRouter({base:''}).route(stops)).data.code,'Disabled');
 let calls=0;const router=makeRouter({base:'https://example.test/osrm',fetcher:async url=>{calls++;assert.equal(url.hostname,'example.test');return new Response(JSON.stringify(raw));}});
 assert.equal((await router.route([{lat:Infinity,lng:0}])).status,400);assert.equal(calls,0);
 assert.equal((await router.route(stops)).status,200);assert.equal((await router.route(stops)).status,429);assert.equal(calls,1);
});
test('HTTP route POST forbids cross-origin or non-JSON input and strips point names',async()=>{
 let got;
 const server=createServer({router:{enabled:true,route:async input=>{got=input;return {status:200,data:{code:'Ok'}};}}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root='http://127.0.0.1:'+server.address().port;
 try{
  assert.equal((await (await fetch(root+'/api/capabilities')).json()).route,true);
  assert.equal((await fetch(root+'/api/route')).status,405);
  assert.equal((await fetch(root+'/api/route',{method:'POST',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'})).status,403);
  assert.equal((await fetch(root+'/api/route',{method:'POST',body:'x'})).status,415);
  assert.equal((await fetch(root+'/api/route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stops})})).status,200);
  assert.deepEqual(got,stops);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('motorcycle uses only dedicated configured endpoint and requires actual maneuver steps',async()=>{
 const steps=[{name:'Phố Hai Bà Trưng',distance:716,duration:60,maneuver:{type:'depart',modifier:'right',location:[105.8542,21.0285]}},{name:'',distance:0,duration:0,maneuver:{type:'arrive',location:[105.85,21.0355]}}];
 const response={...raw,routes:[{...raw.routes[0],legs:[{steps}]}]};
 assert.equal(parseRoute(raw,2,'motorcycle').status,502);
 const motor=parseRoute(response,2,'motorcycle');
 assert.equal(motor.status,200);assert.equal(motor.data.mode,'motorcycle');assert.equal(motor.data.steps.length,2);
 assert.equal(motor.data.steps[0].name,'Phố Hai Bà Trưng');
 let called='';
 const router=makeRouter({base:'https://car.example',motorcycleBase:'https://motor.example',fetcher:async u=>{called=u.hostname;assert.equal(u.searchParams.get('steps'),'true');return new Response(JSON.stringify(response));}});
 assert.deepEqual(router.modes,['car','motorcycle']);assert.equal((await router.route(stops,'motorcycle')).data.mode,'motorcycle');assert.equal(called,'motor.example');
 assert.equal((await makeRouter({base:'https://car.example'}).route(stops,'motorcycle')).data.code,'Disabled');
});
