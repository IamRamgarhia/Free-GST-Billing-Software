// v1.10.88 (#180 part 2) - TDS on purchase bills: section and rate from what
// is paid for and who is paid, the yearly limits, the no-PAN rate and the
// quarterly summary for the CA (src/utils/tdsRules.js).
//
// Run: `node --test scripts/tds-rules-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickTds, noPanRate, payeeTypeOf, validPan, tdsDue, yearSoFar, payeeKey, purchaseTdsFor, caSummaryRows, kindOfSection, panOfForm, noPanTcsRate, tcsRateFor, clientPan, tcsNoPanApplies } from '../src/utils/tdsRules.js';
import { TDS_SECTIONS_2025 } from '../src/utils.js';

const PERSON = 'ABCPE1234F'; // 4th letter P: an individual
const COMPANY = 'ABCCE1234F'; // 4th letter C: a company
const D = '2026-10-01'; // under the Income-tax Act, 2025
const OLD = '2026-03-15'; // under the 1961 Act

test('2025 Act rates and limits match the Act as amended by the Finance Act 2026', () => {
  const r = (c) => TDS_SECTIONS_2025.find((s) => s.code === c);
  assert.deepEqual([r('393-6i-ind').rate, r('393-6i-oth').rate, r('393-6i-ind').single, r('393-6i-ind').yearly], [1, 2, 30000, 100000]);
  assert.deepEqual([r('393-6iii-prof').rate, r('393-6iii-tech').rate, r('393-6iii-prof').yearly], [10, 2, 50000]);
  assert.deepEqual([r('393-2ii-lb').rate, r('393-2ii-pm').rate, r('393-2ii-lb').monthly], [10, 2, 50000]);
  assert.deepEqual([r('393-1ii').rate, r('393-1ii').yearly], [2, 20000]);
  assert.deepEqual([r('393-8ii').rate, r('393-8ii').above], [0.1, 5000000]);
  for (const s of TDS_SECTIONS_2025) if (s.code !== 'custom') assert.ok(s.src, `${s.code} has a source`);
});

test('PAN: valid shape and who holds it', () => {
  assert.equal(validPan(PERSON), true);
  assert.equal(validPan('ABC123'), false);
  assert.equal(payeeTypeOf(PERSON), 'ind');
  assert.equal(payeeTypeOf('ABCHE1234F'), 'ind'); // HUF
  assert.equal(payeeTypeOf(COMPANY), 'other');
  assert.equal(payeeTypeOf('ABCFE1234F'), 'other'); // firm
  assert.equal(payeeTypeOf(''), '');
  assert.equal(panOfForm({ supplierGstin: `29${COMPANY}1Z5` }), COMPANY);
  assert.equal(panOfForm({ supplierPan: 'abcpe1234f', supplierGstin: `29${COMPANY}1Z5` }), PERSON);
});

test('section and rate from the payment and the payee (2025 Act)', () => {
  assert.deepEqual(pickTds({ kind: 'contractor', pan: PERSON, date: D }), { section: '393-6i-ind', rate: 1, usualRate: 1, noPan: false });
  assert.equal(pickTds({ kind: 'contractor', pan: COMPANY, date: D }).section, '393-6i-oth');
  assert.equal(pickTds({ kind: 'contractor', pan: COMPANY, payeeType: 'ind', date: D }).rate, 1, 'the user can say who the supplier is');
  assert.deepEqual([pickTds({ kind: 'professional', pan: PERSON, date: D }).section, pickTds({ kind: 'professional', pan: PERSON, date: D }).rate], ['393-6iii-prof', 10]);
  assert.equal(pickTds({ kind: 'technical', pan: COMPANY, date: D }).rate, 2);
  assert.deepEqual([pickTds({ kind: 'rent-building', pan: PERSON, date: D }).section, pickTds({ kind: 'rent-building', pan: PERSON, date: D }).rate], ['393-2ii-lb', 10]);
  assert.equal(pickTds({ kind: 'rent-machinery', pan: PERSON, date: D }).rate, 2);
  assert.equal(pickTds({ kind: 'commission', pan: PERSON, date: D }).section, '393-1ii');
  assert.equal(pickTds({ kind: 'goods', pan: COMPANY, date: D }).rate, 0.1);
  assert.equal(pickTds({ kind: 'nothing', pan: PERSON, date: D }), null);
});

test('before 1 April 2026 the same payment gets its 1961 Act section', () => {
  assert.deepEqual([pickTds({ kind: 'contractor', pan: COMPANY, date: OLD }).section, pickTds({ kind: 'contractor', pan: COMPANY, date: OLD }).rate], ['194C-co', 2]);
  assert.equal(pickTds({ kind: 'contractor', pan: PERSON, date: OLD }).section, '194C');
  assert.equal(pickTds({ kind: 'professional', pan: PERSON, date: OLD }).section, '194J');
  assert.equal(pickTds({ kind: 'goods', pan: PERSON, date: OLD }).section, '194Q');
  assert.equal(pickTds({ kind: 'goods', date: OLD }).rate, 5, '206AA: 5% for 194Q without a PAN');
});

test('no PAN: 5% for purchase of goods and e-commerce, 20% otherwise, never below the usual rate', () => {
  assert.equal(noPanRate('393-6iii-prof', 10), 20);
  assert.equal(noPanRate('393-8ii', 0.1), 5);
  assert.equal(noPanRate('393-8v', 0.1), 5);
  assert.equal(noPanRate('393-2-17', 30), 30);
  const c = pickTds({ kind: 'contractor', date: D });
  assert.deepEqual([c.rate, c.noPan, c.usualRate], [20, true, 2]);
  assert.equal(pickTds({ kind: 'goods', pan: 'BAD', date: D }).rate, 5);
  assert.equal(pickTds({ kind: 'non-resident', date: D }).noPan, false, 'non-resident rates are left to the CA');
});

test('contractor: Rs 30,000 a bill or Rs 1,00,000 a year', () => {
  const s = '393-6i-ind';
  assert.equal(tdsDue({ section: s, rate: 1, taxable: 25000, date: D }).due, false);
  assert.match(tdsDue({ section: s, rate: 1, taxable: 25000, date: D }).note, /No TDS yet/);
  assert.deepEqual([tdsDue({ section: s, rate: 1, taxable: 35000, date: D }).base, tdsDue({ section: s, rate: 1, taxable: 35000, date: D }).amount], [35000, 350]);
  // Earlier small bills of Rs 80,000 had no TDS; this one takes the year past Rs 1 lakh.
  const crossed = tdsDue({ section: s, rate: 1, taxable: 25000, soFar: { total: 80000, untaxed: 80000 }, date: D });
  assert.deepEqual([crossed.base, crossed.amount], [105000, 1050]);
  assert.match(crossed.note, /earlier bills/);
  // A bill over Rs 30,000 that also crosses the year takes the earlier ones too.
  assert.equal(tdsDue({ section: s, rate: 1, taxable: 40000, soFar: { total: 70000, untaxed: 70000 }, date: D }).base, 110000);
  // Once past the limit, every bill has TDS on itself.
  assert.equal(tdsDue({ section: s, rate: 1, taxable: 5000, soFar: { total: 150000, untaxed: 0 }, date: D }).amount, 50);
});

test('professional fees: Rs 50,000 a year; commission Rs 20,000 a year', () => {
  assert.equal(tdsDue({ section: '393-6iii-prof', rate: 10, taxable: 45000, date: D }).amount, 0);
  assert.deepEqual([tdsDue({ section: '393-6iii-prof', rate: 10, taxable: 15000, soFar: { total: 40000, untaxed: 40000 }, date: D }).base], [55000]);
  assert.equal(tdsDue({ section: '393-1ii', rate: 2, taxable: 20000, date: D }).amount, 0, 'exactly the limit is not above it');
  assert.equal(tdsDue({ section: '393-1ii', rate: 2, taxable: 20001, date: D }).amount, 400.02);
});

test('rent: above Rs 50,000 for the month', () => {
  assert.equal(tdsDue({ section: '393-2ii-lb', rate: 10, taxable: 50000, date: D }).amount, 0);
  assert.equal(tdsDue({ section: '393-2ii-lb', rate: 10, taxable: 60000, soFar: { total: 500000, untaxed: 500000 }, date: D }).amount, 6000, 'monthly: earlier months do not add up');
});

test('purchase of goods: only the part above Rs 50 lakh in the year', () => {
  assert.equal(tdsDue({ section: '393-8ii', rate: 0.1, taxable: 200000, soFar: { total: 1000000, untaxed: 1000000 }, date: D }).amount, 0);
  const part = tdsDue({ section: '393-8ii', rate: 0.1, taxable: 200000, soFar: { total: 4900000, untaxed: 4900000 }, date: D });
  assert.deepEqual([part.base, part.amount], [100000, 100]);
  assert.equal(tdsDue({ section: '393-8ii', rate: 0.1, taxable: 200000, soFar: { total: 6000000, untaxed: 0 }, date: D }).base, 200000);
});

test('bills under the 1961 Act and custom sections: from the first rupee', () => {
  assert.equal(tdsDue({ section: '194C', rate: 1, taxable: 10000, date: OLD }).amount, 100);
  assert.equal(tdsDue({ section: 'custom', rate: 5, taxable: 1000, date: D }).amount, 50);
});

const bill = (o) => ({ kind: 'bill', supplierName: 'Ravi Contractors', supplierGstin: `03${PERSON}1Z5`, taxableAmount: 20000, tdsAmount: 0, tdsSection: '393-6i-ind', date: '2026-05-10', ...o });

test("the year's earlier bills: same payee, same limit, same tax year", () => {
  const key = payeeKey({ gstin: `03${PERSON}1Z5` });
  assert.equal(key, PERSON);
  const list = [
    bill({ id: 'a' }),
    bill({ id: 'b', tdsSection: '393-6i-oth' }), // same serial 6(i)
    bill({ id: 'c', date: '2026-03-20', tdsSection: '194C' }), // last tax year
    bill({ id: 'd', supplierGstin: `03${COMPANY}1Z5` }), // someone else
    bill({ id: 'e', tdsSection: '393-6iii-prof' }), // another limit
    bill({ id: 'f', kind: 'po' }), // an order, not a bill
    bill({ id: 'g', date: '2026-12-01' }), // after this bill
    bill({ id: 'h', tdsAmount: 300, taxableAmount: 30000 }), // had TDS
    bill({ id: 'me' }),
  ];
  assert.deepEqual(yearSoFar(list, { key, section: '393-6i-ind', date: '2026-10-01', excludeId: 'me' }), { total: 70000, untaxed: 40000, count: 3 });
  // A bill that took earlier bills into its TDS (tdsBase above its value) is not counted twice.
  const after = [bill({ id: 'a' }), bill({ id: 'b' }), bill({ id: 'x', taxableAmount: 70000, tdsAmount: 1100, tdsBase: 110000 })];
  assert.equal(yearSoFar(after, { key, section: '393-6i-ind', date: '2026-10-01' }).untaxed, 0);
  // A bill saved below the limit still counts by its "Payment for".
  assert.equal(yearSoFar([bill({ id: 'k', tdsSection: '', tdsKind: 'contractor' })], { key, section: '393-6i-ind', date: '2026-10-01' }).total, 20000);
});

test('purchase form: typed amount wins; no "Payment for" keeps the old first-rupee sum', () => {
  const form = { supplierName: 'Ravi Contractors', supplierGstin: `03${PERSON}1Z5`, date: '2026-10-01', tdsSection: '393-6i-ind', tdsRate: 1, tdsAmountManual: '' };
  assert.equal(purchaseTdsFor({ ...form, tdsAmountManual: '123' }, 10000).amount, 123);
  assert.equal(purchaseTdsFor(form, 10000).amount, 100);
  assert.equal(purchaseTdsFor({ ...form, tdsKind: 'contractor' }, 10000).amount, 0);
  const earlier = [bill({ id: 'a', taxableAmount: 95000 })];
  assert.equal(purchaseTdsFor({ ...form, tdsKind: 'contractor' }, 10000, earlier).amount, 1050);
});

test('kind read back from an older bill\'s section', () => {
  assert.equal(kindOfSection('194C-co'), 'contractor');
  assert.equal(kindOfSection('393-6iii-tech'), 'technical');
  assert.equal(kindOfSection('194I'), 'rent-building');
  assert.equal(kindOfSection('custom'), '');
});

test('quarterly summary for the CA: both Acts, sorted by quarter, section, supplier, date', () => {
  const purchases = [
    { id: '1', tdsSection: '393-6iii-prof', tdsKind: 'professional' },
    { id: '2', tdsSection: '393-6i-oth', tdsBase: 110000 },
    { id: '3', tdsSection: '194C' },
  ];
  const rows = [
    { id: '1', quarter: 'Q3', party: 'Sharma & Co', date: '2026-10-05', pan: PERSON, taxable: 60000, rate: 10, amount: 6000 },
    { id: '2', quarter: 'Q2', party: 'Ravi Contractors', date: '2026-08-01', pan: '', taxable: 70000, rate: 20, amount: 22000 },
    { id: '3', quarter: 'Q4', party: 'Old Bill', date: '2026-03-10', pan: COMPANY, taxable: 50000, rate: 2, amount: 1000 },
  ];
  const out = caSummaryRows(rows, purchases);
  assert.deepEqual(out.map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual([out[0].section2025, out[0].section1961, out[0].base, out[0].noPan, out[0].payment], ['393(1) Sl. 6(i)', '194C', 110000, true, 'Contractor work']);
  assert.deepEqual([out[1].section2025, out[1].section1961, out[1].payment], ['393(1) Sl. 6(iii)', '194J', 'Professional fees']);
  assert.deepEqual([out[2].section2025, out[2].section1961, out[2].base], ['', '194C', 50000]);
});

// v1.10.88 (#180) - TCS from a buyer without a PAN: s.397(2)(b)(ii), "the
// higher of ... twice the rate ... or ... 5%", "not exceeding 20%".
test('TCS without the buyer PAN: twice the rate, at least 5%, at most 20%', () => {
  assert.equal(noPanTcsRate(2), 5); // scrap 2%: twice is 4%, so 5%
  assert.equal(noPanTcsRate(1), 5); // motor vehicle 1%
  assert.equal(noPanTcsRate(5), 10);
  assert.equal(noPanTcsRate(15), 20); // twice is 30%: capped at 20%
  assert.equal(noPanTcsRate(0), 5);
});

test('TCS rate for an invoice: only section 394 rows, only buyers in India', () => {
  const noPan = { name: 'Walk-in', country: 'India' };
  assert.deepEqual(tcsRateFor({ section: '394-4', usualRate: 2, client: noPan }), { noPan: true, rate: 5 });
  // PAN read from the GSTIN, or typed on the client.
  assert.deepEqual(tcsRateFor({ section: '394-4', usualRate: 2, client: { gstin: '27ABCPE1234F1Z5' } }), { noPan: false, rate: 2 });
  assert.deepEqual(tcsRateFor({ section: '394-6', usualRate: 1, client: { pan: 'abcpe1234f' } }), { noPan: false, rate: 1 });
  assert.deepEqual(tcsRateFor({ section: '394-6', usualRate: 1, client: { pan: 'ABC123' } }), { noPan: true, rate: 5 });
  // GST's TCS (CGST 52) and a custom rate are not income-tax TCS.
  assert.deepEqual(tcsRateFor({ section: '52', usualRate: 0.5, client: noPan }), { noPan: false, rate: 0.5 });
  assert.deepEqual(tcsRateFor({ section: 'custom', usualRate: 3, client: noPan }), { noPan: false, rate: 3 });
  // s.397(2)(d): a buyer abroad is left at the usual rate.
  assert.deepEqual(tcsRateFor({ section: '394-4', usualRate: 2, client: { country: 'Nepal' } }), { noPan: false, rate: 2 });
  assert.equal(clientPan({ gstin: '27ABCPE1234F1Z5' }), PERSON);
  assert.equal(tcsNoPanApplies('394-8'), true);
});
