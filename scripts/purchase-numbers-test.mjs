// v1.10.87 (#194) - our own purchase number (PUR/26-27/0001), the duplicate
// supplier bill check, and the Supplier box's list.
//
// Run: `node --test scripts/purchase-numbers-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatVoucherNumber, nextVoucherNumber, findDuplicateBill, sameSupplier, mergeSuppliers } from '../src/utils/purchaseNumbers.js';

test('next voucher number: FY tag from the bill date, 0001 when the year has none', () => {
  assert.equal(formatVoucherNumber(1, '2026-11-28'), 'PUR/26-27/0001');
  assert.equal(nextVoucherNumber([], '2026-11-28'), 'PUR/26-27/0001');
  assert.equal(nextVoucherNumber(undefined, '2027-03-31'), 'PUR/26-27/0001');
  const bills = [{ id: 'a', voucherNumber: 'PUR/26-27/0001' }, { id: 'b', voucherNumber: 'PUR/26-27/0002' }];
  assert.equal(nextVoucherNumber(bills, '2026-12-01'), 'PUR/26-27/0003');
});

test('next voucher number: starts again at 0001 in April', () => {
  const bills = [{ id: 'a', voucherNumber: 'PUR/26-27/0041', date: '2027-03-31' }];
  assert.equal(nextVoucherNumber(bills, '2027-03-31'), 'PUR/26-27/0042');
  assert.equal(nextVoucherNumber(bills, '2027-04-01'), 'PUR/27-28/0001');
  // A bill dated last year still takes last year's next number.
  assert.equal(nextVoucherNumber([...bills, { id: 'b', voucherNumber: 'PUR/27-28/0001' }], '2027-02-10'), 'PUR/26-27/0042');
});

test('next voucher number: carries on after a number typed by hand', () => {
  const bills = [{ id: 'a', voucherNumber: 'PUR/26-27/0003' }, { id: 'b', voucherNumber: ' pur/26-27/150 ' }];
  assert.equal(nextVoucherNumber(bills, '2026-11-28'), 'PUR/26-27/0151');
});

test('next voucher number: ignores other series, old bills and the bill being edited', () => {
  const bills = [
    { id: 'a', voucherNumber: 'PUR/26-27/0002' },
    { id: 'b', voucherNumber: 'PO/26-27/0099' },
    { id: 'c', voucherNumber: 'P-500' },
    { id: 'd', voucherNumber: 'PUR/26-27/0007A' },
    { id: 'e', invoiceNumber: 'PUR/26-27/0900' }, // a supplier's number, not ours
    { id: 'f' }, // an old bill: no voucher number
    { id: 'g', voucherNumber: 'PUR/25-26/0400' },
    null,
  ];
  assert.equal(nextVoucherNumber(bills, '2026-11-28'), 'PUR/26-27/0003');
  assert.equal(nextVoucherNumber([...bills, { id: 'x', voucherNumber: 'PUR/26-27/0009' }], '2026-11-28', 'x'), 'PUR/26-27/0003');
});

test('duplicate bill: same supplier GSTIN and bill number', () => {
  const saved = [{ id: 'p1', supplierName: 'DiceCodes Paper Mart', supplierGstin: '29ABCDE1234F1ZW', invoiceNumber: 'INV-77', date: '2026-11-02', voucherNumber: 'PUR/26-27/0004' }];
  assert.equal(findDuplicateBill({ supplierName: 'Paper Mart (new name)', supplierGstin: '29abcde1234f1zw ', invoiceNumber: ' inv-77' }, saved)?.id, 'p1');
  assert.equal(findDuplicateBill({ supplierName: 'DiceCodes Paper Mart', supplierGstin: '27AAAAA0000A1Z5', invoiceNumber: 'INV-77' }, saved), null, 'two GSTINs: two suppliers, even with one name');
  assert.equal(findDuplicateBill({ supplierName: 'DiceCodes Paper Mart', supplierGstin: '29ABCDE1234F1ZW', invoiceNumber: 'INV-78' }, saved), null);
});

test('duplicate bill: by name when either has no GSTIN; never the bill being edited', () => {
  const saved = [{ id: 'p1', supplierName: '  dicecodes paper mart', supplierGstin: '', invoiceNumber: 'A/12' }];
  assert.equal(findDuplicateBill({ supplierName: 'DiceCodes Paper Mart ', supplierGstin: '29ABCDE1234F1ZW', invoiceNumber: 'a/12' }, saved)?.id, 'p1');
  assert.equal(findDuplicateBill({ supplierName: 'Other Traders', invoiceNumber: 'A/12' }, saved), null);
  assert.equal(findDuplicateBill({ supplierName: 'DiceCodes Paper Mart', invoiceNumber: 'A/12' }, saved, 'p1'), null);
  assert.equal(findDuplicateBill({ supplierName: 'DiceCodes Paper Mart', invoiceNumber: '' }, saved), null);
  assert.equal(sameSupplier({ supplierName: '' }, { supplierName: '' }), false, 'two blank names are not one supplier');
});

test('supplier list: saved first, then past suppliers not saved (any case)', () => {
  const saved = [{ name: 'DiceCodes Paper Mart', gstin: '29ABCDE1234F1ZW' }];
  const past = [{ name: 'dicecodes paper mart', gstin: 'OLD' }, { name: 'Beta Supplies', gstin: '' }, { name: ' ' }];
  const out = mergeSuppliers(saved, past);
  assert.deepEqual(out.map(s => [s.name, !!s.saved]), [['DiceCodes Paper Mart', true], ['Beta Supplies', false]]);
  assert.equal(out[0].gstin, '29ABCDE1234F1ZW');
});
