// v1.10.90 (#288) - unit tests for staff logins (src/utils/staffAccess.js):
// ticks, presets, screens, settings cards, which change needs which tick
// (the same list the server uses for phones), and the record checks.
//
// Run: `node --test scripts/staff-access-test.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TICKS, PRESETS, cleanTicks, can, canAny, canSee, canOpenMenuItem, hiddenSettings,
  normalPath, changeNeeds, mayChange, billEdited, productEdited, sameDetails, cleanStaffName,
} from '../src/utils/staffAccess.js';

const staff = (...ticks) => ({ id: 's1', name: 'Asha', can: ticks });
const billing = staff(...PRESETS.find((p) => p.id === 'billing').ticks);
const viewer = staff(...PRESETS.find((p) => p.id === 'view').ticks);

test('ticks and presets', () => {
  assert.equal(TICKS.length, 9);
  assert.deepEqual(cleanTicks(['reports', 'nope', 'sell', 'sell']), ['sell', 'reports']);
  assert.deepEqual(cleanTicks('sell'), []);
  assert.deepEqual(billing.can, ['sell']);
  assert.deepEqual(viewer.can, ['reports', 'balances']);
  for (const p of PRESETS) assert.deepEqual(cleanTicks(p.ticks), p.ticks, `preset ${p.id} uses known ticks`);
});

test('owner (null) can everything; staff only their ticks', () => {
  for (const t of TICKS) assert.ok(can(null, t.id));
  assert.ok(can(billing, 'sell'));
  assert.ok(!can(billing, 'editBills'));
  assert.ok(!can(staff(), 'sell'));
  assert.ok(!can({ id: 'x', name: 'x' }, 'sell'), 'no can list = nothing');
  assert.ok(canAny(billing, ['stock', 'sell']));
  assert.ok(!canAny(viewer, ['sell', 'stock']));
});

test('screens and menu', () => {
  assert.ok(canSee(billing, 'dashboard'), 'unlisted screens are open');
  assert.ok(canSee(billing, 'receipts'));
  assert.ok(!canSee(billing, 'reports'));
  assert.ok(!canSee(billing, 'settings'));
  assert.ok(canSee(viewer, 'reports') && canSee(viewer, 'clients'));
  assert.ok(!canSee(viewer, 'inventory'));
  assert.ok(canSee(staff('editBills'), 'new'), 'edit-only staff open saved invoices');
  assert.ok(!canOpenMenuItem(staff('editBills'), 'new'), 'but the menu New Invoice needs Make invoices');
  assert.ok(canOpenMenuItem(billing, 'new'));
  assert.ok(canSee(null, 'settings') && canOpenMenuItem(null, 'new'));
});

test('settings cards hidden from staff', () => {
  assert.deepEqual(hiddenSettings(null), []);
  const h = hiddenSettings(staff('settings'));
  for (const id of ['section-lock', 'section-staff', 'section-phone', 'section-books', 'section-backups']) assert.ok(h.includes(id), id);
  const hb = hiddenSettings(staff('settings', 'backups'));
  assert.ok(hb.includes('section-staff') && !hb.includes('section-backups'));
});

test('paths are read as the server reads them', () => {
  assert.equal(normalPath('/API/Bills/?x=1'), '/api/bills');
  assert.equal(normalPath('/api//bills/INV%2F1'), '/api/bills/inv/1');
  assert.equal(normalPath('/'), '/');
  assert.equal(normalPath('%E0%A4%A'), null);
  assert.ok(!mayChange(billing, 'POST', '%E0%A4%A'), 'a broken path is the owner\'s');
});

test('which change needs which tick', () => {
  assert.equal(changeNeeds('GET', '/api/bills'), null, 'reading is open');
  assert.deepEqual(changeNeeds('GET', '/api/export').any, ['backups'], 'except the whole books');
  assert.equal(changeNeeds('POST', '/api/lock/verify'), null, 'everyone can type a PIN');
  assert.deepEqual(changeNeeds('POST', '/api/lock/staff').any, [], 'staff logins are the owner\'s');
  assert.deepEqual(changeNeeds('POST', '/api/phone-access/pair-code').any, []);
  assert.deepEqual(changeNeeds('POST', '/api/period-lock').any, []);
  assert.deepEqual(changeNeeds('POST', '/api/something-new').any, [], 'unknown writes are the owner\'s');
  assert.equal(changeNeeds('POST', '/api/meta/invoiceDisplayOptions@@p2'), null, 'per-business invoice defaults');
  assert.deepEqual(changeNeeds('POST', '/api/meta/anything').any, ['settings']);
  assert.ok(changeNeeds('DELETE', '/api/bills/1').del);
  assert.ok(changeNeeds('POST', '/api/trash/restore').del);
  assert.equal(changeNeeds('POST', '/api/profile').check, 'profile');
  assert.equal(changeNeeds('POST', '/api/profiles/p1/hide-pin').check, undefined);
});

test('billing only', () => {
  for (const [m, p] of [['POST', '/api/bills'], ['POST', '/api/receipts'], ['POST', '/api/clients'], ['POST', '/api/meta/invoice/increment'], ['POST', '/api/products'], ['POST', '/api/save-pdf']])
    assert.ok(mayChange(billing, m, p), `${m} ${p}`);
  for (const [m, p] of [['DELETE', '/api/bills/1'], ['POST', '/api/purchases'], ['POST', '/api/products/price-update'], ['POST', '/api/import'], ['POST', '/api/profile'], ['POST', '/api/lock/staff'], ['POST', '/api/control-panel/backup'], ['DELETE', '/api/clients/1']])
    assert.ok(!mayChange(billing, m, p), `${m} ${p}`);
});

test('view only changes nothing that matters', () => {
  for (const [m, p] of [['POST', '/api/bills'], ['POST', '/api/products'], ['POST', '/api/purchases'], ['POST', '/api/import'], ['POST', '/api/meta/x/increment']])
    assert.ok(!mayChange(viewer, m, p), `${m} ${p}`);
  assert.ok(mayChange(viewer, 'POST', '/api/clients'), 'balances: client notes and follow-ups');
  assert.ok(!mayChange(viewer, 'DELETE', '/api/clients/1'), 'deleting needs Delete anything');
  assert.ok(mayChange(staff('balances', 'delete'), 'DELETE', '/api/clients/1'));
});

test('delete needs both Delete anything and the part', () => {
  assert.ok(!mayChange(staff('delete'), 'DELETE', '/api/bills/1'));
  assert.ok(mayChange(staff('delete', 'sell'), 'DELETE', '/api/bills/1'));
  assert.ok(!mayChange(staff('delete', 'sell'), 'DELETE', '/api/products/1'), 'products need Products and stock to delete');
  assert.ok(mayChange(staff('delete', 'stock'), 'DELETE', '/api/products/1'));
  assert.ok(mayChange(staff('delete'), 'POST', '/api/trash/empty'));
  assert.ok(mayChange(null, 'DELETE', '/api/anything'), 'owner');
});

test('billEdited: what the invoice says vs selling chores', () => {
  const bill = { id: 'b1', invoiceNumber: 'INV-1', invoiceDate: '2026-12-01', clientName: 'A', totalAmount: 100, status: 'unpaid', data: { items: [{ name: 'x', qty: 1 }], totals: { total: 100 } } };
  assert.ok(!billEdited(null, bill), 'a new invoice');
  assert.ok(!billEdited(bill, { ...bill, status: 'paid', payments: [{ amount: 100 }], printCount: 2 }), 'payment and print');
  assert.ok(!billEdited(bill, { totalAmount: 100, clientName: 'A', invoiceDate: '2026-12-01', status: 'paid', invoiceNumber: 'INV-1', data: { totals: { total: 100 }, items: [{ qty: 1, name: 'x' }] } }), 'key order');
  assert.ok(billEdited(bill, { ...bill, totalAmount: 90 }));
  assert.ok(billEdited(bill, { ...bill, data: { ...bill.data, items: [{ name: 'x', qty: 2 }] } }));
  assert.ok(billEdited(bill, { ...bill, status: 'cancelled' }), 'cancel');
  assert.ok(billEdited({ ...bill, status: 'cancelled' }, bill), 'undo cancel');
});

test('productEdited: stock only is fine', () => {
  const p = { id: 'p1', name: 'Pen', price: 10, stock: 5 };
  assert.ok(productEdited(null, p), 'a new product');
  assert.ok(!productEdited(p, { ...p, stock: 4 }));
  assert.ok(productEdited(p, { ...p, price: 1 }));
});

test('sameDetails: switching business writes the same details', () => {
  const a = { id: 'p1', name: 'DiceCodes', gstin: '07AAAAA0000A1Z5', isActive: false };
  assert.ok(sameDetails(a, { ...a, isActive: true }));
  assert.ok(!sameDetails(a, { ...a, gstin: '07BBBBB0000B1Z5' }));
  assert.ok(!sameDetails(null, a));
});

test('staff names', () => {
  assert.equal(cleanStaffName('  Asha \n <b>K</b> '), 'Asha bK/b');
  assert.equal(cleanStaffName('x'.repeat(60)).length, 40);
  assert.equal(cleanStaffName(null), '');
});
