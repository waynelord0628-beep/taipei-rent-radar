import test from 'node:test';
import assert from 'node:assert/strict';
import {inRetentionWindow} from './lifecycle.js';

const now = Date.parse('2026-12-28T06:00:00Z');
const old = '2026-11-28T05:59:59.999Z';
const recent = '2026-12-27T20:45:01.076812+00:00';

test('retain exactly 30 elapsed days regardless of time zone or month length', () => {
  assert.equal(inRetentionWindow({lastSeen:'2026-11-28T14:00:00+08:00'}, now), true);
  assert.equal(inRetentionWindow({lastSeen:old}, now), false);
  assert.equal(inRetentionWindow({firstSeen:'2026-11-28T06:00:00'}, now), true);
  assert.equal(inRetentionWindow({firstSeen:'2026-11-28T06:00:00Z'}, now + 1), false);
});

test('retain the newest observed date on the individual advertisement, not metadata or another source', () => {
  const ad = {firstSeen:old, lastSeen:old, publishedAt:recent, members:[{lastSeen:recent}]};
  assert.equal(inRetentionWindow(ad, now), false);
  assert.equal(inRetentionWindow({...ad, firstSeen:recent}, now), true);
  assert.equal(inRetentionWindow({...ad, lastSeen:recent}, now), true);
  for (const field of ['lastListedAt','lastDetailAt','checkedAt']) {
    assert.equal(inRetentionWindow({...ad, availability:{status:'listed',[field]:recent}}, now), true);
  }
});

test('invalid-page checks cannot extend retention; availability filtering remains independent', () => {
  for (const status of ['unknown','page_missing','closed']) {
    const availability = {status,lastDetailAt:recent,checkedAt:recent};
    assert.equal(inRetentionWindow({lastSeen:old, availability}, now), false);
    assert.equal(inRetentionWindow({lastSeen:recent, availability}, now), true);
    assert.equal(inRetentionWindow({lastSeen:old, availability:{...availability,lastListedAt:recent}}, now), true);
  }
});

test('preserve ads when no valid observation date is known', () => {
  for (const lastSeen of [undefined, null, '', 'invalid', '2026-02-31', '0', false]) {
    assert.equal(inRetentionWindow({lastSeen}, now), true);
  }
  assert.equal(inRetentionWindow({firstSeen:'invalid', lastSeen:old}, now), false);
});
