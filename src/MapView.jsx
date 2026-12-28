import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {costUncertain} from './costs';
import { money } from './data';
import { monthlyCost, costBreakdown } from './decision';
import {targetStations,primaryStations,metroReference} from './metro';
import {mapGroups, hasPosition} from './results';

const statusLabels = {match:'符合條件',pending:'待確認',excluded:'已排除'};
const price = item=>item.rent==null?'待確認':`${costUncertain(item)?'≥':''}$${money(monthlyCost(item))}`;

function popupFor(homes, onOpen) {
  const popup=document.createElement('div');
  popup.className='map-popup';
  if(homes.length>1) {
    const text=document.createElement('p');
    const same=homes.every(h=>h.location.lat===homes[0].location.lat && h.location.lng===homes[0].location.lng);
    text.textContent=same ? `同一標記有 ${homes.length} 筆，請核對是否為重刊。` : `附近共 ${homes.length} 筆，可放大地圖查看。`;
    popup.append(text);
  }
  for(const item of homes) {
    const heading=document.createElement('strong');
    heading.textContent=item.title;
    const detail=document.createElement('p');
    detail.textContent=`${statusLabels[item.assessment.status]} · ${item.district} · ${item.subsidy} · ${costBreakdown(item)}`;
    const action=document.createElement('button');
    action.textContent=`${price(item)} · 查看物件與照片`;
    action.addEventListener('click',()=>onOpen(item));
    popup.append(heading,detail,action);
  }
  return popup;
}

export default function MapView({ items, onOpen }) {
  const element = useRef(null), map = useRef(null), markers = useRef(null);
  useEffect(() => {
    const instance = L.map(element.current, {scrollWheelZoom:false,zoomAnimation:false}).setView([25.0628632,121.5197213],14);
    map.current = instance;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(instance);
    targetStations.forEach(station=>{
      const point=station.exits[0],primary=primaryStations.includes(station.name);
      L.circleMarker([point.lat,point.lng],{radius:primary?8:6,color:primary?'#a33e45':'#426587',fillColor:primary?'#a33e45':'#426587',fillOpacity:1,weight:2}).addTo(instance).bindTooltip(`${station.name}站${station.name==='大橋頭'?'（西側站界）':''}`,{permanent:primary,direction:'top',className:'station-tooltip'});
    });
    markers.current=L.layerGroup().addTo(instance);
    return () => {instance.remove();map.current=null;};
  },[]);
  useEffect(() => {
    if (!map.current || !markers.current) return;
    const instance=map.current, layer=markers.current;
    const points=items.filter(hasPosition).map(x=>x.location);
    if(points.length) instance.fitBounds(L.latLngBounds([...points,[25.0628632,121.5197213]]),{padding:[45,45],maxZoom:15,animate:false});
    function renderMarkers() {
      layer.clearLayers();
      for(const homes of mapGroups(items,point=>instance.project(point))) {
        const item=homes[0], group=homes.length>1;
        const label=document.createElement('div');
        label.className='map-price '+(group?'cluster':item.assessment.status);
        label.textContent=group?`${homes.length} 筆`:price(item);
        const title=group?`查看附近 ${homes.length} 筆刊登`:item.title;
        const icon=L.divIcon({className:'price-marker',html:label,iconSize:[90,32],iconAnchor:[45,16]});
        L.marker(item.location,{title,icon}).addTo(layer).bindPopup(()=>popupFor(homes,onOpen),{maxHeight:220});
      }
    }
    renderMarkers();
    instance.on('zoomend',renderMarkers);
    return ()=>{instance.off('zoomend',renderMarkers);};
  },[items,onOpen]);
  const located=items.filter(hasPosition).length;
  return <section className="map-shell" aria-label="房源地圖"><div className="map-caption"><strong>七站生活圈，民權西路／雙連優先</strong><span>{located}／{items.length} 筆有來源座標</span></div><div ref={element} className="map-canvas"/><p className="map-note">紅點是民權西路、雙連；藍點是其餘目標站，西側以大橋頭為站點界。標價包含租金、已知管理費及已知固定月費，≥ 表示有費用待確認；用量計費另計。房源位置依來源提供，仍需確認門牌；直線站距不是步行距離。<a href={metroReference.coordinateSource} target="_blank" rel="noreferrer">北捷出入口資料</a>。地圖資料 © OpenStreetMap contributors。</p></section>;
}
