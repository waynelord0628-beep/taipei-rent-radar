import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Heart, Search, X, ExternalLink, ChevronDown, MapPin, TrainFront, SlidersHorizontal } from 'lucide-react';
import { money, date, defaults } from './data';
import {costUncertain} from './costs';
import { monthlyCost, costBreakdown } from './decision';
import { Inquiry } from './Personal';
import { ActivityBadge, SourceHistory } from './ListingHistory';
import {stationProfile} from './metro';
import {lifecycle} from './lifecycle';
import Commute from './Commute';
import {publicationDate,publicationLabel} from './publication';
import {Gallery, ListingPhotos} from './Photos';
import {ViewingEditor} from './Viewings';

export function Brand({onHome}) {
  return <a className="brand" href="#" onClick={onHome} aria-label="住這裡首頁"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 21 24 4l20 17M8 19v25h32V19"/><path d="M24 17a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7Z"/><circle cx="24" cy="24" r="1.4"/></svg><span>住這裡<small>RENT RADAR</small></span></a>;
}
export function EmptyHouse() {
  return <svg className="empty-house" viewBox="0 0 250 130" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 116h226M66 58l27-29h72l28 29H66Zm8 0v58h110V58M107 116V78h29v38M151 74h20v23h-20V74Zm10 0v23"/><path fill="#edf4ef" d="M19 115c-9-14 0-23 10-20-2-16 18-23 24-10 9-5 19 5 13 15 10-1 14 8 11 15H19Zm174 0c-6-12 2-20 10-17-2-14 16-18 21-7 11-2 17 13 9 24h-40Z"/><path d="m181 10 6-12m8 24 12-10m-1 27 14-4"/></g></svg>;
}
export function Filters({filters,setFilters,sources,total,lastCollectedAt,open,close,searchOnly,count}) {
  const panel = useRef(null);
  const change = (key,value) => setFilters(f=>({...f,[key]:value}));
  useEffect(()=>{
    if (!open) return;
    const dialog = panel.current;
    const desktop = window.matchMedia('(min-width: 901px)');
    const onResize = () => {if (desktop.matches) dialog.close();};
    dialog.showModal();
    desktop.addEventListener('change',onResize);
    return ()=>desktop.removeEventListener('change',onResize);
  },[open]);
  const content = <>
    <div className="filter-title">
      <h2><SlidersHorizontal size={20}/>{searchOnly?'搜尋刊登':'找房條件'}</h2>
      <button className="text-button" onClick={()=>searchOnly ? change('query','') : setFilters(defaults)}>重設</button>
      {open && <button className="icon-button" onClick={close} aria-label="關閉篩選"><X size={20}/></button>}
    </div>
    <div className="search-input"><Search size={18}/><input aria-label="關鍵字搜尋" type="search" placeholder="搜尋路名、捷運站" value={filters.query} onChange={e=>change('query',e.target.value)}/></div>
    {!searchOnly && <>
      <fieldset><legend>地點</legend><div className="districts">
        {['大同區','中山區'].map(d=><label className="check-row" key={d}>
          <input type="checkbox" checked={filters.districts.includes(d)} onChange={e=>change('districts',e.target.checked?[...filters.districts,d]:filters.districts.filter(x=>x!==d))}/>{d}
        </label>)}
      </div></fieldset>
    <fieldset><legend className="rent-label">每月預算 <strong>{money(filters.budget)} 元</strong></legend><input aria-label="每月預算" style={{'--position':((filters.budget-7000)/230)+'%'}} type="range" min="7000" max="30000" step="500" value={filters.budget} onChange={e => change('budget', Number(e.target.value))}/><div className="range-labels"><span>7,000 元</span><span>30,000 元</span></div></fieldset>
    <fieldset><legend>房型</legend><div className="select-wrap"><select aria-label="房型" value={filters.kind} onChange={e => change('kind', e.target.value)}><option>獨立套房</option><option>全部房型</option></select><ChevronDown size={16}/></div></fieldset>
    <fieldset className="checks"><label className="check-row"><input type="checkbox" checked={filters.subsidy} onChange={e => change('subsidy', e.target.checked)}/>可申請租屋補助</label><label className="check-row"><input type="checkbox" checked={Boolean(filters.taipower)} onChange={e=>change('taipower',e.target.checked)}/>台電為必要條件</label><label className="check-row"><input type="checkbox" checked={filters.utilities} onChange={e => change('utilities', e.target.checked)}/>只看台水台電</label><label className="check-row"><input type="checkbox" checked={Boolean(filters.washer)} onChange={e=>change('washer',e.target.checked)}/>只看獨立專用洗衣機</label><label className="check-row"><input type="checkbox" checked={Boolean(filters.noRoof)} onChange={e=>change('noRoof',e.target.checked)}/>排除頂樓加蓋</label><label className="check-row"><input type="checkbox" checked={Boolean(filters.totalBudget)} onChange={e=>change('totalBudget',e.target.checked)}/>以固定月費合計篩選</label><p className="hint">台水、獨立洗衣機加分。預算含房租、管理費及已知固定月費，水電依實際使用另計。</p></fieldset>
    <fieldset className="station-scope"><legend>你的近站生活圈</legend><strong>民權西路・雙連優先</strong><p>中山國小、行天宮、中山、松江南京、大橋頭（西側站界）。</p><label className="check-row"><input type="checkbox" checked={Boolean(filters.nearby)} onChange={e=>change('nearby',e.target.checked)}/>只看七站800公尺內</label><p className="hint">以來源位置至北捷出入口的直線距離參考；啟用後會隱藏缺座標物件，不等於步行距離。</p></fieldset>
    </>}
    <details className="source-details"><summary>資料來源 <ChevronDown size={16}/></summary><p className="hint">已讀取 {total} 篇，僅整理房源摘要。</p>{sources.map(s => <a key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.name}<ExternalLink size={12}/></a>)}<p className="hint">最近收錄：{date(lastCollectedAt)}</p></details>
    {open && <div className="mobile-apply"><button className="primary" onClick={close}>查看 {money(count)} 筆結果</button></div>}
  </>;
  return open ? <dialog className="filters mobile-open" ref={panel} aria-label="找房條件" onCancel={close} onClose={close}
    onClick={e=>{if(e.target===e.currentTarget&&e.clientX>e.currentTarget.getBoundingClientRect().right)close();}}>{content}</dialog>
    : <aside className="filters" aria-label="找房條件">{content}</aside>;
}

const statuses = {match:'符合條件',pending:'待確認',excluded:'已排除'};

function Tags({item,state}) {
  return <div className="row-tags">
    {item.subsidy && item.subsidy!=='待確認' && <span>{item.subsidy}</span>}
    {item.electric==='台電' && <span>{item.water==='台水'?'台水台電':'台電'}</span>}
    {item.washingMachine==='獨立專用' && <span>獨立洗衣機</span>}
    {item.rooftopAddition==='否' && <span>非頂加</span>}
    {Number.isFinite(item.electricRate) && <span className="tariff-penalty">每度 {item.electricRate} 元 · 扣分</span>}
    {item.members.length>1 && <span className="merged-tag">合併 {item.members.length} 則刊登</span>}
    {item.conflicts.length>0 && <span className="conflict-tag">來源條件有差異</span>}
    {state.state!=='observed' && <span className={`life-tag ${state.state}`}>{state.label}</span>}
    {item.nearbyAds?.length>0 && <span className="conflict-tag" title="可能重刊或同棟不同房，請核對房號與照片">另有 {item.nearbyAds.length} 則同位置相近刊登</span>}
    <ActivityBadge home={item}/>
  </div>;
}

export function ListingRow({item,assessment,favorite,onFavorite,onOpen,compared,compareDisabled,onCompare}) {
  const station=item.station || stationProfile(item);
  const state=item.life || lifecycle(item);
  const published=publicationDate(item.publishedAt);
  const when=published || publicationDate(item.firstSeen);
  return <article className={`listing-row status-${assessment.status}`}>
    <ListingPhotos item={item} onOpen={onOpen}/>
    <div className="listing-body">
      <div className="listing-kicker">
        <span className={`status ${assessment.status}`}>{statuses[assessment.status]}</span>
        <span>{item.sourceName}</span>
        {when && <span className="publication-time" title={publicationLabel(item)}>{published?'發布':'首次收錄'} {when.slice(5)}</span>}
        <button className="icon-button favorite" aria-label={favorite?'取消收藏':'收藏物件'} aria-pressed={favorite} onClick={()=>onFavorite(item.id)}>
          <Heart size={22} fill={favorite?'currentColor':'none'}/>
        </button>
      </div>
      <button className="listing-main" onClick={()=>onOpen(item)}>
        <h3>{item.title}</h3>
        <div className="listing-location">
          <span><MapPin size={15}/>{item.district} · {item.kind}</span>
          <span><TrainFront size={15}/>{station.label}</span>
        </div>
        <Tags item={item} state={state}/>
        {assessment.reasons.length>0 && <span className="question-note">{assessment.reasons[0]}</span>}
      </button>
      <div className="listing-bottom">
        <div className="listing-price">
          <div><span>已知每月</span><strong>{item.rent==null?'租金待確認':`${costUncertain(item)?'至少 ':''}$${money(monthlyCost(item))}`}</strong></div>
          {item.rent!=null && <small>{costBreakdown(item)}</small>}
        </div>
        <label className="compare-pick"><input type="checkbox" aria-label={`比較 ${item.title}`} checked={compared} disabled={compareDisabled} onChange={()=>onCompare(item.id)}/>比較</label>
      </div>
    </div>
  </article>;
}

export function Detail({ item: home, initialIndex, assessment, favorite, onFavorite, plans, onPlanChange, close }) {
  const ref = useRef(null);
  const [sourceId,setSourceId] = useState(home.primaryId || home.id);
  const item=home.members?.find(x=>x.id===sourceId) || home.members?.find(x=>x.id===home.primaryId) || home;
  useLayoutEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} className="detail-dialog" aria-label="物件詳情" onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}><div className="detail-content"><div className="dialog-heading"><span className={`status ${assessment.status}`}>{{match:'符合條件',pending:'待確認',excluded:'已排除'}[assessment.status]}</span><button onClick={close} className="icon-button" aria-label="關閉物件詳情"><X size={22}/></button></div><h2>{item.title}</h2><p className="detail-location"><MapPin size={17}/>{item.district}{item.street ? ` · ${item.street}` : ''}</p><Gallery item={item} initialIndex={item.id===home.primaryId ? initialIndex : 0}/>{home.nearbyAds?.length>0&&<section className="detail-reasons"><strong>這些刊登位置與月費相近</strong><p>可能是重刊，也可能同棟不同房；尚未確認，不應直接當成不同房源。請核對房號、樓層及完整照片。</p>{home.nearbyAds.map(ad=><p key={ad.id}><a href={ad.url} target="_blank" rel="noreferrer">{ad.title} <ExternalLink size={14}/></a></p>)}</section>}<div className="detail-price">{item.rent == null ? '租金待確認' : `NT$${money(item.rent)}`}<small>／月</small></div><dl>{[['房型',item.kind],['租金依據',item.priceBasis || '原文租金，仍需核對'],['租屋補助',item.subsidy],['管理費',item.managementFee == null ? '待確認' : item.managementFee === 0 ? '已含／免管理費' : `${money(item.managementFee)} 元／月`],['水費',item.water],['電費',Number.isFinite(item.electricRate)?`${item.electric} · 每度 ${item.electricRate} 元（扣分）`:item.electric],['洗衣機',item.washingMachine || '待確認'],['頂樓加蓋',item.rooftopAddition || '待確認'],['已知固定月費合計',item.rent==null?'待確認':`${money(monthlyCost(item))} 元${costUncertain(item)?'（仍有費用待確認）':''}`],['其他固定費',item.extraFee || '貼文未明列，需向出租方確認'],['判讀依據',[item.requirementEvidence?.washingMachine,item.requirementEvidence?.rooftopAddition,...(item.requirementEvidence?.utilities || []),...(item.fixedFeeNotes || [])].filter(Boolean).join('；') || '資料待補'],['捷運資訊',item.stationText || '未明列，尚未推算距離'],['資料來源',item.sourceName],['原文發布時間（台北）',publicationDate(item.publishedAt) || '尚未取得，不能以收錄時間推定'],['首次收錄（台北）',publicationDate(item.firstSeen) || '尚未收錄'],['正文最近讀取',date(item.lastSeen)],['列表最近出現',date(item.availability?.lastListedAt)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{assessment.reasons.length > 0 && <div className="detail-reasons"><strong>需要留意</strong><p>{assessment.reasons.join('；')}</p></div>}<p className="hint">這是貼文摘要，並非屋況或可租狀態保證。請回原文核對租補資格、水電計費、費用與是否仍可看房。</p><Commute key={item.id} item={item}/><ViewingEditor home={home} plans={plans} onChange={onPlanChange}/><SourceHistory home={home} selectedSourceId={item.id} onSelect={id=>{setSourceId(id);}}/><Inquiry item={item}/><div className="dialog-actions"><button className="secondary" onClick={() => onFavorite(home.id)}><Heart size={17}/>{favorite ? '已收藏' : '收藏物件'}</button><a className="primary" href={item.url} target="_blank" rel="noreferrer">查看{item.sourceName === '591' ? ' 591 ' : ' FB '}原文<ExternalLink size={16}/></a></div></div></dialog>;
}
