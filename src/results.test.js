import test from 'node:test';
import assert from 'node:assert/strict';
import {mapGroups, selectResults, searchText} from './results.js';

const params = {
  tab:'match', query:'', nearby:false, showStale:false, activityMode:'all', favorites:[],
  shownStatuses:{match:true,pending:true}, sort:'rent', now:Date.now()
};
const samples=['match','pending','pending','excluded'].map((status,i)=>({
  id:i, memberIds:[i,'member-'+i], assessment:{status}, life:{state:i===2?'stale':'observed'},
  searchText:i===1?'雙連 studio':'民權西路', rent:15000+i,
  station:{distances:i===0?[{meters:800}]:[]}
}));
const get=overrides=>selectResults(samples,{...params,...overrides});
test('counts reflect active area and age filters, independent from status visibility',()=>{
  assert.deepEqual(get({}).counts,{match:1,pending:1});
  const matchOnly=get({shownStatuses:{match:true,pending:false}, showStale:true});
  assert.deepEqual(matchOnly.counts,{match:1,pending:2});
  assert.deepEqual(matchOnly.visible,[samples[0]]);
  assert.deepEqual(get({nearby:true}).visible,[samples[0]]);
  assert.equal(get({tab:'all'}).visible.length,4);
  assert.deepEqual(get({tab:'favorites',favorites:['member-3']}).visible,[samples[3]]);
});
test('station search includes station evidence, ignores whitespace and case',()=>{
  assert.deepEqual(get({query:' Studio '}).visible,[samples[1]]);
  assert.match(searchText({title:'採光套房',mentionedStations:['雙連']},{origin:'民權西路'}),/民權西路 雙連/);
});
test('overlapping labels stay individually accessible, zoom can split nearby points',()=>{
  const pins=[1,1,1.2,2].map((lng,id)=>({id,location:{lat:25,lng}}));
  const groups=scale=>mapGroups([...pins,{}, {location:{lat:250,lng:1}}],p=>({x:p.lng*scale,y:p.lat})).map(group=>group.map(x=>x.id));
  assert.deepEqual(groups(100),[[0,1,2],[3]]);
  assert.deepEqual(groups(500),[[0,1],[2],[3]]);
});
