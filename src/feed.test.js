import test from 'node:test';
import assert from 'node:assert/strict';
import { createListingsFeed } from './feed.js';

function response(tag, data, status = 200) {
  return {
    status, ok: status === 200,
    headers: new Headers(tag ? { ETag: tag } : {}),
    reads: 0,
    async json() { this.reads++; return data; },
  };
}

function setup(t, hidden = false) {
  let time = 1000, nextId = 0;
  const timers = new Map(), listeners = new Map();
  const requests = [], queue = [], state = {};
  const page = {
    hidden,
    addEventListener: (event, fn) => listeners.set(event, fn),
    removeEventListener: (event, fn) => { if (listeners.get(event) === fn) listeners.delete(event); },
  };
  const feed = createListingsFeed(patch => Object.assign(state, patch), {
    base: '/rent/', page, now: () => time,
    request(url, options) {
      requests.push({ url, ...options });
      return queue.shift();
    },
    setTimer(fn, ms) {
      timers.set(++nextId, { fn, due: time + ms });
      return nextId;
    },
    clearTimer: id => timers.delete(id),
  });
  t.after(feed.dispose);
  return {
    ...feed, requests, queue, state, timers, listeners,
    visibility(hidden) {
      page.hidden = hidden;
      return listeners.get('visibilitychange')?.();
    },
    async advance(ms) {
      time += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.due <= time && timers.delete(id)) await timer.fn();
      }
    },
  };
}

test('revalidation preserves the same data and advances age without reparsing a 304 or cached 200', async t => {
  const feed = setup(t);
  const first = { listings: [{ id: 'a' }] }, changed = { listings: [] };
  const notModified = response(null, null, 304), cached = response('"a"', first);
  feed.queue.push(response('"a"', first), notModified, cached, response('"b"', changed));
  await feed.start();
  assert.equal(feed.requests[0].url, '/rent/data/listings.json');
  assert.equal(feed.requests[0].cache, 'no-cache');
  assert.deepEqual(feed.requests[0].headers, {});
  await feed.advance(300_000);
  assert.equal(feed.requests[1].headers['If-None-Match'], '"a"');
  assert.equal(feed.state.now, 301_000);
  assert.equal(feed.state.data, first);
  assert.equal(feed.state.error, '');
  await feed.load();
  assert.equal(notModified.reads + cached.reads, 0);
  assert.equal(feed.state.data, first);
  await feed.load();
  assert.equal(feed.state.data, changed);
  assert.equal(feed.timers.size, 1);
});

test('hidden pages do not poll; visibility restores only due refreshes, even without tags', async t => {
  const feed = setup(t, true);
  const data = { listings: [] };
  feed.queue.push(response(null, data), response(null, data), response(null, data));
  await feed.start();
  assert.equal(feed.requests.length, 0);
  await feed.visibility(false);
  await feed.visibility(true);
  await feed.advance(290_000);
  await feed.visibility(false);
  assert.equal(feed.requests.length, 1);
  await feed.advance(10_000);
  assert.equal(feed.requests.length, 2);
  await feed.visibility(true);
  await feed.advance(600_000);
  assert.equal(feed.requests.length, 2);
  await feed.visibility(false);
  assert.equal(feed.requests.length, 3);
  assert.deepEqual(feed.requests[2].headers, {});
});

test('an older snapshot cannot replace a newer list when a cache lags', async t => {
  const feed=setup(t);
  const current={listings:[],generatedAt:'2026-12-28T06:00:00Z'};
  feed.queue.push(response('"current"',current),response('"older"',{listings:[],generatedAt:'2026-12-28T13:45:00+08:00'}));
  await feed.start();
  await feed.load();
  assert.equal(feed.state.data,current);
  assert.match(feed.state.error,/較舊/);
});

test('manual refresh cannot overlap; cleanup aborts and ignores late responses', async t => {
  const feed = setup(t);
  let finish;
  feed.queue.push(new Promise(resolve => { finish = resolve; }));
  const pending = feed.start();
  await feed.load();
  await feed.visibility(true);
  await feed.visibility(false);
  assert.equal(feed.requests.length, 1);
  feed.dispose();
  assert.ok(feed.requests[0].signal.aborted);
  const late = response('"late"', { listings: [] });
  finish(late);
  await pending;
  assert.equal(late.reads, 0);
  assert.equal(feed.state.data, undefined);
  assert.equal(feed.listeners.size + feed.timers.size, 0);
});

test('failed or malformed responses never replace a good snapshot or its ETag', async t => {
  const feed = setup(t);
  const data = { listings: [] };
  feed.queue.push(response(null, null, 304), response('W/"ok"', data),
    response('"broken"', {}), response(null, null, 503), response(null, null, 304));
  await feed.start();
  assert.ok(feed.state.error);
  await feed.load();
  assert.equal(feed.state.data, data);
  assert.equal(feed.state.error, '');
  await feed.load();
  assert.match(feed.state.error, /格式/);
  assert.equal(feed.state.data, data);
  await feed.load();
  assert.ok(feed.state.error);
  assert.equal(feed.state.data, data);
  await feed.load();
  assert.equal(feed.requests.at(-1).headers['If-None-Match'], 'W/"ok"');
  assert.equal(feed.state.error, '');
  assert.equal(feed.state.data, data);
});

test('time out pending body reads and resume the normal cadence without losing usable data', async t => {
  const feed = setup(t);
  const data = { listings: [] };
  const slow = response('"slow"', null);
  slow.json = () => new Promise((resolve, reject) => {
    feed.requests.at(-1).signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
  feed.queue.push(response('"ok"', data), slow, response(null, null, 304));
  await feed.start();
  const pending = feed.load();
  await Promise.resolve();
  await feed.advance(45_000);
  await pending;
  assert.match(feed.state.error, /逾時/);
  assert.equal(feed.state.data, data);
  assert.equal(feed.state.loading, false);
  await feed.advance(300_000);
  assert.equal(feed.requests.length, 3);
  assert.equal(feed.state.error, '');
});
