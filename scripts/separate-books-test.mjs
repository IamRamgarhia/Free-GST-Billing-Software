// Every business fully separate: the plan that splits shared clients,
// products (with stock) and suppliers. Pure functions, no server.
//
// Run: `node --test scripts/separate-books-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { planSeparation, copyId, waitsForSeparation } from '../src/utils/separateBooks.js';
import { businessKeyOf, belongsToProfile, withFormerDetails, wasFormerly } from '../src/utils.js';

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
  // a service copy has no stock; a product nobody uses goes to the business
  // with the most invoices (A, 2 to 1), not to B although B is open (audit)
  assert.equal('stock' in byId(writes, copyId('S', KB)), false);
  assert.equal(byId(writes, 'X').ownerName, A.businessName);
  assert.equal(byId(writes, copyId('X', KB)), undefined);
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

test('a new business with no invoices takes nothing nobody used', () => {
  const C = { businessName: 'Brand New', gstin: '29ABCDE1234F3ZU' };
  const { writes } = planSeparation(shared, [A, B, C], C);
  assert.equal(byId(writes, 'X').ownerName, A.businessName);
  assert.ok(!writes.some((w) => w.record.ownerName === C.businessName));
});

test("a supplier's copy does not carry the home business's payments made before", () => {
  const books = {
    suppliers: [{ id: 'sup1', name: 'Paper Mart', openingBalance: 500, openingPayments: [{ date: '2026-04-02', amount: 200 }] }],
    purchases: [
      { id: 'pa', date: '2026-04-01', ...own(A), supplierName: 'Paper Mart', items: [] },
      { id: 'pa2', date: '2026-04-03', ...own(A), supplierName: 'Paper Mart', items: [] },
      { id: 'pb', date: '2026-04-01', ...own(B), supplierName: 'Paper Mart', items: [] },
    ],
  };
  const { writes } = planSeparation(books, [A, B], A);
  const copy = byId(writes, copyId('sup1', KB));
  assert.deepEqual(copy.openingPayments, []);
  assert.equal(byId(writes, 'sup1').openingPayments.length, 1);
});

test("an invoice in the Trash points at its own business's copy", () => {
  const trashed = { ...sale('b0', B, {}, [{ productId: 'P', quantity: 1 }]), data: { ...sale('b0', B, {}, [{ productId: 'P', quantity: 1 }]).data, stockApplied: {}, stockReturnedOnDelete: { P: -1 } } };
  const { writes, report } = planSeparation({ ...shared, trash: [trashed] }, [A, B], A);
  assert.equal(report.ok, true);
  const t = writes.find((w) => w.folder === 'trash' && w.id === 'b0')?.record;
  assert.equal(t.data.items[0].productId, copyId('P', KB));
  assert.deepEqual(t.data.stockReturnedOnDelete, { [copyId('P', KB)]: -1 });
  // and it does not change the stock split (P: home 6 + copy -2 as before)
  assert.equal(byId(writes, 'P').stock + byId(writes, copyId('P', KB)).stock, 4);
});

test('an old receipt goes to the business of its invoice, or the one that billed the client', () => {
  const books = {
    bills: [sale('a1', A, {}, [], 'Ravi Stores'), sale('b1', B, {}, [], 'Ravi Stores'), sale('b2', B, {}, [], 'Only B Client')],
    receipts: [
      { id: 'r1', clientName: 'Ravi Stores', amount: 100, billId: 'b1' }, // settles B's invoice
      { id: 'r2', clientName: 'Only B Client', amount: 50 }, // only B billed this client
      { id: 'r3', clientName: 'Ravi Stores', amount: 20 }, // both billed: left as it is
      { id: 'r4', clientName: 'Ravi Stores', amount: 30, ...own(A) }, // has its business already
    ],
  };
  const { writes } = planSeparation(books, [A, B], A);
  const r = (id) => writes.find((w) => w.folder === 'receipts' && w.id === id)?.record;
  assert.equal(r('r1').ownerName, B.businessName);
  assert.equal(r('r2').ownerName, B.businessName);
  assert.equal(r('r3'), undefined);
  assert.equal(r('r4'), undefined);
});

test('a saved template goes to the business whose products it uses', () => {
  const books = { ...shared, templates: [
    { id: 't1', name: 'Pens', items: [{ productId: 'X', quantity: 1 }] }, // X: nobody used it -> A
    { id: 't2', name: 'Labour', items: [{ name: 'Fitting charge', quantity: 1 }] }, // no products: for all
  ] };
  const { writes } = planSeparation(books, [A, B], B);
  const t = (id) => writes.find((w) => w.folder === 'templates' && w.id === id)?.record;
  assert.equal(t('t1').ownerName, A.businessName);
  assert.equal(t('t2'), undefined);
});

// #328 - "business name change karne ke bad sara data delete ho ja raha hai":
// a business with no GSTIN renamed, and every older record (filed under the
// old name) vanished from it. A corrected GSTIN did the same.
test('#328 a renamed business keeps its older records; old invoices keep the name they were made with', () => {
  const before = { businessName: 'DiceCodes Studio', gstin: '' };
  const after = withFormerDetails({ ...before, businessName: 'DiceCodes Studio LLP' }, before);
  assert.deepEqual(after.formerNames, ['DiceCodes Studio']);
  const old = sale('s1', before, {});
  assert.equal(belongsToProfile(old, after), true, 'an invoice made under the old name');
  assert.equal(old.data.profile.businessName, 'DiceCodes Studio', 'and it still prints the old name');
  assert.equal(belongsToProfile(sale('s2', { businessName: 'Other Traders', gstin: '' }, {}), after), false, 'never another business');
  // Renamed back: the name in use is never a former one.
  const back = withFormerDetails({ ...after, businessName: 'DiceCodes Studio' }, after);
  assert.deepEqual(back.formerNames, ['DiceCodes Studio LLP']);
  assert.equal(belongsToProfile(sale('s3', after, {}), back), true);
});

test('#328 a corrected GSTIN keeps the bills made under the old one', () => {
  const fixed = withFormerDetails({ ...A, gstin: '29ABCDE1234F9ZQ' }, A);
  assert.deepEqual(fixed.formerGstins, ['29ABCDE1234F1ZW']);
  assert.equal(belongsToProfile(sale('s1', A, {}), fixed), true);
  assert.equal(belongsToProfile(sale('s2', { businessName: 'DiceCodes', gstin: '29ABCDE1234F2ZV' }, {}), fixed), false, 'a third GSTIN is not this business');
});

test('#328 a different business typed over this one (name and GSTIN both new) gets no former details', () => {
  const other = withFormerDetails({ businessName: 'Other Traders', gstin: '27ABCDE1234F1ZX' }, A);
  assert.equal(other.formerNames, undefined);
  assert.equal(other.formerGstins, undefined);
  assert.equal(withFormerDetails(A, A), A, 'nothing changed: nothing added');
});

test('#328 wasFormerly says yes only to a record naming a former GSTIN or name, never to one it cannot compare', () => {
  const co = { businessName: 'DiceCodes Desk', gstin: '', formerNames: ['DiceCodes'], formerGstins: ['29ABCDE1234F1ZW'] };
  assert.equal(wasFormerly({ ownerName: 'dicecodes' }, co), true, 'former name, any capitals');
  assert.equal(wasFormerly({ ownerGstin: '29abcde1234f1zw' }, co), true, 'former GSTIN');
  assert.equal(wasFormerly({ ownerGstin: '27AAAAA0000A1Z5' }, co), false, 'a GSTIN only, not a former one: belongsToProfile would say yes here');
  assert.equal(wasFormerly({}, co), false, 'names no business');
  assert.equal(wasFormerly({ ownerName: 'Other Shop' }, co), false, 'another name');
  const withGstin = { ...co, gstin: '29ZZZZZ9999Z1Z9' };
  assert.equal(wasFormerly({ ownerGstin: '27AAAAA0000A1Z5', ownerName: 'DiceCodes' }, withGstin), false, 'both have GSTINs and they differ: the GSTIN decides');
  assert.equal(wasFormerly({ ownerName: 'DiceCodes' }, null), false);
});

test('#332 the start screen\'s check (HEAD /api/profile) never waits for the books to be separated; changes and lists do', () => {
  assert.equal(waitsForSeparation('HEAD', '/api/profile'), false, 'HEAD reads like GET');
  assert.equal(waitsForSeparation('GET', '/api/profile'), false);
  assert.equal(waitsForSeparation('GET', '/api/bills'), true, 'a list it changes');
  assert.equal(waitsForSeparation('HEAD', '/api/clients'), true);
  assert.equal(waitsForSeparation('POST', '/api/profile'), true, 'a change');
  assert.equal(waitsForSeparation('DELETE', '/api/bills/x'), true);
});
