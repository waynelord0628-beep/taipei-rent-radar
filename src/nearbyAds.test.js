import test from 'node:test';
import assert from 'node:assert/strict';
import {attachNearbyAds} from './nearbyAds.js';
const base={district:'大同區',street:'重慶北路三段',kind:'獨立套房',knownMonthlyCost:16500,location:{lat:25.068,lng:121.515},availability:{status:'listed'}};
test('nearby same-price ads are linked without merging or losing prices',()=>{
 const result=attachNearbyAds([{...base,id:'a',url:'a'},{...base,id:'b',url:'b'}]);
 assert.equal(result.length,2);assert.equal(result[0].id,'a');assert.equal(result[0].knownMonthlyCost,16500);
 assert.equal(result[0].nearbyAds[0].id,'b');assert.equal(result[1].nearbyAds[0].id,'a');
});
test('unknown location, different price, distant and missing pages do not imply same room',()=>{
 for(const change of [{location:null},{knownMonthlyCost:17000},{location:{lat:25.07,lng:121.515}},{availability:{status:'page_missing'}}]) {
  const result=attachNearbyAds([{...base,id:'a'},{...base,id:'b',...change}]);
  assert.equal(result[0].nearbyAds.length,0);
 }
});
