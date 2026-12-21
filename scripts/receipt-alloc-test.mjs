// v1.10.88 - Settle oldest first (src/utils/receiptAlloc.js), a split
// receipt counted once everywhere, and Remind All by client
// (clientLedger.js remindersByClient).
// Run: node --test scripts/receipt-alloc-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleOldestFirst, allocationPayment, allocatedByReceipt, onAccountPart, isSplitReceipt, receiptInvoices } from '../src/utils/receiptAlloc.js';
import { isReceiptsPayment, withReceiptPayment } from '../src/utils/bankMatch.js';
import { onAccountReceipts, remindersByClient, balanceReminderMessage, openingDue } from '../src/utils/clientLedger.js';
import { linkedMoneyLines } from '../src/utils/cashBook.js';

const inv = (id, invoiceNumber, invoiceDate, due) => ({ id, invoiceNumber, invoiceDate, due });

test('oldest invoice first, the last one part paid', () => {
  const r = settleOldestFirst(1500, [inv('b2', 'INV-2', '2026-10-05', 800), inv('b1', 'INV-1', '2026-09-01', 1000)]);
  assert.deepEqual(r.allocations, [{ billId: 'b1', invoiceNo: 'INV-1', amount: 1000 }, { billId: 'b2', invoiceNo: 'INV-2', amount: 500 }]);
  assert.equal(r.opening, 0);
  assert.equal(r.credit, 0);
});

test('the opening balance is settled before any invoice', () => {
  const r = settleOldestFirst(1200, [inv('b1', 'INV-1', '2026-09-01', 1000)], 500);
  assert.equal(r.opening, 500);
  assert.deepEqual(r.allocations, [{ billId: 'b1', invoiceNo: 'INV-1', amount: 700 }]);
  assert.equal(r.credit, 0);
});

test('more than all they owe: the rest stays credit', () => {
  const r = settleOldestFirst(2000.5, [inv('b1', 'INV-1', '2026-09-01', 1000.25)], 300);
  assert.equal(r.opening, 300);
  assert.equal(r.allocations[0].amount, 1000.25);
  assert.equal(r.credit, 700.25);
});

test('same date: by invoice number (2 before 10); nothing due is skipped', () => {
  const r = settleOldestFirst(100, [inv('a', 'INV-10', '2026-09-01', 50), inv('b', 'INV-2', '2026-09-01', 50), inv('c', 'INV-1', '2026-08-01', 0)]);
  assert.deepEqual(r.allocations.map((a) => a.invoiceNo), ['INV-2', 'INV-10']);
});

test('nothing to settle: no amount, or nothing owed', () => {
  assert.deepEqual(settleOldestFirst(0, [inv('b1', 'INV-1', '2026-09-01', 10)]), { opening: 0, allocations: [], credit: 0 });
  assert.deepEqual(settleOldestFirst(50, []), { opening: 0, allocations: [], credit: 50 });
});

// A split receipt of 2000: 1000 on INV-1, 700 on INV-2, 300 on no invoice.
const receipt = { id: 'rcp1', receiptNo: 'RCP/26-27/0005', clientName: 'Demo Traders', amount: 2000, date: '2026-12-01', paymentMode: 'Cash',
  allocations: [{ billId: 'b1', invoiceNo: 'INV-1', amount: 1000 }, { billId: 'b2', invoiceNo: 'INV-2', amount: 700 }] };
const base = { date: '2026-12-01', mode: 'cash', note: 'Receipt RCP/26-27/0005', recordedAt: '2026-12-01T10:00:00Z', receiptNo: receipt.receiptNo };
const bills = [
  { id: 'b1', invoiceNumber: 'INV-1', clientName: 'Demo Traders', invoiceDate: '2026-09-01', totalAmount: 1000, payments: [allocationPayment(receipt, receipt.allocations[0], base)] },
  { id: 'b2', invoiceNumber: 'INV-2', clientName: 'Demo Traders', invoiceDate: '2026-10-01', totalAmount: 900, payments: [{ id: 'p0', amount: 100, date: '2026-10-02', mode: 'upi' }, allocationPayment(receipt, receipt.allocations[1], base)] },
];

test('each part is a payment on its invoice that names the receipt', () => {
  const p = bills[0].payments[0];
  assert.equal(p.id, 'rcp1_b1');
  assert.equal(p.receiptId, 'rcp1');
  assert.equal(p.receiptNo, receipt.receiptNo);
  assert.equal(p.amount, 1000);
  assert.ok(isReceiptsPayment(receipt)(p), 'found as the receipt\'s payment (for edit and delete)');
  assert.ok(!isReceiptsPayment({ id: 'other', receiptNo: 'X' })(p));
  // Saved again: replaced, not added twice.
  const again = withReceiptPayment(bills[1].payments, receipt, allocationPayment(receipt, { billId: 'b2', amount: 650 }, base));
  assert.equal(again.length, 2);
  assert.equal(again[1].amount, 650);
});

test('only the part on no invoice counts as money on account', () => {
  const parts = allocatedByReceipt(bills);
  assert.equal(parts.get('rcp1'), 1700);
  assert.equal(onAccountPart(receipt, parts).amount, 300);
  assert.equal(onAccountPart({ ...receipt, amount: 1700 }, parts), null, 'all on invoices');
  const plain = { id: 'r9', amount: 50 };
  assert.equal(onAccountPart(plain, parts), plain, 'a receipt on no invoice is as it was');
  assert.ok(isSplitReceipt(receipt) && !isSplitReceipt(plain));
  assert.equal(receiptInvoices(receipt), 'INV-1, INV-2');
  assert.equal(receiptInvoices({ againstInvoice: 'INV-9' }), 'INV-9');
});

test('the client\'s account: 300 on account pays the opening balance first', () => {
  const onAcc = onAccountReceipts('Demo Traders', bills, [receipt]);
  assert.equal(onAcc.length, 1);
  assert.equal(onAcc[0].amount, 300);
  const client = { name: 'Demo Traders', openingBalance: 500, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable' };
  assert.deepEqual(openingDue(client, bills, [receipt], null), { opening: 500, received: 300, due: 200, date: '2026-04-01' });
});

test('cash book: the split receipt is one line of 2000, its parts are not added again', () => {
  const lines = linkedMoneyLines({ bills, receipts: [receipt] });
  const inCash = lines.filter((l) => l.mode === 'cash' || l.mode === 'Cash');
  assert.equal(inCash.length, 1);
  assert.equal(inCash[0].amount, 2000);
  assert.match(inCash[0].label, /INV-1, INV-2/);
  assert.equal(lines.filter((l) => l.mode === 'upi').length, 1, 'other payments still listed');
});

test('Remind All: one reminder per client and currency', () => {
  const owed = [
    { id: 'x1', invoiceNumber: 'INV-1', clientName: 'Demo Traders', totalAmount: 1000, paidAmount: 0, data: { details: { dueDate: '2026-10-01' } } },
    { id: 'x2', invoiceNumber: 'INV-2', clientName: ' demo traders ', totalAmount: 500, paidAmount: 200 },
    { id: 'x3', invoiceNumber: 'INV-3', clientName: 'Other Co', totalAmount: 300, paidAmount: 300 },
    { id: 'x4', invoiceNumber: 'EXP-1', clientName: 'Demo Traders', totalAmount: 100, currency: 'USD' },
    { id: 'x5', invoiceNumber: 'Q-1', clientName: 'Demo Traders', totalAmount: 100, invoiceType: 'quotation' },
  ];
  const groups = remindersByClient(owed, (b) => (b.id === 'x2' ? '9876543210' : ''));
  assert.equal(groups.length, 2, 'Demo in INR, Demo in USD; Other Co is paid, a quotation is owed nothing');
  assert.deepEqual(groups[0].unpaid.map((u) => [u.number, u.outstanding]), [['INV-1', 1000], ['INV-2', 300]]);
  assert.equal(groups[0].phone, '9876543210');
  assert.equal(groups[1].currency, 'USD');
  const msg = balanceReminderMessage(groups[0].clientName, groups[0].unpaid, { businessName: 'DiceCodes' }, '2026-12-01');
  assert.match(msg, /1,300/);
  assert.match(msg, /INV-1/);
  assert.match(msg, /INV-2/);
});
