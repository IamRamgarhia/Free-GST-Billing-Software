// v1.10.88 (#245, #148, #189) - the balance sheet worked out from the books:
// with complete records, what you own less what you owe equals the capital
// the records explain (no difference).
// Run: node --test scripts/balance-sheet-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyAccounts, bookLines } from '../src/utils/accounts.js';
import { balanceSheet } from '../src/utils/balanceSheet.js';

const profile = { businessName: 'DiceCodes', paymentAccounts: [{ id: 'hdfc', label: 'HDFC Current', bankName: 'HDFC Bank', isDefault: true }] };
const accounts = moneyAccounts(profile);
const amounts = (rows) => Object.fromEntries(rows.map((r) => [r.label, r.amount]));

// 100 pens bought at 10 + 18% GST and paid by bank; 10 sold at 20 + 18% GST,
// 200 received in cash; rent 800 in cash; GST of 100 paid by UPI; electricity
// 500 not paid yet; the owner put in 5000 and took out 300; 1000 moved from
// the bank to cash; 50 of cash sales typed in the cash book. 90 pens left.
const records = {
  products: [{ id: 'pen', name: 'Pen', purchasePrice: 10, sellingPrice: 20, stock: 90 }],
  purchases: [{
    id: 'PB1', invoiceNumber: 'GS/1', supplierName: 'Gupta', date: '2026-11-02',
    items: [{ productId: 'pen', name: 'Pen', quantity: 100, rate: 10, taxPercent: 18 }],
    payments: [{ id: 'x1', amount: 1180, date: '2026-11-03', mode: 'bank-transfer' }],
  }],
  bills: [{
    id: 'INV-1', invoiceNumber: 'INV-1', invoiceType: 'tax-invoice', invoiceDate: '2026-11-10', clientName: 'Mehta',
    totalAmount: 236, totalTaxAmount: 36, status: 'partial',
    payments: [{ id: 'p1', amount: 200, date: '2026-11-11', mode: 'cash' }],
    data: { items: [{ productId: 'pen', name: 'Pen', quantity: 10, rate: 20 }], stockApplied: { pen: -10 }, totals: {} },
  }],
  expenses: [
    { id: 'e1', date: '2026-11-15', amount: 800, gstAmount: 0, category: 'Office Rent', paymentMode: 'Cash', description: 'Rent' },
    { id: 'e2', date: '2026-11-20', amount: 100, gstAmount: 0, category: 'GST Paid', paymentMode: 'UPI', description: 'GST for October' },
    { id: 'e3', date: '2026-11-21', amount: 500, gstAmount: 0, category: 'Utilities', paymentStatus: 'unpaid', paymentMode: 'Cash', description: 'Electricity' },
  ],
  receipts: [],
  cashEntries: [{ id: 'c1', type: 'in', amount: 50, date: '2026-11-26', name: 'Counter', category: 'Sales', createdAt: '2026-11-26T10:00:00Z' }],
  transfers: [
    { id: 't1', kind: 'capital', date: '2026-11-01', amount: 5000, to: 'hdfc', createdAt: '2026-11-01T09:00:00Z' },
    { id: 't2', kind: 'transfer', date: '2026-11-12', amount: 1000, from: 'hdfc', to: 'cash', createdAt: '2026-11-12T09:00:00Z' },
    { id: 't3', kind: 'drawings', date: '2026-11-25', amount: 300, from: 'cash', createdAt: '2026-11-25T09:00:00Z' },
  ],
};
const sheet = (asOn, recs = records) => balanceSheet({ ...recs, profile, accounts, asOn, lines: bookLines(recs, accounts) });

test('end of the month: every line, and nothing left unexplained', () => {
  const bs = sheet('2026-11-30');
  assert.deepEqual(amounts(bs.assets), {
    'Cash in hand': 150,
    'HDFC Current': 2720,
    'What clients owe you': 36,
    'Closing stock (at purchase price)': 900,
    'GST input credit to carry forward': 244,
  });
  assert.deepEqual(amounts(bs.liabilities), { 'What you owe suppliers': 0, 'Expenses not paid yet': 500 });
  assert.equal(bs.capital, 3550);
  assert.deepEqual(amounts(bs.fromRecords), {
    'Money the owner put in': 5000,
    'Less: money the owner took out (drawings)': -300,
    'Profit so far (sales less cost of goods and expenses)': -1200,
    'Other cash book entries (money in less money out)': 50,
  });
  assert.equal(bs.difference, 0);
});

test('as on an earlier date: payments and stock as they were then', () => {
  const bs = sheet('2026-11-09');
  assert.equal(amounts(bs.assets)['HDFC Current'], 3820);
  assert.equal(amounts(bs.assets)['Closing stock (at purchase price)'], 1000);
  assert.equal(amounts(bs.assets)['What clients owe you'], 0);
  assert.equal(bs.capital, 5000);
  assert.equal(bs.difference, 0);
});

// v1.10.90 - every business has its own products and stock: another business's
// purchase of a "Pen" (found by name, no productId) is not a move of this Pen.
test('two businesses: only the open one\'s moves count in the stock', () => {
  const theirs = { id: 'PB9', date: '2026-11-20', ownerName: 'Other Traders', items: [{ name: 'Pen', quantity: 40, rate: 10, taxPercent: 18 }] };
  const bs = sheet('2026-11-09', { ...records, purchases: [...records.purchases, theirs] });
  assert.equal(amounts(bs.assets)['Closing stock (at purchase price)'], 1000);
  assert.equal(amounts(bs.fromRecords)['Stock you started with (before your first bill)'], undefined);
});

test('a bank opening balance adds only what it differs from the books', () => {
  const recs = {
    products: [], purchases: [], expenses: [], receipts: [], cashEntries: [],
    bills: [{
      id: 'S0', invoiceNumber: 'S0', invoiceType: 'tax-invoice', invoiceDate: '2026-10-15', totalAmount: 1000, totalTaxAmount: 0, status: 'paid',
      payments: [{ id: 'q', amount: 1000, date: '2026-10-15', mode: 'upi' }], data: { items: [], totals: {} },
    }],
    transfers: [{ id: 'o', kind: 'opening', date: '2026-11-01', amount: 8000, to: 'hdfc', createdAt: '2026-11-01T09:00:00Z' }],
  };
  const bs = sheet('2026-11-30', recs);
  assert.equal(amounts(bs.assets)['HDFC Current'], 8000);
  assert.equal(amounts(bs.fromRecords)['Opening balances of cash and bank'], 7000);
  assert.equal(bs.difference, 0);
});

test('money that is not the business\'s own: TDS and TCS, advances, overpaid invoices', () => {
  const recs = {
    products: [], purchases: [], expenses: [], cashEntries: [], transfers: [],
    bills: [{
      id: 'S1', invoiceNumber: 'S1', invoiceType: 'tax-invoice', invoiceDate: '2026-11-05', totalAmount: 1010, totalTaxAmount: 0, status: 'paid',
      payments: [{ id: 'q1', amount: 1000, date: '2026-11-06', mode: 'bank-transfer' }], data: { items: [], totals: { tdsAmount: 20, tcsAmount: 10 } },
    }],
    receipts: [{ id: 'r1', receiptNo: 'RCP-1', clientName: 'Sharma', amount: 400, date: '2026-11-07', paymentMode: 'Cash' }],
  };
  const bs = sheet('2026-11-30', recs);
  assert.equal(amounts(bs.assets)['TDS your clients deducted (claim it in your income tax return)'], 20);
  assert.equal(amounts(bs.liabilities)['TDS and TCS to deposit with the government'], 10);
  assert.equal(amounts(bs.liabilities)['Client advances and credit notes not refunded'], 400 + 10, 'the advance receipt and the 10 paid over what was owed');
  assert.equal(bs.difference, 0);
});

test('a supplier opening balance (#238) and what was paid against it', () => {
  const recs = {
    products: [], purchases: [], expenses: [], receipts: [], cashEntries: [], transfers: [], bills: [],
    suppliers: [
      { id: 's1', name: 'Gupta Steel', openingBalance: 1000, openingBalanceDate: '2026-04-01', openingBalanceType: 'payable',
        openingPayments: [{ id: 'op1', amount: 400, date: '2026-11-05', mode: 'bank-transfer' }] },
      { id: 's2', name: 'Arora', openingBalance: 250, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable' },
    ],
  };
  const bs = sheet('2026-11-30', recs);
  assert.equal(amounts(bs.assets)['HDFC Current'], -400, 'the payment left the bank');
  assert.equal(amounts(bs.liabilities)['What you owe suppliers'], 600);
  assert.equal(amounts(bs.assets)['What suppliers owe you (returns, opening balances)'], 250);
  assert.equal(amounts(bs.fromRecords)['Less: what you owed suppliers when you started (their opening balances)'], -750);
  assert.equal(bs.difference, 0);
  assert.equal(amounts(sheet('2026-11-01', recs).liabilities)['What you owe suppliers'], 1000, 'before the payment');
});

test('client opening balances (#214): what is left of them, and advances owed back', () => {
  const recs = {
    products: [], purchases: [], expenses: [], cashEntries: [], transfers: [], bills: [], suppliers: [],
    clients: [
      { id: 'c1', name: 'Mehta', openingBalance: 1000, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable' },
      { id: 'c2', name: 'Sharma', openingBalance: 300, openingBalanceDate: '2026-04-01', openingBalanceType: 'advance' },
    ],
    // Paid 400 of Mehta's opening balance in cash, on no invoice.
    receipts: [{ id: 'r1', receiptNo: 'RCP-1', clientName: 'Mehta', amount: 400, date: '2026-11-07', paymentMode: 'Cash' }],
  };
  const bs = sheet('2026-11-30', recs);
  assert.equal(amounts(bs.assets)['Cash in hand'], 400);
  assert.equal(amounts(bs.assets)['What clients owe you'], 600);
  assert.equal(amounts(bs.liabilities)['Client advances and credit notes not refunded'], 300, 'the advance only: the receipt paid the opening balance');
  assert.equal(amounts(bs.fromRecords)['Client balances you started with'], 700);
  assert.equal(bs.difference, 0);
  assert.equal(amounts(sheet('2026-11-01', recs).assets)['What clients owe you'], 1000, 'before the receipt');
});
