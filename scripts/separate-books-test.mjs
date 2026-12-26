// Every business fully separate: the plan that splits shared clients,
// products (with stock) and suppliers. Pure functions, no server.
//
// Run: `node --test scripts/separate-books-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { planSeparation, copyId } from '../src/utils/separateBooks.js';
import { businessKeyOf } from '../src/utils.js';

const A = { id: 'p1', businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
const B = { id: 'p2', businessName: 'Other Traders', gstin: '' }; // no GSTIN: by name
const KA = businessKeyOf(A);
const KB = businessKeyOf(B);
const sale = (id, seller, stockApplied, items = [], clientName = '') => ({
  id, invoiceDate: '2026-05-01', clientName, data: { profile: { gstin: seller.gstin, businessName: seller.businessName }, items, stockApplied },
});
const own = (c) => ({ ownerGstin: c.gstin, ownerName: c.businessName });
const KEYS = { products: 'products', clients: 'clients', suppliers: 'suppliers', 'stock-adjustments': 'stockAdjustments', bills: 'bills', purchases: 'purchases', 'client-material': 'clientMaterial', 'job-work': 'jobWork' };
// The books after the writes.
const apply = (all, writes) => writes.reduce((acc, { folder, id, record }) => {
  const k = KEYS[folder];
  const rest = (acc[k] || []).filter((r) => r.id !== id);
  return { ...acc, [k]: [...rest, record] };
}, all);
const byId = (writes, id) => writes.filter((w) => w.id === id).map((w) => w.record).pop();

// A bought 10 and sold 3 + 1, B sold 2: today's stock 4 (nothing opening).
const shared = {
  products: [{ id: 'P', name: 'Pen', stock: 4 }, { id: 'S', name: 'Fitting', kind: 'service' }, { id: 'X', name: 'Unused', stock: 5 }],
  purchases: [{ id: 'pu1', date: '2026-04-01', ...own(A), items: [{ productId: 'P', quantity: 10 }] }],
  bills: [sale('a1', A, { P: -3 }, [{ productId: 'P', quantity: 3 }, { productId: 'S', quantity: 1 }]), sale('a2', A, { P: -1 }), sale('b1', B, { P: -2 }, [{ productId: 'P', quantity: 2 }, { productId: 'S', quantity: 1 }])],
};

test('one business: nothing is written', () => {
  const r = planSeparation(shared, [A], A);
  assert.deepEqual(r, { writes: [], report: { ok: true, skipped: 'one business' } });
});

test('a product sold by both: home keeps the original, the copy holds its own moves, stock adds up', () => {
  const { writes, report } = planSeparation(shared, [A, B], B);
  assert.equal(report.ok, true);
  const home = byId(writes, 'P');
  const copy = byId(writes, copyId('P', KB));
  assert.equal(home.ownerGstin, A.gstin);
  assert.equal(home.stock, 6);
  assert.equal(copy.ownerName, B.businessName);
  assert.equal(copy.ownerGstin, '');
  assert.equal(copy.stock, -2);
  assert.equal(home.stock + copy.stock, 4);
  assert.deepEqual(report.negativeStock, [{ productId: 'P', name: 'Pen', business: KB, stock: -2 }]);
  // only B's invoice is pointed at B's copy; A's records are not written
  const b1 = byId(writes, 'b1');
  assert.deepEqual(b1.data.stockApplied, { [copyId('P', KB)]: -2 });
  assert.equal(b1.data.items[0].productId, copyId('P', KB));
  assert.equal(byId(writes, 'a1'), undefined);
  // a service copy has no stock; a product nobody uses stays with the active business
  assert.equal('stock' in byId(writes, copyId('S', KB)), false);
  assert.equal(byId(writes, 'X').ownerName, B.businessName);
  assert.equal(byId(writes, copyId('X', KA)), undefined);
  // order: copies, then rewritten references, then originals
  const at = (id) => writes.findIndex((w) => w.id === id);
  assert.ok(at(copyId('P', KB)) < at('b1') && at('b1') < at('P'));
});

test('records naming no business stay as they are and their moves stay with the home copy', () => {
  const all = { ...shared, products: [{ id: 'P', name: 'Pen', stock: 3 }], bills: [...shared.bills, { id: 'old', invoiceDate: '2026-05-02', data: { stockApplied: { P: -1 } } }] };
  const { writes, report } = planSeparation(all, [A, B], A);
  assert.equal(byId(writes, 'P').stock, 5);
  assert.equal(byId(writes, copyId('P', KB)).stock, -2);
  assert.deepEqual(report.noSeller, { bills: ['old'] });
  assert.equal(byId(writes, 'old'), undefined);
});

test('a kit copy points its items at that business\'s copies', () => {
  const kitLine = { productId: 'K', quantity: 1, kitItems: [{ productId: 'P', qty: 2 }] };
  const all = {
    products: [{ id: 'P', name: 'Pen', stock: 6 }, { id: 'K', name: 'Pen set', kit: true, madeHere: true, bom: [{ productId: 'P', qty: 2 }] }],
    bills: [sale('a1', A, { P: -2 }, [kitLine]), sale('a2', A, { P: -2 }, [kitLine]), sale('b1', B, { P: -2 }, [kitLine])],
  };
  const { writes, report } = planSeparation(all, [A, B], A);
  assert.equal(report.ok, true);
  const kitCopy = byId(writes, copyId('K', KB));
  assert.deepEqual(kitCopy.bom, [{ productId: copyId('P', KB), qty: 2 }]);
  assert.equal('stock' in kitCopy, false);
  assert.deepEqual(byId(writes, 'K').bom, [{ productId: 'P', qty: 2 }]);
  const b1 = byId(writes, 'b1');
  assert.equal(b1.data.items[0].productId, copyId('K', KB));
  assert.deepEqual(b1.data.items[0].kitItems, [{ productId: copyId('P', KB), qty: 2 }]);
  assert.equal(byId(writes, 'P').stock + byId(writes, copyId('P', KB)).stock, 6);
});

test('a purchase line with no product id is matched by name and pointed at the copy', () => {
  const all = {
    products: [{ id: 'P', name: 'Pen', stock: 9 }],
    bills: [sale('a1', A, { P: -1 }), sale('a2', A, { P: -1 })],
    purchases: [{ id: 'pb', date: '2026-04-02', ...own(B), items: [{ name: ' pen ', quantity: 5 }] }],
  };
  const { writes, report } = planSeparation(all, [A, B], A);
  assert.equal(report.ok, true);
  assert.equal(byId(writes, 'pb').items[0].productId, copyId('P', KB));
  assert.equal(byId(writes, copyId('P', KB)).stock, 5);
  assert.equal(byId(writes, 'P').stock, 4);
});

test('a client billed by both with no opening-balance business: the balance stays on the home copy', () => {
  const all = {
    clients: [{ id: 'c1', name: 'Asha Stores', openingBalance: 500, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable', openingBalanceBusiness: '', creditLimit: 9000 }],
    suppliers: [{ id: 's1', name: 'Paper Mill' }],
    bills: [sale('a1', A, {}, [], 'Asha Stores'), sale('a2', A, {}, [], 'asha stores '), sale('b1', B, {}, [], 'Asha Stores')],
    clientMaterial: [{ id: 'm1', clientId: 'c1', clientName: 'Asha Stores', ...own(B) }],
    purchases: [{ id: 'pa', date: '2026-04-03', supplierName: 'Paper Mill', ...own(A), items: [] }],
    jobWork: [{ id: 'j1', supplierId: 's1', vendorName: 'Paper Mill', ...own(B) }],
  };
  const { writes, report } = planSeparation(all, [A, B], B);
  const home = byId(writes, 'c1');
  const copy = byId(writes, copyId('c1', KB));
  assert.equal(home.ownerGstin, A.gstin);
  assert.equal(home.openingBalance, 500);
  assert.equal(copy.openingBalance, '');
  assert.equal(copy.openingBalanceBusiness, '');
  assert.equal(copy.creditLimit, 9000);
  assert.equal(copy.name, 'Asha Stores');
  assert.equal(byId(writes, 'm1').clientId, copyId('c1', KB));
  assert.deepEqual(report.openingBalanceHomeOnly, [{ clientId: 'c1', name: 'Asha Stores', home: KA }]);
  assert.equal(byId(writes, 'j1').supplierId, copyId('s1', KB));
  assert.equal(byId(writes, 's1').ownerGstin, A.gstin);
});

test('an opening balance set for a business makes it the home', () => {
  const all = {
    clients: [{ id: 'c1', name: 'Asha', openingBalance: 100, openingBalanceBusiness: KB }],
    bills: [sale('a1', A, {}, [], 'Asha'), sale('a2', A, {}, [], 'Asha')],
  };
  const { writes } = planSeparation(all, [A, B], A);
  assert.equal(byId(writes, 'c1').ownerName, B.businessName);
  assert.equal(byId(writes, copyId('c1', KA)).openingBalance, '');
});

test('a stock adjustment goes to its product\'s home business', () => {
  const all = { ...shared, products: [{ id: 'P', name: 'Pen', stock: 2 }], stockAdjustments: [{ id: 'sa', date: '2026-06-01', productId: 'P', quantity: -2, stockApplied: { P: -2 } }] };
  const { writes } = planSeparation(all, [A, B], B);
  assert.equal(byId(writes, 'sa').ownerGstin, A.gstin);
  assert.equal(byId(writes, 'P').stock, 4);
});

test('running the plan again on its own result writes nothing', () => {
  const all = {
    ...shared,
    clients: [{ id: 'c1', name: 'Asha Stores' }],
    bills: [...shared.bills.map((b) => ({ ...b, clientName: 'Asha Stores' }))],
    purchases: [...shared.purchases, { id: 'pb', date: '2026-04-02', ...own(B), items: [{ name: 'Pen', quantity: 5 }] }],
    products: [{ id: 'P', name: 'Pen', stock: 9 }],
    stockAdjustments: [{ id: 'sa', date: '2026-06-01', productId: 'P', quantity: 1, stockApplied: { P: 1 } }],
  };
  const first = planSeparation(all, [A, B], A);
  assert.equal(first.report.ok, true);
  const after = apply(all, first.writes);
  const again = planSeparation(after, [A, B], A);
  assert.deepEqual(again.writes, []);
  assert.equal(again.report.ok, true);
  // the stock of all copies still adds up to today's
  const total = after.products.filter((p) => p.id === 'P' || p.copiedFrom === 'P').reduce((s, p) => s + p.stock, 0);
  assert.equal(total, 9);
});

test('stock that is not a number fails the check: nothing is written', () => {
  const all = { ...shared, products: [{ id: 'P', name: 'Pen', stock: 'lots' }] };
  const { writes, report } = planSeparation(all, [A, B], A);
  assert.deepEqual(writes, []);
  assert.equal(report.ok, false);
  assert.deepEqual(report.products, ['P']);
  assert.match(report.reason, /add up/);
});
