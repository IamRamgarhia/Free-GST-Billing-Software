// v1.10.88 - New Invoice line hints and the client dues chip
// (src/utils/lineHints.js, unpaidInvoices in src/utils/clientLedger.js).
// Run: node --test scripts/line-hints-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastBilledRate, lineStock, hsnSuggestions, salePriceHistory, recentPrices } from '../src/utils/lineHints.js';
import { unpaidInvoices } from '../src/utils/clientLedger.js';

const bill = (id, date, items, extra = {}) => ({
  id, invoiceNumber: id, clientName: 'Ravi Traders', invoiceType: 'tax-invoice', invoiceDate: date,
  totalAmount: 1000, status: 'unpaid', payments: [], data: { items, details: { dueDate: '' } }, ...extra,
});
const pen = (rate, extra = {}) => ({ name: 'Blue Pen', productId: 'p1', unit: 'Nos', quantity: 1, rate, ...extra });

test('last billed: the latest sale of the product to this client', () => {
  const bills = [
    bill('A', '2026-10-01', [pen(10)]),
    bill('B', '2026-11-12', [pen(12)]),
    bill('C', '2026-11-20', [pen(15)], { clientName: 'Someone Else' }),
    bill('D', '2026-11-25', [pen(9)], { status: 'cancelled' }),
    bill('E', '2026-11-26', [pen(8)], { invoiceType: 'quotation' }),
  ];
  const hit = lastBilledRate({ bills, clientName: ' ravi traders ', productId: 'p1', name: 'Blue Pen', unit: 'Nos', currency: 'INR' });
  assert.deepEqual(hit, { rate: 12, date: '2026-11-12', invoiceNumber: 'B' });
});

test('last billed: other unit, currency, tax-inclusive mode and the invoice being edited are skipped', () => {
  const bills = [
    bill('A', '2026-10-01', [pen(10)]),
    bill('B', '2026-11-12', [pen(120, { unit: 'Box' })]),
    bill('C', '2026-11-13', [pen(1)], { currency: 'USD' }),
    bill('D', '2026-11-14', [pen(11)], { data: { items: [pen(11)], taxInclusive: true } }),
    bill('E', '2026-11-15', [pen(13)]),
  ];
  const hit = lastBilledRate({ bills, clientName: 'Ravi Traders', productId: 'p1', unit: 'Nos', currency: 'INR', excludeId: 'E' });
  assert.equal(hit.rate, 10);
  assert.equal(lastBilledRate({ bills, clientName: '', productId: 'p1', unit: 'Nos' }), null);
});

// v1.10.90 (#312)
test('past sale prices: newest first, this client first, up to 5', () => {
  const bills = [
    bill('A', '2026-10-01', [pen(10)]),
    bill('B', '2026-11-12', [pen(12, { quantity: 3 })]),
    bill('C', '2026-11-20', [pen(15)], { clientName: 'Someone Else' }),
    bill('D', '2026-11-25', [pen(9)], { status: 'cancelled' }),
    bill('E', '2026-11-26', [pen(8)], { invoiceType: 'quotation' }),
    bill('F', '2026-11-27', [pen(120, { unit: 'Box' })]),
    bill('G', '2026-11-28', [pen(14), { name: 'Ink', productId: 'p2', unit: 'Nos', quantity: 1, rate: 50 }], { clientName: 'Asha' }),
    bill('H', '2026-11-29', [pen(16)], { clientName: 'Asha' }),
    bill('I', '2026-11-30', [pen(17)], { clientName: 'Asha' }),
    bill('J', '2026-12-01', [pen(18)], { clientName: 'Asha' }),
  ];
  const map = salePriceHistory({ bills, keys: ['p1|Nos', 'p1|Nos', 'p2|Nos'], currency: 'INR' });
  assert.deepEqual(map.get('p1|Nos').map((s) => s.invoiceNumber), ['J', 'I', 'H', 'G', 'C', 'B', 'A'], 'sales only, same unit, newest first');
  assert.equal(map.get('p2|Nos').length, 1);
  const top = recentPrices(map.get('p1|Nos'), 'ravi traders');
  assert.deepEqual(top.map((s) => [s.invoiceNumber, s.theirs]), [['B', true], ['A', true], ['J', false], ['I', false], ['H', false]]);
  assert.deepEqual(top[0], { date: '2026-11-12', client: 'Ravi Traders', qty: 3, rate: 12, invoiceNumber: 'B', theirs: true });
  assert.deepEqual(recentPrices(map.get('p1|Nos'), '').map((s) => s.rate), [18, 17, 16, 14, 15], 'no client: the latest sales');
  assert.equal(salePriceHistory({ bills, keys: [] }).size, 0);
});

test('stock: base quantity of a box line, short only on a sale', () => {
  const product = { id: 'p1', stock: 20 };
  assert.deepEqual(lineStock({ item: { quantity: 2, unitFactor: 12 }, product, invoiceType: 'tax-invoice' }), { stock: 20, need: 24, short: true, perUnit: 12 });
  assert.equal(lineStock({ item: { quantity: 2, unitFactor: 12 }, product, invoiceType: 'quotation' }).short, false);
  assert.equal(lineStock({ item: { quantity: 5 }, product: { id: 's', kind: 'service' } }), null, 'a service has no stock');
  assert.equal(lineStock({ item: { quantity: 5 }, product: { id: 'x', stock: '' } }), null, 'stock not counted');
  // Editing a saved sale that took 5 out: those 5 are put back.
  assert.equal(lineStock({ item: { quantity: 25 }, product, applied: { p1: -5 } }).short, false);
});

test('stock: a kit counts what its items allow', () => {
  const products = [{ id: 'a', stock: 7 }, { id: 'b', stock: 30 }];
  const kit = { id: 'k', kit: true, madeHere: true, bom: [{ productId: 'a', qty: 1 }, { productId: 'b', qty: 5 }] };
  assert.deepEqual(lineStock({ item: { quantity: 7 }, product: kit, products }), { stock: 6, need: 7, short: true, perUnit: 1 });
});

test('HSN suggestions from the item name, at most 3', () => {
  const codes = (n) => hsnSuggestions(n).map((s) => s.code);
  assert.ok(codes('Steel chair').includes('9401'));
  assert.deepEqual(codes('Laptop stand'), ['8471']);
  assert.ok(codes('Toilet soap').includes('340111'));
  assert.ok(hsnSuggestions('paper cartons boxes tea pens').length <= 3);
  assert.deepEqual(hsnSuggestions('Xyz 5kg'), []);
  assert.deepEqual(hsnSuggestions(''), []);
});

test('unpaid invoices: balance left, oldest first; paid and others left out', () => {
  const bills = [
    bill('B', '2026-11-12', [], { totalAmount: 500, payments: [{ amount: 200 }] }),
    bill('A', '2026-10-01', [], { totalAmount: 1000 }),
    bill('P', '2026-10-05', [], { totalAmount: 300, payments: [{ amount: 300 }] }),
    bill('Q', '2026-10-06', [], { invoiceType: 'quotation' }),
    bill('X', '2026-10-07', [], { status: 'cancelled' }),
    bill('E', '2026-10-08', []),
  ];
  const rows = unpaidInvoices('Ravi Traders', bills, null, 'E');
  assert.deepEqual(rows.map((r) => [r.id, r.balance]), [['A', 1000], ['B', 300]]);
  assert.deepEqual(unpaidInvoices('', bills, null), []);
});
