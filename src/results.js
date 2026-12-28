import {containsId, activity} from './homes.js';
import {sorted} from './data.js';

// Count within the current search before applying the two independent status switches.
export function selectResults(homes, {tab, query, nearby, showStale, activityMode, favorites, shownStatuses, sort, now}) {
  const text = query.trim().toLowerCase();
  const counts = {match:0, pending:0};
  const results = [];
  for (const home of homes) {
    if (tab === 'favorites' && !containsId(home, favorites)) continue;
    if (tab === 'match') {
      if (home.assessment.status === 'excluded') continue;
      if (!showStale && home.life.state === 'stale') continue;
      if (nearby && !(home.station.distances[0]?.meters <= 800)) continue;
    }
    if (text && !home.searchText.includes(text)) continue;
    if (activityMode !== 'all') {
      const kind = activity(home, now)?.kind;
      if (kind !== activityMode && !(activityMode === 'changed' && kind === 'price_drop')) continue;
    }
    if (tab === 'match') {
      counts[home.assessment.status]++;
      if (!shownStatuses[home.assessment.status]) continue;
    }
    results.push(home);
  }
  return {visible:sorted(results, sort), counts};
}

export function searchText(home, station) {
  return [home.title, home.district, home.street, home.stationText, station.origin,
    home.sourceName, ...(home.mentionedStations || [])].filter(Boolean).join(' ').toLowerCase();
}

export function hasPosition(item) {
  const {lat,lng}=item.location || {};
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180;
}

// Group only overlapping map labels at the current zoom. Never merge listing identities.
export function mapGroups(items, project) {
  const cells=new Map();
  for (const item of items) {
    if (!hasPosition(item)) continue;
    const {x,y}=project(item.location);
    const col=Math.floor(x/94), row=Math.floor(y/36);
    let found;
    for(let i=col-1;i<=col+1 && !found;i++) {
      for(let j=row-1;j<=row+1;j++) {
        const p=cells.get(i+':'+j);
        if(p && Math.abs(x-p.x)<94 && Math.abs(y-p.y)<36) { found=p; break; }
      }
    }
    if(found) found.items.push(item);
    else cells.set(col+':'+row,{x,y,items:[item]});
  }
  return Array.from(cells.values(),p=>p.items);
}
