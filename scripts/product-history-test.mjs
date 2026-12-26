// v1.10.90 (#283) - Product history: running stock, value and average cost.
// Run: `node scripts/product-history-test.mjs`
import assert from 'node:assert/strict';
import { productHistory } from '../src/utils/productHistory.js';
import { closingStock } from '../src/utils/products.js';

// Today's stock 25 = 10 at the start + 20 bought - 8 sold + 1 returned - 2 damaged + 5 made - 1 sent back.
const products = [
  { id: 'p1', name: 'A4 Paper', purchasePrice: 60, sellingPrice: 100, stock: 25, unit: 'Nos' },
  { id: 'p2', name: 'Glue', purchasePrice: 10, stock: 0 },
];
const purchases = [
  { id: 'pu1', date: '2026-12-02', invoiceNumber: 'S-11', supplierName: 'Paper Mart', items: [{ productId: 'p1', name: 'A4 Paper', quantity: 20, rate: 75 }] },
];
const bill = (id, date, type, qty, rate, extra = {}) => ({
  id, invoiceNumber: id, invoiceDate: date, invoiceType: type, clientName: 'DiceCodes',
  data: { items: [{ productId: 'p1', name: 'A4 Paper', quantity: qty, rate, taxPercent: 18 }], stockApplied: { p1: type === 'credit-note' ? qty : -qty } },
  ...extra,
});
const bills = [
  bill('INV-1', '2026-12-03', 'tax-invoice', 8, 100),
  bill('CN-1', '2026-12-04', 'credit-note', 1, 100),
  bill('INV-X', '2026-12-04', 'tax-invoice', 50, 100, { status: 'cancelled' }), // counts for nothing
];
const adjustments = [{ id: 'a1', date: '2026-12-05', productId: 'p1', reason: 'damaged', quantity: -2, stockApplied: { p1: -2 } }];
const productions = [{ id: 'm1', date: '2026-12-06', productId: 'p1', productName: 'A4 Paper', qty: 5, cost: 450, stockApplied: { p1: 5, p2: -0 } }];
const debitNotes = [{ id: 'd1', date: '2026-12-07', dnNumber: 'DN-1', supplierName: 'Paper Mart', stockApplied: { p1: -1 } }];
const records = { products, bills, purchases, productions, debitNotes, adjustments };

const h = productHistory(records, 'p1', { from: '2026-12-01', to: '2026-12-31' });
assert.deepEqual(h.opening, { qty: 10, avg: 60, value: 600 }, 'opening = stock worked back to 30 Nov, at the purchase price');
assert.deepEqual(h.rows.map((r) => [r.type, r.qty, r.stock]), [
  ['Purchase', 20, 30], ['Sale', -8, 22], ['Sale return', 1, 23], ['Adjustment: Damaged', -2, 21], ['Made', 5, 26], ['Purchase return', -1, 25],
], 'every move in date order with the stock after it; the cancelled invoice is left out');
assert.equal(h.rows[0].avg, 70, 'buying 20 at 75 onto 10 at 60 gives an average of 70');
assert.equal(h.rows[0].value, 2100, 'stock value = 30 x 70');
assert.equal(h.rows[1].price, 100, 'a sale shows its rate before tax');
assert.equal(h.rows[1].avg, 70, 'a sale does not change the average');
assert.equal(h.rows[4].price, 90, 'goods made here cost 450 / 5 = 90');
assert.equal(h.rows[4].avg, Math.round(((21 * 70 + 5 * 90) / 26) * 100) / 100, 'made goods mix into the average');
assert.equal(h.closing.qty, 25, 'ends at today\'s stock');
assert.equal(h.closing.qty, closingStock(products, bills, purchases, '2026-12-31', productions, debitNotes, adjustments).get('p1'), 'same as the Stock report');
assert.deepEqual(h.totals, { qtyIn: 26, qtyOut: 11, bought: 1500, sold: 700 }, 'totals: in 20+1+5, out 8+2+1, bought 20 x 75, sold 800 - 100 back');

const mid = productHistory(records, 'p1', { from: '2026-12-04', to: '2026-12-05' });
assert.equal(mid.opening.qty, 22, 'a later start: the stock at the end of 3 Dec');
assert.deepEqual(mid.rows.map((r) => r.type), ['Sale return', 'Adjustment: Damaged'], 'only the moves between the dates');
assert.equal(mid.closing.qty, 21);

const all = productHistory(records, 'p1');
assert.equal(all.opening.qty, 10, 'no start date: the stock before every dated record');
assert.equal(productHistory(records, 'nope'), null, 'unknown product');

// A purchase line found by name (no productId), in boxes of 12.
const boxed = productHistory({ ...records, purchases: [{ date: '2026-12-02', items: [{ name: ' a4 paper', quantity: 2, unitFactor: 12, rate: 840 }] }], bills: [], productions: [], debitNotes: [], adjustments: [] }, 'p1', { from: '2026-12-01' });
assert.equal(boxed.rows[0].qty, 24, '2 boxes of 12 = 24');
assert.equal(boxed.rows[0].price, 70, 'price per piece = 840 / 12');

// v1.10.90 - two businesses: only the open one's moves count. Other Traders
// bought 'A4 Paper' by name too; it must not land on DiceCodes' product.
const DICE = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
const theirs = { date: '2026-12-02', ownerGstin: '27ZZZZZ9999Z1Z5', items: [{ name: 'A4 Paper', quantity: 7, rate: 50 }] };
const ours = { ...records, purchases: [...purchases.map((x) => ({ ...x, ownerGstin: DICE.gstin })), theirs] };
const two = productHistory(ours, 'p1', { from: '2026-12-01', to: '2026-12-31', profile: DICE });
assert.deepEqual(two.rows.map((r) => r.type), h.rows.map((r) => r.type), 'the other business\'s purchase is not a move here');
assert.equal(two.opening.qty, h.opening.qty, 'nor does it change the stock at the start');
assert.equal(productHistory(ours, 'p1', { from: '2026-12-01' }).rows.filter((r) => r.type === 'Purchase').length, 2, 'no profile: every record, as before');

console.log('product-history-test: all passed');
