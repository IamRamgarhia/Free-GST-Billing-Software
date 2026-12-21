// v1.10.88 - the printed invoice's per-row CGST / SGST (splitRowsGst): every
// row's halves add up to its tax, and the columns add up to the totals block.
//
// Run: `node --test scripts/gst-row-split-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeInvoiceTotals, splitRowsGst, GST_SPLIT_EXACT } from '../src/utils.js';

const KA = { country: 'India', state: 'Karnataka', gstin: '29ABCDE1234F1ZW' };
const at = (state) => ({ client: { state }, details: { placeOfSupply: state }, showGST: true });
const totals = (items, invoiceOptions = { gstSplit: GST_SPLIT_EXACT }, profile = KA, place = 'Karnataka') =>
  computeInvoiceTotals({ items, profile, ...at(place), invoiceOptions });
const p = (n) => Math.round(n * 100);
const rowTaxes = (items) => items.map((i) => i.quantity * i.rate * i.taxPercent / 100);
const colSum = (rows, k) => rows.reduce((s, r) => s + p(r[k]), 0);

test('row split: an odd-paisa row gives CGST the spare paisa', () => {
  // 100.10 at 5% = 5.005 -> 5.01
  assert.deepEqual(splitRowsGst([5.005]), [{ tax: 5.01, cgst: 2.51, sgst: 2.5 }]);
  assert.deepEqual(splitRowsGst([180]), [{ tax: 180, cgst: 90, sgst: 90 }]);
});

test('row split: odd rows take turns, so the columns equal the totals block', () => {
  const items = [100.1, 100.3, 100.5, 200.1, 999.99].map((rate) => ({ quantity: 1, rate, taxPercent: 5 }));
  const rows = splitRowsGst(rowTaxes(items));
  for (const r of rows) assert.equal(p(r.cgst) + p(r.sgst), p(r.tax), 'each row adds up to its tax');
  const t = totals(items);
  assert.equal(t.exactSplit, true);
  assert.equal(colSum(rows, 'cgst'), p(t.cgst), 'CGST column = totals CGST');
  assert.equal(colSum(rows, 'sgst'), p(t.sgst), 'SGST column = totals SGST');
  assert.equal(colSum(rows, 'tax'), p(t.cgst) + p(t.sgst));
});

test('row split: many rows of mixed rates and quantities', () => {
  const items = Array.from({ length: 97 }, (_, i) => ({ quantity: (i % 7) + 1, rate: 10.07 + i * 3.31, taxPercent: [5, 12, 18, 28][i % 4] }));
  const rows = splitRowsGst(rowTaxes(items));
  const t = totals(items);
  assert.equal(colSum(rows, 'cgst'), p(t.cgst));
  assert.equal(colSum(rows, 'sgst'), p(t.sgst));
  for (const r of rows) assert.ok(Math.abs(p(r.cgst) - p(r.sgst)) <= 1, 'halves never differ by more than a paisa');
});

test('row split: UTGST takes the SGST half on an intra-UT invoice', () => {
  const ch = { country: 'India', state: 'Chandigarh', gstin: '04ABCDE1234F1ZW' };
  const items = [100.1, 100.3, 100.7].map((rate) => ({ quantity: 1, rate, taxPercent: 5 }));
  const rows = splitRowsGst(rowTaxes(items));
  const t = totals(items, { gstSplit: GST_SPLIT_EXACT }, ch, 'Chandigarh');
  assert.equal(t.isIntraUT, true);
  assert.equal(t.sgst, 0);
  assert.equal(colSum(rows, 'cgst'), p(t.cgst));
  assert.equal(colSum(rows, 'sgst'), p(t.utgst));
});

test('row split: IGST is left alone', () => {
  const items = [100.1, 100.3].map((rate) => ({ quantity: 1, rate, taxPercent: 5 }));
  const t = totals(items, { gstSplit: GST_SPLIT_EXACT }, KA, 'Kerala');
  assert.equal(t.isInterstate, true);
  assert.deepEqual([t.cgst, t.sgst, t.utgst], [0, 0, 0]);
  assert.equal(p(t.igst), colSum(splitRowsGst(rowTaxes(items)), 'tax'), 'IGST = the rows\' rounded taxes');
});

test('row split: an invoice without the flag is not marked, so it prints tax / 2 as before', () => {
  const t = totals([{ quantity: 1, rate: 100.1, taxPercent: 5 }], {});
  assert.equal('exactSplit' in t, false);
  assert.equal(t.cgst, t.sgst);
});
