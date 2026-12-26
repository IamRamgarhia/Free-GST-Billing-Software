// v1.10.88 (#229, #192) - batch number and expiry: batch stock worked out from
// the bills, first-expiry-first-out, and the expiry reminders.
//
// Run: `node --test scripts/batch-stock-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseExpiry, expiryText, isExpired, daysToExpiry, batchKey, batchMoves, productBatches,
  pickBatch, lineWithBatch, expiryAlerts, batchLineFields, UNBATCHED, batchShortfalls, splitByBatch,
} from '../src/utils/batches.js';
import { dispatchDraft, orderStatus } from '../src/utils/salesOrders.js';
import { purchaseStockPlan } from '../src/utils/purchaseStock.js';
import { debitNoteFromBill } from '../src/utils/debitNotes.js';
import { businessMoves } from '../src/utils/products.js';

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

// v1.10.90 - each business has its own products: another business's purchase
// of a "Paracetamol 500" (by name) must not add a batch here.
test('two businesses: only the open one\'s purchases make batches', () => {
  const DICE = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
  const theirs = { id: 'pur9', date: '2026-11-02', ownerGstin: '27ZZZZZ9999Z1Z5', items: [{ name: 'Paracetamol 500', quantity: 50, batch: 'X9', expiry: '2027-02' }] };
  const all = { ...docs, purchases: [...purchases, theirs] };
  const mine = { products: all.products, ...businessMoves({ bills: all.bills, purchases: all.purchases, debitNotes: all.debitNotes }, DICE) };
  assert.deepEqual(rows(stocked, batchMoves(mine)), [['b2', '2027-01', 7], ['B1', '2027-06', 13], [UNBATCHED, '', 10]]);
  assert.ok(rows(stocked, batchMoves(all)).some(([b]) => b === 'X9'), 'unfiltered, it would show');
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

// v1.10.88 - a gentle warning when a line takes more than its batch has left.
test('over-selling a batch gives "Only N left in batch X."', () => {
  const list = productBatches(stocked, batchMoves({ ...docs, excludeBillId: 'INV-1' })); // b2 11, B1 13, Unbatched 10
  const rowsOf = (id) => (id === 'p1' ? list : null);
  assert.deepEqual(batchShortfalls([{ id: 'a', productId: 'p1', quantity: 11, batch: 'B2' }], rowsOf), {});
  assert.deepEqual(batchShortfalls([{ id: 'a', productId: 'p1', quantity: 12, batch: 'B2' }], rowsOf), { a: 'Only 11 left in batch b2.' });
  // Two lines on the same batch count together; another product is left alone.
  assert.deepEqual(batchShortfalls([
    { id: 'a', productId: 'p1', quantity: 8, batch: 'B1' }, { id: 'b', productId: 'p1', quantity: 6, batch: 'b1' },
    { id: 'c', productId: 'p9', quantity: 99 },
  ], rowsOf), { a: 'Only 13 left in batch B1.', b: 'Only 13 left in batch B1.' });
  // Alternate unit: 2 boxes of 6 = 12 > 10 Unbatched.
  assert.deepEqual(batchShortfalls([{ id: 'a', productId: 'p1', quantity: 2, unitFactor: 6, batch: '' }], rowsOf), { a: `Only 10 left in ${UNBATCHED}.` });
  // A batch not in the list (or emptied) has 0 left.
  assert.deepEqual(batchShortfalls([{ id: 'a', productId: 'p1', quantity: 1, batch: 'ZZ' }], rowsOf), { a: 'Only 0 left in batch ZZ.' });
});

test('a sales order invoiced after its challans keeps the challan batches', () => {
  const order = { id: 'so1', invoiceNumber: 'SO-1', invoiceType: 'sales-order', invoiceDate: '2026-11-01', status: 'unpaid',
    data: { items: [{ id: 'l1', name: 'Paracetamol 500', productId: 'p1', quantity: 10 }, { id: 'l2', name: 'Cough syrup', productId: 'p2', quantity: 2 }] } };
  const dc = { id: 'dc1', invoiceNumber: 'DC-1', invoiceType: 'delivery-challan', invoiceDate: '2026-11-05', status: 'unpaid',
    data: { details: { salesOrderNo: 'SO-1' }, items: [
      { id: 'l1', name: 'Paracetamol 500', productId: 'p1', quantity: 4, batch: 'B1', expiry: '2027-06' },
      { id: 'l1', name: 'Paracetamol 500', productId: 'p1', quantity: 3, batch: 'b2', expiry: '2027-01' },
    ], stockApplied: { p1: -7 } } };
  const draft = dispatchDraft(order, [dc], 'tax-invoice');
  // 4 from B1 and 3 from b2 stay in their batches; the 3 still to send are a line of their own.
  assert.deepEqual(draft.data.items.map((i) => [i.id, i.quantity, i.batch || '', i.expiry || '']),
    [['l1', 4, 'B1', '2027-06'], ['l1-1', 3, 'b2', '2027-01'], ['l1-2', 3, '', ''], ['l2', 2, '', '']]);
  // Stock is not moved twice: the invoice takes over the challan's 7.
  assert.deepEqual([draft._absorb, draft.data.stockApplied], [['dc1'], { p1: -7 }]);
  // Once saved (challan record emptied), the batches stand as the challan left them.
  const inv = { id: 'inv9', invoiceType: 'tax-invoice', invoiceDate: '2026-11-06', status: 'unpaid',
    data: { items: draft.data.items, stockApplied: { p1: -10, p2: -2 } } };
  const before = batchMoves({ ...docs, bills: [...docs.bills, dc] });
  const after = batchMoves({ ...docs, bills: [...docs.bills, { ...dc, convertedTo: 'inv9', data: { ...dc.data, stockApplied: {} } }, inv] });
  assert.deepEqual([...after.byProduct.get('p1').entries()].map(([k, r]) => [k, r.qty]),
    [...before.byProduct.get('p1').entries()].map(([k, r]) => [k, r.qty]));
  // The split lines still count against their order line.
  assert.equal(orderStatus(order, [{ ...dc, convertedTo: 'inv9' }, { ...inv, data: { ...inv.data, details: { salesOrderNo: 'SO-1' } } }]), 'invoiced');
  // The editor counts back what the absorbed challan took (list of bills to leave out).
  assert.equal(batchMoves({ ...docs, bills: [...docs.bills, dc], excludeBillId: ['so1', 'dc1'] }).byProduct.get('p1').get('B1').qty, 13);
});

test('a challan made from a sales order starts on the batches that expire first', () => {
  const list = productBatches(stocked, batchMoves(docs)); // b2 7 (01/2027), B1 13 (06/2027), Unbatched 10
  const rowsOf = (id) => (id === 'p1' ? list : null);
  const order = { id: 'so2', invoiceNumber: 'SO-2', invoiceType: 'sales-order', invoiceDate: '2026-11-01', status: 'unpaid',
    data: { items: [{ id: 'l1', name: 'Paracetamol 500', productId: 'p1', quantity: 25 }, { id: 'l2', name: 'Cough syrup', productId: 'p2', quantity: 2 }] } };
  const draft = dispatchDraft(order, [], 'delivery-challan');
  const items = splitByBatch(draft.data.items, rowsOf, TODAY);
  // 7 from b2, then 13 from B1; the 5 no batch holds stay Unbatched. Cough syrup has no batches.
  assert.deepEqual(items.map((i) => [i.id, i.orderLine || '', i.quantity, i.batch || '', i.expiry || '']),
    [['l1', '', 7, 'b2', '2027-01'], ['l1-1', 'l1', 13, 'B1', '2027-06'], ['l1-2', 'l1', 5, '', ''], ['l2', '', 2, '', '']]);
  // The split lines still count against their order line.
  const dc = { id: 'dc2', invoiceNumber: 'DC-2', invoiceType: 'delivery-challan', invoiceDate: '2026-11-05', status: 'unpaid',
    data: { details: { salesOrderNo: 'SO-2' }, items, stockApplied: { p1: -25, p2: -2 } } };
  assert.equal(orderStatus(order, [dc]), 'dispatched');
  // An expired batch is skipped; a line that fits one batch is not split.
  assert.deepEqual(splitByBatch([{ id: 'a', productId: 'p1', quantity: 5 }], rowsOf, '2027-02-10').map((i) => [i.id, i.quantity, i.batch]),
    [['a', 5, 'B1']]);
  // Two lines of one product share the batches; a line with a batch is kept as it is.
  assert.deepEqual(splitByBatch([
    { id: 'a', productId: 'p1', quantity: 5 }, { id: 'b', productId: 'p1', quantity: 5 }, { id: 'c', productId: 'p1', quantity: 1, batch: 'B1' },
  ], rowsOf, TODAY).map((i) => [i.id, i.quantity, i.batch]),
  [['a', 5, 'b2'], ['b', 2, 'b2'], ['b-1', 3, 'B1'], ['c', 1, 'B1']]);
  // No batch with stock: the line stays Unbatched, unchanged.
  const line = { id: 'a', productId: 'p1', quantity: 4 };
  assert.deepEqual(splitByBatch([line], () => list.map((r) => ({ ...r, qty: r.unbatched ? r.qty : 0 })), TODAY), [line]);
});
