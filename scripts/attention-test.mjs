// v1.10.86 - what needs the user: the bell's sections and the red dots in
// the menu (src/utils/attention.js).
//
// Run: `node scripts/attention-test.mjs`

import { findAttention, menuDots, rollupDot, NEW_IN, findReminders, reminderOn, reminderSignatures, recurringEnd, shortDate } from '../src/utils/attention.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed++; console.log(`  ok ${label}`); }
  else { failed++; console.log(`  FAIL ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}

const now = new Date(2026, 10, 15, 10, 0); // 15 Nov 2026
const me = { gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes' };
const other = { gstin: '27AAAAA0000A1Z5', businessName: 'Other Co' };
const bill = (n, dueDate, extra = {}) => ({ id: n, invoiceNumber: n, status: 'unpaid', data: { profile: me, details: { dueDate } }, ...extra });
const bills = [
  bill('INV-1', '2026-11-01'),
  bill('INV-2', '2026-11-14', { status: 'paid' }),
  bill('INV-3', '2026-11-10', { status: 'cancelled' }),
  bill('Q-1', '2026-11-01', { invoiceType: 'quotation' }),
  bill('INV-4', '2026-11-02', { data: { profile: other, details: { dueDate: '2026-11-02' } } }),
  bill('INV-5', '2026-11-17'),
  bill('INV-6', ''),
];
const products = [
  { id: 'p1', name: 'Pen', stock: 2 },
  { id: 'p2', name: 'Book', stock: 50 },
  { id: 'p3', name: 'Repair', kind: 'service', stock: 0 },
  { id: 'p4', name: 'Bag', stock: '' },
];
const templates = [
  { id: 't1', clientName: 'A', nextDate: '2026-11-15', ownerGstin: me.gstin },
  { id: 't2', clientName: 'B', nextDate: '2026-11-15', active: false, ownerGstin: me.gstin },
  { id: 't3', clientName: 'C', nextDate: '2026-12-15', ownerGstin: me.gstin },
  { id: 't4', clientName: 'D', nextDate: '2026-11-01', ownerGstin: other.gstin },
];

console.log('findAttention');
const att = findAttention({ bills, products, stockCfg: { enabled: true, threshold: 5 }, templates, profile: me, now });
eq(att.overdue.map(b => b.id), ['INV-1'], 'overdue: unpaid sales of this business past the due date only');
eq(att.dueSoon.map(b => b.id), ['INV-5'], 'due soon: within 3 days');
eq(att.lowStock.map(p => p.id), ['p1'], 'low stock: services and untracked left out');
eq(att.recurringDue.map(t => t.id), ['t1'], 'recurring: active, due by today, this business');
eq(findAttention({ products, stockCfg: { enabled: false }, now }).lowStock, [], 'stock alerts off: no low stock');
eq(findAttention({ products, stockCfg: { threshold: 60 }, now }).lowStock.map(p => p.id), ['p1', 'p2'], 'threshold honoured');
eq(findAttention({ bills, now }).overdue.map(b => b.id), ['INV-1', 'INV-4'], 'no open business: every business');
eq(findAttention().overdue, [], 'nothing loaded is safe');

// 15 Nov 2026: GSTR-3B for October (period 9_2026) is due 20 Nov, 5 days away.
const filings = att.filings.map(f => f.label);
eq(filings.some(l => l.startsWith('GSTR-3B (Oct')), true, 'GSTR-3B for October is due within 10 days');
eq(att.filings.every(f => f.daysAway <= 10), true, 'only the next 10 days');
const filedAtt = findAttention({ now, filed: { '9_2026': { gstr3b: true } } });
eq(filedAtt.filings.some(f => f.label.startsWith('GSTR-3B (Oct')), false, 'marked Filed on GST Returns: no reminder');

console.log('menuDots');
const dots = menuDots(att, { autoFire: { count: 2 }, update: '1.10.87', unseenNew: ['inventory', 'nonsense'] });
eq(dots.dashboard, { count: 1, text: '1 overdue invoice' }, 'Dashboard: overdue invoices, with a count');
eq(dots.recurring, { count: 3, text: '1 recurring invoice due to be made; 2 recurring invoices made today' }, 'Recurring: due + made today');
eq(dots.inventory, { count: 1, text: `1 product low on stock; New in this update: ${NEW_IN.items.inventory}` }, 'Products: low stock + New');
eq(dots.filing.count, 0, 'GST Returns: a plain dot');
eq(/^GSTR-3B \(Oct 2026\) due in 5 days/.test(dots.filing.text), true, 'GST Returns: says which and when');
eq(dots.settings, { count: 0, text: 'Update to v1.10.87 is available' }, 'Settings: an update');
eq(dots.nonsense, undefined, 'an unknown "new" id is ignored');
eq(menuDots(att, { live: () => false }), {}, 'all cleared in the bell ("Mark all as read"): no dots');
eq(Object.keys(menuDots(findAttention({ now: new Date(2026, 10, 1) }), {})), ['filing'], 'nothing else to do: only the filing');
eq(menuDots({ overdue: [] }, {}), {}, 'nothing: no dots');

console.log('rollupDot');
eq(rollupDot(['dashboard', 'new', 'recurring'], dots), { count: 0, text: '1 overdue invoice; 1 recurring invoice due to be made; 2 recurring invoices made today' }, 'a group: one dot, every reason');
eq(rollupDot(['clients', 'new'], dots), null, 'nothing inside: no dot');
eq(rollupDot(undefined, dots), null, 'no items is safe');

// ---- v1.10.88 - the newer reminders (findReminders) and their switches ----
console.log('findReminders');
eq(shortDate('2026-12-05'), '5 Dec', 'short date');
const d1 = new Date(2026, 11, 1, 10, 0); // 1 Dec 2026
const tpl = (id, extra) => ({ id, clientName: 'Ravi Traders', items: [{ name: 'Rent' }], ownerGstin: me.gstin, ...extra });
const r1 = findReminders({ now: d1, profile: me, templates: [
  tpl('s1', { nextDate: '2026-12-04' }),
  tpl('s2', { nextDate: '2026-12-05' }),
  tpl('s3', { nextDate: '2026-12-03', active: false }),
  tpl('s4', { nextDate: '2026-12-03', endMode: 'onDate', endDate: '2026-12-02' }),
  tpl('e1', { nextDate: '2027-01-01', endMode: 'afterN', maxOccurrences: 12, occurrencesCreated: 12 }),
  tpl('e2', { nextDate: '2026-12-20', endMode: 'afterN', maxOccurrences: 3, occurrencesCreated: 2 }),
  tpl('e3', { nextDate: '2027-01-05', endMode: 'onDate', endDate: '2027-03-31' }),
  tpl('x1', { nextDate: '2026-12-02', ownerGstin: other.gstin }),
] });
eq(r1.recurringSoon.map(r => r.text), ['Rent invoice for Ravi Traders will be made on 4 Dec'],
  'recurring coming: within 3 days, active, this business, not past its end date');
eq(r1.recurringEnding.map(r => r.text), [
  'Rent invoice for Ravi Traders ends on 2 Dec',
  'Rent invoice for Ravi Traders has made all 12 invoices',
  'Rent invoice for Ravi Traders makes its last invoice on 20 Dec',
], 'recurring ending: ended, or ending this month');
eq(recurringEnd({ endMode: 'onDate', endDate: '2026-11-30' }, '2026-12-01'), 'ended', 'ended the day after the end date (as the server)');
eq(recurringEnd({ endMode: 'never' }, '2026-12-01'), '', 'never ends');
eq(findReminders({ now: d1, templates: [{ id: 'n', clientName: 'A', nextDate: '2026-12-02' }] }).recurringSoon[0].text,
  'Recurring invoice for A will be made on 2 Dec', 'no item name: "Recurring invoice"');

const doc = (id, invoiceType, invoiceDate, extra = {}) => ({ id, invoiceNumber: id, invoiceType, invoiceDate, clientName: 'Ravi Traders', status: 'unpaid', data: { profile: me, details: {}, items: [] }, ...extra });
const docs = [
  doc('QUO-1', 'quotation', '2026-11-20'),
  doc('QUO-2', 'quotation', '2026-11-28'),
  doc('QUO-3', 'quotation', '2026-11-10', { convertedTo: 'INV-9' }),
  doc('EST-1', 'proforma', '2026-11-01'),
  doc('QUO-4', 'quotation', '2026-06-01'),
  doc('QUO-5', 'quotation', '2026-11-20', { status: 'cancelled' }),
  doc('DC-1', 'delivery-challan', '2026-11-15'),
  doc('DC-2', 'delivery-challan', '2026-11-15', { convertedTo: 'INV-3' }),
  doc('SO-1', 'sales-order', '2026-11-10', { data: { profile: me, details: {}, items: [{ id: 'l1', name: 'Pen', quantity: 10 }] } }),
];
const r2 = findReminders({ now: d1, profile: me, bills: docs });
eq(r2.quotesWaiting.map(r => r.text), ['QUO-1 for Ravi Traders, 11 days', 'EST-1 for Ravi Traders, 30 days'],
  'quotations: 7 to 90 days old, not converted, not cancelled');
eq(r2.notInvoiced.map(r => r.text), ['DC-1 for Ravi Traders, 16 days', 'SO-1 for Ravi Traders (Open), 21 days'],
  'challans not taken over by an invoice, and sales orders not invoiced');
eq(r2.notInvoiced.map(r => !!r.order), [false, true], 'a sales order is marked (opens the Sales orders folder)');

const owing = { ...doc('INV-1', 'tax-invoice', '2026-11-01'), totalAmount: 5000, data: { profile: me, details: {}, items: [], totals: { total: 5000 } } };
const r3 = findReminders({ now: d1, profile: me, bills: [owing], clients: [{ id: 'c1', name: 'Ravi Traders', creditLimit: 1000 }, { id: 'c2', name: 'Ravi Traders', creditLimit: 100000 }, { id: 'c3', name: 'Nobody', creditLimit: 0 }] });
eq(r3.creditLimit.length, 1, 'credit limit: only a client owing more than their limit');
eq(/^Ravi Traders owes .*5,000\.00, limit .*1,000\.00$/.test(r3.creditLimit[0]?.text || ''), true, 'credit limit: says how much and the limit');

const statements = [
  { id: 'b1', importedAt: '2026-11-20T10:00:00.000Z', ownerGstin: me.gstin, lines: [
    { id: 'b1-1', date: '2026-11-18', credit: 500, debit: 0, status: 'open' },
    { id: 'b1-2', date: '2026-11-18', credit: 0, debit: 90, status: 'matched' },
    { id: 'b1-3', date: '2026-11-19', credit: 0, debit: 20, status: 'ignored' },
  ] },
  { id: 'b2', importedAt: '2026-11-28T10:00:00.000Z', ownerGstin: me.gstin, lines: [{ id: 'b2-1', date: '2026-11-27', credit: 10, debit: 0, status: 'open' }] },
];
eq(findReminders({ now: d1, profile: me, statements }).bankLines.map(r => r.key), ['b1-1'], 'bank lines: open, imported more than 7 days ago');
eq(findReminders({ now: d1, profile: me, statements, modules: { cashBook: false } }).bankLines, [], 'bank lines: not with Cash & bank off');

const cn = (id, filedOn) => ({ ...doc(id, 'credit-note', '2026-10-01'), data: { profile: me, items: [], details: { returnType: 'rto', returnClaim: { status: 'filed', filedOn, party: 'Delhivery' } } } });
const claims = [cn('CN-1', '2026-10-15'), cn('CN-2', '2026-11-20')];
eq(findReminders({ now: d1, profile: me, bills: claims }).returnClaims, [], 'return claims: only with returns and RTO on');
eq(findReminders({ now: d1, profile: me, bills: claims, modules: { returnsRto: true } }).returnClaims.map(r => r.text), ['CN-1 (Delhivery), 47 days'],
  'return claims: open more than 30 days');

const tdsBill = (id, date, tdsAmount) => ({ id, kind: 'bill', date, tdsAmount, supplierName: 'Supplier', ownerGstin: me.gstin });
const tcsInvoice = { ...doc('INV-T', 'tax-invoice', '2026-11-12'), data: { profile: me, details: {}, items: [], totals: { tcsAmount: 300 } } };
const r4 = findReminders({ now: d1, profile: me, purchases: [tdsBill('p1', '2026-11-10', 1200), tdsBill('p2', '2026-10-10', 999)], bills: [tcsInvoice] });
eq(r4.tdsDeposit.map(r => /^Deposit .*1,200\.00 TDS by 7 Dec$/.test(r.text) || /^Deposit .*300\.00 TCS by 7 Dec$/.test(r.text)), [true, true], 'TDS / TCS deposit: last month, by the 7th');
eq(findReminders({ now: new Date(2026, 11, 8), profile: me, purchases: [tdsBill('p1', '2026-11-10', 1200)] }).tdsDeposit, [], 'TDS deposit: gone after the 7th');
eq(/by 30 Apr$/.test(findReminders({ now: new Date(2027, 3, 10), purchases: [tdsBill('p3', '2027-03-05', 500)] }).tdsDeposit[0]?.text || ''), true, 'TDS for March: by 30 April');
eq(findReminders({ now: new Date(2027, 0, 25), purchases: [tdsBill('p1', '2026-11-10', 1200)] }).tdsReturn.map(r => r.text),
  ['Send the quarterly TDS summary to your CA (Reports → TDS & TCS) by 31 Jan'], 'quarterly TDS return: a week before 31 Jan, the quarter had TDS');
eq(findReminders({ now: new Date(2027, 0, 20), purchases: [tdsBill('p1', '2026-11-10', 1200)] }).tdsReturn, [], 'quarterly TDS return: not before the week');
eq(findReminders({ now: new Date(2027, 0, 25), purchases: [tdsBill('p4', '2026-08-10', 1200)] }).tdsReturn, [], 'quarterly TDS return: not when that quarter had none');
eq(findReminders({ now: new Date(2026, 11, 10) }).advanceTax.length, 1, 'advance tax: a week before 15 Dec');
eq(/75%.*15 Dec/.test(findReminders({ now: new Date(2026, 11, 10) }).advanceTax[0]?.text || ''), true, 'advance tax: how much and when');
eq(findReminders({ now: new Date(2026, 11, 10), modules: { incomeTax: false } }).advanceTax, [], 'advance tax: only with Income tax on');
eq(findReminders({ now: new Date(2026, 11, 16) }).advanceTax, [], 'advance tax: gone after the 15th');
eq(findReminders({ now: new Date(2027, 3, 3) }).newYear.map(r => r.text), ['A new financial year (2027-28) has started'], 'new year: first two weeks of April');
eq(findReminders({ now: new Date(2027, 3, 15) }).newYear, [], 'new year: not after 14 April');
eq(Object.values(findReminders()).every(v => Array.isArray(v)), true, 'nothing loaded is safe');

console.log('filings: 26Q and advance tax have their own reminders');
eq(findAttention({ now: new Date(2026, 11, 10) }).filings.some(f => /^Advance Tax/.test(f.label)), false, 'no advance tax among the GST dates');
eq(findAttention({ now: new Date(2027, 0, 25) }).filings.some(f => /^Form 26Q/.test(f.label)), false, 'no Form 26Q among the GST dates');
eq(findAttention({ now: new Date(2026, 4, 5) }).filings.some(f => f.label.startsWith('Form 27EQ') && f.dueDate === '2026-05-15'), true, 'the January-March TCS return is there in May');

console.log('reminder switches');
eq(reminderOn('overdue'), true, 'old kinds start on');
eq(reminderOn('quotesWaiting'), true, 'new kinds start on');
eq(reminderOn('overdue', { overdue: false }), false, 'switched off');
eq(reminderOn('tdsDeposit', {}, { tdsTcs: false }), false, 'TDS reminders start off while TDS / TCS is off');
eq(reminderOn('tdsReturn', {}, {}), true, 'TDS reminders start on while TDS / TCS is on');
eq(reminderOn('advanceTax', {}, { incomeTax: false }), false, 'advance tax starts off while Income tax is off');
eq(reminderOn('advanceTax', { advanceTax: true }, { incomeTax: false }), true, 'a switch the user set wins');
eq(reminderOn('backup'), true, 'the backup reminder has a switch, on to start');
eq(reminderOn('somethingNew'), true, 'an unknown kind is on');
eq(reminderSignatures({ quotesWaiting: [{ key: 'b' }, { key: 'a' }] }).quotesWaiting, 'a|b', 'signature: what Mark all as read remembers');

console.log('menuDots: the newer reminders');
const moreDots = menuDots({ creditLimit: [{ key: 'a' }], bankLines: [{ key: 'x' }, { key: 'y' }], returnClaims: [{ key: 'r' }], recurringSoon: [{ key: 's' }] });
eq(moreDots.clients, { count: 1, text: '1 client over the credit limit' }, 'Clients: over the credit limit');
eq(moreDots.cashbook, { count: 2, text: '2 bank lines to match' }, 'Cash & bank: lines to match');
eq(moreDots.dashboard, { count: 1, text: '1 return claim waiting over 30 days' }, 'Dashboard: return claims');
eq(moreDots.recurring, { count: 0, text: '1 recurring invoice coming in the next 3 days' }, 'Recurring: a plain dot for one coming');
eq(menuDots({ bankLines: [{ key: 'x' }] }, { live: (k) => k !== 'bankLines' }).cashbook, undefined, 'switched off or cleared: no dot');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
