// v1.10.90 (#288) - Staff logins: what each tick lets a staff member do.
//
// The owner keeps everything with the main PIN. Each staff member has their own
// PIN and the ticks the owner gave them (no fixed roles: the ticks are the truth;
// the two presets only fill them in). ONE list for the whole app:
//   - the menu, the screens and their buttons ask can() / canSee()
//     (App.jsx, Dashboard.jsx, SettingsView.jsx, InvoiceGenerator.jsx);
//   - store.js asks mayChange() before it sends any change, so every screen
//     is covered on the PC;
//   - server.js asks the same for a phone paired or signed in with a staff
//     PIN and answers 403: there the server decides, not the app.
// On the PC this keeps staff to their work; it does not stop someone who
// opens the books folder directly (the docs say so).
// Pure: no storage, no React, no store (checked by scripts/staff-access-test.mjs).

export const TICKS = [
  { id: 'sell', label: 'Make invoices, receipts and quotations' },
  { id: 'editBills', label: 'Edit or cancel saved invoices' },
  { id: 'delete', label: 'Delete anything (in the parts they can use)' },
  { id: 'purchases', label: 'Purchases and expenses' },
  { id: 'stock', label: 'Products and stock' },
  { id: 'reports', label: 'Reports and GST returns' },
  { id: 'balances', label: "Clients' balances and statements" },
  { id: 'settings', label: 'Settings' },
  { id: 'backups', label: 'Backups and restore' },
];
const TICK_IDS = TICKS.map((t) => t.id);

// The quick fills on the Add staff form.
export const PRESETS = [
  { id: 'billing', label: 'Billing only', ticks: ['sell'] },
  { id: 'view', label: 'View only', ticks: ['reports', 'balances'] },
];

export const NO_ACCESS = "Your login can't do this.";
export const NO_EDIT = "Your login can't edit or cancel saved invoices. You can still view, download or print this one.";

// Known ticks only, in the list's order, each once.
export const cleanTicks = (list) => TICK_IDS.filter((id) => Array.isArray(list) && list.includes(id));

// staff: null = the owner (everything), else { id, name, can: [ticks] }.
export const can = (staff, tick) => !staff || cleanTicks(staff.can).includes(tick);
export const canAny = (staff, ticks) => !staff || ticks.some((t) => can(staff, t));

// ---- screens --------------------------------------------------------------
// A screen not listed (Dashboard, Support & About) is open to every login.
const SCREENS = {
  new: ['sell', 'editBills'],
  counter: ['sell'], // v1.10.90 (#288 counter): walk-in sales
  receipts: ['sell'],
  recurring: ['sell'],
  clients: ['balances'],
  inventory: ['stock'],
  purchases: ['purchases'],
  suppliers: ['purchases'],
  expenses: ['purchases'],
  staff: ['purchases'],
  cashbook: ['purchases'],
  jobwork: ['sell', 'purchases'],
  reports: ['reports'],
  filing: ['reports'],
  incometax: ['reports'],
  settings: ['settings'],
};
export const canSee = (staff, view) => !staff || !SCREENS[view] || canAny(staff, SCREENS[view]);
// The menu's New Invoice makes a new one: that is Make invoices. (Edit or
// cancel alone opens saved invoices from the list.)
export const canOpenMenuItem = (staff, id) => (id === 'new' ? can(staff, 'sell') : canSee(staff, id));

// Settings cards only the owner sees (the PIN, staff logins, phones, closing
// the books), and the backup cards without the Backups tick.
const OWNER_SETTINGS = ['section-lock', 'section-staff', 'section-phone', 'section-books'];
const BACKUP_SETTINGS = ['section-backups', 'section-backupzip', 'section-data', 'section-datafolders', 'section-cloud'];
export const hiddenSettings = (staff) => (!staff ? [] : [...OWNER_SETTINGS, ...(can(staff, 'backups') ? [] : BACKUP_SETTINGS)]);

// ---- changes sent to the server ---------------------------------------------
// [path, ticks, ticks to delete]: one of the ticks is enough; null = every
// login; [] = the owner only. Deleting also needs Delete anything, and the third
// list when there is one. The first rule that matches counts; a change matched
// by none is the owner's. Paths are compared as the server does (lower case, no query, no
// trailing slash), so /API/Bills/ is /api/bills.
const WORK = ['sell', 'editBills', 'delete', 'purchases', 'stock'];
const RULES = [
  [/^\/api\/(lock\/verify|client-errors|local-prefs|profiles\/unlock|pair|pair\/info)$/, null],
  // Each business's own copy of the invoice defaults, written when a business opens.
  [/^\/api\/meta\/(invoicedisplayoptions|defaulttermsid|lasttermspreset)(@@.*)?$/, null],
  [/^\/api\/control-panel\/(copy-pdf|open-reset-folder)$/, null],
  [/^\/api\/(lock|phone-access)(\/|$)/, []],
  [/^\/api\/period-lock$/, []],
  [/^\/api\/profiles\/[^/]+\/hide-pin$/, []],
  // Invoice, receipt, PO and debit note numbers.
  [/^\/api\/meta\/[^/]+\/(increment|raise)$/, WORK],
  // A smaller copy of a saved picture (the owner's or Settings' screens run it).
  [/^\/api\/pictures\/[^/]+\/slim$/, ['settings']],
  [/^\/api\/meta\//, ['settings']],
  // The CANCELLED stamp on a saved PDF comes and goes with cancelling.
  [/^\/api\/saved-pdf\/cancel-mark$/, ['editBills']],
  [/^\/api\/(bills|receipts|recurring|save-pdf|saved-pdf|trash-pdf)(\/|$)/, ['sell', 'editBills']],
  [/^\/api\/clients(\/|$)/, ['sell', 'editBills', 'balances'], ['balances']],
  [/^\/api\/templates(\/|$)/, ['sell', 'settings']],
  [/^\/api\/trash(\/|$)/, ['delete']],
  [/^\/api\/products\/price-update$/, ['stock']],
  // Invoices and purchase bills move stock: see productEdited for what else may change.
  [/^\/api\/products(\/|$)/, WORK, ['stock']],
  [/^\/api\/(productions|stock-adjustments)(\/|$)/, ['stock']],
  [/^\/api\/(purchases|purchase-orders|debit-notes|suppliers|expenses|cash-book|transfers|bank-statements|staff|attendance)(\/|$)/, ['purchases']],
  [/^\/api\/(job-work|client-material)(\/|$)/, ['sell', 'purchases']],
  [/^\/api\/(export|import|backups|backup-folder)(\/|$)/, ['backups']],
  [/^\/api\/control-panel\/(backup|company-backup-folder)$/, ['backups']],
  [/^\/api\/control-panel\//, ['settings']],
  [/^\/api\/(profile|profiles|number-series|business-owner)(\/|$)/, ['settings']],
];
// Opening another business writes the business details back unchanged; the
// server lets that through for every login (sameDetails), the rest needs Settings.
const SWITCH_ROUTES = /^\/api\/(profile|profiles)$/;

export const normalPath = (raw) => {
  let p;
  try { p = decodeURIComponent(String(raw || '').split('?')[0]); } catch { return null; }
  return p.toLowerCase().replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
};

// null = any login may; else { any: [ticks], del, check }. del: Delete anything
// is needed too. check 'profile': the server looks at what is sent.
export function changeNeeds(method, rawPath) {
  const m = String(method || 'GET').toUpperCase();
  const p = normalPath(rawPath);
  if (p === null) return { any: [], del: false };
  // Reading is open to every login, except the whole books in one file.
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return p === '/api/export' ? { any: ['backups'], del: false } : null;
  const rule = RULES.find(([re]) => re.test(p));
  if (!rule) return { any: [], del: false };
  if (rule[1] === null) return null;
  const del = m === 'DELETE' || p.startsWith('/api/trash/') || p === '/api/trash-pdf';
  return { any: (m === 'DELETE' && rule[2]) || rule[1], del, ...(m === 'POST' && SWITCH_ROUTES.test(p) ? { check: 'profile' } : {}) };
}

export function mayChange(staff, method, rawPath) {
  if (!staff) return true;
  const needs = changeNeeds(method, rawPath);
  return !needs || (canAny(staff, needs.any) && (!needs.del || can(staff, 'delete')));
}

// ---- what a change says (the server checks these for staff) -----------------
// Keys sorted, so the same record reads the same whatever its key order.
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
    : JSON.stringify(v ?? null));

// v1.10.90 (#288, review) - a saved invoice saved again by a login without
// Edit or cancel saved invoices: it may differ from the saved copy ONLY in
// what selling, printing and taking payments write (traced from the Dashboard,
// the invoice screen, receipts, credit, bank matching, conversion, Trash):
//  - payments and GST TDS/TCS credits may only grow (saved entries unchanged);
//  - paid amount, status (not into or out of Cancelled), print count, stock
//    records, who made it, the TDS certificate tick;
//  - an IRN, "converted to", the client's TDS: only added when there was none;
//  - "released from" (a sales order's challan): only taken off.
// Everything else must be the same (deep compare, key order ignored).
const FREE_BILL_KEYS = ['status', 'paidAmount', 'printedCount', 'lastPrintedAt', 'madeBy', 'createdAt', 'cancelledAt', 'tdsCertificate', 'payments', 'gstCredits', 'einvoice', 'convertedTo', 'releasedFrom'];
const TDS_OPTION_KEYS = ['showTDS', 'tdsSection', 'tdsRate', 'tdsRecorded'];
const TDS_TOTAL_KEYS = ['tdsAmount', 'netReceivable'];
const without = (obj, keys) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([k]) => !keys.includes(k)));
const grewFrom = (before, after) => {
  const a = Array.isArray(before) ? before : [];
  const b = Array.isArray(after) ? after : [];
  return b.length >= a.length && a.every((x, i) => stable(x) === stable(b[i]));
};
const added = (before, after) => (Array.isArray(after) ? after : []).slice(Array.isArray(before) ? before.length : 0);
const moneyIn = (x) => Number.isFinite(Number(x?.amount)) && Number(x.amount) > 0;
const r2 = (n) => Math.round(n * 100) / 100;
const isCancelled = (b) => String(b?.status || '') === 'cancelled';

// creditOk(entry): the server's check of a "credit-transferred-out" entry
// (negative: this invoice's overpayment moved to a new invoice, which must
// already record it). Every other new entry must be money in (> 0).
export function billEdited(before, after, creditOk = () => false) {
  if (!before) return false;
  if (!after || typeof after !== 'object') return true;
  if (isCancelled(before) !== isCancelled(after)) return true;
  if (!grewFrom(before.payments, after.payments) || !grewFrom(before.gstCredits, after.gstCredits)) return true;
  // Credit moves are checked first: an overpayment moved out only as the server
  // checked it; credit taken from elsewhere (credit-applied...) onto a saved
  // invoice needs Edit or cancel. Everything else added must be money in.
  if (!added(before.payments, after.payments).every((p) => (String(p?.mode || '').startsWith('credit-')
    ? p.mode === 'credit-transferred-out' && Number(p.amount) < 0 && creditOk(p)
    : moneyIn(p)))) return true;
  // GST TDS / TCS the client's GST return shows: only those kinds, and all of
  // them together at most 2% of the invoice (the GST TDS rate), plus a rupee.
  const newCredits = added(before.gstCredits, after.gstCredits);
  if (!newCredits.every((c) => moneyIn(c) && ['tds', 'tcs'].includes(c?.kind))) return true;
  const allCredits = (Array.isArray(after.gstCredits) ? after.gstCredits : []).reduce((t, c) => t + (Number(c?.amount) || 0), 0);
  if (newCredits.length && allCredits > 0.02 * (Number(before.totalAmount) || 0) + 1) return true;
  if (before.einvoice && stable(before.einvoice) !== stable(after.einvoice)) return true;
  if (before.convertedTo && before.convertedTo !== after.convertedTo) return true;
  if (after.releasedFrom && after.releasedFrom !== before.releasedFrom) return true;
  // The client's TDS, recorded with a payment (Dashboard): only the first time.
  // Accepted only with a payment added in the same save (Record payment) and
  // at most 20% of the invoice (the highest TDS rate, no PAN), so a made-up
  // TDS cannot mark an invoice paid.
  const firstTds = !before.data?.invoiceOptions?.tdsRecorded && !(Number(before.data?.totals?.tdsAmount) > 0);
  const tds = Number(after.data?.totals?.tdsAmount || 0);
  const tdsOk = firstTds && added(before.payments, after.payments).some(moneyIn)
    && Number.isFinite(tds) && tds >= 0 && tds <= 0.2 * (Number(before.totalAmount) || 0) + 0.01;
  const rest = (b) => {
    const data = without(b.data, ['stockApplied', 'stockReturnedOnDelete']);
    if (tdsOk) {
      if (data.invoiceOptions) data.invoiceOptions = without(data.invoiceOptions, TDS_OPTION_KEYS);
      if (data.totals) data.totals = without(data.totals, TDS_TOTAL_KEYS);
    }
    return { ...without(b, FREE_BILL_KEYS), data };
  };
  return stable(rest(before)) !== stable(rest(after));
}

// The paid amount and status the server keeps for such a save (not the ones
// sent): with nothing added (no payment, GST credit or first TDS) both stay as
// saved; otherwise the saved paid amount plus the added payments, and the
// app's own status for it (statusFor = utils.paymentStatusFor), Overdue kept
// while not fully paid. Cancelled never comes or goes here.
export function staffPaidFields(before, after, statusFor) {
  const newPay = added(before.payments, after.payments);
  const newTds = !(Number(before.data?.totals?.tdsAmount) > 0) && Number(after.data?.totals?.tdsAmount) > 0;
  if (isCancelled(before)) return { paidAmount: before.paidAmount, status: 'cancelled' };
  if (!newPay.length && !added(before.gstCredits, after.gstCredits).length && !newTds) {
    return { paidAmount: before.paidAmount, status: before.status };
  }
  const paidAmount = r2((Number(before.paidAmount) || 0) + newPay.reduce((s, p) => s + (Number(p?.amount) || 0), 0));
  const own = statusFor({ ...after, paidAmount }, paidAmount);
  return { paidAmount, status: before.status === 'overdue' && own !== 'paid' ? 'overdue' : own };
}

// A saved receipt sent again: new receipts are fine; changing a saved one
// (amount, date, invoice...) needs Edit or cancel saved invoices.
export const receiptEdited = (before, after) => !!before && stable(without(before, ['madeBy'])) !== stable(without(after, ['madeBy']));

// A new product, or one changed in more than its stock (selling and returns
// move stock only). Products and stock, or Purchases, may change the rest.
export function productEdited(before, after) {
  if (!before) return true;
  const rest = (p) => { const { stock: _stock, ...others } = p || {}; return others; };
  return stable(rest(before)) !== stable(rest(after));
}

// v1.10.90 (#288, review) - what a client owes is the Clients' balances tick:
// the opening balance (amount, date, owed or advance) and the credit limit and
// days. A blank or 0 opening amount means none, whatever else is set. Its
// business is left out (the form fills it in on older clients): keepBalances
// writes the saved one back, with every other balance field, whatever was sent.
const clientMoney = (c) => {
  const amount = Math.round((Number(c?.openingBalance) || 0) * 100) / 100;
  return {
    opening: amount > 0 ? [amount, String(c.openingBalanceDate || ''), c.openingBalanceType === 'advance' ? 'advance' : 'receivable'] : null,
    limit: Math.round((Number(c?.creditLimit) || 0) * 100) / 100,
    days: Math.floor(Number(c?.creditDays) || 0),
  };
};
export const clientBalanceEdited = (before, after) => stable(clientMoney(before)) !== stable(clientMoney(after));
const BALANCE_FIELDS = ['openingBalance', 'openingBalanceDate', 'openingBalanceType', 'openingBalanceBusiness', 'creditLimit', 'creditDays'];
// The client as a login without that tick may save it: the balance fields as
// saved before (blank for a new client), so nothing sent in them is written.
export const keepBalances = (before, after) => ({
  ...after,
  ...Object.fromEntries(BALANCE_FIELDS.map((k) => [k, before && before[k] !== undefined ? before[k] : ''])),
});

// Two copies of the business details are the same (the screen's own fields
// and the hidden-company lock left out).
export function sameDetails(a, b) {
  const own = (p) => { const { id: _id, hidden: _hidden, isActive: _active, hideLock: _lock, ...rest } = p || {}; return rest; };
  return !!a && !!b && stable(own(a)) === stable(own(b));
}

// v1.10.90 (#288, review) - the copy of this browser's settings kept with the
// books (/api/local-prefs, utils/prefsMirror.js). Without the Settings tick a
// staff phone may write only how the app looks and lists on that screen; the
// other keys it sends (offline mode, updates, print settings, features, each
// business's copies...) are left out quietly, as the app sends them all once.
const SCREEN_PREFS = /^(freegstbill_(appColour|textSize|compactLists|highContrast|biggerTargets|reduceMotion|showFocus|lastSeenVersion|theme|startedDismissed|supportNudge|welcomeCard|starBanner|happyMoments|weeklyAsk|screenNews|sidebarAutoHide)|gst_(menuClosed|newScreensSeen|dashboardColumns|dashboardBlocks|dashboardFilters|savedFilters|startView|settingsTab|listSort_[^@]*|lastUsedAccountId_[^@]*)|fgsb_(sizeStep|previewCollapsed|invoiceCards|dismissedNotifs))$/;
const WORK_PREFS = /^gst_customUnits$/; // a unit added while billing or on a product
const REPORT_PREFS = /^(gst_filing_status(_[^@]*)?|gst_itr[A-Za-z]*)$/; // "filed" marks, income-tax inputs
export const mayWritePref = (staff, key) => {
  const k = String(key);
  return can(staff, 'settings') || SCREEN_PREFS.test(k)
    || (WORK_PREFS.test(k) && canAny(staff, ['sell', 'editBills', 'stock', 'purchases']))
    || (REPORT_PREFS.test(k) && can(staff, 'reports'));
};

// A staff member's name: plain text, one line, 40 characters.
// eslint-disable-next-line no-control-regex -- stripping control characters is the point
export const cleanStaffName = (name) => String(name || '').replace(/[\x00-\x1f\x7f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);

// v1.10.90 - stock a login without Products and stock or Purchases may move:
// what its own invoices just moved, per product, for `ms` (server.js). A
// product saved with another figure is refused: it could set any stock before.
// ponytail: kept in memory; a restart in between refuses the product save.
export function makeStockAllowance({ ms = 15 * 60 * 1000, now = () => Date.now() } = {}) {
  const byStaff = new Map(); // staff id -> Map(productId -> { left, at })
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const live = (had) => had && now() - had.at < ms;
  return {
    allow(staffId, changes) {
      const mine = byStaff.get(staffId) || new Map();
      for (const [id, change] of Object.entries(changes || {})) {
        if (!Number(change)) continue;
        const had = mine.get(id);
        mine.set(id, { left: r3((live(had) ? had.left : 0) + Number(change)), at: now() });
      }
      byStaff.set(staffId, mine);
    },
    take(staffId, id, change) {
      const had = byStaff.get(staffId)?.get(String(id));
      if (!live(had) || !change) return false;
      const fits = Math.sign(change) === Math.sign(had.left) && Math.abs(change) <= Math.abs(had.left) + 0.0005;
      if (fits) had.left = r3(had.left - change);
      return fits;
    },
  };
}

// v1.10.90 (security review) - the stock an invoice moves, as sent by a login
// that moves stock only by selling: none, what the app works out from its
// lines (stockEffect), what it already moved, or what its delete put back
// (restored from the Trash). Anything else would let it set stock.
// `fns`: stockEffect, appliedStock and stockDelta from utils.js.
export function stockFigureAllowed(bill, before, { stockEffect, appliedStock, stockDelta, mayDelete = false }) {
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const same = (a, b) => !Object.keys(stockDelta(a || {}, b || {})).length;
  const type = bill?.invoiceType || bill?.data?.invoiceType;
  const effect = stockEffect(bill?.data?.items, type, bill?.status);
  const had = before ? appliedStock(before) : {};
  // What its delete puts back is only ever what it had moved (review): the app
  // records it in the save just before the delete; restoring takes exactly it.
  const back = bill?.data?.stockReturnedOnDelete;
  const backOk = back === undefined || (!!before && plain(back) && (same(back, before.data?.stockReturnedOnDelete) || same(back, had)));
  if (!backOk) return false;
  // None sent: a new invoice moves what its lines say; a saved one is checked
  // with the figure the server will work out (security review: an
  // autoGenerated flag or no data at all made that nothing).
  const given = bill?.data?.stockApplied;
  if (given === undefined && !before) return true;
  const sent = given === undefined ? appliedStock(bill) : given;
  if (!plain(sent)) return false;
  // Moving nothing: a new invoice, one that moved nothing, one that moves
  // nothing now (cancelled, a quotation), a challan taken into an invoice, or
  // the save just before its delete (only a login that may delete: security
  // review - else it puts the stock back while the sale stands).
  if (same(sent, {})) {
    return !before || same(had, {}) || same(effect, {}) || (type === 'delivery-challan' && !!bill.convertedTo)
      || (mayDelete && back !== undefined && same(back, had));
  }
  return same(sent, effect) || (!!before && (same(sent, had) || same(sent, before.data?.stockReturnedOnDelete)));
}
