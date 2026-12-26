// v1.10.90 - Your fields on invoice lines (src/utils/lineFields.js and the
// printed text, lineFieldsText in src/utils.js): cleaning, the print
// snapshot, filling from a product, required fields, search.
//
// Run: `node --test scripts/custom-fields-line-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFields, fieldsFor } from '../src/utils/customFields.js';
import { withLineFields, fillFromProduct, linesProblem, mergeValues } from '../src/utils/lineFields.js';
import { lineFieldsText, billMatchesSearch } from '../src/utils.js';

const defs = cleanFields([
  { id: 'f_size', place: 'line', label: 'Size', type: 'choice', options: ['S', 'M', 'L'], required: true },
  { id: 'f_colour', place: 'line', label: 'Colour', fromProduct: true },
  { id: 'f_warranty', place: 'line', label: 'Warranty (months)', type: 'number', fromProduct: true },
  { id: 'f_gift', place: 'line', label: 'Gift wrap', type: 'yesno', print: false },
  { id: 'f_quote', place: 'line', label: 'Valid till', type: 'date', docTypes: ['quotation'] },
  { id: 'f_fssai', place: 'client', label: 'FSSAI no.' },
]);
const lineDefs = fieldsFor(defs, 'line', { businessKey: '29ABCDE1234F1ZW', docType: 'tax-invoice' });

test('only line fields that apply to the document type', () => {
  assert.deepEqual(lineDefs.map((f) => f.id), ['f_size', 'f_colour', 'f_warranty', 'f_gift']);
});

test('values cleaned, snapshot of printed fields with a value, in list order', () => {
  const [line] = withLineFields([{ id: '1', name: 'DiceCodes Tee', custom: { f_colour: '  Red ', f_size: 'M', f_warranty: '1,200', f_gift: 'Y', f_old: 'kept' } }], lineDefs);
  assert.deepEqual(line.custom, { f_old: 'kept', f_size: 'M', f_colour: 'Red', f_warranty: '1200', f_gift: 'yes' });
  assert.deepEqual(line.printFields, [
    { id: 'f_size', label: 'Size', value: 'M' },
    { id: 'f_colour', label: 'Colour', value: 'Red' },
    { id: 'f_warranty', label: 'Warranty (months)', value: '1200' },
  ]);
  assert.equal(lineFieldsText(line), 'Size: M · Colour: Red · Warranty (months): 1200');
});

test('a saved snapshot is kept (renaming a field never changes a saved invoice)', () => {
  const saved = [{ id: 'f_size', label: 'Old size', value: 'L' }];
  const [line] = withLineFields([{ id: '1', name: 'DiceCodes Tee', custom: { f_size: 'L' }, printFields: saved }], lineDefs);
  assert.deepEqual(line.printFields, saved);
});

test('no fields, charge lines and old invoices: nothing changes, nothing new prints', () => {
  const items = [{ id: '1', name: 'DiceCodes Tee', quantity: 1, rate: 100 }];
  assert.equal(withLineFields(items, []), items);
  const charge = { id: 'c', name: 'Delivery charges', isCharge: true };
  assert.equal(withLineFields([charge], lineDefs)[0], charge);
  assert.equal(lineFieldsText(items[0]), '');
  assert.equal(lineFieldsText({ printFields: [{ label: 'Size', value: '' }] }), '');
});

test('a product fills the empty fields marked fromProduct; typed values stay', () => {
  const shirt = { id: 'p1', custom: { f_colour: 'Blue', f_warranty: '6', f_size: 'XL' } };
  assert.deepEqual(fillFromProduct(lineDefs, {}, shirt), { f_colour: 'Blue', f_warranty: '6' });
  assert.deepEqual(fillFromProduct(lineDefs, { f_colour: 'Green' }, shirt), { f_colour: 'Green', f_warranty: '6' });
});

test('another product replaces what the first one filled in, not what was typed', () => {
  const blue = { id: 'p1', custom: { f_colour: 'Blue', f_warranty: '6' } };
  const red = { id: 'p2', custom: { f_colour: 'Red' } };
  assert.deepEqual(fillFromProduct(lineDefs, { f_colour: 'Blue', f_warranty: '6' }, red, blue), { f_colour: 'Red' });
  assert.deepEqual(fillFromProduct(lineDefs, { f_colour: 'Black', f_warranty: '6' }, red, blue), { f_colour: 'Black' });
});

test('a required field names the line; blank and charge lines are not checked', () => {
  const items = [
    { id: 'a', name: '', custom: {} },
    { id: 'b', name: 'DiceCodes Tee', custom: { f_size: 'M' } },
    { id: 'c', name: 'Delivery charges', isCharge: true },
    { id: 'd', name: 'DiceCodes Cap', custom: {} },
  ];
  assert.equal(linesProblem(lineDefs, items), 'Line 4 (DiceCodes Cap): Fill in Size');
  assert.equal(linesProblem(lineDefs, items.slice(0, 3)), '');
  assert.equal(linesProblem(lineDefs, [{ id: 'e', name: 'DiceCodes Tee', custom: { f_size: 'XXL' } }]), 'Line 1 (DiceCodes Tee): Size: pick one from the list');
  assert.equal(linesProblem([], items), '');
});

test('product values: line fields cleaned, other values kept', () => {
  assert.deepEqual(mergeValues(lineDefs, { f_colour: ' Red ', f_warranty: 'abc', f_brand: 'DiceCodes' }), { f_brand: 'DiceCodes', f_colour: 'Red' });
});

test('the invoice search finds a printed line value', () => {
  const bill = { invoiceNumber: 'INV-1', clientName: 'DiceCodes', data: { items: [{ name: 'Tee', printFields: [{ id: 'f_colour', label: 'Colour', value: 'Maroon' }] }] } };
  assert.equal(billMatchesSearch(bill, 'maroon'), true);
  assert.equal(billMatchesSearch(bill, 'teal'), false);
});
