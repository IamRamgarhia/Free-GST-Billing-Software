// v1.10.90 (#315) - profit on each invoice (Dashboard -> Profit column).
// Run: `node scripts/invoice-profit-test.mjs`
import assert from 'node:assert/strict';
import { invoiceProfits, costOfGoodsSold } from '../src/utils/products.js';

const products = [
  { id: 'p1', name: 'A4 Paper', purchasePrice: 60 },
  { id: 'p2', name: 'Stapler', purchasePrice: '' },
  { id: 's1', name: 'Setup', kind: 'service' },
];
const bill = (id, type, items, totals, extra = {}) => ({ id, invoiceType: type, totalAmount: totals[0], totalTaxAmount: totals[1], data: { items, totals: { tcsAmount: totals[2] || 0 } }, ...extra });
const bills = [
  bill('A', 'tax-invoice', [{ productId: 'p1', name: 'A4 Paper', quantity: 10, rate: 100 }], [1180, 180]),
  bill('B', 'tax-invoice', [{ productId: 'p1', name: 'A4 Paper', quantity: 1, rate: 100 }, { productId: 's1', name: 'Setup', quantity: 1, rate: 500 }], [708.5, 108, 0.5]),
  bill('C', 'credit-note', [{ productId: 'p1', name: 'A4 Paper', quantity: 2, rate: 100 }], [236, 36]),
  bill('D', 'tax-invoice', [{ productId: 'p2', name: 'Stapler', quantity: 1, rate: 150 }], [150, 0]),
  bill('E', 'quotation', [{ productId: 'p1', name: 'A4 Paper', quantity: 1, rate: 100 }], [118, 18]),
  bill('F', 'tax-invoice', [{ productId: 'p1', name: 'A4 Paper', quantity: 1, rate: 100 }], [118, 18], { status: 'cancelled' }),
  bill('G', 'tax-invoice', [{ productId: 'p1', name: 'A4 Paper', quantity: 10, rate: 1 }], [10, 0], { currency: 'USD', data: { items: [{ productId: 'p1', name: 'A4 Paper', quantity: 10, rate: 1 }], invoiceOptions: { currency: 'USD', exchangeRate: 80 } } }),
  bill('H', 'tax-invoice', [{ productId: 'p1', name: 'A4 Paper', quantity: 1, rate: 1 }], [1, 0], { currency: 'USD', data: { items: [{ productId: 'p1', name: 'A4 Paper', quantity: 1, rate: 1 }], invoiceOptions: { currency: 'USD' } } }),
  bill('I', 'tax-invoice', [{ name: 'Consulting', hsn: '998311', quantity: 1, rate: 1000 }], [1180, 180]),
];
const p = invoiceProfits(bills, products);
assert.equal(p.get('A'), 400, '1000 before tax - 10 x 60');
assert.equal(p.get('B'), 540, 'TCS is not income; a service costs nothing: 600 - 60');
assert.equal(p.get('C'), -80, 'a credit note takes the profit back: -(200 - 120)');
assert.equal(p.get('D'), null, 'no purchase price: unknown');
assert.equal(p.get('E'), null, 'a quotation is no sale');
assert.equal(p.get('F'), null, 'a cancelled invoice is no sale');
assert.equal(p.get('G'), 2.5, 'a dollar invoice: $10 - 10 x Rs 60 / Rs 80');
assert.equal(p.get('H'), null, 'a foreign invoice with no rate: unknown');
assert.equal(p.get('I'), 1000, 'a services-only invoice is all profit');

// The column adds up to the Profit & Loss gross profit (same cost).
const sales = bills.filter((b) => ['A', 'B', 'C'].includes(b.id));
const revenue = 1000 + 600 - 200;
assert.equal(['A', 'B', 'C'].reduce((s, id) => s + p.get(id), 0), revenue - costOfGoodsSold(sales, products).cost);

console.log('invoice-profit-test: all passed');
