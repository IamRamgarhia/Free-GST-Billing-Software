// v1.10.90 (#275) - Day book: one day's documents and money, in time order, with totals.
// Run: `node scripts/day-book-test.mjs`
import assert from 'node:assert/strict';
import { dayBook } from '../src/utils/dayBook.js';
import { bookLines, moneyAccounts } from '../src/utils/accounts.js';

const D = '2026-12-21';
const profile = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW', paymentAccounts: [{ id: 'b1', label: 'HDFC', isDefault: true }] };
const accounts = moneyAccounts(profile);
const records = {
  bills: [
    { id: 'INV-1', invoiceNumber: 'INV-1', invoiceDate: D, invoiceType: 'tax-invoice', clientName: 'Asha Traders', totalAmount: 1180, createdAt: `${D}T10:00:00`,
      payments: [{ id: 'pay1', amount: 500, date: D, mode: 'cash', recordedAt: `${D}T10:05:00` }] },
    { id: 'CN-1', invoiceNumber: 'CN-1', invoiceDate: D, invoiceType: 'credit-note', clientName: 'Asha Traders', totalAmount: 118, createdAt: `${D}T12:00:00` },
    { id: 'QUO-1', invoiceNumber: 'QUO-1', invoiceDate: D, invoiceType: 'quotation', clientName: 'Ravi', totalAmount: 900, createdAt: `${D}T09:00:00` },
    { id: 'INV-X', invoiceNumber: 'INV-X', invoiceDate: D, invoiceType: 'tax-invoice', status: 'cancelled', totalAmount: 5000 },
    { id: 'INV-0', invoiceNumber: 'INV-0', invoiceDate: '2026-12-20', invoiceType: 'tax-invoice', totalAmount: 700 },
  ],
  receipts: [{ id: 'r1', receiptNo: 'RCP-1', date: D, amount: 300, paymentMode: 'upi', clientName: 'Ravi', recordedAt: `${D}T11:00:00` }],
  purchases: [{ id: 'pu1', invoiceNumber: 'S-9', date: D, supplierName: 'Paper Mart', items: [{ name: 'A4 Paper', quantity: 10, rate: 50, taxPercent: 18 }],
    payments: [{ id: 'pp1', amount: 200, date: D, mode: 'cash' }], createdAt: `${D}T13:00:00` }],
  debitNotes: [{ id: 'd1', dnNumber: 'DN-1', date: D, supplierName: 'Paper Mart', items: [{ name: 'A4 Paper', quantity: 1, rate: 50, taxPercent: 18 }] }],
  expenses: [
    { id: 'e1', date: D, amount: 400, category: 'Rent', paymentMode: 'cash' },
    { id: 'e2', date: D, amount: 100, category: 'Tea & snacks', paymentStatus: 'unpaid' },
  ],
  cashEntries: [{ id: 'c1', date: D, type: 'in', amount: 50, category: 'Other', createdAt: `${D}T15:00:00` }],
  transfers: [{ id: 't1', kind: 'transfer', date: D, amount: 1000, from: 'cash', to: 'b1', createdAt: `${D}T16:00:00` }],
  suppliers: [],
};
const lines = bookLines(records, accounts);
const book = dayBook({ ...records, lines, accounts }, { from: D, to: D });

assert.equal(book.rows.find((r) => r.number === 'INV-X'), undefined, 'the cancelled invoice is left out');
assert.equal(book.rows.find((r) => r.number === 'INV-0'), undefined, 'another day is left out');
assert.equal(book.rows[0].number, 'QUO-1', 'in the time they were entered: the 9:00 quote first');
assert.ok(book.rows.some((r) => r.label === 'Money moved: Cash in hand to HDFC' && r.amount === 1000 && !r.in && !r.out), 'money moved shows once, neither in nor out');
assert.equal(book.rows.filter((r) => r.key.startsWith('money:') && r.label.startsWith('Money moved')).length, 1);
const rent = book.rows.find((r) => r.key === 'expense:e1');
assert.equal(rent.amount, 400); assert.equal(rent.out, 400, 'a paid expense is one row: its value and the money out');
assert.equal(book.rows.find((r) => r.key === 'expense:e2').out, 0, 'an unpaid expense took no money out');

// Money in: 500 cash on INV-1 + 300 receipt + 50 cash book. Out: 200 supplier + 400 rent.
assert.deepEqual([book.totals.in, book.totals.out, book.totals.net], [850, 600, 250], 'the day\'s money in, out and net');
assert.deepEqual(book.totals.kinds.map((k) => [k.label, k.count, k.amount]), [
  ['Sales', 1, 1180], ['Credit notes', 1, 118], ['Quotes, orders and challans', 1, 900],
  ['Purchase bills', 1, 590], ['Debit notes', 1, 59], ['Expenses', 2, 500],
], 'totals by kind of document');
assert.equal(book.days.length, 1);
assert.deepEqual([book.days[0].in, book.days[0].out], [850, 600]);

const two = dayBook({ ...records, lines, accounts }, { from: '2026-12-20', to: D });
assert.deepEqual(two.days.map((d) => d.date), ['2026-12-20', D], 'a range: one group per day, oldest first');
assert.equal(two.totals.kinds.find((k) => k.kind === 'sale').amount, 1880);

console.log('day-book-test: all passed');
