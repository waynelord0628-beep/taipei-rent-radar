// A shared location is a warning, never proof that two ads are the same room.
export function attachNearbyAds(homes) {
  const buckets=new Map(), related=new Map();
  for(const home of homes) {
    const point=home.location;
    if(home.unavailable || ['closed','page_missing'].includes(home.availability?.status) || !home.street ||
      !Number.isFinite(home.knownMonthlyCost) || !Number.isFinite(point?.lat) || !Number.isFinite(point?.lng))continue;
    const key=JSON.stringify([home.district,home.street,home.kind,home.knownMonthlyCost]);
    const peers=buckets.get(key)||[];
    for(const peer of peers) {
      const north=(point.lat-peer.location.lat)*111320,east=(point.lng-peer.location.lng)*100900;
      if(Math.hypot(north,east)>25)continue;
      for(const [a,b] of [[home,peer],[peer,home]]) {
        const entries=related.get(a.id)||[];
        entries.push({id:b.id,title:b.title,url:b.url,sourceName:b.sourceName});related.set(a.id,entries);
      }
    }
    peers.push(home);buckets.set(key,peers);
  }
  return homes.map(home=>({...home,nearbyAds:related.get(home.id)||[]}));
}
