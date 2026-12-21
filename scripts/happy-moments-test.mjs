// v1.10.88 - the support card's "happy moments": each one shows at most once.
// Run: node --test scripts/happy-moments-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
let events = 0;
globalThis.window = { dispatchEvent: () => { events += 1; } };

const { record, pending, dismiss, HAPPY_KEY } = await import('../src/utils/happyMoments.js');

test('a moment shows once, then never again', () => {
  assert.equal(pending(), null);
  assert.equal(record('gstr1'), true);
  assert.equal(events, 1, 'the Dashboard is told');
  assert.equal(pending(), 'gstr1');
  assert.equal(record('gstr1'), false, 'recording it again changes nothing');
  dismiss('gstr1');
  assert.equal(pending(), null);
  assert.equal(record('gstr1'), false, 'a seen moment never comes back');
});

test('unknown moments and broken storage are ignored', () => {
  assert.equal(record('nope'), false);
  store.set(HAPPY_KEY, '[1,2]');
  assert.equal(pending(), null);
  store.set(HAPPY_KEY, '{oops');
  assert.equal(record('restore'), true);
  assert.equal(pending(), 'restore');
});

// v1.10.88 - the weekly "star or support" window (utils/weeklyAsk.js).
const { askDue } = await import('../src/utils/weeklyAsk.js');
const at = (d, h) => new Date(2026, 11, d, h, 0);

test('weekly ask: mornings only, never on day one', () => {
  assert.equal(askDue({}, at(8, 9)), false, 'no first day stored yet');
  assert.equal(askDue({ firstDay: '2026-12-08' }, at(8, 9)), false, 'not on the first day');
  assert.equal(askDue({ firstDay: '2026-12-07' }, at(8, 9)), true);
  assert.equal(askDue({ firstDay: '2026-12-07' }, at(8, 4)), false, 'not before 5 am');
  assert.equal(askDue({ firstDay: '2026-12-07' }, at(8, 12)), false, 'not from noon');
});

test('weekly ask: once a week, monthly after "Already did"', () => {
  const s = { firstDay: '2026-11-01', shownOn: '2026-12-01' };
  assert.equal(askDue(s, at(7, 9)), false, '6 days later: not yet');
  assert.equal(askDue(s, at(8, 9)), true, '7 days later');
  assert.equal(askDue(s, at(11, 10)), true, 'no morning that week: the next morning it opens');
  assert.equal(askDue({ ...s, starDone: true }, at(8, 9)), false, 'starred: not weekly');
  assert.equal(askDue({ ...s, starDone: true }, at(31, 9)), true, 'starred: after 30 days');
});
