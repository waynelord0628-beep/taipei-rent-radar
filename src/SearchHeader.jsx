import React from 'react';
import {ChevronDown, List, Map as MapIcon, RefreshCw, SlidersHorizontal} from 'lucide-react';
import {Brand} from './components';
import PushSettings from './PushSettings';
import {date, money} from './data';

// The two highlighted stops show search priorities, not geographic positions.
function StationLines() {
  return <svg className="station-lines" viewBox="0 0 860 170" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="routeA"><stop stopColor="#70b8a0"/><stop offset=".32" stopColor="#73bb79"/><stop offset=".4" stopColor="#dba632"/></linearGradient>
      <linearGradient id="routeB"><stop stopColor="#139378"/><stop offset=".55" stopColor="#6bb66a"/><stop offset="1" stopColor="#1fa68e"/></linearGradient>
    </defs>
    <g strokeWidth="2.1" className="route-tracks">
      <path stroke="url(#routeA)" d="M0 52H76Q93 52 104 63L128 87Q139 98 154 98H242Q259 98 270 87L284 73Q294 63 310 63H680Q694 63 704 53L726 31Q735 22 750 22H860"/>
      <path stroke="url(#routeB)" d="M244 4V104Q244 127 267 127H588Q606 127 619 138Q632 149 648 149H668Q682 149 694 137L710 121Q721 110 737 110H860"/>
    </g>
    <g stroke="#396154" fill="#fff">{[[111,70],[174,98],[244,45],[277,80],[282,127],[358,127],[520,127],[562,63],[633,63],[648,149],[705,52],[715,116],[798,110],[807,22]].map(([x,y])=><circle key={x} cx={x} cy={y} r="4.4"/>)}</g>
    {[[361,63,'民權西路','#cf931e'],[425,127,'雙連','#438c49']].map(([x,y,name,color])=>
      <g key={name} transform={`translate(${x} ${y})`} fill={color}>
        <circle r="18" opacity=".10" className="halo"/><circle r="11" opacity=".2"/>
        <circle r="6.5" stroke={color} strokeWidth="3" fill="white"/>
        <text x="19" y="-14" fill="currentColor">{name}</text>
      </g>)}
  </svg>;
}

export function SearchHeader({tab, navigate, saved, plans, loading, load, filters, lastCollectedAt}) {
  const place = filters.districts.length ? filters.districts.map(s=>s.replace(/區$/, '')).join('・')+'區' : '不限地區';
  return <>
    <header className="site-header"><div className="header-inner">
      <Brand onHome={()=>navigate('match')}/>
      <nav aria-label="主要導覽">{[['match','找房',0],['favorites','我的收藏',saved],['viewings','看房行程',plans]].map(([id,label,n])=>
        <button key={id} aria-current={tab===id || (tab==='all' && id==='match') ? 'page' : undefined} onClick={()=>navigate(id)}>{label}{n>0 && <span>{n}</span>}</button>
      )}</nav>
      <div className="header-actions">
        <button className="refresh" onClick={load} aria-label="更新資料" disabled={loading}><RefreshCw size={19} className={loading?'spinning':''}/><span>{loading?'讀取中':'更新資料'}</span></button>
        <PushSettings/>
      </div>
    </div></header>
    <section className="intro"><div className="intro-inner">
      <div className="intro-copy">
        <h1>你的台北找房清單</h1>
        {tab==='match' ? <p>{place}<i/>{filters.kind}<i/>{filters.totalBudget?'每月':'月租'} {money(filters.budget)} 元內</p>
          : <p>{{favorites:'顯示近 30 天仍有紀錄的收藏',all:'近 30 天的刊登，不限地區、房型與預算',viewings:'看房安排與筆記保存在此瀏覽器'}[tab]}</p>}
        <span className="updated">{lastCollectedAt ? '資料更新 '+date(lastCollectedAt) : loading?'資料載入中':'尚無更新時間'}</span>
      </div>
      <StationLines/>
    </div></section>
  </>;
}

const sorts = {station:'近站優先', utilities:'台水台電優先', latest:'最新收錄', rent:'租金低到高', monthly:'每月合計低到高', changes:'最近觀察更新'};
const activities = {all:'全部動態',new:'近7天新收錄',price_drop:'近7天租金下降',changed:'近7天條件更新'};

function Select({label, options, value, onChange}) {
  return <div className="sort-select"><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
    {Object.entries(options).map(([id,name])=><option key={id} value={id}>{name}</option>)}
  </select><ChevronDown size={16}/></div>;
}

export function ResultControls({tab,navigate,total,counts,view,setView,sort,setSort,activityMode,setActivityMode,
  shown,setShown,showStale,setShowStale,openFilters}) {
  return <div className="controls">
    <div className="results-toolbar">
      <h2>{{match:'為你篩選的房源',all:'已收錄的房源',favorites:'我的收藏'}[tab]}<small aria-live="polite" key={total}>{money(total)} 筆</small></h2>
      <div className="view-switch" data-view={view} aria-label="顯示方式">
        <button aria-pressed={view==='list'} onClick={()=>setView('list')}><List size={18}/>清單</button>
        <button aria-pressed={view==='map'} onClick={()=>setView('map')}><MapIcon size={17}/>地圖</button>
      </div>
      <Select label="排序方式" value={sort} options={sorts} onChange={setSort}/>
      <button className="mobile-filter-button" onClick={openFilters}><SlidersHorizontal size={16}/>{tab==='match'?'篩選':'搜尋'}</button>
    </div>
    <div className="activity-toolbar">
      {tab!=='favorites' && <div className="status-controls" role="group" aria-label="物件狀態圖例與開關">
        {tab==='match' && [['match','符合條件'],['pending','待確認']].map(([id,label])=>
          <label className={`status-toggle ${id}`} key={id}>
            <i className="legend-dot"/>{label} <span>{counts[id]}</span>
            <input type="checkbox" role="switch" aria-label={label} checked={shown[id]} onChange={e=>setShown({...shown,[id]:e.target.checked})}/>
          </label>
        )}
        <button className="all-data-toggle" aria-pressed={tab==='all'} onClick={()=>navigate(tab==='all'?'match':'all')}>
          <i className="legend-dot"/>{tab==='all'?'返回篩選結果':'近 30 天'}
        </button>
      </div>}
      <Select label="房源動態" value={activityMode} options={activities} onChange={setActivityMode}/>
      {tab==='match' ? <label className="stale-control"><input type="checkbox" checked={showStale} onChange={e=>setShowStale(e.target.checked)}/>包含 7 天以上未確認的房源</label>
        : <span className="status-legend">綠色符合條件、黃色待確認、灰色已排除</span>}
    </div>
  </div>;
}
