// v1.10.90 (CSV) - Your fields in the CSV imports and exports, and the
// Suppliers CSV: src/utils/listCsv.js and src/utils/bulkCsv.js.
// Scratch data only (DiceCodes demo names); no server, no books.
//
// Run: `node --test scripts/csv-fields-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFields, fieldsFor } from '../src/utils/customFields.js';
import { salesCsvToBills, billsToSalesCsv, SALES_COLUMNS } from '../src/utils/bulkCsv.js';
import {
  suppliersCsvToList, supplierCsvRow, SUPPLIER_COLUMNS, SUPPLIERS_SAMPLE, clientCsvRow, CLIENT_COLUMNS,
  clientsCsvToList, productsCsvToList,
} from '../src/utils/listCsv.js';
import { toCsvLine } from '../src/utils.js';

const defs = cleanFields([
  { id: 'f_fssai', place: 'client', label: 'FSSAI no.' },
  { id: 'f_code', place: 'client', label: 'Client code', required: true },
  { id: 'f_cin', place: 'supplier', label: 'CIN' },
  { id: 'f_terms', place: 'supplier', label: 'Terms', type: 'choice', options: ['Cash', '30 days'] },
  { id: 'f_maker', place: 'product', label: 'Manufacturer', required: true },
  { id: 'f_market', place: 'invoice', label: 'Marketplace', type: 'choice', options: ['Amazon', 'Flipkart'], required: true },
  { id: 'f_order', place: 'invoice', label: 'Order ID' },
  { id: 'f_due', place: 'invoice', label: 'Delivery date', type: 'date' },
  { id: 'f_quote', place: 'invoice', label: 'Valid till', type: 'date', docTypes: ['quotation'], required: true },
  { id: 'f_size', place: 'line', label: 'Size', type: 'choice', options: ['S', 'M', 'L'], required: true },
  { id: 'f_colour', place: 'line', label: 'Colour', fromProduct: true },
  { id: 'f_secret', place: 'line', label: 'Bin', print: false },
]);
const csv = (rows) => rows.map(toCsvLine).join('\n');

test('suppliers: added, matched by GSTIN then name, never twice, row problems', () => {
  const existing = [
    { id: 's1', name: 'DiceCodes Paper', gstin: '27AAAAA0000A1Z2', phone: '', address: 'Pune', state: 'Maharashtra' },
    { id: 's2', name: 'DiceCodes Ink', gstin: '', phone: '9800000002', state: '' },
  ];
  const sup = fieldsFor(defs, 'supplier', {});
  const file = csv([
    ['Supplier Name', 'GSTIN', 'Phone', 'Address', 'State', 'Opening Balance', 'Opening Balance Date', 'CIN', 'Terms'],
    ['Paper renamed', '27AAAAA0000A1Z2', '9800000001', 'Other', '', '', '', 'U1', 'Cash'], // GSTIN match: fills phone + CIN
    ['dicecodes ink', '', '9811111111', 'Ludhiana', 'Punjab', '-500', '01-04-2026', '', ''], // name match: fills address, state, opening
    ['DiceCodes Glue', '', '', '', '03', '2,000', '', '', '30 days'], // new, state from code
    ['DiceCodes Glue', '', '', '', '', '', '', '', ''], // repeat in the file
    ['Bad Gst', '27AAAAA0000A1Z6', '', '', '', '', '', '', ''],
    ['Bad Terms', '', '', '', '', '', '', '', 'Weekly'],
    ['Bad Opening', '', '', '', '', 'abc', '', '', ''],
  ]);
  const r = suppliersCsvToList(file, existing, '2026-12-22', sup);
  assert.equal(r.suppliers.length, 1);
  assert.deepEqual(r.suppliers[0], {
    name: 'DiceCodes Glue', gstin: '', email: '', address: '', phone: '', state: 'Punjab', drugLicence: '',
    openingBalance: 2000, openingBalanceDate: '2026-04-01', openingBalanceType: 'payable', custom: { f_terms: '30 days' },
  });
  assert.equal(r.updates.length, 2);
  const paper = r.updates.find((u) => u.id === 's1');
  assert.equal(paper.name, 'DiceCodes Paper'); // never renamed
  assert.equal(paper.address, 'Pune'); // filled stays
  assert.equal(paper.phone, '9800000001');
  assert.deepEqual(paper.custom, { f_cin: 'U1', f_terms: 'Cash' });
  const ink = r.updates.find((u) => u.id === 's2');
  assert.equal(ink.phone, '9800000002');
  assert.equal(ink.state, 'Punjab');
  assert.equal(ink.openingBalanceType, 'receivable');
  assert.equal(ink.openingBalanceDate, '2026-04-01');
  assert.equal(r.skipped, 1);
  assert.equal(r.errors.length, 3);
  assert.match(r.errors[0], /Row 6 \(Bad Gst\): GSTIN/);
  assert.match(r.errors[1], /Terms: pick one from the list/);
  assert.match(r.errors[2], /Opening Balance must be a number/);
  // Importing the same file again adds nothing.
  const again = suppliersCsvToList(file, [...existing.map((s) => r.updates.find((u) => u.id === s.id) || s), { ...r.suppliers[0], id: 's3' }], '2026-12-22', sup);
  assert.equal(again.suppliers.length + again.updates.length, 0);
});

test('suppliers: export imports back, sample imports', () => {
  const sup = fieldsFor(defs, 'supplier', {});
  const saved = { id: 's1', name: 'DiceCodes Paper', gstin: '27AAAAA0000A1Z2', phone: '1', email: 'a@b.in', address: 'Pune', state: 'Maharashtra', drugLicence: '20B/1',
    openingBalance: 300, openingBalanceType: 'receivable', openingBalanceDate: '2026-05-01', custom: { f_cin: 'U9' } };
  const file = csv([[...SUPPLIER_COLUMNS, 'CIN', 'Terms'], supplierCsvRow(saved, sup)]);
  const back = suppliersCsvToList(file, [], '2026-12-22', sup).suppliers[0];
  const { id: _id, ...want } = saved;
  assert.deepEqual(back, want);
  const sample = suppliersCsvToList(SUPPLIERS_SAMPLE, [], '2026-12-22');
  assert.equal(sample.suppliers.length, 2);
  assert.deepEqual(sample.errors, []);
});

test('clients: export row with group, opening and fields imports back; required checked', () => {
  const cl = fieldsFor(defs, 'client', {});
  const profile = { gstin: '27AAAAA0000A1Z2' };
  const c = { name: 'DiceCodes Mart', gstin: '', phone: '98', email: '', address: 'Shop 4', city: 'Pune', pin: '411001', state: 'Maharashtra', group: 'Dealer',
    openingBalance: 200, openingBalanceType: 'advance', custom: { f_fssai: '123', f_code: 'C-1' } };
  const row = clientCsvRow(c, cl, profile);
  assert.deepEqual(row, ['DiceCodes Mart', '', '98', '', 'Shop 4', 'Pune', '411001', 'Maharashtra', 'Dealer', -200, '123', 'C-1']);
  const back = clientsCsvToList(csv([[...CLIENT_COLUMNS, 'FSSAI no.', 'Client code'], row]), [], '2026-12-22', cl).clients[0];
  assert.equal(back.group, 'Dealer');
  assert.equal(`${back.city}|${back.pin}`, 'Pune|411001'); // #345
  assert.equal(back.openingBalanceType, 'advance');
  assert.deepEqual(back.custom, { f_fssai: '123', f_code: 'C-1' });
  const missing = clientsCsvToList('Name,Client code\nNo Code,\n', [], '2026-12-22', cl);
  assert.deepEqual(missing.errors, ['Row 2 (No Code): Fill in Client code']);
  assert.equal(missing.clients.length, 0);
});

test('products: required field checked; a saved product that has it may leave it empty', () => {
  const pr = fieldsFor(defs, 'product', {});
  const r = productsCsvToList('Name,Selling Price,Manufacturer\nNew Pen,10,\nOld Pen,12,\n', [{ id: 'p1', name: 'Old Pen', sellingPrice: 0, custom: { f_maker: 'DiceCodes' } }], [], { defs: pr });
  assert.deepEqual(r.errors, ['Row 2 (New Pen): Fill in Manufacturer']);
  assert.equal(r.updates.length, 1);
  assert.equal(r.updates[0].sellingPrice, 12);
});

test('invoices: invoice and line fields, printFields, product fill, problems', () => {
  const products = [{ id: 'p1', name: 'DiceCodes Tee', custom: { f_colour: 'Navy' } }];
  const head = [...SALES_COLUMNS, 'Marketplace', 'Order ID', 'Delivery date', 'Size', 'Colour', 'Bin'];
  const base = (num, item, extra) => ['', '', '', '', '', '', '', ''].map((_, i) => [num, '2026-12-01', 'Tax Invoice', '', 'DiceCodes Mart'][i] ?? '')
    .concat(['', '', item, '', 1, 'Nos', 100, 0, 18, 0, 'No', '', '', 'No'])
    .slice(0, SALES_COLUMNS.length).concat(extra);
  const file = csv([head,
    base('INV-1', 'DiceCodes Tee', ['Flipkart', 'OD1', '05-12-2026', 'M', '', 'A1']),
    base('INV-1', 'Plain cap', ['Flipkart', 'OD1', '', 'L', 'Red', '']),
    base('INV-2', 'DiceCodes Tee', ['Etsy', '', '', 'M', '', '']), // not in the list
    base('INV-3', 'DiceCodes Tee', ['Amazon', '', '', '', '', '']), // line Size missing
    base('INV-4', 'DiceCodes Tee', ['Amazon', '', 'soon', 'S', '', '']), // bad date
  ]);
  const r = salesCsvToBills(file, { profile: {}, products, fieldDefs: defs, businessKey: '' });
  assert.equal(r.bills.length, 1);
  const d = r.bills[0].data.details;
  assert.deepEqual(d.custom, { f_market: 'Flipkart', f_order: 'OD1', f_due: '2026-12-05' });
  assert.equal(d.buyerOrderNo, 'OD1'); // the app's own column reads it too
  assert.deepEqual(d.printFields.map((x) => x.label), ['Marketplace', 'Order ID', 'Delivery date']);
  const [tee, cap] = r.bills[0].data.items;
  assert.deepEqual(tee.custom, { f_size: 'M', f_colour: 'Navy', f_secret: 'A1' }); // Navy from the product
  assert.deepEqual(tee.printFields.map((x) => x.value), ['M', 'Navy']); // Bin does not print
  assert.deepEqual(cap.custom, { f_size: 'L', f_colour: 'Red' });
  assert.equal(r.errors.length, 3);
  assert.match(r.errors[0], /^Invoice INV-2: row 4: Marketplace: pick one from the list\.$/);
  assert.match(r.errors[1], /^Invoice INV-3: row 5: Fill in Size\.$/);
  assert.match(r.errors[2], /^Invoice INV-4: row 6: Delivery date: pick a date\.$/);
  // Export -> import gives the same values.
  const inv = fieldsFor(defs, 'invoice', {});
  const line = fieldsFor(defs, 'line', {});
  const out = billsToSalesCsv(r.bills, inv, line);
  assert.match(out.split('\n')[0], /,Marketplace,Order ID,Delivery date,Valid till,Size,Colour,Bin$/);
  const back = salesCsvToBills(out, { products, fieldDefs: defs });
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.bills[0].data.details.custom, d.custom);
  assert.deepEqual(back.bills[0].data.items.map((i) => i.custom), [tee.custom, cap.custom]);
});

test('invoices: fields for another document type are not asked for; no fields, nothing added', () => {
  const file = csv([['Invoice Number', 'Invoice Date', 'Client Name', 'Item Name', 'Rate', 'Marketplace', 'Size'], ['Q1', '2026-12-01', 'DiceCodes Mart', 'Cap', 10, 'Amazon', 'S']]);
  assert.deepEqual(salesCsvToBills(file, { fieldDefs: defs }).errors, []); // Valid till is for quotations only
  const plain = salesCsvToBills(file, {}).bills[0].data;
  assert.equal('custom' in plain.details, false);
  assert.equal('printFields' in plain.items[0], false);
});
