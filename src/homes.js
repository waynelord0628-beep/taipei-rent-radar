import { assess } from './data.js';
import {lifecycle} from './lifecycle.js';
import {attachNearbyAds} from './nearbyAds.js';

export const fieldLabels = {district:'行政區',street:'路段',kind:'房型',rent:'租金',managementFee:'管理費',extraFee:'其他費用',water:'水費',electric:'電費',subsidy:'租補',stationText:'捷運資訊',unavailable:'出租狀態',ambiguousPrice:'價格待確認',availabilityStatus:'刊登讀取狀態',washingMachine:'洗衣機',rooftopAddition:'頂樓加蓋',knownMonthlyCost:'已知固定月費合計',fixedFeesStatus:'費用完整度'};
const known = value => value != null && value !== '' && value !== '待確認';
const time = value => Date.parse(value) || 0;
const conflictFields = ['rent','managementFee','water','electric','subsidy','unavailable','washingMachine','rooftopAddition','knownMonthlyCost'];

function rootOf(node) {
  while (node.parent) {
    if (node.parent.parent) node.parent=node.parent.parent;
    node=node.parent;
  }
  return node;
}

function mergeIfCompatible(node, prior) {
  const a=rootOf(node), b=rootOf(prior);
  if (a===b) return true;
  // Each group can have at most one known district and one known kind.
  // Keep both on the root so unknown ads cannot bridge incompatible groups.
  if (known(a.district) && known(b.district) && a.district!==b.district) return false;
  if (known(a.kind) && known(b.kind) && a.kind!==b.kind) return false;
  if (known(a.district)) b.district=a.district;
  if (known(a.kind)) b.kind=a.kind;
  a.parent=b;
  return true;
}

function summarize(members) {
  let oldest=members[0], primary=members[0], lastChangedAt=null, latest=-Infinity;
  const evidence=new Set();
  for (const member of members) {
    if (member!==members[0]) {
      const first=time(member.firstSeen)-time(oldest.firstSeen);
      const last=time(primary.lastSeen)-time(member.lastSeen);
      if (first<0 || (first===0 && member.id.localeCompare(oldest.id)<0)) oldest=member;
      if (last<0 || (last===0 && member.id.localeCompare(primary.id)<0)) primary=member;
    }
    for (const item of member.identityEvidence || []) evidence.add(item.type);
    for (const event of member.history?.events || []) {
      if (event.type==='baseline') continue;
      const when=time(event.time);
      if (when>latest) { latest=when; lastChangedAt=event.time || null; }
    }
  }
  const conflicts=members.length===1?[]:conflictFields.filter(k=>new Set(members.map(x=>x[k]).filter(known)).size>1);
  return {...primary,id:oldest.id,primaryId:primary.id,memberIds:members.map(x=>x.id),members,conflicts,
    firstSeen:oldest.firstSeen,lastSeen:primary.lastSeen,lastChangedAt,
    // An explicit rented signal is never hidden by a newer unmarked post.
    unavailable:members.some(x=>x.unavailable || x.availability?.status==='closed'),ambiguousPrice:members.some(x=>x.ambiguousPrice),
    mergeReason:evidence.has('same_591_listing')?'連至同一591物件':evidence.has('same_ad_except_price')?'完整刊登內容相同，僅標示價格可不同':'相同完整貼文'};
}

export function buildHomes(listings) {
  const nodes=listings.map(({district,kind})=>({district,kind,parent:null}));
  const keys=new Map();
  listings.forEach((item,i)=>{
    for (const evidence of item.identityEvidence || []) {
      // Only the backend's explicit evidence types can merge advertisements.
      if (!['same_591_listing','same_text','same_ad_except_price'].includes(evidence.type) || !evidence.key) continue;
      const candidates=keys.get(evidence.key);
      if (!candidates) keys.set(evidence.key,[nodes[i]]);
      // Keep one representative per mutually incompatible group, in source order.
      else if (!candidates.some(prior=>mergeIfCompatible(nodes[i],prior))) candidates.push(nodes[i]);
    }
  });
  const groups=new Map();
  listings.forEach((item,i)=>{
    const root=rootOf(nodes[i]);
    if (!groups.has(root)) groups.set(root,[]);
    groups.get(root).push(item);
  });
  return attachNearbyAds(Array.from(groups.values(),summarize));
}

export function assessHome(home, filters, state=lifecycle(home)) {
  const result=assess(home,filters);
  if(['stale','page_missing'].includes(state.state)) {
    result.reasons.push(state.state==='stale'?'7天以上未確認，請先確認可租狀態':'原文頁面失效待確認');
    if(result.status==='match')result.status='pending';
    if(state.state==='page_missing')result.status='excluded';
  }
  if (home.conflicts.length) return {status:result.status==='match'?'pending':result.status,reasons:[...result.reasons,'不同來源條件不一致，請核對原文']};
  return result;
}

export const containsId = (home, ids) => home.memberIds.some(id=>ids.includes(id));
const sourcedEvent = (member,event) => ({...event,sourceId:member.id,sourceName:member.sourceName,url:member.url});
export const historyEvents = home => home.members.flatMap(member=>(member.history?.events || []).map(event=>sourcedEvent(member,event))).sort((a,b)=>time(b.time)-time(a.time)||b.id-a.id);

// The list needs just one recent event; only the detail panel needs a sorted history.
function latestActivity(home, now) {
  let oldest=Infinity, latest=-Infinity, chosen=null, source;
  for (const member of home.members) {
    const first=time(member.history?.firstObservedAt);
    if (first && first<oldest) oldest=first;
  }
  for (const member of home.members) {
    for (const event of member.history?.events || []) {
      if (event.type==='baseline') continue;
      const when=time(event.time);
      if (when>now || now-when>7*86400000) continue;
      if (event.type==='new' && when>oldest) continue; // A repost is not a newly found home.
      if (when>latest || (when===latest && event.id-chosen.id>0)) {
        chosen=event;
        source=member;
        latest=when;
      }
    }
  }
  return chosen && sourcedEvent(source,chosen);
}

export function activity(home, now=Date.now()) {
  const event=latestActivity(home, now);
  if (!event) return null;
  if (event.type==='new') return {kind:'new',label:'新收錄',event};
  if (event.type==='interpretation') return {kind:'changed',label:'資料辨識更新',event};
  if(event.changes.length&&event.changes.every(x=>['availabilityStatus','unavailable'].includes(x.field)))return {kind:'changed',label:'刊登狀態更新',event};
  const rent=event.changes.find(x=>x.field==='rent');
  if (rent && Number.isFinite(rent.before) && Number.isFinite(rent.after) && rent.after<rent.before)
    return {kind:'price_drop',label:`${home.members.length>1?'來源':''}租金下降 $${(rent.before-rent.after).toLocaleString('zh-TW')}`,event};
  const completed=event.changes.length && event.changes.every(x=>!known(x.before)&&known(x.after));
  return {kind:'changed',label:completed?'資訊補齊':'條件更新',event};
}
