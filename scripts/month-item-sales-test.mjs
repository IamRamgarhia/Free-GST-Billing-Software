// v1.10.88 (#223) - the month-wise item sales rows (src/utils/monthItemSales.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthItemRows } from '../src/utils/monthItemSales.js';

const bill = (over) => ({
  invoiceNumber: 'INV-1', invoiceDate: '2026-11-05', invoiceType: 'tax-invoice', status: 'unpaid',
  data: { client: { name: 'Ravi Stores', gstin: '29ABCDE1234F1ZW' }, totals: { isInterstate: false },
    items: [{ name: 'Pen', hsn: '9608', quantity: 2, rate: 100, taxPercent: 18, unit: 'Nos' }] },
  ...over,
});
const col = (rows, name) => rows[0].indexOf(name);

test('one row per line with taxable value and CGST/SGST, then a total', () => {
  const rows = monthItemRows([bill()], '2026-11', [{ name: 'Ravi Stores', phone: '98765 43210' }]);
  assert.equal(rows.length, 3);
  const r = rows[1];
  assert.equal(r[col(rows, 'Date')], '05-11-2026');
  assert.equal(r[col(rows, 'Mobile')], '98765 43210');
  assert.equal(r[col(rows, 'Taxable value')], 200);
  assert.equal(r[col(rows, 'CGST')], 18);
  assert.equal(r[col(rows, 'SGST / UTGST')], 18);
  assert.equal(r[col(rows, 'Line total')], 236);
  assert.equal(rows[2][0], 'Total');
  assert.equal(rows[2][col(rows, 'Line total')], 236);
});

test('credit notes count minus; other months, quotes and cancelled bills are left out', () => {
  const rows = monthItemRows([
    bill(),
    bill({ invoiceNumber: 'CN-1', invoiceType: 'credit-note', invoiceDate: '2026-11-20' }),
    bill({ invoiceNumber: 'INV-2', invoiceDate: '2026-10-31' }),
    bill({ invoiceNumber: 'Q-1', invoiceType: 'proforma' }),
    bill({ invoiceNumber: 'INV-3', status: 'cancelled' }),
  ], '2026-11');
  assert.deepEqual(rows.slice(1, -1).map((r) => r[1]), ['INV-1', 'CN-1']);
  assert.equal(rows[2][col(rows, 'Taxable value')], -200);
  assert.equal(rows.at(-1)[col(rows, 'Line total')], 0);
});

test('an empty month gives only the header', () => {
  assert.equal(monthItemRows([bill()], '2026-12').length, 1);
});
