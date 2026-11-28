// v1.10.88 - GST 2.0 rules: the CGST/SGST paisa split, PIN code vs state for
// the e-invoice, and the date-based warnings (old 12% / 28%, cess, the IRP's
// 30-day limit).
//
// Run: `node --test scripts/gst-rules-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeInvoiceTotals, splitLineTax, GST_SPLIT_EXACT, COUNTRIES } from '../src/utils.js';
import { orderRates, rateLabel, oldRateNote, cessNote, lineRateNote, CESS_NIL_NOTE } from '../src/utils/gstRateRules.js';
import { statesForPin, pinStateNote } from '../src/utils/pinStates.js';
import { daysOld, einvoiceWarnings, buildEInvoice, TOO_OLD_NOTE } from '../src/utils/einvoice.js';

const KA = { country: 'India', state: 'Karnataka', gstin: '29ABCDE1234F1ZW' };
const sameState = { client: { state: 'Karnataka' }, details: { placeOfSupply: 'Karnataka' }, showGST: true };
const totals = (items, invoiceOptions = {}) => computeInvoiceTotals({ items, profile: KA, ...sameState, invoiceOptions });
const p = (n) => Math.round(n * 100);

test('paisa split: a new invoice adds CGST + SGST up to its tax exactly', () => {
  // 100.10 at 5% = 5.005 -> tax 5.01 (odd paisa)
  const t = totals([{ quantity: 1, rate: 100.1, taxPercent: 5 }], { gstSplit: GST_SPLIT_EXACT });
  assert.deepEqual([t.cgst, t.sgst], [2.51, 2.5]);
  assert.equal(p(t.cgst) + p(t.sgst), p(t.total - t.taxableAmount));
});

test('paisa split: an invoice saved before keeps its old split', () => {
  const t = totals([{ quantity: 1, rate: 100.1, taxPercent: 5 }]);
  assert.equal(t.cgst, t.sgst, 'no gstSplit: both halves as before');
  assert.equal(t.total, 105.11, 'the total never changed');
});

test('paisa split: even tax is unchanged, UTGST takes the rest', () => {
  const even = totals([{ quantity: 1, rate: 1000, taxPercent: 18 }], { gstSplit: GST_SPLIT_EXACT });
  assert.deepEqual([even.cgst, even.sgst], [90, 90]);
  const ut = computeInvoiceTotals({
    items: [{ quantity: 1, rate: 100.1, taxPercent: 5 }], profile: { country: 'India', state: 'Chandigarh' },
    client: { state: 'Chandigarh' }, details: { placeOfSupply: 'Chandigarh' }, showGST: true, invoiceOptions: { gstSplit: GST_SPLIT_EXACT },
  });
  assert.deepEqual([ut.cgst, ut.sgst, ut.utgst], [2.51, 0, 2.5]);
});

test('paisa split: the GST return lines add up to the printed CGST and SGST', () => {
  const items = [{ quantity: 1, rate: 1000.3, taxPercent: 18 }, { quantity: 10, rate: 40, taxPercent: 5 }];
  const t = totals(items, { gstSplit: GST_SPLIT_EXACT });
  const sum = items.map((it) => splitLineTax(it, false)).reduce((a, x) => ({ c: a.c + x.cgst, s: a.s + x.sgst }), { c: 0, s: 0 });
  assert.deepEqual([p(sum.c) / 100, p(sum.s) / 100], [t.cgst, t.sgst]);
  assert.deepEqual([t.cgst, t.sgst], [100.03, 100.02]);
});

test('rates: 1.5% is offered, 12% and 28% come last and are marked old', () => {
  const india = COUNTRIES[0].taxRates;
  assert.ok(india.includes(1.5));
  const ordered = orderRates(india);
  assert.deepEqual(ordered.slice(-2), [12, 28]);
  assert.equal(rateLabel(28), '28% (old)');
  assert.equal(rateLabel(18), '18%');
  assert.equal(rateLabel(12, false), '12%', 'outside India 12% is not old');
  assert.deepEqual(orderRates([0, 12, 18], false), [0, 12, 18]);
});

test('old rate note: by the invoice date, goods only for 12%', () => {
  assert.equal(oldRateNote({ taxPercent: 28, hsn: '8703', date: '2026-01-31' }), '');
  assert.match(oldRateNote({ taxPercent: 28, hsn: '8703', date: '2026-02-01' }), /28% was removed from 1 Feb 2026/);
  assert.equal(oldRateNote({ taxPercent: 12, hsn: '6109', date: '2025-09-21' }), '');
  assert.match(oldRateNote({ taxPercent: 12, hsn: '6109', date: '2025-09-22' }), /12% was removed for goods/);
  assert.equal(oldRateNote({ taxPercent: 12, hsn: '998314', date: '2026-10-01' }), '', 'a service at 12%: no note');
  assert.equal(oldRateNote({ taxPercent: 18, hsn: '6109', date: '2026-10-01' }), '');
});

test('cess note: from 1 Feb 2026', () => {
  assert.equal(cessNote({ cessPercent: 12, date: '2026-01-31' }), '');
  assert.equal(cessNote({ cessPercent: 12, date: '2026-02-01' }), CESS_NIL_NOTE);
  assert.equal(cessNote({ cessPercent: 0, date: '2026-10-01' }), '');
  assert.match(lineRateNote({ taxPercent: 28, cessPercent: 15, hsn: '2402' }, '2026-03-01'), /28%.*cess is nil/);
});

test('PIN codes: the IRP ranges, overlaps included', () => {
  assert.deepEqual(statesForPin('560001'), ['29']);
  assert.deepEqual(statesForPin('160017').sort(), ['03', '04']);
  assert.deepEqual(statesForPin('110001'), ['07']);
  assert.deepEqual(statesForPin('12345'), [], 'not a PIN code');
  assert.equal(pinStateNote('110001', '07'), '');
  assert.equal(pinStateNote('110001', '03', 'Client'), 'Client: PIN code 110001 is in Delhi, but the state is Punjab. Check the PIN code or the state.');
  assert.equal(pinStateNote('160017', '04'), '', 'Chandigarh shares 160 with Punjab');
  assert.equal(pinStateNote('999999', '96'), '', 'abroad: no check');
  assert.equal(pinStateNote('', '29'), '');
});

test('IRP 30 days: only with the Rs 10 crore tick', () => {
  assert.equal(daysOld('2026-10-01', '2026-11-28'), 58);
  assert.equal(daysOld('2026-10-29', '2026-11-28'), 30);
  const base = { sPin: '560001', sStcd: '29', bPin: '560025', bStcd: '29', today: '2026-11-28' };
  assert.deepEqual(einvoiceWarnings({ ...base, isoDate: '2026-10-01', tenCrore: false }), []);
  assert.deepEqual(einvoiceWarnings({ ...base, isoDate: '2026-10-29', tenCrore: true }), [], '30 days is still fine');
  const w = einvoiceWarnings({ ...base, isoDate: '2026-10-28', tenCrore: true });
  assert.equal(w.length, 1);
  assert.ok(w[0].startsWith(TOO_OLD_NOTE));
});

test('e-invoice: warnings never stop the file', () => {
  const client = { name: 'Lotus Traders', gstin: '29AAACL1234K1ZK', address: '4 Brigade Road', city: 'Bengaluru', pin: '110001', state: 'Karnataka', country: 'India' };
  const seller = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW', address: '12 MG Road', city: 'Bengaluru', pin: '560001', state: 'Karnataka', country: 'India', aatoAbove10Cr: true };
  const items = [{ name: 'Steel tiffin', hsn: '7323', quantity: 1, rate: 1000, taxPercent: 18, unit: 'Pcs' }];
  const invoiceOptions = { showGST: true, gstSplit: GST_SPLIT_EXACT };
  const details = { placeOfSupply: 'Karnataka', invoiceNumber: 'INV/1', invoiceDate: '2026-09-01' };
  const t = computeInvoiceTotals({ items, profile: seller, client, details, showGST: true, invoiceOptions });
  const bill = { invoiceNumber: 'INV/1', invoiceDate: '2026-09-01', invoiceType: 'tax-invoice', data: { profile: seller, client, details, items, totals: t, invoiceOptions } };
  const { doc, warnings } = buildEInvoice(bill, { today: '2026-11-28' });
  assert.ok(doc, 'the file is still made');
  assert.equal(warnings.length, 2);
  assert.ok(warnings.some((w) => w.startsWith(TOO_OLD_NOTE)));
  assert.ok(warnings.some((w) => w.startsWith('Client: PIN code 110001 is in Delhi')));
});
