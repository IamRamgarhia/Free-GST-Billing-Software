// v1.10.86 - what needs the user, worked out ONCE for the 🔔 bell and the
// red dots in the sidebar (asked for on 15 Nov: "for any notification, like a
// recurring bill coming, or anything new the user should know, show a red
// dot ... in all places"). App.jsx loads the data; this file only decides,
// so the bell and the dots can never disagree. Pure: no React, no storage
// (tested in scripts/attention-test.mjs), except the two small "seen" helpers
// at the end.
import { countsAsSales, belongsToProfile, findLowStock, getUpcomingFilings, toLocalIsoDate } from '../utils.js';
import { batchMoves, expiryAlerts, DEFAULT_EXPIRY_DAYS } from './batches.js';
import { businessMoves } from './products.js';
// v1.10.88 - for findReminders (below).
import { isModuleEnabled, isCancelledBill, formatCurrency } from '../utils.js';
import { isSalesOrder, orderStatus, SO_STATUS_LABELS } from './salesOrders.js';
import { clientAccount, openingAndAdvance } from './clientLedger.js';
import { isReturnNote, returnRow, daysSince } from './returns.js';
import { salesTaxRows, purchaseTdsRows, fyQuarterRange } from './tdsTcs.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// A GSTR-1 / GSTR-3B reminder that was marked Filed on GST Returns (month
// view; same saved marks as that screen: { '9_2026': { gstr1: true } }).
const isFiled = (f, filed) => !!(f.type && f.period && filed?.[f.period]?.[f.type]);

// The bell's sections. `profile` = the open business: invoices and recurring
// templates of another business are left out, as on their screens.
// v1.10.88 (#229) - `batches` ({ purchases, debitNotes }, only while Batch and
// expiry is on) adds the batches expiring within stockCfg.expiryDays (90) and
// those expired with stock left.
export function findAttention({ bills = [], products = [], stockCfg = null, templates = [], filed = {}, profile = null, now = new Date(), batches = null } = {}) {
  const today = toLocalIsoDate(now);
  const soon = new Date(now); soon.setDate(soon.getDate() + 3);
  const soonStr = toLocalIsoDate(soon);
  // v1.10.67 (#66 item 12) - never chase payment for a cancelled invoice, a
  // quotation, proforma, challan or credit note (countsAsSales).
  const open = (bills || []).filter(b => b?.status !== 'paid' && countsAsSales(b) && belongsToProfile(b, profile));
  const due = (b) => b.data?.details?.dueDate;
  const lowStock = stockCfg?.enabled === false ? [] : findLowStock(products, Number(stockCfg?.threshold ?? 5));
  const expiry = batches
    // Only this business's moves: each keeps its own products and stock.
    ? expiryAlerts(products, batchMoves({ products, ...businessMoves({ bills, purchases: batches.purchases, debitNotes: batches.debitNotes }, profile) }),
      { days: Number(stockCfg?.expiryDays ?? DEFAULT_EXPIRY_DAYS), today })
    : { expiring: [], expired: [] };
  return {
    expiring: expiry.expiring,
    expired: expiry.expired,
    overdue: open.filter(b => due(b) && due(b) < today),
    dueSoon: open.filter(b => due(b) && due(b) >= today && due(b) <= soonStr),
    lowStock, // services and uncounted left out (#121)
    // v1.10.88 - Form 26Q and advance tax have reminders of their own
    // (findReminders tdsReturn / advanceTax), shown only when they apply.
    filings: getUpcomingFilings(now).filter(f => f.daysAway <= 10 && !isFiled(f, filed) && !OWN_KIND_FILINGS.includes(f.type)),
    // The server makes due ones by itself (on start and every hour); one
    // still here did not get made (the app was off, or it failed).
    recurringDue: (templates || []).filter(t => t && t.active !== false && t.nextDate && t.nextDate <= today && belongsToProfile(t, profile)),
  };
}

// Screens whose features are new in this version: a dot until the screen is
// opened once. Update this list with each release (an old list only shows
// dots to someone who has not opened those screens yet).
export const NEW_IN = {
  version: '1.10.86',
  items: {
    inventory: 'MRP on products',
    purchases: 'supplier statement and reverse charge',
    filing: 'GSTR-2B: Add as purchase bill',
  },
};

// The dots: { [menu item id]: { count, text } }. count 0 = a plain dot.
// `live(section)` is the bell's own test (shown and not "Mark all as read"),
// so a section cleared in the bell clears its dot too, and a new overdue
// invoice brings both back.
export function menuDots(att, { live = () => true, autoFire = null, update = null, unseenNew = [] } = {}) {
  const dots = {};
  const add = (id, text, count = 0) => {
    const d = dots[id];
    dots[id] = d ? { count: d.count + count, text: `${d.text}; ${text}` } : { count, text };
  };
  const a = att || {};
  if (live('overdue') && a.overdue?.length) add('dashboard', `${plural(a.overdue.length, 'overdue invoice')}`, a.overdue.length);
  if (live('recurringDue') && a.recurringDue?.length) add('recurring', `${plural(a.recurringDue.length, 'recurring invoice')} due to be made`, a.recurringDue.length);
  if (live('autoFire') && autoFire?.count > 0) add('recurring', `${plural(autoFire.count, 'recurring invoice')} made today`, autoFire.count);
  if (live('lowStock') && a.lowStock?.length) add('inventory', `${plural(a.lowStock.length, 'product')} low on stock`, a.lowStock.length);
  if (live('expired') && a.expired?.length) add('inventory', `${plural(a.expired.length, 'batch', 'batches')} expired with stock left`, a.expired.length);
  if (live('expiring') && a.expiring?.length) add('inventory', `${plural(a.expiring.length, 'batch', 'batches')} expiring soon`, a.expiring.length);
  if (live('filings') && a.filings?.length) {
    const f = a.filings[0];
    const more = a.filings.length > 1 ? ` (+${a.filings.length - 1} more)` : '';
    add('filing', `${f.label} due ${f.daysAway === 0 ? 'today' : `in ${plural(f.daysAway, 'day')}`}${more}`);
  }
  // v1.10.88 - the newer reminders that have a screen to go to (findReminders).
  for (const [kind, id, text, counted] of MORE_DOTS) {
    const n = live(kind) ? a[kind]?.length || 0 : 0;
    if (n) add(id, text(n), counted ? n : 0);
  }
  if (update) add('settings', `Update to v${update} is available`);
  for (const id of unseenNew) if (NEW_IN.items[id]) add(id, `New in this update: ${NEW_IN.items[id]}`);
  return dots;
}

// ==== v1.10.88 - more reminders (maintainer approved for 5 Dec 2026) ====
// Each newer kind is a list of rows { key, text }: `text` is the line in the
// bell (components/ReminderNotices.jsx), `key` what "Mark all as read"
// remembers, so a row comes back only when something changes.

// Every kind of reminder in the bell, for Settings -> Features -> Reminders
// (components/ReminderSettings.jsx). A kind switched off shows neither in the
// bell nor as a red dot (App.jsx isLive -> reminderOn). `module`: starts on
// only while that feature is on (the tax ones); every other kind starts on.
export const REMINDER_KINDS = [
  { id: 'overdue', group: 'Sales', label: 'Overdue invoices', hint: 'Unpaid invoices past their due date.' },
  { id: 'dueSoon', group: 'Sales', label: 'Invoices due soon', hint: 'Unpaid invoices due in the next 3 days.' },
  { id: 'recurringDue', group: 'Sales', label: 'Recurring invoices not made', hint: 'A recurring invoice was due but was not made (the app was off that day).' },
  { id: 'autoFire', group: 'Sales', label: 'Recurring invoices made today', hint: 'The app made invoices from your recurring templates today.' },
  { id: 'recurringSoon', group: 'Sales', label: 'Recurring invoices coming up', hint: 'A recurring invoice will be made in the next 3 days.' },
  { id: 'recurringEnding', group: 'Sales', label: 'Recurring invoices ending', hint: 'A recurring invoice has ended, or ends this month, and is still switched on.' },
  { id: 'quotesWaiting', group: 'Sales', label: 'Quotations waiting', hint: 'Quotations and proformas not turned into an invoice after 7 days.' },
  { id: 'notInvoiced', group: 'Sales', label: 'Challans and sales orders not invoiced', hint: 'Delivery challans and sales orders not invoiced after 7 days.' },
  { id: 'creditLimit', group: 'Money', label: 'Clients over their credit limit', hint: 'A client owes more than the credit limit on their client form.' },
  { id: 'bankLines', group: 'Money', label: 'Bank lines to match', hint: 'Bank statement lines still to match, imported more than 7 days ago.' },
  { id: 'returnClaims', group: 'Money', label: 'Return claims waiting', hint: 'Claims for online-order returns open for more than 30 days (with returns and RTO on).' },
  { id: 'lowStock', group: 'Stock', label: 'Low stock', hint: 'Products at or below your low-stock limit.' },
  { id: 'expiring', group: 'Stock', label: 'Batches expiring soon', hint: 'With Batch and expiry on.' },
  { id: 'expired', group: 'Stock', label: 'Expired batches with stock left', hint: 'With Batch and expiry on.' },
  { id: 'backup', group: 'Backups', label: 'Backup copy', hint: 'No backup ZIP or export made for 7 days.' },
  { id: 'filings', group: 'Tax dates', label: 'GST return dates', hint: 'GSTR-1, GSTR-3B, TCS return and ITR dates in the next 10 days.' },
  { id: 'tdsDeposit', group: 'Tax dates', label: 'TDS / TCS deposit', hint: "Pay last month's TDS and TCS by the 7th (March's by 30 April).", module: 'tdsTcs' },
  { id: 'tdsReturn', group: 'Tax dates', label: 'Quarterly TDS return', hint: 'A week before 31 Jul, 31 Oct, 31 Jan and 31 May, when that quarter had TDS.', module: 'tdsTcs' },
  { id: 'advanceTax', group: 'Tax dates', label: 'Advance tax dates', hint: 'A week before 15 Jun, 15 Sep, 15 Dec and 15 Mar.', module: 'incomeTax' },
  { id: 'newYear', group: 'Tax dates', label: 'New financial year', hint: 'The first two weeks of April: check numbering, close last year, make a backup.' },
];

// Is this kind switched on? `saved`: the switches the user changed
// ({ kind: true | false }, store.js getReminderSwitches); `modules`: Features.
export function reminderOn(kind, saved = {}, modules = {}) {
  if (typeof saved?.[kind] === 'boolean') return saved[kind];
  const k = REMINDER_KINDS.find((r) => r.id === kind);
  return k?.module ? isModuleEnabled(k.module, modules) : true;
}

// The kinds findReminders adds (rows of { key, text }).
export const MORE_KINDS = ['recurringSoon', 'recurringEnding', 'quotesWaiting', 'notInvoiced', 'creditLimit', 'bankLines', 'returnClaims', 'tdsDeposit', 'tdsReturn', 'advanceTax', 'newYear'];
// What "Mark all as read" remembers for each of them.
export const reminderSignatures = (att) => Object.fromEntries(MORE_KINDS.map((k) => [k, (att?.[k] || []).map((r) => r.key).sort().join('|')]));
// Filing dates that have a kind of their own (utils.js getUpcomingFilings type).
const OWN_KIND_FILINGS = ['tds26q', 'advanceTax'];
// [kind, menu item, why, show the count]. Upcoming things get a plain dot.
const MORE_DOTS = [
  ['recurringSoon', 'recurring', (n) => `${plural(n, 'recurring invoice')} coming in the next 3 days`, false],
  ['recurringEnding', 'recurring', (n) => `${plural(n, 'recurring invoice')} ending`, false],
  ['creditLimit', 'clients', (n) => `${plural(n, 'client')} over the credit limit`, true],
  ['bankLines', 'cashbook', (n) => `${plural(n, 'bank line')} to match`, true],
  ['returnClaims', 'dashboard', (n) => `${plural(n, 'return claim')} waiting over 30 days`, true],
];

const WAIT_DAYS = 7; // quotations, challans and sales orders
const MAX_AGE_DAYS = 90; // ponytail: older papers are left alone; a setting if anyone asks
const BANK_DAYS = 7;
const CLAIM_DAYS = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ymd = (iso) => String(iso || '').slice(0, 10).split('-').map(Number);
const pad = (n) => String(n).padStart(2, '0');
// '2026-12-05' -> '5 Dec'.
export const shortDate = (iso) => { const [, m, d] = ymd(iso); return m && d ? `${d} ${MONTHS[m - 1]}` : ''; };
const shiftDays = (iso, n) => { const [y, m, d] = ymd(iso); return toLocalIsoDate(new Date(y, m - 1, d + n)); };
const monthEnd = (iso) => { const [y, m] = ymd(iso); return toLocalIsoDate(new Date(y, m, 0)); };
const docType = (b) => b?.invoiceType || b?.data?.invoiceType || 'tax-invoice';
const docDate = (b) => String(b?.invoiceDate || b?.data?.details?.invoiceDate || '').slice(0, 10);
const partyOf = (b) => b?.clientName || b?.data?.client?.name || '';
const total = (rows) => Math.round(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;

// "Rent invoice for Ravi Traders": the template's first item names it.
const tplName = (t) => {
  const item = String(t?.items?.[0]?.name || t?.items?.[0]?.description || '').trim();
  return `${item ? `${item} invoice` : 'Recurring invoice'} for ${t?.clientName || 'no client'}`;
};
// 'ended' | 'ending' (this month) | '' - by the server's own end rules
// (server.js templateHasEnded).
export function recurringEnd(t, today) {
  const max = Number(t?.maxOccurrences) || 0;
  if (t?.endMode === 'afterN' && max > 0) {
    const left = max - (Number(t.occurrencesCreated) || 0);
    return left <= 0 ? 'ended' : left === 1 && t.nextDate && t.nextDate <= monthEnd(today) ? 'ending' : '';
  }
  if (t?.endMode === 'onDate' && t.endDate) return t.endDate < today ? 'ended' : t.endDate <= monthEnd(today) ? 'ending' : '';
  return '';
}
const endText = (t, state) => {
  if (t.endMode === 'afterN') return state === 'ended' ? `${tplName(t)} has made all ${t.maxOccurrences} invoices` : `${tplName(t)} makes its last invoice on ${shortDate(t.nextDate)}`;
  return `${tplName(t)} ${state === 'ended' ? 'ended' : 'ends'} on ${shortDate(t.endDate)}`;
};

// Saved clients owing more than their credit limit, worked out as the
// Clients screen does (what they owe less their credit, with the opening
// balance still due).
function overLimit(clients, bills, receipts, profile) {
  return (clients || []).filter((c) => c?.name && Number(c.creditLimit) > 0).map((c) => {
    const limit = Number(c.creditLimit);
    // v1.10.90 (#318) - less receipts on no invoice, as on Clients.
    const a = clientAccount(c.name, bills, profile, null, openingAndAdvance(c, bills, receipts, profile).balance);
    const owes = Math.round((a.owed - a.credit) * 100) / 100;
    return owes > limit + 0.005 ? { key: `${c.id || c.name}:${owes}`, text: `${c.name} owes ${formatCurrency(owes)}, limit ${formatCurrency(limit)}` } : null;
  }).filter(Boolean);
}

// Bank matching lines still open (not matched, not ignored) on statements
// imported more than BANK_DAYS ago.
function openBankLines(statements, today) {
  const before = shiftDays(today, -BANK_DAYS);
  return (statements || []).filter((st) => { const d = String(st?.importedAt || '').slice(0, 10); return d && d < before; })
    .flatMap((st) => (st.lines || []).filter((l) => l?.status === 'open').map((l) => ({
      key: l.id, text: `${shortDate(l.date)}: ${formatCurrency(l.credit > 0 ? l.credit : l.debit)} ${l.credit > 0 ? 'in' : 'out'}`,
    })));
}

// TDS / TCS deposit, the quarterly TDS return, advance tax and the new year.
function taxDates({ bills, purchases, modules, today }) {
  const [y, m, day] = ymd(today);
  const out = { tdsDeposit: [], tdsReturn: [], advanceTax: [], newYear: [] };
  // Last month's TDS (purchase bills) and TCS (invoices): by the 7th; March's by 30 April.
  const lastFrom = toLocalIsoDate(new Date(y, m - 2, 1));
  const last = { from: lastFrom, to: monthEnd(lastFrom) };
  const due = m === 4 ? `${y}-04-30` : `${y}-${pad(m)}-07`;
  if (today <= due) {
    for (const [kind, amount] of [['TDS', total(purchaseTdsRows(purchases, last))], ['TCS', total(salesTaxRows(bills, 'tcs', last))]]) {
      if (amount > 0) out.tdsDeposit.push({ key: `${kind}:${lastFrom}:${amount}`, text: `Deposit ${formatCurrency(amount)} ${kind} by ${shortDate(due)}` });
    }
  }
  // Form 26Q: a week before 31 Jul / 31 Oct / 31 Jan / 31 May, when that quarter had TDS.
  const q = { 7: [y, 'Q1'], 10: [y, 'Q2'], 1: [y - 1, 'Q3'], 5: [y - 1, 'Q4'] }[m];
  if (q && day >= 24 && purchaseTdsRows(purchases, fyQuarterRange(q[0], q[1])).length) {
    out.tdsReturn.push({ key: `${q[0]}-${q[1]}`, text: `Send the quarterly TDS summary to your CA (Reports → TDS & TCS) by 31 ${MONTHS[m - 1]}` });
  }
  // Advance tax: a week before 15 Jun / 15 Sep / 15 Dec / 15 Mar.
  const part = { 6: '15%', 9: '45%', 12: '75%', 3: 'all' }[m];
  if (part && day >= 8 && day <= 15 && isModuleEnabled('incomeTax', modules)) {
    out.advanceTax.push({ key: `${y}-${m}`, text: `Advance tax: ${part} of this year's income tax is due by 15 ${MONTHS[m - 1]}, if your tax for the year is more than ₹10,000` });
  }
  // A new financial year: the first two weeks of April.
  if (m === 4 && day <= 14) out.newYear.push({ key: `fy${y}`, text: `A new financial year (${y}-${String(y + 1).slice(2)}) has started` });
  return out;
}

// The newer reminders for the open business (`profile`). Loaded by App.jsx;
// lists not loaded (a switched-off kind) simply give nothing.
export function findReminders({ bills = [], templates = [], clients = [], receipts = [], purchases = [], statements = [], modules = {}, profile = null, now = new Date() } = {}) {
  const today = toLocalIsoDate(now);
  const mine = (rows) => (rows || []).filter((r) => r && belongsToProfile(r, profile));
  const myBills = mine(bills);
  const on = (id) => isModuleEnabled(id, modules);
  const waitedFrom = shiftDays(today, -WAIT_DAYS);
  const oldest = shiftDays(today, -MAX_AGE_DAYS);
  const waiting = (b) => !isCancelledBill(b) && !b.convertedTo && docDate(b) && docDate(b) <= waitedFrom && docDate(b) >= oldest;
  const ageRow = (b, key, extra = '') => ({
    key, text: `${b.invoiceNumber || b.id}${partyOf(b) ? ` for ${partyOf(b)}` : ''}${extra}, ${daysSince(docDate(b), today)} days`,
  });
  const tpls = mine(templates).filter((t) => t.active !== false && t.nextDate);
  const soon = shiftDays(today, 3);
  const willMake = (t) => recurringEnd(t, today) !== 'ended' && !(t.endMode === 'onDate' && t.endDate && t.nextDate > t.endDate);
  return {
    recurringSoon: tpls.filter((t) => t.nextDate > today && t.nextDate <= soon && willMake(t))
      .map((t) => ({ key: `${t.id}:${t.nextDate}`, text: `${tplName(t)} will be made on ${shortDate(t.nextDate)}` })),
    recurringEnding: tpls.map((t) => [t, recurringEnd(t, today)]).filter(([, s]) => s)
      .map(([t, s]) => ({ key: `${t.id}:${s}`, text: endText(t, s) })),
    quotesWaiting: myBills.filter((b) => ['quotation', 'proforma'].includes(docType(b)) && waiting(b)).map((b) => ageRow(b, b.id)),
    notInvoiced: [
      ...myBills.filter((b) => docType(b) === 'delivery-challan' && waiting(b)).map((b) => ageRow(b, b.id)),
      ...myBills.filter((b) => isSalesOrder(b) && waiting(b)).map((b) => [b, orderStatus(b, myBills)])
        .filter(([, s]) => s !== 'invoiced' && s !== 'cancelled')
        .map(([b, s]) => ({ ...ageRow(b, `${b.id}:${s}`, ` (${SO_STATUS_LABELS[s]})`), order: true })),
    ],
    creditLimit: overLimit(clients, bills, receipts, profile),
    bankLines: on('cashBook') ? openBankLines(mine(statements), today) : [],
    returnClaims: on('returnsRto')
      ? myBills.filter(isReturnNote).map((cn) => returnRow(cn, today)).filter((r) => r.open && r.days > CLAIM_DAYS)
        .map((r) => ({ key: `${r.cn.id}:${r.claim?.status || ''}`, text: `${r.number}${r.party ? ` (${r.party})` : ''}, ${r.days} days` }))
      : [],
    ...taxDates({ bills: myBills, purchases: mine(purchases), modules, today }),
  };
}

// One dot for several items (a closed group, an item taken out of the menu,
// the phone's ☰ button): null when none of them has one.
export function rollupDot(ids, dots) {
  const texts = (ids || []).filter(id => dots?.[id]).map(id => dots[id].text);
  return texts.length ? { count: 0, text: texts.join('; ') } : null;
}

// The "Filed" marks of GST Returns for this business (the same saved key and
// fallback as readFilingStatus in components/GSTReturns.jsx).
export function readFiledMarks(profile) {
  const key = profile?.gstin ? `gst_filing_status_${String(profile.gstin).trim().toUpperCase()}` : 'gst_filing_status';
  try { return JSON.parse(localStorage.getItem(key) || localStorage.getItem('gst_filing_status') || '{}') || {}; } catch { return {}; }
}

// ---- "New" dots: which screens were opened since this version ----
const NEW_SEEN_KEY = 'gst_newScreensSeen';
const saveSeen = (ids) => {
  try { localStorage.setItem(NEW_SEEN_KEY, JSON.stringify({ v: NEW_IN.version, ids })); } catch { /* storage blocked */ }
  return ids;
};
// A new install has nothing "new": everything counts as seen.
export function readNewSeen(freshInstall) {
  try {
    const s = JSON.parse(localStorage.getItem(NEW_SEEN_KEY) || 'null');
    if (s?.v === NEW_IN.version && Array.isArray(s.ids)) return s.ids;
  } catch { /* storage blocked: shown until opened, this session */ }
  return freshInstall ? saveSeen(Object.keys(NEW_IN.items)) : [];
}
export const markNewSeen = (seen, id) => (NEW_IN.items[id] && !seen.includes(id) ? saveSeen([...seen, id]) : seen);
