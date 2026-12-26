// v1.10.90 (#288) - unit tests for staff logins (src/utils/staffAccess.js):
// ticks, presets, screens, settings cards, which change needs which tick
// (the same list the server uses for phones), and the record checks.
//
// Run: `node --test scripts/staff-access-test.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TICKS, PRESETS, cleanTicks, can, canAny, canSee, canOpenMenuItem, hiddenSettings,
  normalPath, changeNeeds, mayChange, billEdited, productEdited, clientBalanceEdited, keepBalances, sameDetails, cleanStaffName,
  receiptEdited, staffPaidFields, mayWritePref,
} from '../src/utils/staffAccess.js';
import { paymentStatusFor } from '../src/utils.js';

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
  assert.ok(!billEdited(bill, { ...bill, status: 'paid', payments: [{ amount: 100 }], printedCount: 2 }), 'payment and print');
  assert.ok(!billEdited(bill, { id: 'b1', totalAmount: 100, clientName: 'A', invoiceDate: '2026-12-01', status: 'paid', invoiceNumber: 'INV-1', data: { totals: { total: 100 }, items: [{ qty: 1, name: 'x' }] } }), 'key order');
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

test('clientBalanceEdited: opening balance and credit limit only', () => {
  const c = { id: 'c1', name: 'A', phone: '1', openingBalance: 500, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable', creditLimit: 1000 };
  assert.ok(!clientBalanceEdited(null, { id: 'c2', name: 'B', openingBalance: '', creditLimit: '' }), 'a new client without balances');
  assert.ok(clientBalanceEdited(null, { id: 'c2', name: 'B', openingBalance: 100, openingBalanceDate: '2026-04-01' }), 'a new client with one');
  assert.ok(!clientBalanceEdited(c, { ...c, phone: '2', openingBalanceBusiness: 'biz1' }), 'other details, business filled in');
  assert.ok(!clientBalanceEdited({ ...c, openingBalanceType: '' }, c), 'blank type is owed to you');
  assert.ok(clientBalanceEdited(c, { ...c, openingBalance: 400 }));
  assert.ok(clientBalanceEdited(c, { ...c, openingBalanceType: 'advance' }));
  assert.ok(clientBalanceEdited(c, { ...c, creditLimit: '' }));
  assert.ok(clientBalanceEdited(c, { ...c, creditDays: 30 }));
});

test('keepBalances: the saved balance fields are written, never the sent ones', () => {
  const c = { id: 'c1', name: 'A', openingBalance: 500, openingBalanceDate: '2026-04-01', openingBalanceType: 'receivable', openingBalanceBusiness: 'biz1', creditLimit: 1000 };
  const out = keepBalances(c, { ...c, name: 'B', openingBalanceBusiness: ['biz2'], openingBalanceDate: ['2026-04-01'], creditDays: 30 });
  assert.equal(out.name, 'B', 'other details are kept');
  assert.equal(out.openingBalanceBusiness, 'biz1');
  assert.equal(out.openingBalanceDate, '2026-04-01');
  assert.equal(out.creditDays, '');
  assert.equal(keepBalances(null, { id: 'c2', openingBalance: 9, openingBalanceBusiness: 'x' }).openingBalance, '', 'a new client starts with none');
  assert.equal(keepBalances(null, { id: 'c2', openingBalanceBusiness: 'x' }).openingBalanceBusiness, '');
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

// ---- security review (v1.10.90) ----
const saved = () => ({
  id: 'b1', invoiceNumber: 'INV-1', invoiceDate: '2026-12-01', clientName: 'A', totalAmount: 100, status: 'partial', paidAmount: 20,
  payments: [{ id: 'p1', amount: 20, mode: 'cash' }],
  data: { items: [{ name: 'x', qty: 1 }], totals: { total: 100 }, details: { dueDate: '2026-12-10', notes: '' }, invoiceOptions: {} },
});

test('billEdited is an allow-list', () => {
  const b = saved();
  assert.ok(billEdited(b, { ...b, data: { ...b.data, details: { ...b.data.details, notes: 'changed' } } }), 'any other field');
  assert.ok(billEdited(b, { ...b, extra: 1 }), 'a new top-level field');
  assert.ok(billEdited(b, { ...b, payments: [] }), 'a payment removed');
  assert.ok(billEdited(b, { ...b, payments: [{ ...b.payments[0], amount: 5 }] }), 'a payment lowered');
  assert.ok(!billEdited(b, { ...b, payments: [...b.payments, { id: 'p2', amount: 30 }], paidAmount: 50, status: 'partial', printedCount: 1, lastPrintedAt: 'x', data: { ...b.data, stockApplied: { a: 1 } } }), 'normal work');
  assert.ok(billEdited(b, { ...b, payments: [...b.payments, { id: 'p2', amount: 0 }] }), 'zero entry');
  assert.ok(billEdited(b, { ...b, payments: [...b.payments, { id: 'p2', amount: -10 }] }), 'negative entry');
  assert.ok(billEdited(b, { ...b, payments: [...b.payments, { id: 'p2', amount: 'abc' }] }), 'not a number');
  const out = { id: 'c', amount: -10, mode: 'credit-transferred-out', creditTargetBillId: 'b2' };
  assert.ok(billEdited(b, { ...b, payments: [...b.payments, out] }), 'credit out: refused without the server check');
  assert.ok(!billEdited(b, { ...b, payments: [...b.payments, out] }, () => true), 'credit out the server checked');
  assert.ok(billEdited(b, { ...b, gstCredits: [{ kind: 'tds', amount: -1 }] }), 'GST credit must be money in');
  assert.ok(!billEdited(b, { ...b, gstCredits: [{ kind: 'tds', amount: 2 }] }));
  assert.ok(billEdited(b, { ...b, gstCredits: [{ kind: 'tds', amount: 50 }] }), 'GST credit over 2%');
  assert.ok(billEdited(b, { ...b, gstCredits: [{ kind: 'other', amount: 1 }] }), 'GST credit of another kind');
  assert.ok(billEdited(b, { ...b, payments: [...b.payments, { id: 'p9', amount: 30, mode: 'credit-applied' }] }), 'credit taken onto a saved invoice');
  assert.ok(!billEdited(b, { ...b, einvoice: { irn: 'x' } }), 'IRN added');
  assert.ok(billEdited({ ...b, einvoice: { irn: 'x' } }, b), 'IRN removed');
  assert.ok(!billEdited(b, { ...b, convertedTo: 'INV-2' }) && billEdited({ ...b, convertedTo: 'INV-2' }, { ...b, convertedTo: 'INV-3' }));
  const tds = { ...b, payments: [...b.payments, { id: 'p2', amount: 70 }], data: { ...b.data, invoiceOptions: { showTDS: true, tdsRecorded: { amount: 10 } }, totals: { total: 100, tdsAmount: 10, netReceivable: 90 } } };
  assert.ok(!billEdited(b, tds), 'first TDS recorded with a payment');
  assert.ok(billEdited(b, { ...tds, payments: b.payments }), 'TDS without a payment');
  assert.ok(billEdited(b, { ...tds, data: { ...tds.data, totals: { ...tds.data.totals, tdsAmount: 90 } } }), 'TDS over 20% of the invoice');
  assert.ok(billEdited(tds, { ...tds, data: { ...tds.data, totals: { ...tds.data.totals, tdsAmount: 50 } } }), 'TDS changed later');
});

test('staffPaidFields: the server works out paid amount and status', () => {
  const b = saved();
  const more = { ...b, payments: [...b.payments, { id: 'p2', amount: 80 }], paidAmount: 1, status: 'unpaid' };
  assert.deepEqual(staffPaidFields(b, more, paymentStatusFor), { paidAmount: 100, status: 'paid' });
  assert.deepEqual(staffPaidFields(b, { ...b, status: 'paid' }, paymentStatusFor), { paidAmount: 20, status: 'partial' }, 'paid without money');
  assert.deepEqual(staffPaidFields(b, { ...b, paidAmount: 100 }, paymentStatusFor), { paidAmount: 20, status: 'partial' });
  assert.deepEqual(staffPaidFields(b, { ...b, status: 'overdue' }, paymentStatusFor), { paidAmount: 20, status: 'partial' }, 'a status alone is not taken');
  assert.deepEqual(staffPaidFields(b, b, paymentStatusFor), { paidAmount: 20, status: 'partial' }, 'untouched: kept as saved');
  assert.deepEqual(staffPaidFields({ ...b, status: 'overdue' }, { ...b, status: 'overdue', payments: [...b.payments, { id: 'p3', amount: 10 }] }, paymentStatusFor), { paidAmount: 30, status: 'overdue' }, 'overdue kept while not fully paid');
  const c = { ...b, status: 'cancelled' };
  assert.equal(staffPaidFields(c, { ...c, payments: [...c.payments, { amount: 5 }] }, paymentStatusFor).status, 'cancelled');
});

test('receipts: new fine, changed needs Edit or cancel', () => {
  const r = { id: 'r1', amount: 100, date: '2026-12-01' };
  assert.ok(!receiptEdited(null, r));
  assert.ok(!receiptEdited(r, { ...r, madeBy: 'Asha' }));
  assert.ok(receiptEdited(r, { ...r, amount: 10 }));
});

test('saved PDFs, pictures, settings copy', () => {
  assert.ok(!mayChange(billing, 'POST', '/api/saved-pdf/cancel-mark'));
  assert.ok(mayChange(staff('editBills'), 'POST', '/api/saved-pdf/cancel-mark'));
  assert.ok(!mayChange(billing, 'POST', '/api/trash-pdf'), 'needs Delete anything');
  assert.ok(mayChange(staff('sell', 'delete'), 'POST', '/api/trash-pdf'));
  assert.ok(!mayChange(staff('delete'), 'POST', '/api/trash-pdf'));
  assert.ok(!mayChange(billing, 'POST', '/api/pictures/abc.png/slim'));
  assert.ok(mayChange(staff('settings'), 'POST', '/api/pictures/abc.png/slim'));
  assert.equal(changeNeeds('POST', '/api/local-prefs'), null, 'the route picks the keys');
  assert.ok(mayWritePref(billing, 'gst_listSort_bills') && mayWritePref(billing, 'freegstbill_textSize'));
  assert.ok(mayWritePref(billing, 'gst_customUnits') && !mayWritePref(viewer, 'gst_customUnits'));
  assert.ok(mayWritePref(viewer, 'gst_filing_status_2026') && !mayWritePref(billing, 'gst_filing_status_2026'));
  for (const k of ['gst_offlineMode', 'gst_printSettings', 'gst_enabledModules', 'freegstbill_dismissedUpdate', 'gst_settingsBusiness', 'gst_printSettings@@biz1', 'gst_listSort_x@@biz1'])
    assert.ok(!mayWritePref(billing, k), k);
  assert.ok(mayWritePref(staff('settings'), 'gst_offlineMode') && mayWritePref(null, 'gst_offlineMode'));
});
