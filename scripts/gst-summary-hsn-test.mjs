// v1.10.90 (#302) - the GST summary (GSTR-1 Table 7, B2CS) and the HSN summary
// (Table 12) of the same 5% sales must show the same taxable value, CGST and
// SGST, and both must equal the invoices' own totals. They used to differ by a
// few paise: each HSN row was rounded on its own from unrounded line values,
// while Table 7 was rounded once.
//
// Run: `node --test scripts/gst-summary-hsn-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeInvoiceTotals, GST_SPLIT_EXACT } from '../src/utils.js';
import { buildGstr1Json } from '../src/utils/gstr1Build.js';
import { hsnSummary } from '../src/utils/gstr1Json.js';

const KA = 'Karnataka';
const profile = { country: 'India', state: KA, gstin: '29ABCDE1234F1ZW', name: 'DiceCodes' };
const p = (n) => Math.round(n * 100);

// 60 cash bills at 5%, 1-6 lines each, 9 HSN codes, odd-paisa rates; every
// third bill tax-inclusive (its taxable values have more than 2 decimals).
let seed = 302;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const HSN = ['4820', '4802', '9608', '3926', '4817', '9609', '8214', '4823', '9610'];
const bills = Array.from({ length: 60 }, (_, b) => {
  const taxInclusive = b % 3 === 0;
  const items = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => ({
    name: 'Item', hsn: HSN[Math.floor(rnd() * HSN.length)], unit: 'Nos',
    quantity: 1 + Math.floor(rnd() * 12), rate: Math.round(rnd() * 90000) / 100 + 0.07, taxPercent: 5, discount: 0,
  }));
  const where = { client: { name: 'Cash', state: KA }, details: { placeOfSupply: KA } };
  const totals = computeInvoiceTotals({ items, profile, ...where, showGST: true, taxInclusive, invoiceOptions: { gstSplit: GST_SPLIT_EXACT } });
  return {
    id: `b${b}`, invoiceType: 'tax-invoice', invoiceNumber: `DC-${b + 1}`, invoiceDate: '2026-12-10', totalAmount: totals.total,
    data: { profile, ...where, items, taxInclusive, invoiceOptions: { gstSplit: GST_SPLIT_EXACT }, totals },
  };
});

test('#302: Table 7 (5%) = HSN summary total = the invoices themselves', () => {
  const file = buildGstr1Json({ gstin: profile.gstin, fp: '122026', bills, docBills: bills });
  assert.equal(file.b2cs.length, 1, 'one Table 7 row: intra-state, Karnataka, 5%');
  const t7 = file.b2cs[0];
  const hsn = hsnSummary(bills).rows;
  assert.ok(hsn.length > 5, 'several HSN rows');
  const hsnTotal = (k) => hsn.reduce((s, r) => s + p(r[k]), 0);
  const inv = (k) => bills.reduce((s, b) => s + p(b.data.totals[k]), 0);

  assert.equal(p(t7.txval), hsnTotal('txval'), 'taxable value');
  assert.equal(p(t7.camt), hsnTotal('camt'), 'CGST');
  assert.equal(p(t7.samt), hsnTotal('samt'), 'SGST');
  assert.equal(p(t7.txval), inv('taxableAmount'), 'taxable value = the invoices');
  assert.equal(p(t7.camt), inv('cgst'), 'CGST = the invoices');
  assert.equal(p(t7.samt), inv('sgst'), 'SGST = the invoices');
  // And the JSON's HSN table carries the same rows.
  const jsonHsn = file.hsn.hsn_b2c || file.hsn.data || [];
  assert.equal(jsonHsn.reduce((s, r) => s + p(r.camt), 0), hsnTotal('camt'), 'JSON HSN CGST');
});
