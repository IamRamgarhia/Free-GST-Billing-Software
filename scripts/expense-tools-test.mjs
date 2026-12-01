// v1.10.88 - Expenses: past vendors, the paid-mode words, Mark paid
// (src/utils/expensePayment.js).
// Run: node --test scripts/expense-tools-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pastVendors, expenseModeFor, paidModeKeyOf, expenseMarkedPaid, expenseDue } from '../src/utils/expensePayment.js';

test('past vendors: one per name (case ignored), the latest expense wins, sorted by name', () => {
  const list = pastVendors([
    { date: '2026-10-01', vendorName: 'Ram Rent', category: 'Office Rent', gstPercent: 0, vendorGstin: '' },
    { date: '2026-11-01', vendorName: 'ram rent ', category: 'Office Rent', gstPercent: 18, vendorGstin: '27AAAAA0000A1Z5' },
    { date: '2026-09-01', vendorName: 'Airtel', category: 'Internet & Phone', gstPercent: 18 },
    { date: '2026-09-02', vendorName: '', category: 'Other' },
  ]);
  assert.deepEqual(list.map(v => v.name), ['Airtel', 'ram rent']);
  assert.deepEqual(list[1], { name: 'ram rent', category: 'Office Rent', gstPercent: 18, gstin: '27AAAAA0000A1Z5' });
  assert.deepEqual(pastVendors(null), []);
});

test('paid-mode keys and the expense form words go both ways', () => {
  for (const key of ['cash', 'upi', 'bank-transfer', 'cheque', 'card', 'other']) assert.equal(paidModeKeyOf(expenseModeFor(key)), key);
  assert.equal(expenseModeFor('bank-transfer'), 'Bank Transfer');
  assert.equal(expenseModeFor('nonsense'), 'Bank Transfer');
  assert.equal(paidModeKeyOf('Something else'), 'other');
});

test('Mark paid: paid in full, the way chosen, nothing else changed', () => {
  const e = { id: 'exp_1', amount: 1180, paymentStatus: 'partial', paidAmount: 500, paymentMode: 'Bank Transfer', date: '2026-11-01' };
  const paid = expenseMarkedPaid(e, 'cash');
  assert.equal(paid.paymentStatus, 'paid');
  assert.equal(paid.paidAmount, 1180);
  assert.equal(paid.paymentMode, 'Cash');
  assert.equal(paid.id, 'exp_1');
  assert.equal(paid.date, '2026-11-01');
  assert.equal(expenseDue(paid), 0);
  assert.equal(e.paymentStatus, 'partial'); // the original is not changed
});
