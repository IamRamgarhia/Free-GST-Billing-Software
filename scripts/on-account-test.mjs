// v1.10.90 (#318, #320) - receipts on no invoice count in the client's
// balance; the Statement PDF lists each payment on its own date with its
// mode; an invoice prints Paid and Balance due once money is received;
// more built-in units.
//
// Run: `node --test scripts/on-account-test.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingAndAdvance, clientAccount, onAccountReceipts, statementRows, invoicePaidLine } from '../src/utils/clientLedger.js';
import { getAllUnits, getUnitUQC } from '../src/utils.js';

const profile = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
const mine = { profile };
const bill = (id, extra) => ({ id, invoiceNumber: id, clientName: 'Demo Traders', invoiceType: 'tax-invoice', status: 'unpaid', invoiceDate: '2026-05-01', totalAmount: 1000, data: { ...mine }, ...extra });
const rcp = (id, amount, date, extra) => ({ id, receiptNo: id, clientName: 'Demo Traders', amount, date, paymentMode: 'UPI', ownerGstin: profile.gstin, ownerName: profile.businessName, ...extra });
const balanceOf = (client, bills, receipts) => {
  const d = openingAndAdvance(client, bills, receipts, profile);
  const a = clientAccount(client.name, bills, profile, null, d.balance);
  return Math.round((a.owed - a.credit) * 100) / 100;
};

test('a receipt on no invoice takes money off the balance, with no opening balance', () => {
  const bills = [bill('INV-1')];
  assert.equal(balanceOf({ name: 'Demo Traders' }, bills, []), 1000);
  assert.equal(balanceOf({ name: 'Demo Traders' }, bills, [rcp('R1', 400, '2026-05-10')]), 600);
  assert.equal(balanceOf({ name: 'Demo Traders' }, bills, [rcp('R1', 1500, '2026-05-10')]), -500, 'more than owed: their advance');
  assert.equal(balanceOf({ name: 'Demo Traders' }, [], [rcp('R1', 300, '2026-05-10')]), -300, 'no invoice yet: an advance');
});

test('the opening balance is paid off first, the rest is an advance', () => {
  const client = { name: 'Demo Traders', openingBalance: 500, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable' };
  const d = openingAndAdvance(client, [bill('INV-1')], [rcp('R1', 800, '2026-05-10')], profile);
  assert.deepEqual([d.received, d.due, d.advance, d.balance], [500, 0, 300, -300]);
  assert.equal(balanceOf(client, [bill('INV-1')], [rcp('R1', 800, '2026-05-10')]), 700);
  assert.equal(balanceOf(client, [bill('INV-1')], [rcp('R1', 200, '2026-05-10')]), 1300, 'part of the opening balance paid');
});

test('a receipt already on an invoice, or another business, is not counted again', () => {
  const paidBill = bill('INV-1', { payments: [{ id: 'R1', amount: 400, date: '2026-05-10', mode: 'upi' }], paidAmount: 400 });
  assert.equal(balanceOf({ name: 'Demo Traders' }, [paidBill], [rcp('R1', 400, '2026-05-10')]), 600);
  const other = { ownerGstin: '27AAAAA0000A1Z5', ownerName: 'Other Co' };
  assert.equal(balanceOf({ name: 'Demo Traders' }, [bill('INV-1')], [rcp('R2', 400, '2026-05-10', other)]), 1000);
  // Split receipt (Settle oldest first): only what is on no invoice.
  const split = rcp('R3', 1200, '2026-05-10', { allocations: [{ billId: 'INV-1', invoiceNo: 'INV-1', amount: 1000 }] });
  const settled = bill('INV-1', { status: 'paid', paidAmount: 1000, payments: [{ id: 'R3_INV-1', receiptId: 'R3', receiptNo: 'R3', amount: 1000, date: '2026-05-10', mode: 'upi' }] });
  assert.equal(balanceOf({ name: 'Demo Traders' }, [settled], [split]), -200);
});

test('statement rows: each payment on its own date with its mode; receipts on no invoice; closing agrees', () => {
  const bills = [
    bill('INV-2', { invoiceDate: '2026-06-01', totalAmount: 500, payments: [{ id: 'p2', amount: 500, date: '2026-06-01', mode: 'cash' }], paidAmount: 500, status: 'paid' }),
    bill('INV-1', { payments: [{ id: 'p1', amount: 300, date: '2026-05-20', mode: 'bank-transfer' }], paidAmount: 300 }),
    bill('Q-1', { invoiceType: 'quotation' }),
    bill('OLD', { invoiceDate: '2026-04-15', totalAmount: 200, status: 'paid' }),
    bill('INV-3', { invoiceDate: '2026-06-05', totalAmount: 1180, data: { ...mine, totals: { total: 1180, tdsAmount: 10, netReceivable: 1170 } } }),
  ];
  const receipts = [rcp('R9', 250, '2026-05-25')];
  const rows = statementRows(bills, onAccountReceipts('Demo Traders', bills, receipts));
  assert.deepEqual(rows.map((r) => `${r.date} ${r.particulars}`), [
    '2026-04-15 OLD',
    '2026-04-15 Received for OLD',
    '2026-05-01 INV-1',
    '2026-05-20 Received by Bank Transfer for INV-1',
    '2026-05-25 Received by UPI on account (R9)',
    '2026-06-01 INV-2',
    '2026-06-01 Received by Cash for INV-2',
    '2026-06-05 INV-3',
    '2026-06-05 TDS deducted by client on INV-3',
  ]);
  const closing = rows.reduce((s, r) => s + r.debit - r.credit, 0);
  assert.equal(closing, balanceOf({ name: 'Demo Traders' }, bills, receipts), 'statement closing = Outstanding');
});

test('statement rows: credit moved between invoices nets to nothing; opening balance receipts are named', () => {
  const bills = [
    bill('INV-1', { payments: [{ id: 'a', amount: 1200, date: '2026-05-02', mode: 'upi' }, { id: 'b', amount: -200, date: '2026-05-03', mode: 'credit-transferred-out' }] }),
    bill('INV-2', { invoiceDate: '2026-05-03', payments: [{ id: 'c', amount: 200, date: '2026-05-03', mode: 'credit-applied' }] }),
  ];
  const rows = statementRows(bills, [rcp('R1', 300, '2026-04-10'), rcp('R2', 300, '2026-04-20')], { owed: 400, date: '2026-04-01' });
  assert.equal(rows.reduce((s, r) => s + r.debit - r.credit, 0), 2000 - 1200 - 600);
  assert.deepEqual(rows.filter((r) => r.kind === 'receipt').map((r) => r.particulars),
    ['Received by UPI against opening balance (R1)', 'Received by UPI against opening balance (R2)']);
  assert.ok(rows.some((r) => r.particulars === 'Extra paid on INV-1 moved to another invoice' && r.debit === 200));
});

test('invoice paid line: cash sale paid in full, part paid, nothing paid', () => {
  const totals = { total: 1180 };
  assert.deepEqual(invoicePaidLine([{ amount: '1180', mode: 'cash' }], totals), { paid: 1180, by: 'Cash', balance: 0 });
  assert.deepEqual(invoicePaidLine([{ amount: 500, mode: 'cash' }, { amount: 300, mode: 'upi' }], totals), { paid: 800, by: 'Cash 500.00, UPI 300.00', balance: 380 });
  assert.equal(invoicePaidLine([{ amount: '', mode: 'cash' }], totals), null);
  assert.equal(invoicePaidLine(null, totals), null);
  assert.equal(invoicePaidLine([{ amount: 1170, mode: 'upi' }], { total: 1180, tdsAmount: 10, netReceivable: 1170 }).balance, 0, 'less TDS');
});

test('units: CFT and the new ones are built in, once', () => {
  const labels = getAllUnits().map((u) => u.label);
  for (const u of ['CFT', 'Cu.m', 'Sq.yd', 'Quintal', 'Pkt', 'Carton', 'Bundle', 'Gross', 'Km']) assert.ok(labels.includes(u), u);
  assert.equal(new Set(labels).size, labels.length, 'no label twice');
  assert.equal(getUnitUQC('Cu.m'), 'CBM');
  assert.equal(getUnitUQC('CFT'), 'OTH');
});
