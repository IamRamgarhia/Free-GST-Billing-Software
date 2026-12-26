// v1.10.90 - Your fields (src/utils/customFields.js), the invoice details'
// values (customFieldValues.js), what prints (filledOrderDetails in utils.js)
// and the CSV columns (listCsv.js). Invoice lines: custom-fields-line-test.mjs.
//
// Run: `node --test scripts/custom-fields-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanField, cleanFields, fieldsFor, cleanValue, cleanValues, formatValue, checkValue, firstProblem,
  printSnapshot, searchText, csvHeaders, csvCells, valuesFromCsv, FIELD_SETS, setFields, addSet, fromOldLabels,
} from '../src/utils/customFields.js';
import { invoiceValues, oldRowsLeft, invoiceFieldsPatch } from '../src/utils/customFieldValues.js';
import { filledOrderDetails, billMatchesSearch, printFieldsOf } from '../src/utils.js';
import { clientsCsvToList, productsCsvToList, sampleWithFields, CLIENTS_SAMPLE } from '../src/utils/listCsv.js';

const BIZ = '29ABCDE1234F1ZW';
const defs = cleanFields([
  { id: 'f_fssai', place: 'client', label: 'FSSAI no.', required: true, inList: true },
  { id: 'f_vehicle', place: 'invoice', label: 'Vehicle no.' },
  { id: 'f_status', place: 'invoice', label: 'Job status', type: 'choice', options: ['Ready', 'Delivered'], print: false },
  { id: 'f_cases', place: 'invoice', label: 'No. of cases', type: 'number', docTypes: ['delivery-challan'] },
  { id: 'f_style', place: 'product', label: 'Style no.', companies: ['NAME:other'] },
]);

test('cleanField fills safe values; cleanFields drops blanks and repeats', () => {
  const f = cleanField({ label: '  Size  ', type: 'odd', place: 'nowhere', fromProduct: true });
  assert.equal(f.label, 'Size');
  assert.equal(f.type, 'text');
  assert.equal(f.place, 'invoice');
  assert.equal(f.fromProduct, false); // only line fields
  assert.equal(f.print, true);
  assert.equal(cleanFields([{ id: 'abc', label: 'A' }, { id: 'abc', label: 'B' }, { label: '' }]).length, 1);
});

test('fieldsFor follows place, document type and company', () => {
  assert.deepEqual(fieldsFor(defs, 'invoice', { businessKey: BIZ, docType: 'tax-invoice' }).map((f) => f.id), ['f_vehicle', 'f_status']);
  assert.deepEqual(fieldsFor(defs, 'invoice', { docType: 'delivery-challan' }).map((f) => f.id), ['f_vehicle', 'f_status', 'f_cases']);
  assert.equal(fieldsFor(defs, 'product', { businessKey: BIZ }).length, 0);
  assert.equal(fieldsFor(defs, 'product', { businessKey: 'NAME:other' }).length, 1);
});

test('values: cleaned by type, formatted, checked', () => {
  const [num, yes, date] = cleanFields([{ id: 'num1', label: 'N', type: 'number' }, { id: 'yes1', label: 'Y', type: 'yesno' }, { id: 'dat1', label: 'D', type: 'date' }]);
  assert.equal(cleanValue(num, '1,250.5'), '1250.5');
  assert.equal(cleanValue(num, 'abc'), '');
  assert.equal(cleanValue(yes, 'Y'), 'yes');
  assert.equal(formatValue(yes, 'no'), 'No');
  assert.equal(cleanValue(date, '26-12-2026'), '');
  assert.deepEqual(cleanValues([num, yes], { num1: '', yes1: 'yes' }), { yes1: 'yes' });
  assert.equal(checkValue(defs[0], ''), 'Fill in FSSAI no.');
  assert.equal(checkValue(defs[2], 'Lost'), 'Job status: pick one from the list');
  assert.equal(checkValue(num, 'x'), 'N: type a number');
  assert.equal(firstProblem(defs.slice(0, 1), { f_fssai: '123' }), '');
});

test('printSnapshot keeps only printed, filled fields; searchText joins values', () => {
  const inv = fieldsFor(defs, 'invoice', {});
  assert.deepEqual(printSnapshot(inv, { f_vehicle: 'KA01AB1234', f_status: 'Ready' }), [{ id: 'f_vehicle', label: 'Vehicle no.', value: 'KA01AB1234' }]);
  assert.match(searchText(inv, { f_vehicle: 'KA01AB1234', f_status: 'Ready' }), /Ready/);
});

test('CSV: headers, cells, values back; sample gets the columns', () => {
  const client = fieldsFor(defs, 'client', {});
  assert.deepEqual(csvHeaders(client), ['FSSAI no.']);
  assert.deepEqual(csvCells(client, { f_fssai: '987' }), ['987']);
  assert.deepEqual(valuesFromCsv(client, { 'fssai no': ' 987 ' }), { f_fssai: '987' });
  const sample = sampleWithFields(CLIENTS_SAMPLE, client).split('\n');
  assert.match(sample[0], /,FSSAI no\.$/);
  assert.ok(sample[1].endsWith(','));
  const csv = 'Name,Phone,FSSAI no.\nDiceCodes,9800000001,12345678901234\n';
  assert.deepEqual(clientsCsvToList(csv, [], '2026-12-26', client).clients[0].custom, { f_fssai: '12345678901234' });
  const style = fieldsFor(defs, 'product', { businessKey: 'NAME:other' });
  const r = productsCsvToList('Name,Selling Price,Style no.\nDemo shirt,500,ST-9\n', [{ id: 'p1', name: 'Demo shirt', sellingPrice: 500 }], [], { defs: style });
  assert.deepEqual(r.updates[0].custom, { f_style: 'ST-9' }); // a saved product gets an empty field filled
});

test('ready-made sets: fixed ids, added once; old labels move in once', () => {
  const once = addSet([], 'transport');
  assert.equal(once.length, setFields(FIELD_SETS.find((s) => s.id === 'transport')).length);
  assert.equal(addSet(once, 'transport').length, once.length);
  assert.ok(!FIELD_SETS.some((s) => s.fields.some((f) => f.place === 'product' && f.label === 'Brand'))); // the form has Brand
  const moved = fromOldLabels([], ['R SPH', 'r sph', '']);
  assert.deepEqual(moved.map((f) => [f.place, f.label]), [['invoice', 'R SPH']]);
});

test('an old invoice: its named fields fill the matching field and the rest stay', () => {
  const inv = fieldsFor(defs, 'invoice', {});
  const details = { customFields: [{ label: 'vehicle no.', value: 'KA01' }, { label: 'Patient', value: 'Demo' }] };
  assert.deepEqual(invoiceValues(inv, details), { f_vehicle: 'KA01' });
  assert.deepEqual(oldRowsLeft(inv, details), [{ label: 'Patient', value: 'Demo' }]);
  const patch = invoiceFieldsPatch(inv, { ...details, custom: { f_status: 'Ready', f_other: 'kept' } });
  assert.deepEqual(patch.custom, { f_other: 'kept', f_vehicle: 'KA01', f_status: 'Ready' });
  assert.deepEqual(patch.printFields.map((f) => f.label), ['Vehicle no.']);
  assert.deepEqual(patch.customFields, [{ label: 'Patient', value: 'Demo' }]);
});

test('printing reads the snapshot, then old fields not named like it; search finds both', () => {
  const details = { printFields: [{ id: 'f_vehicle', label: 'Vehicle no.', value: 'KA01' }], customFields: [{ label: 'Vehicle no.', value: 'OLD' }, { label: 'Patient', value: 'Demo' }] };
  const own = filledOrderDetails(details).filter((f) => f.custom).map((f) => `${f.label}: ${f.value}`);
  assert.deepEqual(own, ['Vehicle no.: KA01', 'Patient: Demo']);
  assert.deepEqual(filledOrderDetails({ customFields: [{ label: 'R SPH', value: '-1.25' }] }).map((f) => f.value), ['-1.25']);
  const bill = { clientName: 'DiceCodes', data: { details, client: { printFields: [{ label: 'FSSAI no.', value: '12345' }] } } };
  assert.ok(billMatchesSearch(bill, 'ka01'));
  assert.ok(billMatchesSearch(bill, '12345'));
  assert.deepEqual(printFieldsOf({ printFields: [{ label: 'A', value: '' }] }), []);
});
