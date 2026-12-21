// v1.10.88 - Reports -> Check my books (src/utils/checkBooks.js).
// Run: node --test scripts/check-books-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkBooks, invoicesMissingHsn, clientsMissingState, negativeStock, accountsWithoutOpening, purchasesMissingItcDetails,
} from '../src/utils/checkBooks.js';
import { moneyAccounts, bookLines } from '../src/utils/accounts.js';

const profile = { businessName: 'DiceCodes', gstin: '03AAACD1234E1Z5', paymentAccounts: [{ id: 'hdfc', label: 'HDFC Current', bankName: 'HDFC Bank', isDefault: true }] };
const mine = { ownerGstin: profile.gstin, ownerName: profile.businessName };
const other = { ownerGstin: '07AAACX9999X1Z1', ownerName: 'Other Firm' };
const bill = (n, items, extra = {}) => ({ id: n, invoiceNumber: n, invoiceType: 'tax-invoice', status: 'unpaid', ...mine, data: { items }, ...extra });

test('invoices: a named line with no HSN on a tax invoice of this business', () => {
  const bills = [
    bill('INV-1', [{ name: 'Pen', hsn: '9608' }]),
    bill('INV-2', [{ name: 'Pen', hsn: '9608' }, { name: 'Repair', hsn: '' }]),
    bill('INV-3', [{ name: 'Ink', hsn: 'N/A' }]),
    bill('INV-4', [{ name: '', hsn: '' }]), // an empty row
    bill('INV-5', [{ name: 'Pen' }], { invoiceType: 'quotation' }),
    bill('INV-6', [{ name: 'Pen' }], { status: 'cancelled' }),
    bill('INV-7', [{ name: 'Pen' }], { invoiceType: 'bill-of-supply' }),
    bill('INV-8', [{ name: 'Pen' }], other),
  ];
  assert.deepEqual(invoicesMissingHsn(bills, profile).map((b) => b.invoiceNumber), ['INV-2', 'INV-3']);
});

test('clients: no state, in India, not the Cash Sale walk-in', () => {
  const clients = [
    { name: 'Sharma Traders', state: 'Punjab' },
    { name: 'Gupta Stores', state: '' },
    { name: 'Mehta & Sons', state: '  ', country: 'India' },
    { name: 'Acme Inc', state: '', country: 'United States' },
    { name: 'Cash Sale', state: '' },
  ];
  assert.deepEqual(clientsMissingState(clients).map((c) => c.name), ['Gupta Stores', 'Mehta & Sons']);
});

test('products: stock below zero; services and uncounted ones never', () => {
  const products = [
    { name: 'Pen', stock: -3 }, { name: 'Ink', stock: 0 }, { name: 'Pad', stock: 5 },
    { name: 'Repair', stock: -1, kind: 'service' }, { name: 'Box', stock: '' },
  ];
  assert.deepEqual(negativeStock(products).map((p) => p.name), ['Pen']);
});

test('accounts: cash and each bank need an opening balance', () => {
  const accounts = moneyAccounts(profile);
  assert.deepEqual(accountsWithoutOpening(bookLines({}, accounts), accounts).map((a) => a.id), ['cash', 'hdfc']);
  const transfers = [{ id: 't1', kind: 'opening', date: '2026-04-01', amount: 25000, to: 'hdfc' }];
  assert.deepEqual(accountsWithoutOpening(bookLines({ transfers }, accounts), accounts).map((a) => a.id), ['cash']);
  const cashEntries = [{ id: 'c1', type: 'in', date: '2026-04-01', amount: 1500, category: 'Opening balance' }];
  assert.deepEqual(accountsWithoutOpening(bookLines({ transfers, cashEntries }, accounts), accounts), [], 'a cash book opening counts for cash');
  const noBank = moneyAccounts({ businessName: 'DiceCodes' });
  assert.deepEqual(accountsWithoutOpening(bookLines({}, noBank), noBank).map((a) => a.id), ['cash'], 'the stand-in Bank of a business with no bank account is left out');
  const archived = moneyAccounts({ paymentAccounts: [{ id: 'old', label: 'Old', isActive: false }] });
  assert.deepEqual(accountsWithoutOpening(bookLines({}, archived), archived).map((a) => a.id), ['cash'], 'an archived account is left out');
});

test('purchase bills: GST to claim but no supplier bill no. or GSTIN', () => {
  const line = { name: 'Paper', quantity: 1, rate: 100, taxPercent: 18 };
  const p = (id, extra) => ({ id, supplierName: id, invoiceNumber: 'S-1', supplierGstin: '03AAACS1111A1Z1', items: [line], ...mine, ...extra });
  const purchases = [
    p('ok'), p('no-number', { invoiceNumber: '' }), p('no-gstin', { supplierGstin: '' }),
    p('no-gst', { supplierGstin: '', items: [{ ...line, taxPercent: 0 }] }),
    p('rcm', { supplierGstin: '', reverseCharge: true }),
    p('cancelled', { invoiceNumber: '', status: 'cancelled' }),
    p('other-firm', { invoiceNumber: '', ...other }),
    p('old-total', { items: [], totalTax: 18, invoiceNumber: '' }),
  ];
  assert.deepEqual(purchasesMissingItcDetails(purchases, profile).map((x) => x.id), ['no-number', 'no-gstin', 'old-total']);
});

test('the list: problems first with counts, the rest ticked; GST checks only in India', () => {
  const accounts = moneyAccounts(profile);
  const list = checkBooks({
    bills: [bill('INV-2', [{ name: 'Repair' }])], clients: [{ name: 'Gupta Stores' }], products: [{ name: 'Pen', stock: 4 }],
    lines: bookLines({}, accounts), accounts, profile, difference: -1250.5,
  });
  assert.deepEqual(list.map((r) => [r.id, r.count]), [['hsn', 1], ['state', 1], ['opening', 2], ['difference', 1], ['stock', 0], ['itc', 0]]);
  assert.equal(list.find((r) => r.id === 'difference').amount, -1250.5);
  assert.deepEqual(list.find((r) => r.id === 'opening').go, { view: 'cashbook', click: 'Accounts' });
  assert.deepEqual(list.find((r) => r.id === 'hsn').examples, ['INV-2']);
  assert.equal(checkBooks({ difference: 0.004 }).find((r) => r.id === 'difference').count, 0, 'paise rounding is not a problem');
  assert.deepEqual(checkBooks({ india: false }).map((r) => r.id).sort(), ['difference', 'opening', 'stock']);
  assert.deepEqual(checkBooks().every((r) => r.count === 0), true, 'nothing given: nothing to fix');
});
