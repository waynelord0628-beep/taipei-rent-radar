const POLL_INTERVAL = 5 * 60_000;
const REQUEST_TIMEOUT = 45_000;

export function createListingsFeed(onChange, {
  base = './', request = fetch, page = document, now = Date.now,
  setTimer = setTimeout, clearTimer = clearTimeout,
} = {}) {
  let data = null, etag = null, nextCheck = 0;
  let active = null, pollId, timeoutId, disposed = false;

  function schedule() {
    clearTimer(pollId);
    if (disposed || page.hidden || active) return;
    const delay = nextCheck - now();
    if (delay <= 0) return load();
    pollId = setTimer(load, delay);
  }

  async function load() {
    if (disposed || page.hidden || active) return;
    clearTimer(pollId);
    const controller = new AbortController();
    active = controller;
    timeoutId = setTimer(() => controller.abort(), REQUEST_TIMEOUT);
    onChange({ loading: true, error: '' });
    let error = '';
    try {
      const response = await request(`${base}data/listings.json`, {
        cache: 'no-cache',
        signal: controller.signal,
        headers: etag ? { 'If-None-Match': etag } : {},
      });
      if (controller.signal.aborted) return;
      // Browsers may return either the 304 or a revalidated 200 with the cached body.
      const unchanged = response.status === 304 && data && etag;
      if (!unchanged) {
        if (!response.ok) throw new Error();
        const tag = response.headers.get('ETag');
        if (!tag || tag !== etag) {
          const next = await response.json();
          if (!Array.isArray(next?.listings)) {
            error = '資料格式無法讀取，請稍後重試。';
          } else if (Date.parse(next.generatedAt) < Date.parse(data?.generatedAt)) {
            error = '收到較舊的資料，未覆蓋目前的清單。';
          } else if (!controller.signal.aborted) {
            data = next;
            etag = tag;
          }
        }
      }
    } catch {
      error = '資料暫時無法讀取，請稍後重試。';
    } finally {
      clearTimer(timeoutId);
      active = null;
      if (!disposed) {
        if (controller.signal.aborted) error = '資料讀取逾時，請稍後重試。';
        const checkedAt = now();
        nextCheck = checkedAt + POLL_INTERVAL;
        onChange({ data, loading: false, error, now: checkedAt });
        schedule();
      }
    }
  }

  function start() {
    if (disposed) return;
    page.addEventListener('visibilitychange', schedule);
    return schedule();
  }

  function dispose() {
    disposed = true;
    page.removeEventListener('visibilitychange', schedule);
    clearTimer(pollId);
    clearTimer(timeoutId);
    active?.abort();
  }

  return { start, load, dispose };
}
