// v1.10.90 (#326) - every business numbers on its own: src/utils/autoSeries.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { initialsOf, freePrefix, planOwnSeries } from '../src/utils/autoSeries.js';
import { businessKeyOf, numberFormatProblem, getFinancialYearLabel } from '../src/utils.js';

const A = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
const B = { businessName: 'DiceCodes Retail', gstin: '29ABCDE1234F2ZV' };
const C = { businessName: 'Kaveri' }; // no GSTIN
const kA = businessKeyOf(A), kB = businessKeyOf(B), kC = businessKeyOf(C);

test('initials: two characters', () => {
  assert.equal(initialsOf('DiceCodes Retail'), 'DR');
  assert.equal(initialsOf('Kaveri'), 'KA');
  assert.equal(initialsOf(''), 'BX');
  assert.equal(initialsOf('Sri Ram Traders Pvt Ltd'), 'SR');
});

test('freePrefix skips prefixes already taken', () => {
  assert.equal(freePrefix('DiceCodes Retail', (p) => (p === 'DR' ? 'taken' : '')), 'DI');
  assert.equal(freePrefix('DiceCodes Retail', () => ''), 'DR');
});

test('one business, or only one on the shared series: nothing changes', () => {
  assert.deepEqual(planOwnSeries({ companies: [A] }).add, {});
  assert.deepEqual(planOwnSeries({ companies: [A, B], seriesMap: { [kB]: { brandPrefix: 'XY' } } }).add, {});
});

test('two on the shared series: the one with more invoices keeps it, the other gets its initials', () => {
  const bills = { [kA]: 3, [kB]: 40 };
  const r = planOwnSeries({ companies: [A, B], shared: { brandPrefix: '' }, billsOf: (k) => bills[k] || 0, activeKey: kA });
  assert.equal(r.owner, kB);
  assert.deepEqual(Object.keys(r.add), [kA]);
  assert.equal(r.add[kA].brandPrefix, 'DI'); // "DiceCodes" has one word: D + I
  assert.equal(r.notice[kA], 'DI');
  assert.equal(r.add[kA].startNumber, 1);
});

test('a tie goes to the open business; a saved owner is kept', () => {
  assert.equal(planOwnSeries({ companies: [A, B], activeKey: kB }).owner, kB);
  assert.equal(planOwnSeries({ companies: [A, B], activeKey: kB, ownerKey: kA }).owner, kA);
});

test('three businesses get three different prefixes, none the shared one', () => {
  const r = planOwnSeries({ companies: [A, B, C], shared: { brandPrefix: 'DR' }, activeKey: kA, ownerKey: kA });
  const prefixes = Object.values(r.add).map((s) => s.brandPrefix);
  assert.equal(prefixes.length, 2);
  assert.equal(new Set(prefixes).size, 2);
  assert.ok(!prefixes.includes('DR'));
  assert.ok(r.add[kC]);
});

test('the new series fits the GST portal 16 characters', () => {
  const r = planOwnSeries({ companies: [A, B], shared: { padDigits: 6, showFinYear: true, fyStyle: 'full' }, ownerKey: kA });
  assert.equal(numberFormatProblem(r.add[kB], { nextInvoice: 1, own: true, fyLabel: getFinancialYearLabel() }), '');
});
