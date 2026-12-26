// v1.10.90 - a sell-only staff login changes stock only by what its own
// invoices moved (src/utils/staffAccess.js makeStockAllowance, server.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStockAllowance } from '../src/utils/staffAccess.js';

const clock = () => { let t = 0; return { now: () => t, add: (ms) => { t += ms; } }; };

test('a sale lets the product go down by what was sold, once', () => {
  const a = makeStockAllowance();
  a.allow('s1', { p1: -2 });
  assert.equal(a.take('s1', 'p1', -2), true);
  assert.equal(a.take('s1', 'p1', -2), false); // not twice
});

test('a typed-in figure is refused', () => {
  const a = makeStockAllowance();
  assert.equal(a.take('s1', 'p1', 500), false);
  a.allow('s1', { p1: -2 });
  assert.equal(a.take('s1', 'p1', 500), false); // the other way
  assert.equal(a.take('s1', 'p1', -3), false); // more than sold
  assert.equal(a.take('s1', 'p2', -2), false); // another product
  assert.equal(a.take('s2', 'p1', -2), false); // another login
});

test('changes add up: an edit, a delete, challans taken in together', () => {
  const a = makeStockAllowance();
  a.allow('s1', { p1: -2 });
  a.allow('s1', { p1: -1 });
  assert.equal(a.take('s1', 'p1', -3), true);
  a.allow('s1', { p1: 3 }); // deleted: back in stock
  assert.equal(a.take('s1', 'p1', 1.5), true);
  assert.equal(a.take('s1', 'p1', 1.5), true);
  assert.equal(a.take('s1', 'p1', 0.001), false);
});

test('it lapses', () => {
  const c = clock();
  const a = makeStockAllowance({ ms: 1000, now: c.now });
  a.allow('s1', { p1: -2 });
  c.add(1001);
  assert.equal(a.take('s1', 'p1', -2), false);
});

import { stockFigureAllowed } from '../src/utils/staffAccess.js';
import { stockEffect, appliedStock, stockDelta } from '../src/utils.js';

test('an invoice may only carry the stock its lines move', () => {
  const fns = { stockEffect, appliedStock, stockDelta };
  const items = [{ productId: 'p1', name: 'DiceCodes Pen', quantity: 2, rate: 10 }];
  const bill = (stockApplied, extra = {}) => ({ id: 'A-1', invoiceType: 'tax-invoice', status: 'unpaid', data: { items, stockApplied }, ...extra });
  assert.equal(stockFigureAllowed(bill(stockEffect(items, 'tax-invoice', 'unpaid')), null, fns), true);
  assert.equal(stockFigureAllowed(bill({}), null, fns), true);
  assert.equal(stockFigureAllowed(bill(undefined), null, fns), true);
  assert.equal(stockFigureAllowed(bill({ p1: 500 }), null, fns), false); // stock up by an invoice
  assert.equal(stockFigureAllowed(bill({ p9: -2 }), null, fns), false); // a product not on it
  assert.equal(stockFigureAllowed(bill([1]), null, fns), false);
  const trashed = { ...bill({}), data: { items, stockApplied: {}, stockReturnedOnDelete: { p1: -2 } } };
  assert.equal(stockFigureAllowed(bill({ p1: -2 }), trashed, fns), true); // back from the Trash
});

test('no stock figure of its own making (review)', () => {
  const fns = { stockEffect, appliedStock, stockDelta };
  const items = [{ productId: 'p1', name: 'DiceCodes Pen', quantity: 2, rate: 10 }];
  const saved = { id: 'A-1', invoiceType: 'tax-invoice', status: 'unpaid', data: { items, stockApplied: { p1: -2 } } };
  const next = (data, extra = {}) => ({ ...saved, ...extra, data: { items, ...data } });
  // a "returned on delete" it makes up, on a new or a saved invoice: refused
  assert.equal(stockFigureAllowed(next({ stockApplied: { p1: -2 }, stockReturnedOnDelete: { p1: 500 } }), null, fns), false);
  assert.equal(stockFigureAllowed(next({ stockApplied: { p1: -2 }, stockReturnedOnDelete: { p1: 500 } }), saved, fns), false);
  // the app's save before a delete: moves nothing, records what it moved -
  // only for a login that may delete (security review)
  assert.equal(stockFigureAllowed(next({ stockApplied: {}, stockReturnedOnDelete: { p1: -2 } }), saved, { ...fns, mayDelete: true }), true);
  assert.equal(stockFigureAllowed(next({ stockApplied: {}, stockReturnedOnDelete: { p1: -2 } }), saved, fns), false);
  // moving nothing on a saved sale, any other way: refused (stock would go back up)
  assert.equal(stockFigureAllowed(next({ stockApplied: {} }), saved, fns), false);
  assert.equal(stockFigureAllowed(next({ stockApplied: {} }, { convertedTo: 'X-1' }), saved, fns), false); // not a challan
  // ... but fine when cancelled, or a challan taken into an invoice
  assert.equal(stockFigureAllowed(next({ stockApplied: {} }, { status: 'cancelled' }), saved, fns), true);
  const dc = { ...saved, invoiceType: 'delivery-challan' };
  assert.equal(stockFigureAllowed({ ...dc, convertedTo: 'INV-9', data: { items, stockApplied: {} } }, dc, fns), true);
});
