// v1.10.88 (#245, #148, #189) - Cash & bank: transfers, which account each
// money line lands in, opening balances, ledgers, balances and the cash flow.
// Run: node --test scripts/accounts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateTransfer, cleanTransfer } from '../src/utils/transfers.js';
import { moneyAccounts, accountFor, bookLines, accountLedger, balancesOn, cashFlow, statementCounts, liveLines, NO_BANK } from '../src/utils/accounts.js';
import { linkedCashLines } from '../src/utils/cashBook.js';

const profile = {
  businessName: 'DiceCodes',
  paymentAccounts: [
    { id: 'hdfc', label: 'HDFC Current', bankName: 'HDFC Bank', upiId: 'dicecodes@hdfc', isDefault: true },
    { id: 'sbi', label: 'SBI Savings', bankName: 'SBI', upiId: '' },
  ],
};
const accounts = moneyAccounts(profile);

test('transfers: what can be saved', () => {
  const ok = { kind: 'transfer', date: '2026-12-01', amount: 500, from: 'cash', to: 'hdfc' };
  assert.equal(validateTransfer(ok), '');
  assert.equal(validateTransfer({ ...ok, to: 'cash' }), 'Choose two different accounts');
  assert.equal(validateTransfer({ ...ok, amount: 0 }), 'Enter an amount more than 0');
  assert.equal(validateTransfer({ ...ok, amount: 'abc' }), 'Enter an amount');
  assert.equal(validateTransfer({ ...ok, kind: 'gift' }), 'Choose what kind of entry this is');
  assert.equal(validateTransfer({ ...ok, date: '2026-02-30' }), 'Enter a date');
  assert.equal(validateTransfer({ ...ok, note: 'x'.repeat(301) }), 'The note is too long (300 letters at most)');
  assert.equal(validateTransfer({ kind: 'drawings', date: '2026-12-01', amount: 100 }), 'Choose the account the money comes out of');
  assert.equal(validateTransfer({ kind: 'capital', date: '2026-12-01', amount: 100 }), 'Choose the account the money goes into');
  assert.equal(validateTransfer({ kind: 'opening', date: '2026-04-01', amount: -2500, to: 'sbi' }), '', 'an overdrawn opening balance is fine');
  assert.equal(validateTransfer([]), 'Invalid entry');
  assert.deepEqual(
    cleanTransfer({ kind: 'capital', date: '2026-12-01', amount: '100.456', from: 'cash', to: ' hdfc ', extra: 1, createdAt: 'T' }),
    { kind: 'capital', date: '2026-12-01', amount: 100.46, from: '', to: 'hdfc', note: '', ownerGstin: '', ownerName: '', createdAt: 'T' },
    'stored rounded to the paisa, unknown fields dropped, no From for money put in',
  );
});

test('accounts: cash in hand, then each bank; a plain Bank when none is set up', () => {
  assert.deepEqual(accounts.map((a) => [a.id, a.name, a.kind]), [['cash', 'Cash in hand', 'cash'], ['hdfc', 'HDFC Current', 'bank'], ['sbi', 'SBI Savings', 'bank']]);
  assert.deepEqual(moneyAccounts({}).map((a) => a.id), ['cash', NO_BANK]);
});

test('each money line lands in an account', () => {
  assert.equal(accountFor({ mode: 'Cash', accountId: 'sbi' }, accounts), 'cash', 'cash is always Cash in hand');
  assert.equal(accountFor({ mode: 'upi', accountId: 'sbi' }, accounts), 'sbi', 'the account chosen on it');
  assert.equal(accountFor({ mode: 'bank-transfer', billAccount: 'sbi' }, accounts), 'sbi', 'else the account printed on its invoice');
  assert.equal(accountFor({ mode: 'UPI' }, accounts), 'hdfc', 'UPI: the only account with a UPI ID');
  assert.equal(accountFor({ mode: 'cheque', accountId: 'closed' }, accounts), 'hdfc', 'an account no longer there: the default bank');
  assert.equal(accountFor({ mode: 'other' }, moneyAccounts({})), NO_BANK);
  const twoUpi = moneyAccounts({ paymentAccounts: [{ id: 'a', upiId: 'a@x' }, { id: 'b', upiId: 'b@x', isDefault: true }] });
  assert.equal(accountFor({ mode: 'upi' }, twoUpi), 'b', 'two UPI accounts: the default one');
});

const world = {
  bills: [{
    id: 'INV-1', invoiceNumber: 'INV-1', clientName: 'Mehta', invoiceType: 'tax-invoice', invoiceDate: '2026-11-01',
    payments: [
      { id: 'p1', amount: 1000, date: '2026-11-02', mode: 'upi' },
      { id: 'p2', amount: 500, date: '2026-11-03', mode: 'cash' },
      { id: 'p3', amount: 70, date: '2026-11-03', mode: 'credit-applied' },
    ],
  }],
  expenses: [{ id: 'e1', date: '2026-11-05', amount: 200, paymentMode: 'Bank Transfer', accountId: 'sbi', description: 'Rent' }],
  purchases: [{ id: 'pb1', invoiceNumber: 'GS/1', supplierName: 'Gupta', date: '2026-10-01', payments: [{ id: 'x1', amount: 300, date: '2026-10-20', mode: 'cheque' }] }],
  cashEntries: [{ id: 'c1', type: 'in', amount: 50, date: '2026-11-04', category: 'Sales', createdAt: '2026-11-04T10:00:00Z' }],
  transfers: [
    { id: 't1', kind: 'transfer', date: '2026-11-10', amount: 400, from: 'cash', to: 'hdfc', createdAt: '2026-11-10T10:00:00Z' },
    { id: 't2', kind: 'opening', date: '2026-11-01', amount: 10000, to: 'hdfc', createdAt: '2026-11-01T09:00:00Z' },
    { id: 't3', kind: 'drawings', date: '2026-11-12', amount: 100, from: 'cash', createdAt: '2026-11-12T10:00:00Z' },
    { id: 't4', kind: 'capital', date: '2026-11-13', amount: 2000, to: 'sbi', createdAt: '2026-11-13T10:00:00Z' },
  ],
};

test('balances, with an opening balance and transfers', () => {
  const lines = bookLines(world, accounts);
  const bal = Object.fromEntries(balancesOn(lines, accounts).map((a) => [a.id, a.balance]));
  assert.deepEqual(bal, { cash: 50, hdfc: 11400, sbi: 1800 });
  assert.equal(lines.find((l) => l.key === 'purchase:pb1:x1').dropped, true, 'a payment before the opening balance is inside it');
  assert.equal(lines.find((l) => l.key === 'opening:t2').before, -300, 'the opening knows what it replaced');
  assert.equal(lines.some((l) => l.mode === 'credit-applied'), false, 'moving client credit is no money');
  assert.deepEqual(liveLines(lines, 'cash').map((l) => l.key).sort(), ['drawings:t3', 'own:c1', 'payment:INV-1:p2', 'transfer:t1:out']);
  assert.deepEqual(linkedCashLines(world).map((l) => l.key), ['payment:INV-1:p2'], 'the cash book still shows only cash');
  assert.deepEqual(Object.fromEntries(balancesOn(lines, accounts, '2026-11-05').map((a) => [a.id, a.balance])), { cash: 550, hdfc: 11000, sbi: -200 }, 'as on a date');
});

test('ledger of one account for a period', () => {
  const led = accountLedger(bookLines(world, accounts), 'hdfc', { from: '2026-11-02', to: '2026-11-30' });
  assert.equal(led.opening, 10000);
  assert.deepEqual(led.rows.map((r) => [r.key, r.type, r.balance]), [['payment:INV-1:p1', 'in', 11000], ['transfer:t1:in', 'in', 11400]]);
  assert.equal(led.closing, 11400);
});

test('a newer opening balance replaces the older one', () => {
  const transfers = [...world.transfers, { id: 't5', kind: 'opening', date: '2026-11-11', amount: 5000, to: 'hdfc', createdAt: '2026-11-11T09:00:00Z' }];
  const lines = bookLines({ ...world, transfers }, accounts);
  assert.equal(lines.find((l) => l.key === 'opening:t2').dropped, true);
  assert.equal(balancesOn(lines, accounts).find((a) => a.id === 'hdfc').balance, 5000);
});

test('cash flow of a period, by account and in total', () => {
  const flow = cashFlow(bookLines(world, accounts), accounts, { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(flow.accounts.map((a) => a.id), ['cash', 'hdfc', 'sbi']);
  assert.deepEqual(flow.opening.amounts, [0, 0, 0]);
  const row = (kind, type) => flow.rows.find((r) => r.kind === kind && r.type === type);
  assert.deepEqual(row('sale', 'in').amounts, [500, 1000, 0]);
  assert.deepEqual(row('opening', 'in').amounts, [0, 10000, 0]);
  assert.equal(row('transfer', 'in').total, row('transfer', 'out').total, 'moves between your accounts cancel out in the total');
  assert.deepEqual(flow.closing.amounts, [50, 11400, 1800]);
  assert.equal(flow.closing.total, 13250);
  assert.equal(flow.rows.some((r) => r.kind === 'supplier'), false, 'a row with nothing in it is left out');
});

test('bank matching counts per bank, by the statement bank name', () => {
  const statements = [
    { bankName: 'HDFC Bank', lines: [{ status: 'matched' }, { status: 'open' }, { status: 'ignored' }] },
    { bankName: 'ICICI', lines: [{ status: 'open' }] },
  ];
  assert.deepEqual(statementCounts(statements, accounts[1]), { done: 2, open: 1 });
  assert.equal(statementCounts(statements, accounts[2]), null);
});

test('a payment against a supplier opening balance (#238) lands by its mode', () => {
  const suppliers = [{ id: 's1', name: 'Gupta', openingBalance: 900, openingBalanceDate: '2026-04-01', openingPayments: [
    { id: 'a', amount: 300, date: '2026-11-02', mode: 'cash' },
    { id: 'b', amount: 200, date: '2026-11-03', mode: 'cheque', accountId: 'sbi' },
  ] }];
  const lines = bookLines({ suppliers }, accounts);
  assert.deepEqual(lines.map((l) => [l.key, l.accountId, l.kind, l.type]), [
    ['supplier-opening:s1:a', 'cash', 'supplier', 'out'],
    ['supplier-opening:s1:b', 'sbi', 'supplier', 'out'],
  ]);
  assert.deepEqual(linkedCashLines({ suppliers }).map((l) => l.key), ['supplier-opening:s1:a'], 'the cash book shows the cash one');
});
