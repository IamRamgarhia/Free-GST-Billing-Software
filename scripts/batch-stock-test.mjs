// v1.10.88 (#229, #192) - batch number and expiry: batch stock worked out from
// the bills, first-expiry-first-out, and the expiry reminders.
//
// Run: `node --test scripts/batch-stock-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseExpiry, expiryText, isExpired, daysToExpiry, batchKey, batchMoves, productBatches,
  pickBatch, lineWithBatch, expiryAlerts, batchLineFields, UNBATCHED,
} from '../src/utils/batches.js';
import { purchaseStockPlan } from '../src/utils/purchaseStock.js';
import { debitNoteFromBill } from '../src/utils/debitNotes.js';

const TODAY = '2026-11-28';
const rows = (product, moves, stock) => productBatches(product, moves, stock).map((r) => [r.batch, r.expiry, r.qty]);

// Paracetamol: 10 in stock before batches were kept, then bought in two
// batches, sold, returned by a customer and sent back to the supplier.
const para = { id: 'p1', name: 'Paracetamol 500', trackBatches: true, unit: 'Strip' };
const purchases = [{ id: 'pur1', date: '2026-11-01', items: [
  { name: 'Paracetamol 500', productId: 'p1', quantity: 15, batch: 'B1', expiry: '2027-06', mrp: 32 },
  { name: 'paracetamol  500', quantity: 10, batch: 'b2 ', expiry: '2027-01' }, // matched by name, batch by key
] }];
const sale = { id: 'INV-1', invoiceType: 'tax-invoice', invoiceDate: '2026-11-10', status: 'unpaid',
  data: { items: [{ productId: 'p1', quantity: 4, batch: 'B2' }], stockApplied: { p1: -4 } } };
const creditNote = { id: 'CN-1', invoiceType: 'credit-note', invoiceDate: '2026-11-12', status: 'unpaid',
  data: { items: [{ productId: 'p1', quantity: 1, batch: 'B2' }], stockApplied: { p1: 1 } } };
const cancelled = { id: 'INV-2', invoiceType: 'tax-invoice', invoiceDate: '2026-11-11', status: 'cancelled',
  data: { items: [{ productId: 'p1', quantity: 5, batch: 'B1' }], stockApplied: {} } };
const quote = { id: 'QT-1', invoiceType: 'quotation', invoiceDate: '2026-11-11', status: 'unpaid',
  data: { items: [{ productId: 'p1', quantity: 3, batch: 'B1' }], stockApplied: {} } };
const debitNotes = [{ id: 'dn1', date: '2026-11-15', purchaseId: 'pur1', items: [{ name: 'Paracetamol 500', productId: 'p1', quantity: 2, batch: 'B1' }], stockApplied: { p1: -2 } }];
// 10 + 15 + 10 - 4 + 1 - 2 = 30
const stocked = { ...para, stock: 30 };
const docs = { products: [stocked], bills: [sale, creditNote, cancelled, quote], purchases, debitNotes };

test('expiry is read as month and year, and printed MM/YYYY', () => {
  for (const s of ['03/27', '3/2027', '03-2027', '31/03/2027', '2027-03', '2027-03-31', ' 03.2027 ']) assert.equal(parseExpiry(s), '2027-03', s);
  assert.equal(parseExpiry(''), '');
  assert.equal(parseExpiry('13/2027'), null);
  assert.equal(parseExpiry('March'), null);
  assert.equal(expiryText('2027-03'), '03/2027');
  assert.equal(expiryText(''), '');
  assert.equal(batchKey(' b 12 '), 'B 12');
});

test('a batch can be sold until the end of its expiry month', () => {
  assert.equal(isExpired('2026-11', TODAY), false);
  assert.equal(isExpired('2026-10', TODAY), true);
  assert.equal(isExpired('', TODAY), false);
  assert.equal(daysToExpiry('2026-11', TODAY), 2);
  assert.equal(daysToExpiry('2027-01', TODAY), 64);
  assert.equal(daysToExpiry('2026-10', TODAY) < 0, true);
});

test('purchases add, sales take, credit notes put back, debit notes take out', () => {
  // Cancelled bills and quotations move nothing (their stock record is empty).
  assert.deepEqual(rows(stocked, batchMoves(docs)), [['b2', '2027-01', 7], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
});

test('the batch rows always add up to the product stock', () => {
  const total = productBatches(stocked, batchMoves(docs)).reduce((s, r) => s + r.qty, 0);
  assert.equal(total, 30);
  // Stock typed in by hand (here 5 more) lands in Unbatched.
  assert.equal(productBatches({ ...stocked, stock: 35 }, batchMoves(docs)).find((r) => r.batch === UNBATCHED).qty, 15);
});

test('an edited sale moves only the difference; a deleted one puts its batch back', () => {
  const edited = { ...sale, data: { items: [{ productId: 'p1', quantity: 6, batch: 'B2' }], stockApplied: { p1: -6 } } };
  assert.deepEqual(rows({ ...para, stock: 28 }, batchMoves({ ...docs, products: [{ ...para, stock: 28 }], bills: [edited, creditNote] })),
    [['b2', '2027-01', 5], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
  assert.deepEqual(rows({ ...para, stock: 34 }, batchMoves({ ...docs, products: [{ ...para, stock: 34 }], bills: [creditNote] })),
    [['b2', '2027-01', 11], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
  // Moved to another batch on edit: the first gets it back, the second gives it.
  const moved = { ...sale, data: { items: [{ productId: 'p1', quantity: 4, batch: 'B1' }], stockApplied: { p1: -4 } } };
  assert.deepEqual(rows(stocked, batchMoves({ ...docs, bills: [moved, creditNote] })),
    [['b2', '2027-01', 11], ['B1', '2027-06', 9], [UNBATCHED, '', 10]]);
});

test('a credit note puts back only its Good lines into their batch (#240)', () => {
  // 1 Good back into B2, 2 Damaged credited only: the product got +1, so B2 gets +1.
  const mixed = { ...creditNote, data: { items: [
    { productId: 'p1', quantity: 1, batch: 'B2', returnCondition: 'Good' },
    { productId: 'p1', quantity: 2, batch: 'B2', returnCondition: 'Damaged' },
  ], stockApplied: { p1: 1 } } };
  assert.deepEqual(rows(stocked, batchMoves({ ...docs, bills: [sale, mixed, cancelled, quote] })),
    [['b2', '2027-01', 7], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
  const lost = { ...creditNote, data: { items: [{ productId: 'p1', quantity: 1, batch: 'B2', returnCondition: 'Lost' }], stockApplied: {} } };
  assert.deepEqual(rows({ ...stocked, stock: 29 }, batchMoves({ ...docs, products: [{ ...stocked, stock: 29 }], bills: [sale, lost] })),
    [['b2', '2027-01', 6], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
});

test('a deleted purchase bill takes its batches out', () => {
  assert.deepEqual(rows({ ...para, stock: 5 }, batchMoves({ ...docs, products: [{ ...para, stock: 5 }], purchases: [] })),
    [['B1', '', -2], ['B2', '', -3], [UNBATCHED, '', 10]]);
});

test('the invoice being edited sees the stock it can take', () => {
  const moves = batchMoves({ ...docs, excludeBillId: 'INV-1' });
  assert.deepEqual(rows(stocked, moves), [['b2', '2027-01', 11], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
});

test('first expiry, first out', () => {
  const list = productBatches(stocked, batchMoves(docs));
  assert.equal(pickBatch(list, TODAY).key, 'B2');
  // B2 expired: the next batch, never the expired one.
  assert.equal(pickBatch(list, '2027-02-10').key, 'B1');
  // Every batch empty: the Unbatched stock.
  assert.equal(pickBatch(list.map((r) => (r.key ? { ...r, qty: 0 } : r)), TODAY).unbatched, true);
  assert.equal(pickBatch([], TODAY), null);
});

test('picking a batch fills the line, with the batch MRP', () => {
  const list = productBatches(stocked, batchMoves(docs));
  assert.deepEqual(lineWithBatch({ id: 'l1', mrp: 30 }, list.find((r) => r.key === 'B1')), { id: 'l1', batch: 'B1', expiry: '2027-06', mrp: 32 });
  assert.deepEqual(lineWithBatch({ id: 'l1', mrp: 30 }, list.find((r) => r.key === 'B2')), { id: 'l1', batch: 'b2', expiry: '2027-01', mrp: 30 });
  assert.deepEqual(lineWithBatch({ id: 'l1', batch: 'B1', expiry: '2027-06' }, null), { id: 'l1', batch: '', expiry: '' });
});

test('stock report: only documents up to the day count', () => {
  const moves = batchMoves({ ...docs, asOf: '2026-11-10' });
  // Closing 31 on 10 Nov: bought 25 on 1 Nov, sold 4 on 10 Nov.
  assert.deepEqual(rows(stocked, moves, 31), [['b2', '2027-01', 6], ['B1', '2027-06', 15], [UNBATCHED, '', 10]]);
});

test('products that do not track batches are left alone', () => {
  const plain = { ...stocked, trackBatches: false };
  assert.deepEqual(productBatches(plain, batchMoves({ ...docs, products: [plain] })), [{ key: '', batch: UNBATCHED, expiry: '', mrp: 0, qty: 30, unbatched: true }]);
  assert.equal(batchMoves({ ...docs, products: [plain] }).byProduct.size, 0);
});

test('expiry reminders: expiring within the days, and expired with stock left', () => {
  const old = { id: 'p2', name: 'Cough syrup', trackBatches: true, stock: 3 };
  const oldBuy = { id: 'pur2', date: '2026-01-05', items: [{ name: 'Cough syrup', productId: 'p2', quantity: 3, batch: 'C9', expiry: '2026-10' }] };
  const moves = batchMoves({ ...docs, products: [stocked, old], purchases: [...purchases, oldBuy] });
  const { expiring, expired } = expiryAlerts([stocked, old], moves, { days: 90, today: TODAY });
  assert.deepEqual(expiring.map((r) => [r.name, r.batch, r.qty, r.days]), [['Paracetamol 500', 'b2', 7, 64]]);
  assert.deepEqual(expired.map((r) => [r.name, r.batch, r.qty]), [['Cough syrup', 'C9', 3]]);
  assert.deepEqual(expiryAlerts([stocked, old], moves, { days: 30, today: TODAY }).expiring, []);
});

test('a new item bought with a batch tracks batches; a return keeps the batch', () => {
  const plan = purchaseStockPlan([], [{ name: 'Amoxicillin', quantity: 10, rate: 5, batch: 'A7', expiry: '2027-08' }], [], () => 'new1');
  assert.equal(plan.writes[0].trackBatches, true);
  const plainPlan = purchaseStockPlan([], [{ name: 'Cotton', quantity: 10, rate: 5 }], [], () => 'new2');
  assert.equal(plainPlan.writes[0].trackBatches, undefined);
  const dn = debitNoteFromBill(purchases[0], [], { 0: 2 }, { date: '2026-11-20' });
  assert.deepEqual(batchLineFields(dn.items[0]), { batch: 'B1', expiry: '2027-06' });
});
