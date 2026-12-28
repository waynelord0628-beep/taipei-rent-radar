import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, Images } from 'lucide-react';
import './photos.css';

export function ListingPhotos({ item, onOpen }) {
  return <Album key={item.primaryId || item.id} item={item} mode="listing" onOpen={onOpen}/>;
}

export function ComparePhotos({ item }) {
  return <Album key={item.primaryId || item.id} item={item} mode="compare"/>;
}

export function Gallery({ item, initialIndex = 0 }) {
  return <Album key={item.id} item={item} mode="detail" initialIndex={initialIndex}/>;
}

function Album({ item, mode, initialIndex = 0, onOpen }) {
  const images = item.images || [];
  const [index, setIndex] = useState(initialIndex);
  const [failed, setFailed] = useState(null);
  const thumbs = useRef(null);
  const gesture = useRef(null);
  const swiped = useRef(false);
  const detail = mode === 'detail';
  const multiple = images.length > 1;
  const current = images[index] ? index : 0;
  const src = images[current];

  useEffect(() => {
    // Scroll only the thumbnail strip, never the enclosing detail dialog.
    const strip = thumbs.current;
    if (!strip) return;
    const thumb = strip.children[current];
    const left = thumb.offsetLeft - strip.scrollLeft;
    if (left < 0) strip.scrollLeft += left;
    else if (left + thumb.offsetWidth > strip.clientWidth) {
      strip.scrollLeft += left + thumb.offsetWidth - strip.clientWidth;
    }
  }, [current, multiple]);

  if (!src) return detail ? <p className="no-photo">尚未取得此物件照片，可前往原文查看。</p> : null;
  const move = delta => setIndex((current + delta + images.length) % images.length);
  function handleKeys(event) {
    if (!multiple || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') move(-1);
    else if (event.key === 'ArrowRight') move(1);
    else return;
    event.preventDefault();
    if (thumbs.current?.contains(event.target)) {
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      thumbs.current.children[(current + delta + images.length) % images.length].focus({ preventScroll: true });
    }
  }
  function startSwipe(event) {
    swiped.current = false;
    gesture.current = multiple && event.isPrimary && event.pointerType !== 'mouse'
      ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  }
  function endSwipe(event) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    swiped.current = true;
    move(dx < 0 ? 1 : -1);
  }
  const image = failed === src
    ? <span className="album-error"><ImageOff size={22}/>第 {current + 1} 張照片暫時無法載入</span>
    : <img key={src} className="album-image" src={import.meta.env.BASE_URL + src}
        alt={`${item.title}的第 ${current + 1} 張房間原圖`} loading={detail ? 'eager' : 'lazy'}
        decoding="async" draggable={false} onError={() => setFailed(src)}/>;
  return <div className={{ listing: 'listing-photo', detail: 'photo-gallery', compare: 'compare-photo' }[mode]}
    role="group" aria-label={detail ? '房間照片' : `${item.title}的照片`} onKeyDown={handleKeys}>
    <div className="album-frame" tabIndex={!onOpen && multiple ? 0 : undefined}
      onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={() => { gesture.current = null; }}
      onClickCapture={event => {
        // A touch swipe may still dispatch a click; don't also open the listing.
        if (swiped.current && event.detail) {
          event.stopPropagation();
          swiped.current = false;
        }
      }}>
      {onOpen ? <button type="button" className="album-open" onClick={() => onOpen(item, current)}
        aria-label={`查看${item.title}的照片`}>{image}</button> : image}
      {multiple && <>
        <button type="button" className="album-prev" aria-label="上一張照片" onClick={() => move(-1)}><ChevronLeft size={20}/></button>
        <button type="button" className="album-next" aria-label="下一張照片" onClick={() => move(1)}><ChevronRight size={20}/></button>
      </>}
      <span className="album-count" aria-live="polite" aria-atomic="true"><Images size={15}/>{current + 1}/{images.length}</span>
    </div>
    {detail && multiple && <div className="album-thumbs" ref={thumbs}>
      {images.map((path, i) => <button type="button" key={path} onClick={() => setIndex(i)}
        aria-label={`查看第 ${i + 1} 張照片`} aria-pressed={current === i}>
        <img src={import.meta.env.BASE_URL + path} loading="lazy" decoding="async" alt=""/>
      </button>)}
    </div>}
    {detail && <p className="hint">照片來自此房源原文，保留來源浮水印。</p>}
  </div>;
}
