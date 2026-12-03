// v1.10.88 - "New on this screen" (utils/screenNews.js): once per screen per
// version, never on the first day, never when switched off.
// Run: node --test scripts/screen-news-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenNewsDue, SCREEN_NEWS } from '../src/utils/screenNews.js';

const news = { version: '2.0.0', screens: { dashboard: ['a', 'b'], new: ['c', 'd'] } };
const ctx = { firstDay: '2026-11-01', today: '2026-12-05', appVersion: '2.0.0' };

test('shows once per screen, then remembers it', () => {
  const r = screenNewsDue({}, 'dashboard', ctx, news);
  assert.deepEqual(r.items, ['a', 'b']);
  assert.deepEqual(r.state, { version: '2.0.0', seen: ['dashboard'] });
  assert.equal(screenNewsDue(r.state, 'dashboard', ctx, news), null);
  assert.deepEqual(screenNewsDue(r.state, 'new', ctx, news).state.seen, ['dashboard', 'new']);
});

test('nothing for a screen that did not change, another version or when off', () => {
  assert.equal(screenNewsDue({}, 'clients', ctx, news), null);
  assert.equal(screenNewsDue({}, 'dashboard', { ...ctx, appVersion: '2.0.1' }, news), null);
  assert.equal(screenNewsDue({ off: true }, 'dashboard', ctx, news), null);
});

test('a new version starts over and keeps the switch', () => {
  const r = screenNewsDue({ version: '1.9.0', seen: ['dashboard'] }, 'dashboard', ctx, news);
  assert.deepEqual(r.state, { version: '2.0.0', seen: ['dashboard'] });
  assert.deepEqual(r.items, ['a', 'b']);
});

test('the first day marks every screen of this version seen, without showing', () => {
  const first = { ...ctx, firstDay: ctx.today };
  const r = screenNewsDue({}, 'dashboard', first, news);
  assert.equal(r.items, null);
  assert.deepEqual(r.state.seen, ['dashboard', 'new']);
  assert.equal(screenNewsDue(r.state, 'dashboard', first, news), null, 'once is enough');
  assert.equal(screenNewsDue(r.state, 'dashboard', ctx, news), null, 'and the next day it stays seen');
  assert.equal(screenNewsDue({}, 'dashboard', { ...ctx, firstDay: '9999-12-31' }, news).items, null, 'test runs');
  assert.equal(screenNewsDue({}, 'dashboard', { ...ctx, firstDay: undefined }, news).items, null);
});

test('broken state is ignored', () => {
  assert.deepEqual(screenNewsDue([1], 'dashboard', ctx, news).items, ['a', 'b']);
  assert.deepEqual(screenNewsDue({ version: '2.0.0', seen: 'x' }, 'dashboard', ctx, news).items, ['a', 'b']);
});

test('the shipped bullets: 2-5 a screen, 90 characters at most', () => {
  for (const [id, list] of Object.entries(SCREEN_NEWS.screens)) {
    assert.ok(list.length >= 2 && list.length <= 5, id);
    for (const b of list) assert.ok([...b].length <= 90, `${id}: ${b}`);
  }
});
