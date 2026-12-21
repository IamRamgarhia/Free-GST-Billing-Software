// v1.10.88 (#239 part 1) - customer returns and RTO: what is left to return
// on each invoice line, the credit note a return makes, the claim and the
// Returns & RTO report (count, value, loss, open claims).
//
// Run: `node --test scripts/returns-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  returnLines, returnDraft, isReturnNote, claimOf, claimOpen, daysSince, returnRow, returnsReport, cleanClaim, lineValue,
} from '../src/utils/returns.js';
import { stockEffect } from '../src/utils.js';

const TODAY = '2026-12-05';
const inv = {
  id: 'FK1', invoiceNumber: 'FK1', invoiceType: 'tax-invoice', invoiceDate: '2026-11-20', totalAmount: 630, status: 'paid',
  data: {
    invoiceType: 'tax-invoice', taxInclusive: false, invoiceOptions: { showGST: true },
    details: { invoiceNumber: 'FK1', buyerOrderNo: 'OD1', dispatchDocNo: 'AWB1', dispatchedThrough: 'Flipkart' },
    items: [
      { id: 'l1', productId: 'p1', name: 'Steel Tiffin', quantity: 2, rate: 100, taxPercent: 5 },
      { id: 'l2', productId: 'p2', name: 'Bottle', quantity: 4, rate: 50, taxPercent: 5, discount: 20 },
    ],
    stockApplied: { p1: -2, p2: -4 },
  },
};
const cn = (no, type, items, extra = {}) => ({
  id: no, invoiceNumber: no, invoiceType: 'credit-note', invoiceDate: extra.date || '2026-11-25', totalAmount: extra.total ?? 0,
  status: extra.status || '',
  data: { invoiceType: 'credit-note', details: { originalInvoiceRef: 'FK1', dispatchedThrough: extra.party ?? 'Flipkart', ...(type ? { returnType: type } : {}), ...(extra.details || {}) }, items },
});

test('quantity left per line: sold less the earlier credit notes', () => {
  const none = returnLines(inv, []);
  assert.deepEqual(none.map((l) => [l.sold, l.returned, l.left, l.goods]), [[2, 0, 2, true], [4, 0, 4, true]]);
  // Same line id (made from the invoice), and a hand-made one matched by product.
  const earlier = [cn('CN1', 'customer', [{ id: 'l1', productId: 'p1', quantity: 1 }]), cn('CN2', null, [{ id: 'x', productId: 'p2', quantity: 3 }])];
  assert.deepEqual(returnLines(inv, earlier).map((l) => l.left), [1, 1]);
  // Never below 0, even when more was credited than sold.
  assert.equal(returnLines(inv, [cn('CN3', 'rto', [{ id: 'l1', quantity: 5 }])])[0].left, 0);
  // By name when there is no product.
  const byName = { data: { items: [{ name: 'Gift wrap', quantity: 1 }] } };
  assert.equal(returnLines(byName, [cn('CN4', null, [{ name: ' gift WRAP ', quantity: 1 }])])[0].left, 0);
});

test('the return credit note: picked lines, conditions, type, linked to the invoice', () => {
  const d = returnDraft(inv, 'rto', [{ qty: 1, condition: 'Damaged' }, { qty: 2, condition: 'Good' }]);
  assert.equal(d.invoiceType, 'credit-note');
  assert.equal(d.data.details.originalInvoiceRef, 'FK1');
  assert.equal(d.data.details.returnType, 'rto');
  assert.equal(d.data.details.buyerOrderNo, 'OD1');
  assert.deepEqual(d.data.items.map((it) => [it.id, it.quantity, it.returnCondition]), [['l1', 1, 'Damaged'], ['l2', 2, 'Good']]);
  // A fixed ₹20 discount on 4 bottles: half of it for 2 returned.
  assert.equal(d.data.items[1].discount, 10);
  // No stock record from the invoice; only the Good line comes back into stock.
  assert.equal(d.data.stockApplied, undefined);
  assert.deepEqual(stockEffect(d.data.items, 'credit-note', ''), { p2: 2 });
  // A line with no quantity is left out; the invoice is not changed.
  const one = returnDraft(inv, 'customer', [{ qty: 0 }, { qty: 4 }]);
  assert.deepEqual(one.data.items.map((it) => it.id), ['l2']);
  assert.equal(one.data.items[0].discount, 20);
  assert.equal(inv.data.items[0].quantity, 2);
  // A fixed bill discount is cut down in proportion; a percent one is not.
  const withDisc = { ...inv, data: { ...inv.data, invoiceOptions: { invoiceDiscountType: 'fixed', invoiceDiscountValue: 40 } } };
  assert.equal(returnDraft(withDisc, 'rto', [{ qty: 2 }, { qty: 0 }]).data.invoiceOptions.invoiceDiscountValue, 20);
  const pct = { ...inv, data: { ...inv.data, invoiceOptions: { invoiceDiscountType: 'percent', invoiceDiscountValue: 10 } } };
  assert.equal(returnDraft(pct, 'rto', [{ qty: 1 }, { qty: 0 }]).data.invoiceOptions.invoiceDiscountValue, 10);
});

test('claims: needed only for what did not come back Good, open until settled', () => {
  assert.equal(claimOf(cn('A', 'rto', [{ quantity: 1, rate: 10 }])), null);
  assert.deepEqual(claimOf(cn('B', 'rto', [{ quantity: 1, rate: 10, returnCondition: 'Lost' }])), { status: 'to-file', party: 'Flipkart' });
  const saved = { status: 'filed', party: 'Delhivery', amount: 100 };
  assert.equal(claimOf(cn('C', 'rto', [], { details: { returnClaim: saved } })), saved);
  assert.equal(claimOpen({ status: 'to-file' }), true);
  assert.equal(claimOpen({ status: 'filed' }), true);
  assert.equal(claimOpen({ status: 'approved', amount: 100, received: 40 }), true);
  assert.equal(claimOpen({ status: 'approved', amount: 100, received: 100 }), false);
  assert.equal(claimOpen({ status: 'rejected' }), false);
  assert.equal(claimOpen(null), false);
  assert.equal(daysSince('2026-11-25', TODAY), 10);
  assert.equal(daysSince('', TODAY), 0);
  assert.equal(daysSince('2026-12-09', TODAY), 0);
});

test('editing a claim is safe: clean values, and it never touches items or totals', () => {
  const c = cleanClaim({ status: 'hacked', party: `  ${'x'.repeat(200)}`, amount: '-5', received: '12.346', filedOn: '25/11/2026', settledOn: '2026-12-01', note: ' https://youtu.be/abc ' });
  assert.equal(c.status, 'to-file');
  assert.equal(c.party.length, 80);
  assert.equal(c.amount, 0);
  assert.equal(c.received, 12.35);
  assert.equal(c.filedOn, '');
  assert.equal(c.settledOn, '2026-12-01');
  assert.equal(c.note, 'https://youtu.be/abc');
});

test('line value: as credited, GST included when charged', () => {
  const note = { data: { taxInclusive: false, invoiceOptions: {} } };
  assert.equal(lineValue({ quantity: 2, rate: 100, taxPercent: 5 }, note), 210);
  assert.equal(lineValue({ quantity: 2, rate: 105, taxPercent: 5 }, { data: { taxInclusive: true } }), 210);
  assert.equal(lineValue({ quantity: 2, rate: 100, taxPercent: 5 }, { data: { invoiceOptions: { showGST: false } } }), 200);
});

test('Returns & RTO report: counts, value, by product and marketplace, loss and open claims', () => {
  const bills = [
    inv,
    // RTO, one tiffin damaged (105) and one good (105); claim filed, 50 received.
    cn('CN1', 'rto', [
      { productId: 'p1', name: 'Steel Tiffin', quantity: 1, rate: 100, taxPercent: 5, returnCondition: 'Damaged' },
      { productId: 'p1', name: 'Steel Tiffin', quantity: 1, rate: 100, taxPercent: 5 },
    ], { total: 210, details: { returnClaim: { status: 'approved', amount: 105, received: 50, filedOn: '2026-11-26' } } }),
    // Customer return of a bottle, lost by the courier: claim not filed yet.
    cn('CN2', 'customer', [{ productId: 'p2', name: 'Bottle', quantity: 1, rate: 50, taxPercent: 5, returnCondition: 'Lost' }], { total: 52.5, party: 'Delhivery', date: '2026-11-30' }),
    // Not counted: a credit note without a return type, a cancelled return, one outside the period.
    cn('CN3', null, [{ productId: 'p1', name: 'Steel Tiffin', quantity: 1, rate: 100, returnCondition: 'Damaged' }], { total: 100 }),
    cn('CN4', 'rto', [{ productId: 'p1', name: 'Steel Tiffin', quantity: 1, rate: 100 }], { total: 105, status: 'cancelled' }),
    cn('CN5', 'rto', [{ productId: 'p1', name: 'Steel Tiffin', quantity: 1, rate: 100 }], { total: 105, date: '2026-10-01' }),
  ];
  assert.equal(isReturnNote(bills[3]), false);
  assert.equal(isReturnNote(bills[4]), false);
  const r = returnsReport(bills, { from: '2026-11-01', to: '2026-11-30' }, TODAY);
  assert.deepEqual(r.types, { rto: { count: 1, value: 210 }, customer: { count: 1, value: 52.5 } });
  assert.equal(r.notGood, 157.5);
  assert.equal(r.received, 50);
  assert.equal(r.loss, 107.5);
  assert.deepEqual(r.byProduct.map((p) => [p.name, p.rto, p.customer, p.value, p.notGood]), [['Steel Tiffin', 2, 0, 210, 105], ['Bottle', 0, 1, 52.5, 52.5]]);
  assert.deepEqual(r.byParty.map((p) => [p.name, p.rto, p.customer, p.loss]), [['Flipkart', 1, 0, 55], ['Delhivery', 0, 1, 52.5]]);
  // Open claims, oldest first: approved but part paid (from the filed date), and not filed (from the note's date).
  assert.deepEqual(r.openClaims.map((x) => [x.number, x.claim.status, x.days]), [['CN1', 'approved', 9], ['CN2', 'to-file', 5]]);
  // All time takes in the October RTO too.
  assert.equal(returnsReport(bills, null, TODAY).types.rto.count, 2);
  assert.equal(returnRow(bills[5], TODAY).open, false);
});
