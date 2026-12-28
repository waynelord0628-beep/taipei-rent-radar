import React, {useCallback, useDeferredValue, useEffect, useMemo, useState, lazy, Suspense} from 'react';
import {CheckCircle2, WifiOff} from 'lucide-react';
import {date, defaults} from './data';
import {Filters, EmptyHouse, ListingRow, Detail} from './components';
import {CompareTray, Compare} from './Personal';
import {buildHomes, assessHome, containsId} from './homes';
import {stationProfile} from './metro';
import {inRetentionWindow, lifecycle} from './lifecycle';
import {loadPlans, ViewingBoard} from './Viewings';
import {SearchHeader, ResultControls} from './SearchHeader';
import {useListings} from './useListings';
import {selectResults, searchText} from './results';

const MapView = lazy(() => import('./MapView.jsx'));
const PAGE = 20;
const empty = [];

function useSavedIds(key, max = Infinity) {
  const [ids,setIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(saved)) return saved.filter(id=>typeof id==='string').slice(0,max);
    } catch {}
    return [];
  });
  useEffect(()=>{try { localStorage.setItem(key, JSON.stringify(ids)); } catch {}},[ids,key]);
  return [ids,setIds];
}

function toggle(ids, home) {
  return containsId(home,ids) ? ids.filter(id=>!home.memberIds.includes(id)) : [...ids,home.id];
}

function LoadingList() {
  return <div className="skeleton" role="status" aria-label="正在讀取房源"><i/><i/><i/></div>;
}

export default function App() {
  const {data, error, loading, load, now} = useListings();
  const [filters,setFilters] = useState(defaults);
  const [tab,setTab] = useState('match');
  const [sort,setSort] = useState('station');
  const [view,setView] = useState('list');
  const [shown,setShown] = useState({match:true, pending:true});
  const [mobileFilters,setMobileFilters] = useState(false);
  const [selected,setSelected] = useState(()=>new URLSearchParams(location.search).get('home'));
  const [firstPhoto,setFirstPhoto] = useState(0);
  const [limit,setLimit] = useState(PAGE);
  const [favorites,setFavorites] = useSavedIds('rent-radar-favorites');
  const [comparison,setComparison] = useSavedIds('rent-radar-compare-v1',3);
  const [compareOpen,setCompareOpen] = useState(false);
  const [activityMode,setActivityMode] = useState('all');
  const [showStale,setShowStale] = useState(false);
  const [plans,setPlans] = useState(loadPlans);
  function changePlan(id,value) {
    const next={...plans};
    if(value) next[id]=value; else delete next[id];
    try { localStorage.setItem('rent-radar-viewings-v1',JSON.stringify(next)); setPlans(next); return true; }
    catch { return false; }
  }
  function navigate(next) {
    setTab(next);
    setMobileFilters(false);
  }

  const deferred = useDeferredValue(filters);
  const {query,nearby,districts,budget,kind,subsidy,utilities,taipower,washer,noRoof,totalBudget} = deferred;
  const criteria = useMemo(()=>({districts,budget,kind,subsidy,utilities,taipower,washer,noRoof,totalBudget}),
    [districts,budget,kind,subsidy,utilities,taipower,washer,noRoof,totalBudget]);
  const homes=useMemo(()=>{
    const names=new Map((data?.sources || []).map(x=>[x.id,x.name]));
    const items=buildHomes((data?.listings || []).filter(x=>inRetentionWindow(x,now))
      .map(x=>({...x,sourceLabel:names.get(x.sourceId)||x.sourceName})));
    // Apply closure evidence to the whole group before removing unavailable ads.
    return items.map(home=>({...home,life:lifecycle(home,now)}))
      .filter(home=>!['closed','page_missing'].includes(home.life.state)).map(home=>{
      const station=stationProfile(home);
      return {...home,station,searchText:searchText(home,station)};
    });
  },[data,now]);
  const assessed = useMemo(()=>homes.map(home=>({...home,assessment:assessHome(home,criteria,home.life)})),[homes,criteria]);
  const byId = useMemo(()=>{
    const index=new Map();
    for (const home of assessed) for (const id of home.memberIds) index.set(id,home);
    return index;
  },[assessed]);
  const selectedHome = byId.get(selected);
  const savedCount = new Set(favorites.map(id=>byId.get(id)).filter(Boolean)).size;
  const comparisonItems = [...new Set(comparison.map(id=>byId.get(id)).filter(Boolean))];
  useEffect(()=>{if(comparisonItems.length<2)setCompareOpen(false);},[comparisonItems.length]);
  useEffect(()=>{setLimit(PAGE);},[tab,filters,sort,shown,activityMode,showStale]);
  const savedFilter = tab==='favorites' ? favorites : empty;
  const {visible, counts} = useMemo(()=>selectResults(assessed,{
    tab, query, nearby, showStale, activityMode, favorites:savedFilter, shownStatuses:shown, sort, now,
  }), [assessed,tab,query,nearby,showStale,activityMode,savedFilter,shown,sort,now]);
  function favorite(id) { setFavorites(ids=>toggle(ids,byId.get(id))); }
  function compare(id) {
    const home=byId.get(id);
    if (containsId(home,comparison) || comparisonItems.length<3) setComparison(ids=>toggle(ids,home));
  }
  // Keep the map and its viewport stable when only dialog or favorite state changes.
  const open = useCallback((home, index=0) => {
    setFirstPhoto(index);
    setSelected(home.id);
  },[]);
  const emptyCopy = activityMode!=='all' ? ['近 7 天沒有這類更新','切換為全部動態，或調整搜尋條件。']
    : query.trim() ? ['沒有找到這個關鍵字','試試其他路名或捷運站。']
    : tab==='favorites' ? ['收藏一間，慢慢比較。','點選房源旁的愛心，就能在這裡找到它。']
    : ['目前沒有顯示的物件','開啟物件類型，或調整找房條件看看。'];
  return <>
    <SearchHeader {...{tab,navigate,load,loading,filters}} saved={savedCount} plans={Object.keys(plans).length} lastCollectedAt={data?.lastCollectedAt}/>
    <main className="page">
      {error && <div className="error-message" role="alert"><WifiOff size={18}/>{error}{data&&'目前保留上次成功讀取的資料。'}<button onClick={load}>重試</button></div>}
      {['paused','partial'].includes(data?.collector?.state) && <div className="error-message" role="status"><WifiOff size={18}/><span>{data.collector.message} 最近收錄 {date(data.lastCollectedAt)}</span></div>}
      {data&&selected&&!selectedHome&&<div className="error-message">這則刊登已不在最新清單。<button onClick={()=>setSelected(null)}>關閉</button></div>}
      {tab==='viewings' ? <ViewingBoard plans={plans} homes={assessed} onOpen={open} onChange={changePlan}/> :
        <div className="workspace">
          <Filters filters={filters} setFilters={setFilters} sources={data?.sources||empty} total={data?.totalCollected||0}
            lastCollectedAt={data?.lastCollectedAt} open={mobileFilters} close={()=>setMobileFilters(false)} searchOnly={tab!=='match'} count={visible.length}/>
          <section className="results-area" aria-label="房源搜尋結果">
            <ResultControls {...{tab,navigate,counts,view,setView,sort,setSort,activityMode,setActivityMode,shown,setShown,showStale,setShowStale}}
              total={visible.length} openFilters={()=>setMobileFilters(true)}/>
            {filters.query.trim() && <button className="text-button search-clear" onClick={()=>setFilters(f=>({...f,query:''}))}>清除搜尋「{filters.query.trim()}」</button>}
            <div className="result-content" aria-busy={loading || deferred!==filters}>
              {!data ? (loading ? <LoadingList/> : null) :
                view==='map' ? <Suspense fallback={<LoadingList/>}><MapView items={visible} onOpen={open}/></Suspense> :
                visible.length ? <>
                  <div className="listing-list">{visible.slice(0,limit).map(item=>{
                    const compared=containsId(item,comparison);
                    return <ListingRow key={item.id} item={item} assessment={item.assessment} favorite={containsId(item,favorites)}
                      onFavorite={favorite} onOpen={open} compared={compared} compareDisabled={comparisonItems.length>=3&&!compared} onCompare={compare}/>;
                  })}</div>
                  {limit<visible.length&&<button className="secondary load-more" onClick={()=>setLimit(n=>n+PAGE)}>再看 {Math.min(PAGE,visible.length-limit)} 筆</button>}
                </> : <div className="empty-state">
                  <EmptyHouse/><h2>{emptyCopy[0]}</h2><p>{emptyCopy[1]}</p>
                  <button className="primary" onClick={()=>{
                    setActivityMode('all'); setFilters(f=>({...f,query:''}));
                    if(activityMode==='all'&&!query.trim()) navigate(tab==='favorites'?'match':'all');
                  }}>{activityMode!=='all'||query.trim()?'清除搜尋與動態篩選':tab==='favorites'?'回到找房':'查看全部資料'}</button>
                </div>}
            </div>
            {data && <p className="data-note"><CheckCircle2 size={15}/><span>僅保留近 30 天仍有紀錄的刊登，排除已出租、下架及失效物件後共 {homes.length} 組。
              站距依來源位置與北捷出入口估算，非步行距離。</span></p>}
          </section>
        </div>}
      <footer>符合條件僅指刊登摘要。可租狀態、租補資格與費用請向出租方確認。</footer>
    </main>
    <CompareTray items={comparisonItems} onOpen={()=>setCompareOpen(true)} onClear={()=>setComparison([])}/>
    {compareOpen&&<Compare items={comparisonItems} onRemove={compare} close={()=>setCompareOpen(false)}/>}
    {selectedHome&&<Detail key={selectedHome.id} item={selectedHome} initialIndex={firstPhoto} assessment={selectedHome.assessment}
      favorite={containsId(selectedHome,favorites)} onFavorite={favorite} plans={plans} onPlanChange={changePlan} close={()=>setSelected(null)}/>}
  </>;
}
