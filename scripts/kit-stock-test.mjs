// v1.10.88 (#244) - kits sold straight from stock: a kit line on a sale takes
// its items out of stock (quantity x each item's quantity), never the kit;
// credit notes put them back; cancel, edit and delete undo exactly, through
// the bill's own stock record (stockEffect / stockApplied).
//
// Run: `node --test scripts/kit-stock-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { stockEffect, stockDelta, stockUpdates, lineStockParts } from '../src/utils.js';
import { isKit, kitLineFields, kitAvailable } from '../src/utils/manufacturing.js';
import { batchMoves, productBatches } from '../src/utils/batches.js';
import { costOfGoodsSold } from '../src/utils/products.js';

const pencil = { id: 'pen', name: 'Pencil', stock: 100, purchasePrice: 5 };
const eraser = { id: 'era', name: 'Eraser', stock: 30, purchasePrice: 3, trackBatches: true };
const notebook = { id: 'nb', name: 'Notebook', stock: 18, purchasePrice: 40 };
const kit = { id: 'kit', name: 'Academic Kit', madeHere: true, kit: true, sellingPrice: 250,
  bom: [{ productId: 'pen', qty: 10 }, { productId: 'era', qty: 5 }, { productId: 'nb', qty: 4 }] };
const products = [pencil, eraser, notebook, kit];
const kitLine = (quantity, extra = {}) => ({ name: 'Academic Kit', productId: 'kit', quantity, rate: 250, taxPercent: 12, ...kitLineFields(kit), ...extra });

test('a kit line carries its items; other lines carry none', () => {
  assert.equal(isKit(kit), true);
  assert.equal(isKit({ ...kit, kit: false }), false);
  assert.deepEqual(kitLineFields(kit).kitItems, [{ productId: 'pen', qty: 10 }, { productId: 'era', qty: 5 }, { productId: 'nb', qty: 4 }]);
  assert.equal(kitLineFields(pencil).kitItems, undefined);
});

test('selling 2 kits takes the items out, not the kit', () => {
  assert.deepEqual(stockEffect([kitLine(2)], 'tax-invoice', 'unpaid'), { pen: -20, era: -10, nb: -8 });
  // A kit line and a pencil line on one bill add up.
  assert.deepEqual(stockEffect([kitLine(1), { productId: 'pen', quantity: 3 }], 'tax-invoice', 'paid'), { pen: -13, era: -5, nb: -4 });
  // A challan moves stock the same way; a quotation moves none.
  assert.deepEqual(stockEffect([kitLine(1)], 'delivery-challan', ''), { pen: -10, era: -5, nb: -4 });
  assert.deepEqual(stockEffect([kitLine(1)], 'quotation', ''), {});
});

test('credit note puts the items back; a damaged return does not', () => {
  assert.deepEqual(stockEffect([kitLine(1)], 'credit-note', ''), { pen: 10, era: 5, nb: 4 });
  assert.deepEqual(stockEffect([kitLine(1, { returnCondition: 'Damaged' })], 'credit-note', ''), {});
});

test('edit, cancel and delete undo exactly from the saved record', () => {
  const saved = stockEffect([kitLine(2)], 'tax-invoice', 'unpaid');
  // Edit 2 -> 3: one more kit's items.
  assert.deepEqual(stockDelta(saved, stockEffect([kitLine(3)], 'tax-invoice', 'unpaid')), { pen: -10, era: -5, nb: -4 });
  // Cancel: everything back.
  assert.deepEqual(stockDelta(saved, stockEffect([kitLine(2)], 'tax-invoice', 'cancelled')), { pen: 20, era: 10, nb: 8 });
  // Delete puts back its record (store.deleteBill: stockDelta(appliedStock, {})).
  assert.deepEqual(stockDelta(saved, {}), { pen: 20, era: 10, nb: 8 });
  // The kit's list changed after the sale: the bill keeps the items it was sold with.
  const changedKit = { ...kit, bom: [{ productId: 'pen', qty: 1 }] };
  const oldLine = kitLine(2);
  assert.deepEqual(stockDelta(saved, stockEffect([oldLine], 'tax-invoice', 'unpaid')), {});
  assert.deepEqual(kitLineFields(changedKit).kitItems, [{ productId: 'pen', qty: 1 }]);
});

test('second unit and fractions follow the base quantity', () => {
  assert.deepEqual(lineStockParts({ ...kitLine(2), unitFactor: 3, baseUnit: 'Nos' }), [['pen', 60], ['era', 30], ['nb', 24]]);
  const salt = { productId: 'mix', quantity: 3, kitItems: [{ productId: 'salt', qty: 0.1 }] };
  assert.deepEqual(lineStockParts(salt), [['salt', 0.3]]);
});

test('a kit holds no stock of its own', () => {
  const ups = stockUpdates(products, { kit: -2, pen: -20 });
  assert.deepEqual(ups.map((p) => [p.id, p.stock]), [['pen', 80]]);
});

test('kits available: the item that runs out first', () => {
  assert.equal(kitAvailable(kit, products), 4); // notebooks: 18 / 4
  assert.equal(kitAvailable(kit, [pencil, eraser, { ...notebook, stock: undefined }, kit]), 6); // erasers: 30 / 5
  assert.equal(kitAvailable(kit, [pencil, eraser, { ...notebook, stock: -2 }, kit]), 0);
  assert.equal(kitAvailable(kit, [kit]), null);
  assert.equal(kitAvailable(pencil, products), null);
});

test('a batch-tracked item in a kit leaves from Unbatched', () => {
  const purchases = [{ id: 'p1', date: '2026-11-01', items: [{ productId: 'era', name: 'Eraser', quantity: 20, batch: 'E1', expiry: '2027-12' }] }];
  const applied = stockEffect([kitLine(2)], 'tax-invoice', 'unpaid');
  const bills = [{ id: 'INV-1', invoiceType: 'tax-invoice', invoiceDate: '2026-11-10', status: 'unpaid', data: { items: [kitLine(2)], stockApplied: applied } }];
  const moves = batchMoves({ products, bills, purchases });
  // 30 in stock, 10 taken by the kits: 20 left, all of it batch E1; Unbatched 0.
  const rows = productBatches(eraser, moves, 20).map((r) => [r.batch, r.qty]);
  assert.deepEqual(rows, [['E1', 20]]);
});

test('cost of goods sold: a kit with no purchase price costs its items', () => {
  const bill = { invoiceType: 'tax-invoice', status: 'unpaid', data: { items: [kitLine(2)] } };
  // (10 x 5 + 5 x 3 + 4 x 40) = 225 per kit.
  assert.equal(costOfGoodsSold([bill], products).cost, 450);
});
