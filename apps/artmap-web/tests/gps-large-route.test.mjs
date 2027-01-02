import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareProgress} from '../src/gps-progress.js';
test('GPS beta rejects nationwide-complex routes before reading vertices or maneuvers',()=>{
 // Length-only arrays deliberately contain no points; rejection precedes all projection.
 assert.equal(prepareProgress({geometry:Array(20001),steps:[{}]}),null);
 assert.equal(prepareProgress({geometry:[[],[]],steps:Array(301)}),null);
 assert.equal(prepareProgress({geometry:Array(10001),steps:Array(200)}),null);
});
test('normal small routes remain eligible',()=>{
 const geometry=[[21,105],[21,105.001],[21.001,105.001]];
 const steps=[{lat:21,lng:105,distanceMeters:103.9},{lat:21.001,lng:105.001,distanceMeters:0}];
 assert.ok(prepareProgress({geometry,steps}));
});
