const timestamp=value=>Date.parse(value)||0;
const retentionMs = 30 * 86_400_000;

function observationTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(value)) return NaN;
  // Date.parse normalizes some invalid dates (e.g. February 31) into the next month.
  const day = Number(value.slice(8,10));
  if (day > 28 && day > new Date(Date.UTC(+value.slice(0,4), +value.slice(5,7), 0)).getUTCDate()) return NaN;
  const naive = value.length > 10 && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return Date.parse(naive ? value + 'Z' : value);
}

// Apply to individual ads before grouping so a repost cannot refresh an old source.
export function inRetentionWindow(item, now = Date.now()) {
  const availability = item.availability;
  const observations = [item.firstSeen, item.lastSeen, availability?.lastListedAt];
  if (availability?.status === 'listed') {
    observations.push(availability.lastDetailAt, availability.checkedAt);
  }
  let newest = -Infinity;
  for (const value of observations) {
    const observed = observationTime(value);
    if (observed > newest) newest = observed;
  }
  return newest === -Infinity || now - newest <= retentionMs;
}

export function lifecycle(home,now=Date.now()) {
  const members=home.members || [home];
  const newest=Math.max(...members.flatMap(x=>[x.lastSeen,x.availability?.lastListedAt,x.availability?.lastDetailAt,x.availability?.checkedAt].map(timestamp)));
  const days=newest?Math.max(0,(now-newest)/86400000):null;
  if(home.unavailable || members.some(x=>x.unavailable || x.availability?.status==='closed'))return {state:'closed',label:'原文明列已出租／下架',days,newest};
  if(members.some(x=>x.availability?.status==='page_missing'))return {state:'page_missing',label:'原文連結待確認',days,newest};
  if(days!=null&&days>=7)return {state:'stale',label:'7天以上未確認',days,newest};
  if(days!=null&&days>=3)return {state:'aging',label:'3天以上未確認',days,newest};
  return {state:'observed',label:'可租狀態需向出租方確認',days,newest};
}
