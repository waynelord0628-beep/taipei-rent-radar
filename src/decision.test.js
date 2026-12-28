import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyCost, questions, costBreakdown } from './decision.js';
import { assess, defaults, sorted } from './data.js';

test('monthly subtotal adds management once and never guesses extra fees',()=>{
  assert.equal(monthlyCost({rent:13500,managementFee:500,extraFee:'同一筆500元'}),14000);
  assert.equal(monthlyCost({rent:16500,managementFee:0}),16500);
  assert.equal(monthlyCost({rent:12000,managementFee:null}),12000);
  assert.equal(monthlyCost({rent:null}),null);
  assert.equal(costBreakdown({rent:null}),'租金待確認');
  assert.match(costBreakdown({rent:12000,managementFee:null}),/管理費待確認/);
});
test('station mention alone never becomes verified distance',()=>{
  const item={subsidy:'可租補',managementFee:0,water:'台水',electric:'台電',stationPriority:true,washingMachine:'獨立專用',rooftopAddition:'否'};
  assert.deepEqual(questions({...item,stationText:'原文明列民權西路站，距離待確認'}),['民權西路站實際距離']);
  assert.deepEqual(questions({...item,stationText:'原文明列距民權西路 300 公尺'}),[]);
});
test('strict utilities distinguishes unknown from a known different tariff',()=>{
  const item={district:'大同區',kind:'獨立套房',rent:16000,managementFee:0,fixedFeesStatus:'已知費用可計算',rooftopAddition:'否',subsidy:'可租補',water:'台水'};
  const filters={...defaults,utilities:true};
  assert.equal(assess({...item,electric:'每度5元'},filters).status,'excluded');
  assert.equal(assess({...item,electric:'待確認'},filters).status,'pending');
  assert.equal(assess({...item,electric:'台電'},filters).status,'match');
});
test('monthly sorting includes disclosed management',()=>{
  assert.deepEqual(sorted([{id:'a',rent:12000,managementFee:2000},{id:'b',rent:13000,managementFee:0}],'monthly').map(x=>x.id),['b','a']);
});
test('station sort preserves eligibility, station rank, utility preferences and distance precedence',()=>{
  const base={assessment:{status:'match'},station:{rank:0,focus:{meters:500}},firstSeen:'2026-11-01T00:00:00Z',electric:'台電'};
  const homes=Object.freeze([
    {...base,id:'pending',assessment:{status:'pending'},water:'台水',washingMachine:'獨立專用'},
    {...base,id:'secondary',station:{rank:1,focus:{meters:20}},water:'台水'},
    {...base,id:'metered',electricRate:6},
    {...base,id:'farther'},
    {...base,id:'closer',station:{rank:0,focus:{meters:300}}},
    {...base,id:'water',water:'台水'},
    {...base,id:'washer',washingMachine:'獨立專用'},
  ]);
  assert.deepEqual(sorted(homes,'station').map(x=>x.id),['washer','water','closer','farther','metered','secondary','pending']);
  assert.deepEqual(sorted(homes,'utilities').map(x=>x.id),['secondary','water','metered','farther','closer','washer','pending']);
  assert.equal(homes[0].id,'pending');
});
test('latest and changes sorts are stable and preserve the original home references',()=>{
  const a={firstSeen:'2026-11-03T02:00:00Z',lastChangedAt:'2026-11-06T03:00:00Z'};
  const b={firstSeen:'2026-11-04T01:00:00Z'};
  const c={firstSeen:'2026-11-04T09:00:00+08:00'};
  const items=[a,b,c];
  assert.deepEqual(sorted(items,'latest'),[b,c,a]);
  assert.deepEqual(sorted(items,'changes'),[a,b,c]);
  assert.equal(sorted(items,'latest')[0],b);
});

test('all advertised base rent options above budget are excluded, not merely pending',()=>{
  const item={district:'中山區',kind:'獨立套房',rent:null,rentMin:23800,rentMax:25800,ambiguousPrice:true};
  assert.equal(assess(item,defaults).status,'excluded');
  assert.ok(assess(item,defaults).reasons.includes('刊登最低原租金已超過預算'));
  assert.equal(assess({...item,rentMin:17000},defaults).status,'pending');
});
