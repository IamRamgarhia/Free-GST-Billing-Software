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
  [/^\/api\/(lock\/verify|client-errors|local-prefs|profiles\/unlock|pair|pair\/info|pictures\/[^/]+\/slim)$/, null],
  // Each business's own copy of the invoice defaults, written when a business opens.
  [/^\/api\/meta\/(invoicedisplayoptions|defaulttermsid|lasttermspreset)(@@.*)?$/, null],
  [/^\/api\/control-panel\/(copy-pdf|open-reset-folder)$/, null],
  [/^\/api\/(lock|phone-access)(\/|$)/, []],
  [/^\/api\/period-lock$/, []],
  [/^\/api\/profiles\/[^/]+\/hide-pin$/, []],
  // Invoice, receipt, PO and debit note numbers.
  [/^\/api\/meta\/[^/]+\/(increment|raise)$/, WORK],
  [/^\/api\/meta\//, ['settings']],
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
  [/^\/api\/(profile|profiles|number-series)(\/|$)/, ['settings']],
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
  const del = m === 'DELETE' || p.startsWith('/api/trash/');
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

// A saved invoice changed in what it says (number, date, client, lines,
// amount), or was cancelled or brought back. Payments, status, print count,
// stock records and the like are not: Make invoices and receipts change those.
export function billEdited(before, after) {
  if (!before) return false;
  const cancelled = (b) => String(b?.status || '') === 'cancelled';
  if (cancelled(before) !== cancelled(after)) return true;
  const said = (b) => stable([b?.invoiceNumber, b?.invoiceDate, b?.invoiceType, b?.clientName, b?.totalAmount, b?.data?.items, b?.data?.client, b?.data?.totals?.total]);
  return said(before) !== said(after);
}

// A new product, or one changed in more than its stock (selling and returns
// move stock only). Products and stock, or Purchases, may change the rest.
export function productEdited(before, after) {
  if (!before) return true;
  const rest = (p) => { const { stock: _stock, ...others } = p || {}; return others; };
  return stable(rest(before)) !== stable(rest(after));
}

// Two copies of the business details are the same (the screen's own fields
// and the hidden-company lock left out).
export function sameDetails(a, b) {
  const own = (p) => { const { id: _id, hidden: _hidden, isActive: _active, hideLock: _lock, ...rest } = p || {}; return rest; };
  return !!a && !!b && stable(own(a)) === stable(own(b));
}

// A staff member's name: plain text, one line, 40 characters.
// eslint-disable-next-line no-control-regex -- stripping control characters is the point
export const cleanStaffName = (name) => String(name || '').replace(/[\x00-\x1f\x7f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
