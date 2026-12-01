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
