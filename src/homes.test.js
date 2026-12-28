import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHomes,assessHome,containsId,activity} from './homes.js';
import {defaults} from './data.js';

const base={id:'a',url:'https://rent.591.com.tw/123',sourceName:'591',district:'大同區',kind:'獨立套房',rent:17000,subsidy:'可租補',firstSeen:'2026-11-04T00:00:00Z',lastSeen:'2026-11-05T00:00:00Z'};
const evidence={type:'same_591_listing',key:'591:123'};

test('an explicit closed page overrides a missing or stale unavailable flag',()=>{
  const [home]=buildHomes([{...base,availability:{status:'closed'},unavailable:false}]);
  assert.equal(assessHome(home,defaults).status,'excluded');
  assert.equal(home.unavailable,true);
});

test('missing source page is excluded without claiming the home was rented',()=>{
  const [home]=buildHomes([{...base,availability:{status:'page_missing'},unavailable:false}]);
  assert.equal(assessHome(home,defaults).status,'excluded');
  assert.equal(home.unavailable,false);
  assert.ok(assessHome(home,defaults).reasons.includes('原文頁面失效待確認'));
});
test('cross-source evidence merges while preserving every variant and old favorite',()=>{
  const [home]=buildHomes([{...base,identityEvidence:[evidence]},{...base,id:'b',sourceName:'Facebook',url:'https://www.facebook.com/groups/demo/posts/123/',identityEvidence:[evidence],firstSeen:'2026-11-05T00:00:00Z'}]);
  assert.equal(home.members.length,2);assert.equal(home.id,'a');assert.equal(containsId(home,['b']),true);
});
test('same street and price without proof are never merged',()=>{
  assert.equal(buildHomes([base,{...base,id:'b'}]).length,2);
  assert.equal(buildHomes([{...base,identityEvidence:[evidence]},{...base,id:'b',district:'中山區',identityEvidence:[evidence]}]).length,2);
});
test('transitive evidence cannot bridge incompatible homes',()=>{
  const text={type:'same_text',key:'text:abc'};
  const homes=buildHomes([{...base,identityEvidence:[evidence]},{...base,id:'b',district:'待確認',identityEvidence:[evidence,text]},{...base,id:'c',district:'中山區',identityEvidence:[text]}]);
  assert.equal(homes.length,2);
});
test('an unknown first ad retains every subsequent constraint without mutating the source',()=>{
  const first=Object.freeze({...base,id:'z',district:'待確認',kind:null,identityEvidence:[evidence]});
  const homes=buildHomes([
    first,
    {...base,id:'a',kind:'',identityEvidence:[evidence]},
    {...base,id:'b',district:null,identityEvidence:[evidence]},
    {...base,id:'c',kind:'雅房',identityEvidence:[evidence]},
    {...base,id:'d',district:'中山區',identityEvidence:[evidence]},
    {...base,id:'e',kind:'雅房',identityEvidence:[evidence,evidence]},
    {...base,id:'f',district:'待確認',kind:'待確認',identityEvidence:[evidence]},
  ]);
  assert.deepEqual(homes.map(x=>x.memberIds),[['z','a','b','f'],['c','e'],['d']]);
  assert.equal(homes[0].id,'a');
  assert.equal(homes[0].primaryId,'a');
  assert.equal(first.district,'待確認');
  assert.equal(first.kind,null);
});
test('a chain of valid ads joins separate groups but retains old, new and changed dates independently',()=>{
  const text={type:'same_text',key:'text:abc'};
  const event='2026-11-06T00:00:00Z';
  const [home]=buildHomes([
    {...base,id:'b',identityEvidence:[evidence],history:{events:[{type:'update',time:event}]}},
    {...base,id:'a',firstSeen:'2026-11-01T00:00:00Z',identityEvidence:[text]},
    {...base,id:'c',lastSeen:'2026-11-08T00:00:00Z',identityEvidence:[evidence,text],
      history:{events:[{type:'baseline',time:'2026-11-08T00:00:00Z'},{type:'new',time:base.firstSeen}]}},
  ]);
  assert.deepEqual(home.memberIds,['b','a','c']);
  assert.equal(home.id,'a');
  assert.equal(home.primaryId,'c');
  assert.equal(home.lastChangedAt,event);
  assert.equal(home.mergeReason,'連至同一591物件');
});
test('an existing lifecycle observation can be reused when filtering',()=>{
  const [home]=buildHomes([{...base,managementFee:0,electric:'台電',rooftopAddition:'否'}]);
  assert.equal(assessHome(home,defaults,{state:'observed'}).status,'match');
  assert.equal(assessHome(home,defaults,{state:'stale'}).status,'pending');
});
test('conflicting source prices cannot remain green or synthesize mixed facts',()=>{
  const [home]=buildHomes([{...base,water:'台水',identityEvidence:[evidence]},{...base,id:'b',rent:16000,electric:'台電',lastSeen:'2026-11-05T01:00:00Z',identityEvidence:[evidence]}]);
  assert.equal(home.rent,16000);assert.equal(home.water,undefined);
  assert.equal(assessHome(home,defaults).status,'pending');
  assert.deepEqual(home.conflicts,['rent']);
});
test('rented source is not hidden in a merged green home',()=>{
  const [home]=buildHomes([{...base,identityEvidence:[evidence],unavailable:true},{...base,id:'b',identityEvidence:[evidence],unavailable:false}]);
  assert.equal(assessHome(home,defaults).status,'excluded');
});
const now=Date.parse('2026-11-05T03:00:00Z');
function withEvent(event){return buildHomes([{...base,history:{firstObservedAt:'2026-11-05T00:00:00Z',events:[{id:1,time:'2026-11-05T02:00:00Z',changes:[],...event}]}}])[0];}
test('badges distinguish observed price cuts, completion and parser changes',()=>{
  assert.equal(activity(withEvent({type:'baseline'}),now),null);
  assert.equal(activity(withEvent({type:'update',changes:[{field:'rent',before:null,after:16000}]}),now).label,'資訊補齊');
  assert.equal(activity(withEvent({type:'update',changes:[{field:'rent',before:17000,after:16000}]}),now).kind,'price_drop');
  assert.equal(activity(withEvent({type:'interpretation',changes:[{field:'rent',before:17000,after:16000}]}),now).kind,'changed');
});
test('new crosspost to an existing observed home does not trigger new-home badge',()=>{
  const [home]=buildHomes([{...base,identityEvidence:[evidence],history:{firstObservedAt:'2026-11-05T00:00:00Z',events:[]}},{...base,id:'b',identityEvidence:[evidence],history:{firstObservedAt:'2026-11-05T02:00:00Z',events:[{id:2,time:'2026-11-05T02:00:00Z',type:'new',changes:[]}]}}]);
  assert.equal(activity(home,now),null);
});
test('recent activity resolves same-time ties by event id, excluding future changes and reposts',()=>{
  const event={time:'2026-11-05T01:00:00Z',type:'update',changes:[]};
  const [home]=buildHomes([
    {...base,identityEvidence:[evidence],history:{firstObservedAt:base.firstSeen,events:[
      {...event,id:3},
      {...event,id:7,time:'2026-11-05T04:00:00Z'},
    ]}},
    {...base,id:'b',url:'b',identityEvidence:[evidence],history:{firstObservedAt:event.time,events:[
      {...event,id:6,type:'new',time:'2026-11-05T02:00:00Z'},
      {...event,id:5,type:'interpretation'},
      {...event,id:4},
    ]}},
  ]);
  const result=activity(home,now);
  assert.equal(result.event.id,5);
  assert.equal(result.event.sourceId,'b');
  assert.equal(result.event.url,'b');
  assert.equal(result.label,'資料辨識更新');
  assert.equal(activity(home,now+8*86400000),null);
});
