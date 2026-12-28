// File-based storage via local Express API server
// All data persists as JSON files in the ./data/ folder

import { getFinancialYearLabel, parseLocalDate, nextCounterValue, startFor, numberSeriesFor, counterKeyFor, formatDocNumber, seriesNumberOf, INVOICE_TYPES, savedPdfNameFor, stockUpdates, appliedStock, stockDelta, isModuleEnabled, businessKeyOf, findSameBusiness } from './utils';
import { poCounterKey, formatPoNumber } from './utils/purchaseOrders';
import { dnCounterKey, formatDnNumber } from './utils/debitNotes';
import { salesOrderOf, releaseChallansPlan, reabsorbChallansPlan } from './utils/salesOrders';
import { withoutCreditNote } from './utils/creditNoteApply';
import { DEFAULT_LEVEL_NAMES, normaliseLevelNames, priceLevelList } from './utils/priceLevels';

import { logProblem } from './utils/problemLog';
import { setUpdateProgress } from './utils/updateNotice';
import { defaultTermsFor, termsForType, isStockTerms } from './utils/termsDefaults';
import { flushPrefs, readPrefs, writePrefs } from './utils/prefsMirror';
import { BIZ_MARK, copyKey, isBizCopy, liveBusiness } from './utils/bizKeys';
import { pickCompany, planCompanyRestore } from './utils/companyBackup';
import { pdfCopyWhere } from './utils/pdfCopies';
import { currentStaff } from './utils/appLock';
import { mayChange, changeNeeds, NO_ACCESS } from './utils/staffAccess';
import { csrfHeaders, notifyAuthRequired } from './utils/authSession';

const API = '/api';

export const updateProductsFromCsv = (changes, allowStock = false) => apiFetch(`${API}/products/price-update`, { method: 'POST', body: JSON.stringify({ changes, allowStock }) });

// v1.10.83 - failures that are nobody's expected answer go to the Problem
// log: no answer at all (server stopped) and 5xx. 4xx is left alone - a 409
// duplicate number or a 404 is an answer the caller handles. Method, path and
// status only, never the request body (it holds invoices and clients).
// v1.10.90 - a 5xx is also shown on screen (ApiProblemBanner.jsx) with the
// reason and Copy details / Report: a screen that just stayed empty told the
// user nothing (ERR-122).
const logApiProblem = (options, url, status, message) => {
  const entry = logProblem({ kind: 'api', message, api: { method: options.method || 'GET', path: url, status } });
  if (status >= 500 && entry && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('fgsb:api-problem', { detail: entry }));
};

// v1.10.90 (#288) - a staff login's change that its ticks do not allow is not
// sent (on the PC the app keeps staff to their work; on a paired phone the
// server refuses it too, with the same list: utils/staffAccess.js). One event:
// App.jsx says "Your login can't do this" once, whatever screen asked.
export const NO_ACCESS_EVENT = 'fgsb:no-access';
const refuseForLogin = (message = NO_ACCESS) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(NO_ACCESS_EVENT, { detail: message }));
  return Object.assign(new Error(message), { status: 403, body: { error: message, code: 'staff-no-access' }, noAccess: true });
};
const SWITCH_HEADER = 'X-Business-Switch';

async function apiFetch(url, options = {}) {
  const staff = currentStaff();
  if (staff) {
    // Opening another business writes its details back unchanged: let through (the server checks).
    const switching = changeNeeds(options.method, url)?.check === 'profile' && options.headers?.[SWITCH_HEADER];
    if (!switching && !mayChange(staff, options.method, url)) throw refuseForLogin();
  }
  let res;
  try {
    res = await fetch(url, {
      credentials: 'include',
      ...options,
      headers: csrfHeaders(options.method, {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      }),
    });
  } catch (e) {
    logApiProblem(options, url, 0, e?.message || 'Network error');
    if (e && typeof e === 'object') e.problemLogged = true;
    throw e;
  }
  if (!res.ok) {
    // Preserve server-provided error message (used e.g. for 409 duplicate
    // invoice number). Attach status so callers can branch on it.
    let body = null;
    try { body = await res.json(); } catch { /* non-JSON body */ }
    // v1.10.85 - a phone removed on the PC (or whose pairing ran out): back to
    // the pairing page instead of every screen failing.
    if (res.status === 401 && body?.code === 'not-paired' && typeof location !== 'undefined') location.assign('/pair');
    // Web mode: session expired or signed out -> show LoginPage cleanly.
    if (res.status === 401 && body?.code === 'unauthenticated') notifyAuthRequired();
    // v1.10.90 (#288) - the server refused a staff phone's change.
    if (res.status === 403 && body?.code === 'staff-no-access') throw refuseForLogin(body.error);
    const err = new Error(`${body?.error || `API error: ${res.status}`}${body?.detail ? ` (${body.detail})` : ''}`);
    err.status = res.status;
    err.body = body;
    // v1.10.85 - the books are closed for that date: App.jsx says why, once
    // for every screen (each screen's own 'Save failed' would not).
    if (res.status === 423 && body?.code === 'period-locked' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fgsb:period-locked', { detail: body }));
    }
    if (res.status >= 500) {
      logApiProblem(options, url, res.status, err.message);
      err.problemLogged = true;
    }
    throw err;
  }
  // v1.10.86 - a saved bill, product, template or purchase: the bell and the
  // menu's red dots look again (App.jsx waits a moment, so a burst is one look).
  if (options.method && options.method !== 'GET' && DATA_SAVED_PATHS.test(url) && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DATA_SAVED_EVENT));
  }
  return res.json();
}
const DATA_SAVED_PATHS = /\/api\/(bills|products|recurring|purchases|receipts|stock-adjustments|productions|import|trash)\b/;
export const DATA_SAVED_EVENT = 'fgsb:data-saved';

// ---- Close the books + edit history (v1.10.85; checked by the server) ----
export const getPeriodLock = () => apiFetch(`${API}/period-lock`);
export const setPeriodLock = (upTo, pin) => apiFetch(`${API}/period-lock`, { method: 'POST', body: JSON.stringify({ upTo, ...(pin ? { pin } : {}) }) });
export const getEditHistory = (limit = 200) => apiFetch(`${API}/edit-history?limit=${encodeURIComponent(limit)}`);

// ---- Server Notifications & Reminders (web PHP + MySQL backend) ----
export const getServerNotifications = () => apiFetch(`${API}/notifications`);
export const createServerNotification = (payload) => apiFetch(`${API}/notifications`, { method: 'POST', body: JSON.stringify(payload) });
export const markServerNotificationsRead = (payload) => apiFetch(`${API}/notifications/read`, { method: 'POST', body: JSON.stringify(payload) });
export const deleteServerNotification = (id) => apiFetch(`${API}/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- PIN lock (v1.10.77, #84; checked by the server, see AppLock.jsx) ----
export const getLockStatus = () => apiFetch(`${API}/lock`);
// v1.10.86 - "Forgot PIN?": opens the folder where the RESET-PIN file goes (this PC only).
export const openResetFolder = () => apiFetch(`${API}/control-panel/open-reset-folder`, { method: 'POST' });
export const verifyPin = (pin) => apiFetch(`${API}/lock/verify`, { method: 'POST', body: JSON.stringify({ pin }) });
// pin null turns the lock off. currentPin is needed when a PIN is already set.
export const setLockPin = (pin, currentPin) => apiFetch(`${API}/lock/set`, { method: 'POST', body: JSON.stringify({ pin, currentPin }) });
// v1.10.90 (#288) - staff logins (Settings -> Privacy & Security). Each change
// needs the owner's PIN; the list never has the PINs.
export const getStaffLogins = () => apiFetch(`${API}/lock/staff`);
export const saveStaffLogin = (staff, ownerPin) => apiFetch(`${API}/lock/staff`, { method: 'POST', body: JSON.stringify({ staff, ownerPin }) });
export const removeStaffLogin = (id, ownerPin) => apiFetch(`${API}/lock/staff/${encodeURIComponent(id)}/remove`, { method: 'POST', body: JSON.stringify({ ownerPin }) });
// Who made it (v1.10.90, #288): the staff member's name on a new invoice,
// receipt or purchase. The server keeps the first one; nothing for the owner.
const withMadeBy = (record) => {
  const who = currentStaff();
  return who?.name && record && typeof record === 'object' ? { ...record, madeBy: who.name } : record;
};

// ---- Phone / tablet access (v1.10.85; server.js PHONE / TABLET ACCESS) ----
export const getPhoneAccess = () => apiFetch(`${API}/phone-access`);
export const setPhoneAccess = (enabled) => apiFetch(`${API}/phone-access`, { method: 'POST', body: JSON.stringify({ enabled }) });
export const newPairingCode = () => apiFetch(`${API}/phone-access/pairing-code`, { method: 'POST' });
export const removePairedDevice = (id) => apiFetch(`${API}/phone-access/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- Invoice Number Settings ----
const DEFAULT_INV_SETTINGS = {
  format: 'branded',      // 'branded' | 'sequential' | 'random'
  brandPrefix: '',         // e.g. 'ACME' — empty means use type prefix (INV/EST/CN/BOS)
  separator: '/',          // '/' | '-' | '#'
  showFinYear: true,       // include 2026-27 financial year
  startNumber: 1,          // starting counter value
  padDigits: 4,            // zero-pad to this many digits
};

export const getInvoiceNumberSettings = async () => {
  const { value } = await apiFetch(`${API}/meta/invoiceNumberSettings`);
  return { ...DEFAULT_INV_SETTINGS, ...(value || {}) };
};

export const saveInvoiceNumberSettings = async (settings) => {
  await apiFetch(`${API}/meta/invoiceNumberSettings`, {
    method: 'POST',
    body: JSON.stringify({ value: settings }),
  });
};

// v1.10.79 (#95) - businesses with their own numbering: { [businessKey]: settings }.
export const getNumberSeriesMap = async () => {
  const { value } = await apiFetch(`${API}/meta/invoiceNumberSeries`);
  return value && typeof value === 'object' ? value : {};
};
export const saveNumberSeriesMap = (map) => apiFetch(`${API}/meta/invoiceNumberSeries`, {
  method: 'POST', body: JSON.stringify({ value: map || {} }),
});
// A business saved under a new GSTIN or name keeps its own series (#95).
export const renameNumberSeries = (from, to) => apiFetch(`${API}/number-series/rename`, {
  method: 'POST', body: JSON.stringify({ from, to }),
});
// v1.10.90 (#326) - and its clients, products, suppliers and stock adjustments.
export const renameBusinessOwner = (from, to) => apiFetch(`${API}/business-owner/rename`, {
  method: 'POST', body: JSON.stringify({ from, to }),
});
// The settings a business numbers with (own series, else shared); .own tells which.
export const getNumberSeries = async (businessKey) => {
  const [shared, map] = await Promise.all([getInvoiceNumberSettings(), businessKey ? getNumberSeriesMap() : {}]);
  return numberSeriesFor(shared, map, businessKey);
};

// v1.10.83 (#112) - cost centres of every business, one list in meta.json
// (so backups carry it with the other settings): [{ id, name, code, archived, business }].
export const getCostCentres = async () => {
  const { value } = await apiFetch(`${API}/meta/costCentres`);
  return Array.isArray(value) ? value : [];
};
export const saveCostCentres = (list) => apiFetch(`${API}/meta/costCentres`, {
  method: 'POST', body: JSON.stringify({ value: list || [] }),
});

// ---- Stock-alert Settings ----
// Master on/off for the low-stock alert + the threshold below which a product
// counts as "low". v1.10.90 - each business has its own (utils/bizKeys.js); the
// shared copy from before is read until the business saves its own.
const DEFAULT_STOCK_ALERT_SETTINGS = {
  enabled: true,
  threshold: 5,    // products with `stock <= threshold` are flagged
  expiryDays: 90,  // v1.10.88 (#229) - batches expiring within this many days (Batch and expiry on)
};

export const getStockAlertSettings = async () => {
  const biz = liveBusiness();
  const value = (biz && await getMeta(copyKey('stockAlertSettings', biz))) || await getMeta('stockAlertSettings');
  return { ...DEFAULT_STOCK_ALERT_SETTINGS, ...(value || {}) };
};

export const saveStockAlertSettings = async (settings, biz = liveBusiness()) => {
  await setMeta(biz ? copyKey('stockAlertSettings', biz) : 'stockAlertSettings', settings);
};

// v1.10.76 (#80) - add { productId: change } to product stock (see
// stockEffect in utils.js). Returns the products as saved.
export const applyStockChanges = async (changes) => {
  const ids = Object.keys(changes || {}).filter((id) => changes[id]);
  if (!ids.length) return [];
  const products = await getAllProducts();
  const saved = [];
  for (const next of stockUpdates(products, changes)) { // services left out (#121)
    await saveProduct(next);
    saved.push(next);
  }
  return saved;
};

// ---- Invoice Display Options (checkboxes like showGST, showLogo etc.) ----
// v1.10.89 (#279) - each business has its own (utils/bizKeys.js); the shared
// copy from before is read until it does. `biz`: a save sent a moment later
// still goes to the business it was made for.
export const getMeta = async (key) => (await apiFetch(`${API}/meta/${encodeURIComponent(key)}`)).value ?? null;
export const setMeta = (key, value) => apiFetch(`${API}/meta/${encodeURIComponent(key)}`, { method: 'POST', body: JSON.stringify({ value }) });
export const getInvoiceDisplayOptions = async () => {
  const biz = liveBusiness();
  return (biz && await getMeta(copyKey('invoiceDisplayOptions', biz))) || getMeta('invoiceDisplayOptions');
};

export const saveInvoiceDisplayOptions = async (options, biz = liveBusiness()) => {
  await setMeta(biz ? copyKey('invoiceDisplayOptions', biz) : 'invoiceDisplayOptions', options);
};

// v1.10.89 (#279) - the terms template this business's new invoices start with.
export const getDefaultTermsId = async () => {
  const biz = liveBusiness();
  return biz ? getMeta(copyKey('defaultTermsId', biz)) : null;
};
// `biz`: the business of the invoice the terms were picked on. One already begun
// stays its own business's after another is opened (v1.10.89 review).
export const setDefaultTermsId = async (id, biz = liveBusiness()) => {
  if (!biz) return;
  await setMeta(copyKey('defaultTermsId', biz), id);
  const last = await getLastTermsPreset(biz);
  if (last?.used) await setLastTermsPreset({ ...last, used: false }, biz);
};
// v1.10.89 - the business-type preset picked last on a new invoice ({ id, used },
// see startTermsOf). Picking a saved template after it makes `used` false.
export const getLastTermsPreset = async (biz = liveBusiness()) => {
  return biz ? getMeta(copyKey('lastTermsPreset', biz)) : null;
};
export const setLastTermsPreset = async (last, biz = liveBusiness()) => {
  if (biz) await setMeta(copyKey('lastTermsPreset', biz), last);
};

// v1.10.83 - change some invoice defaults (the options a NEW invoice starts
// with): the browser copy and the server copy, which wins on the invoice screen.
// v1.10.87 (review) - true when the server copy (the one New Invoice reads)
// was saved, so "Use these for new invoices" never says Saved when it was not.
export const patchInvoiceDefaults = async (patch) => {
  if (!patch || !Object.keys(patch).length) return true;
  try {
    const local = JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}');
    localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify({ ...local, ...patch }));
  } catch { /* private window: the server copy below still applies */ }
  try {
    const server = (await getInvoiceDisplayOptions()) || {};
    await saveInvoiceDisplayOptions({ ...server, ...patch });
    return true;
  } catch { /* offline: the browser copy above still applies */ }
  return false;
};

// ---- Region preference: 'india' | 'international' | 'both' (default 'both') ----
// Drives which countries appear in pickers and whether GST-only flows show up in the UI.
// Stored in localStorage for instant boot — server copy is async-best-effort.
const REGION_KEY = 'gst_regionMode';
export const getRegionMode = () => {
  try { return localStorage.getItem(REGION_KEY) || 'both'; } catch { return 'both'; }
};
export const setRegionMode = (mode) => {
  if (!['india', 'international', 'both'].includes(mode)) return;
  try { localStorage.setItem(REGION_KEY, mode); } catch { /* ignore */ }
  apiFetch(`${API}/meta/regionMode`, { method: 'POST', body: JSON.stringify({ value: mode }) }).catch(() => {});
};

// ---- Enabled feature modules ----
// Map of moduleId → bool. Missing keys fall back to the module's default.
// Stored locally for instant boot; mirrored to server for backup/import.
const MODULES_KEY = 'gst_enabledModules';
export const getEnabledModules = () => {
  try {
    const raw = localStorage.getItem(MODULES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
};
// v1.10.83 - the sidebar listens for this, so a switch in Settings shows
// at once instead of on the next unrelated re-render.
const MENU_EVENT = 'fgsb-menu-changed';
export const menuChanged = () => { try { window.dispatchEvent(new Event(MENU_EVENT)); } catch { /* no window */ } };
export const onMenuChanged = (fn) => {
  window.addEventListener(MENU_EVENT, fn);
  return () => window.removeEventListener(MENU_EVENT, fn);
};
export const setEnabledModules = (map) => {
  try { localStorage.setItem(MODULES_KEY, JSON.stringify(map || {})); } catch { /* ignore */ }
  apiFetch(`${API}/meta/enabledModules`, { method: 'POST', body: JSON.stringify({ value: map || {} }) }).catch(() => {});
  menuChanged();
};

// v1.10.83 - business type (v1.10.89: one per business, utils/bizKeys.js; null =
// "Not chosen yet", which is what everyone who updates starts with) and the
// sidebar order (list of item ids). Both mirrored to the data folder by
// prefsMirror.
const BUSINESS_TYPE_KEY = 'gst_businessType';
export const getBusinessType = () => {
  try { return localStorage.getItem(BUSINESS_TYPE_KEY) || null; } catch { return null; }
};
export const setBusinessType = (id) => {
  try { localStorage.setItem(BUSINESS_TYPE_KEY, id); } catch { /* ignore */ }
};
const MENU_ORDER_KEY = 'gst_menuOrder';
export const getMenuOrder = () => {
  try {
    const v = JSON.parse(localStorage.getItem(MENU_ORDER_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};
export const setMenuOrder = (order) => {
  try {
    if (order?.length) localStorage.setItem(MENU_ORDER_KEY, JSON.stringify(order));
    else localStorage.removeItem(MENU_ORDER_KEY);
  } catch { /* ignore */ }
  menuChanged();
};
// v1.10.86 - the sidebar groups that are closed (list of group ids, see
// utils/menuGroups.js). Mirrored to the data folder like the order.
const MENU_CLOSED_KEY = 'gst_menuClosed';
export const getMenuClosed = () => {
  try {
    const v = JSON.parse(localStorage.getItem(MENU_CLOSED_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};
export const setMenuClosed = (ids) => {
  try { localStorage.setItem(MENU_CLOSED_KEY, JSON.stringify(ids || [])); } catch { /* ignore */ }
  menuChanged(); // v1.10.86 - the sidebar and "Customise menu" both show it
};
// v1.10.86 - items taken out of the menu in "Customise menu" (list of item
// ids, see utils/menuGroups.js hiddenItems). Mirrored like the order.
const MENU_HIDDEN_KEY = 'gst_menuHidden';
export const getMenuHidden = () => {
  try {
    const v = JSON.parse(localStorage.getItem(MENU_HIDDEN_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};
export const setMenuHidden = (ids) => {
  try {
    if (ids?.length) localStorage.setItem(MENU_HIDDEN_KEY, JSON.stringify(ids));
    else localStorage.removeItem(MENU_HIDDEN_KEY);
  } catch { /* ignore */ }
  menuChanged();
};
// v1.10.86 - the red dots in the menu (Settings -> Appearance); on unless
// switched off. This computer only; the bell is not affected.
const MENU_DOTS_KEY = 'gst_menuDots';
export const getMenuDots = () => { try { return localStorage.getItem(MENU_DOTS_KEY) !== '0'; } catch { return true; } };
export const setMenuDots = (on) => {
  try { localStorage.setItem(MENU_DOTS_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  menuChanged();
};
// v1.10.88 - Settings -> Features -> Reminders: the switches the user changed,
// { kind: true | false }; the rest keep their default (utils/attention.js
// reminderOn). This computer only; mirrored like the red dots switch.
const REMINDERS_KEY = 'gst_reminders';
export const getReminderSwitches = () => {
  try {
    const v = JSON.parse(localStorage.getItem(REMINDERS_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
};
export const setReminderSwitch = (kind, on) => {
  const next = { ...getReminderSwitches(), [kind]: !!on };
  try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  menuChanged(); // the bell's count and the dots follow at once
  return next;
};

// v1.10.85 - the names of the price levels (Settings -> Features -> Price
// levels): three strings, '' = level not used. One per PC like the switches,
// mirrored to the data folder by prefsMirror.
const PRICE_LEVELS_KEY = 'gst_priceLevels';
export const getPriceLevelNames = () => {
  try {
    const v = JSON.parse(localStorage.getItem(PRICE_LEVELS_KEY) || 'null');
    return normaliseLevelNames(Array.isArray(v) ? v : DEFAULT_LEVEL_NAMES);
  } catch { return normaliseLevelNames(DEFAULT_LEVEL_NAMES); }
};
export const setPriceLevelNames = (names) => {
  try { localStorage.setItem(PRICE_LEVELS_KEY, JSON.stringify(normaliseLevelNames(names))); } catch { /* ignore */ }
};
// The levels to offer now: [] while Price levels is switched off.
export const activePriceLevels = () => (isModuleEnabled('priceLevels', getEnabledModules())
  ? priceLevelList(getPriceLevelNames()) : []);

// ---- Invoice counter ----
// Uses the atomic /meta/:key/increment endpoint so two concurrent saves can't both
// read 5 and both write 6 (= duplicate invoice numbers, which is a GST audit failure).
//
// Since v1.6.8: pass { peek: true } to preview the number WITHOUT reserving it.
// Used by InvoiceGenerator to show the next number on form mount — the atomic
// reservation happens only when the user actually saves. Cancelled forms no
// longer burn counter values, so CA-audited businesses keep gapless sequences.
// v1.10.78 (#93) - pass invoiceType: a tax invoice starts at least from
// "Start numbering from"; other types (and receipts, which pass none) from 1.
// v1.10.79 (#95) - pass businessKey: a business with its own numbering counts
// in its own series, with its own prefix (Print Settings' per-type prefixes
// belong to the shared series).
// `invoiceDate` (YYYY-MM-DD) picks the financial year printed in the number;
// without it, today's. A back-dated invoice (31 March, made on 2 April) took
// the new year's label, so its number disagreed with its own date.
// The series a document numbers in: its counter key, start, and how a counter
// value is written out (shared by the two functions below).
const seriesOf = async (prefix, { explicitPrefix = false, invoiceType = null, businessKey = '', invoiceDate = '' }) => {
  const settings = await getNumberSeries(businessKey);
  const typePrefix = settings.own ? (INVOICE_TYPES[invoiceType]?.prefix || prefix) : prefix;
  return {
    key: counterKeyFor(typePrefix, settings, businessKey),
    start: invoiceType ? startFor(invoiceType, settings) : 1,
    format: (next) => formatDocNumber({
      settings, typePrefix, next,
      explicitPrefix: settings.own ? false : explicitPrefix,
      fyLabel: getFinancialYearLabel(invoiceDate ? parseLocalDate(invoiceDate) : new Date()),
    }),
  };
};

// v1.10.84 (#145) - a number typed by hand that fits the series and is higher
// than the counter (the user skipped ahead, or carried on from a paper bill
// book) moves the counter up to it, so the next invoice follows it. A lower
// one (an old paper bill entered late) leaves the series alone.
// Two steps, so the counter moves only once the invoice is really saved:
// typedNumberInSeries looks (n = the typed number's place in the series, or
// null; next = what the series would give now), raiseInvoiceCounter moves it.
export const typedNumberInSeries = async (typed, prefix = 'INV', opts = {}) => {
  const { key, start, format } = await seriesOf(prefix, opts);
  const { value } = await apiFetch(`${API}/meta/${encodeURIComponent(key)}`);
  return { key, n: seriesNumberOf(typed, format), next: nextCounterValue(value, start) };
};
export const raiseInvoiceCounter = (key, n) =>
  apiFetch(`${API}/meta/${encodeURIComponent(key)}/raise`, { method: 'POST', body: JSON.stringify({ value: n }) });

export const getNextInvoiceNumber = async (prefix = 'INV', { peek = false, explicitPrefix = false, invoiceType = null, businessKey = '', invoiceDate = '' } = {}) => {
  const { key, start, format } = await seriesOf(prefix, { explicitPrefix, invoiceType, businessKey, invoiceDate });
  let next;
  if (peek) {
    // Encoded: a key can hold a business name ("M/S Sharma", "Shop #12").
    const { value: current } = await apiFetch(`${API}/meta/${encodeURIComponent(key)}`);
    // Same rule the server uses when the number is reserved.
    next = nextCounterValue(current, start);
  } else {
    const inc = await apiFetch(`${API}/meta/${encodeURIComponent(key)}/increment`, { method: 'POST', body: JSON.stringify({ start }) });
    next = inc.value;
  }

  // v1.10.10 — When `explicitPrefix` is true, the caller (per-type
  // prefix override from Print Settings) wants THEIR prefix used as-is
  // instead of the global brandPrefix from Invoice Number Settings.
  // v1.10.53 — the financial year label is India's April-March FY.
  // v1.10.79 — formatting lives in utils (formatDocNumber), shared with the
  // server's recurring invoices.
  return format(next);
};

// ---- Bills ----
// Pass overwrite: true when the caller knows they're updating an existing
// bill (edit flow, bulk-status change, auto-fire re-process). Default is
// to refuse silent overwrites — server returns 409 with an actionable
// message that the UI can show as "Invoice number already exists".
export const saveBill = async (bill, { overwrite = false } = {}) => {
  const qs = overwrite ? '?overwrite=1' : '';
  return apiFetch(`${API}/bills${qs}`, { method: 'POST', body: JSON.stringify(withMadeBy(bill)) });
};

export const getAllBills = async () => {
  return apiFetch(`${API}/bills`);
};

export const deleteBill = async (id) => {
  return apiFetch(`${API}/bills/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// v1.9.5 — Automatic backups + trash bin
export const getBackupsList = async () => apiFetch(`${API}/backups`);
export const restoreBackup = async (date) => apiFetch(`${API}/backups/${encodeURIComponent(date)}/restore`, { method: 'POST', body: JSON.stringify({}) });
export const triggerBackup = async () => apiFetch(`${API}/backups/now`, { method: 'POST', body: JSON.stringify({}) });
// v1.10.22 — manual delete for a specific backup date.
export const deleteBackup = async (date) => apiFetch(`${API}/backups/${encodeURIComponent(date)}`, { method: 'DELETE' });

// v1.10.80 (#99) - a second copy of each daily backup in a folder you choose
// (e.g. on drive D:). setBackupFolder('') turns it off.
export const getBackupFolder = async () => apiFetch(`${API}/backup-folder`);
export const setBackupFolder = async (folder) => apiFetch(`${API}/backup-folder`, { method: 'POST', body: JSON.stringify({ path: folder }) });
// v1.10.90 - the data folders: temporary folders, Browse, a backup folder per
// company and Settings -> Where your data is (server.js, "the data folders").
export const FOLDERS_CHANGED = 'fgsb:folders-changed';
export const getFolderSafety = async () => apiFetch(`${API}/folder-safety`);
export const getDataFolders = async () => apiFetch(`${API}/control-panel/data-folders`);
export const setCompanyBackupFolder = async (key, folder) => apiFetch(`${API}/control-panel/company-backup-folder`, { method: 'POST', body: JSON.stringify({ key, path: folder }) });
export const openKnownFolder = async (which, key = '') => apiFetch(`${API}/control-panel/open-folder`, { method: 'POST', body: JSON.stringify({ which, key }) });
// Not apiFetch: "no folder window on this computer" (501) is an answer, not a
// problem for the Problem log. -> { path } | { cancelled } | { unavailable, error }
export const pickFolder = async (start = '') => {
  const res = await fetch(`${API}/control-panel/pick-folder`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start }) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 501) return { unavailable: true, error: body.error || 'No folder window is available here.' };
  if (!res.ok) throw Object.assign(new Error(body.error || `API error: ${res.status}`), { code: body.code });
  return body;
};
export const getTrashedBills = async () => apiFetch(`${API}/trash`);
export const restoreTrashedBill = async (id) => apiFetch(`${API}/trash/${encodeURIComponent(id)}/restore`, { method: 'POST', body: JSON.stringify({}) });
export const purgeTrashedBill = async (id) => apiFetch(`${API}/trash/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- Profile ----
// v1.10.90 (#288) - `switching`: opening another business (switchBusiness), which a
// staff login without Settings may do (the details go back unchanged).
const switchHeader = (switching) => (switching ? { [SWITCH_HEADER]: '1' } : {});
export const saveProfile = async (profile, { switching = false } = {}) => {
  // v1.10.89 - an opened hidden business: its key, so its copy is saved too.
  const key = businessKeyOf(profile);
  const hiddenId = key && [...openedHidden].find(([, o]) => businessKeyOf(o.profile) === key)?.[0];
  return apiFetch(`${API}/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hiddenKeyHeader(hiddenId), ...switchHeader(switching) }, body: JSON.stringify(profile) });
};

export const getProfile = async () => {
  return apiFetch(`${API}/profile`);
};

// v1.10.90 (ERR-122) - older pictures too big for an invoice, made smaller by
// the browser (utils/slimPictures.js).
export const getPicturesToSlim = () => apiFetch(`${API}/pictures-to-slim`);
export const saveSlimPicture = (name, dataUrl) => apiFetch(`${API}/pictures/${encodeURIComponent(name)}/slim`, { method: 'POST', body: JSON.stringify({ dataUrl }) });

// ---- Saved Clients ----
export const saveClient = async (client) => {
  const res = await apiFetch(`${API}/clients`, { method: 'POST', body: JSON.stringify(client) });
  if (res.id) client.id = res.id;
  return client;
};

export const getAllClients = async () => {
  return apiFetch(`${API}/clients`);
};

export const deleteClient = async (id) => {
  return apiFetch(`${API}/clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Terms Templates ----
export const getTermsTemplates = async () => {
  return apiFetch(`${API}/templates`);
};

export const saveTermsTemplate = async (template) => {
  const res = await apiFetch(`${API}/templates`, { method: 'POST', body: JSON.stringify(template) });
  if (res.id) template.id = res.id;
  return template;
};

// v1.10.86 - a business type rewords the starting "Standard Terms" to the
// matching ready-made terms, unless the user wrote or changed them.
// v1.10.89 (#279) - with more than one business the starting terms may be
// another one's, so they are left alone: the ready-made terms for this type are
// added (once) and become this business's own.
export const applyTypeTerms = async (typeId) => {
  const templates = await getTermsTemplates();
  const others = (await getAllProfilesWithHidden().catch(() => [])).filter((p) => !p.isActive && businessKeyOf(p) !== liveBusiness());
  if (!others.length) {
    const next = defaultTermsFor(templates, typeId);
    if (next) await saveTermsTemplate(next);
    return;
  }
  const preset = termsForType(typeId);
  const id = await getDefaultTermsId();
  const now = templates.find((t) => t.id === id) || templates[0];
  if (!preset || (now && !isStockTerms(now))) return;
  const tpl = templates.find((t) => t.name === preset.name) || await saveTermsTemplate({ name: preset.name, content: preset.content });
  await setDefaultTermsId(tpl.id);
};

export const deleteTermsTemplate = async (id) => {
  return apiFetch(`${API}/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Products / Inventory ----
export const getAllProducts = async () => {
  return apiFetch(`${API}/products`);
};

export const saveProduct = async (product) => {
  const res = await apiFetch(`${API}/products`, { method: 'POST', body: JSON.stringify(product) });
  if (res.id) product.id = res.id;
  return product;
};

export const deleteProduct = async (id) => {
  return apiFetch(`${API}/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Production (manufacturing, v1.10.83 #115) ----
// Saving or deleting an entry moves its stock on the server in the same step
// (see POST /api/productions), so these do not call applyStockChanges.
export const getAllProductions = () => apiFetch(`${API}/productions`);
export const saveProduction = (entry) => apiFetch(`${API}/productions`, { method: 'POST', body: JSON.stringify(entry) });
export const deleteProduction = (id) => apiFetch(`${API}/productions/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- Expenses ----
export const getAllExpenses = async () => {
  return apiFetch(`${API}/expenses`);
};

export const saveExpense = async (expense) => {
  const res = await apiFetch(`${API}/expenses`, { method: 'POST', body: JSON.stringify(expense) });
  if (res.id) expense.id = res.id;
  return expense;
};

export const deleteExpense = async (id) => {
  return apiFetch(`${API}/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Purchases (Purchase Bills for ITC) ----
export const getAllPurchases = async () => {
  return apiFetch(`${API}/purchases`);
};

export const savePurchase = async (purchase) => {
  // v1.10.85 (#168) - _returned (what debit notes take off, see
  // utils/debitNotes.js withReturns) is worked out when shown, never saved.
  const { _returned, ...stored } = purchase || {};
  const res = await apiFetch(`${API}/purchases`, { method: 'POST', body: JSON.stringify(withMadeBy(stored)) });
  if (res.id) purchase.id = res.id;
  return purchase;
};

export const deletePurchase = async (id) => {
  return apiFetch(`${API}/purchases/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- v1.10.83 (#112) Purchase orders ----
export const getAllPurchaseOrders = async () => apiFetch(`${API}/purchase-orders`);

export const savePurchaseOrder = async (order) => {
  const res = await apiFetch(`${API}/purchase-orders`, { method: 'POST', body: JSON.stringify(order) });
  return res.id ? { ...order, id: res.id } : order;
};

// The next PO number for a business, PO/26-27/0001. peek shows it without
// using it up; otherwise it is reserved on the server's atomic counter.
export const getNextPoNumber = async ({ peek = false, businessKey = '', date = '' } = {}) => {
  const key = encodeURIComponent(poCounterKey(businessKey));
  const next = peek
    ? nextCounterValue((await apiFetch(`${API}/meta/${key}`)).value)
    : (await apiFetch(`${API}/meta/${key}/increment`, { method: 'POST', body: JSON.stringify({}) })).value;
  return formatPoNumber(next, date);
};

// ---- v1.10.85 Stock adjustments (damaged, lost, found, ...) ----
// Saving one moves the product's stock by its quantity; deleting puts it back
// (applyStockChanges, as invoices and debit notes do). Both use the record the
// server keeps (it works out stockApplied), so what is put back is exactly
// what was moved; a delete of one no longer on file fails and moves nothing.
export const getAllStockAdjustments = async () => apiFetch(`${API}/stock-adjustments`);
export const saveStockAdjustment = async (adj) => {
  const res = await apiFetch(`${API}/stock-adjustments`, { method: 'POST', body: JSON.stringify(adj) });
  const saved = res.record || { ...adj, id: res.id };
  await applyStockChanges(saved.stockApplied);
  return saved;
};
export const deleteStockAdjustment = async (adj) => {
  const res = await apiFetch(`${API}/stock-adjustments/${encodeURIComponent(adj.id)}`, { method: 'DELETE' });
  const moved = res?.record?.stockApplied || {};
  await applyStockChanges(Object.fromEntries(Object.entries(moved).map(([id, q]) => [id, -q])));
};

// ---- v1.10.85 (#168) Debit notes (purchase returns) ----
export const getAllDebitNotes = async () => apiFetch(`${API}/debit-notes`);
export const saveDebitNote = async (note) => {
  const res = await apiFetch(`${API}/debit-notes`, { method: 'POST', body: JSON.stringify(note) });
  return res.id ? { ...note, id: res.id } : note;
};
export const deleteDebitNote = async (id) => apiFetch(`${API}/debit-notes/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- v1.10.87 (#194) Saved suppliers (Purchases -> Suppliers) ----
export const getAllSuppliers = async () => apiFetch(`${API}/suppliers`);
export const saveSupplier = async (supplier) => {
  const res = await apiFetch(`${API}/suppliers`, { method: 'POST', body: JSON.stringify(supplier) });
  return res.id ? { ...supplier, id: res.id } : supplier;
};
export const deleteSupplier = async (id) => apiFetch(`${API}/suppliers/${encodeURIComponent(id)}`, { method: 'DELETE' });
// The next debit note number for a business, DN/26-27/0001 (peek: shown, not used up).
export const getNextDnNumber = async ({ peek = false, businessKey = '', date = '' } = {}) => {
  const key = encodeURIComponent(dnCounterKey(businessKey));
  const next = peek
    ? nextCounterValue((await apiFetch(`${API}/meta/${key}`)).value)
    : (await apiFetch(`${API}/meta/${key}/increment`, { method: 'POST', body: JSON.stringify({}) })).value;
  return formatDnNumber(next, date);
};

// ---- Recurring Invoices ----
export const getAllRecurring = async () => {
  return apiFetch(`${API}/recurring`);
};

export const saveRecurring = async (item) => {
  const res = await apiFetch(`${API}/recurring`, { method: 'POST', body: JSON.stringify(item) });
  if (res.id) item.id = res.id;
  return item;
};

// "Generate Now": the server makes the invoice with the same code as the daily
// auto-fire, so both give identical invoices. Resolves to { invoiceNumber }.
export const generateRecurringNow = async (id) => {
  return apiFetch(`${API}/recurring/${encodeURIComponent(id)}/generate`, { method: 'POST', body: JSON.stringify({}) });
};

export const deleteRecurring = async (id) => {
  return apiFetch(`${API}/recurring/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Cash book (v1.10.83) ----
export const getAllCashEntries = () => apiFetch(`${API}/cash-book`);
// Returns the entry as stored (with its id).
export const saveCashEntry = async (entry) => (await apiFetch(`${API}/cash-book`, { method: 'POST', body: JSON.stringify(entry) })).entry;
export const deleteCashEntry = (id) => apiFetch(`${API}/cash-book/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- v1.10.88 (#245) Cash & bank: transfers, owner's money, opening balances ----
export const getAllTransfers = () => apiFetch(`${API}/transfers`);
// Returns the entry as stored (with its id).
export const saveTransfer = async (entry) => (await apiFetch(`${API}/transfers`, { method: 'POST', body: JSON.stringify(entry) })).entry;
export const deleteTransfer = (id) => apiFetch(`${API}/transfers/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- v1.10.90 (#298, #297) Staff & salary, Job work: one file per record ----
// all() lists them, save(rec) returns the record as stored (with its id).
const records = (dir) => ({
  all: () => apiFetch(`${API}/${dir}`),
  save: async (rec) => (await apiFetch(`${API}/${dir}`, { method: 'POST', body: JSON.stringify(rec) })).record,
  remove: (id) => apiFetch(`${API}/${dir}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
});
export const staffStore = records('staff');
export const attendanceStore = records('attendance');
export const jobWorkStore = records('job-work');
export const clientMaterialStore = records('client-material');

// ---- v1.10.85 (#175) Bank matching: imported statements and their matches ----
export const getAllBankStatements = () => apiFetch(`${API}/bank-statements`);
export const saveBankStatement = async (statement) => {
  const res = await apiFetch(`${API}/bank-statements`, { method: 'POST', body: JSON.stringify(statement) });
  return res.id ? { ...statement, id: res.id } : statement;
};
export const deleteBankStatement = (id) => apiFetch(`${API}/bank-statements/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ---- Receipts / Payment Vouchers ----
export const getAllReceipts = async () => {
  return apiFetch(`${API}/receipts`);
};

// v1.10.86 (#202) - reserve the next receipt number of the RCP series, as
// "New receipt" on the Receipts page does: the business's own numbering when
// it has one. `owner` is that business (a profile: gstin, businessName).
export const reserveReceiptNo = (owner) => getNextInvoiceNumber('RCP', { businessKey: businessKeyOf(owner) });

export const saveReceipt = async (receipt) => {
  const res = await apiFetch(`${API}/receipts`, { method: 'POST', body: JSON.stringify(withMadeBy(receipt)) });
  if (res.id) receipt.id = res.id;
  return receipt;
};

// v1.10.79 (#94) - stamp CANCELLED on the invoice's saved PDF, or put the
// original back (Undo). Nothing happens when no PDF was ever saved.
export const markSavedPdfCancelled = (bill, cancelled) => apiFetch(`${API}/saved-pdf/cancel-mark`, {
  method: 'POST', body: JSON.stringify({ ...savedPdfNameFor(bill), ...pdfCopyWhere(bill), cancelled }),
});

// A deleted invoice's PDF in Saved Invoices moves to the app's Trash folder
// with it (the server route existed, but nothing called it).
export const trashSavedPdf = (bill) => apiFetch(`${API}/trash-pdf`, {
  method: 'POST', body: JSON.stringify({ ...savedPdfNameFor(bill), ...pdfCopyWhere(bill) }),
});

// v1.10.84 - an invoice to Trash (kept 30 days; Settings -> Data & Backups ->
// Trash bin restores it). Its stock goes back first, as when an invoice is
// cancelled; the trashed copy records what was put back, so restoring it takes
// exactly that out again. Used by the Invoices list and the Clients page.
// Returns { stockWarning } when the stock could not be put back.
export const trashBill = async (bill) => {
  const returned = bill?.data ? appliedStock(bill) : {};
  const moves = Object.keys(returned).length > 0;
  if (moves) await saveBill({ ...bill, data: { ...bill.data, stockApplied: {}, stockReturnedOnDelete: returned } }, { overwrite: true });
  try { await deleteBill(bill.id); } catch (err) { if (moves) await saveBill(bill, { overwrite: true }).catch(() => {}); throw err; }
  let stockWarning = false;
  if (moves) await applyStockChanges(stockDelta(returned, {})).catch(() => { stockWarning = true; });
  // v1.10.85 - challans this invoice took over from a sales order count again.
  await syncTakenChallans(bill, true).catch(() => { stockWarning = true; });
  // v1.10.90 (#304) - a credit note: it comes off the invoices it was used on.
  let creditWarning = false;
  await releaseCreditNote(bill).catch(() => { creditWarning = true; });
  trashSavedPdf(bill).catch(() => {});
  return { stockWarning, creditWarning };
};

// v1.10.90 (#304) - a credit note deleted or cancelled: what was used of it on
// invoices is taken off them (utils/creditNoteApply.js). Returns how many changed.
export const releaseCreditNote = async (cn) => {
  if ((cn?.invoiceType || '') !== 'credit-note' || !cn.id) return 0;
  const changed = withoutCreditNote(cn.id, await getAllBills());
  for (const b of changed) await saveBill(b, { overwrite: true });
  return changed.length;
};

// v1.10.85 - an invoice made from a sales order that took over the order's
// challans is cancelled or deleted (gone: true): the challans are released and
// count again; it comes back (gone: false): they are taken in again. See
// releaseChallansPlan in utils/salesOrders.js. Returns how many changed.
export const syncTakenChallans = async (invoice, gone) => {
  if (!salesOrderOf(invoice) || (!gone && (invoice.status || '') === 'cancelled')) return 0;
  const bills = await getAllBills();
  const { patches, changes } = gone ? releaseChallansPlan(invoice, bills) : reabsorbChallansPlan(invoice, bills);
  for (const p of patches) await saveBill(p, { overwrite: true });
  await applyStockChanges(changes);
  return patches.length;
};

// v1.10.84 - an invoice back from the Trash (the Trash tab on the Invoices
// screen, and Settings -> Data & Backups -> Trash bin). Back in the books, so
// the stock its delete put back is taken out again - only what that delete
// recorded (stockReturnedOnDelete): invoices deleted before it was recorded
// never had their stock put back. `bill` is the Trash list's entry.
export const restoreBillFromTrash = async (bill) => {
  await restoreTrashedBill(bill.id);
  const { _trashedAt: _when, ...kept } = bill;
  const back = kept.data?.stockReturnedOnDelete;
  if (back && Object.keys(back).length) {
    const { stockReturnedOnDelete: _gone, ...data } = kept.data;
    await saveBill({ ...kept, data: { ...data, stockApplied: back } }, { overwrite: true });
    await applyStockChanges(stockDelta({}, back)).catch(() => {});
  }
  await syncTakenChallans(kept, false).catch(() => {});
};

export const deleteReceipt = async (id) => {
  return apiFetch(`${API}/receipts/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

// ---- Business Profiles (multi-business) ----
// v1.10.85 (#125) - without the companies hidden behind a PIN (unless opened
// in this window); the company switcher needs them all (WithHidden).
export const getAllProfilesWithHidden = () => apiFetch(`${API}/profiles`);
export const getAllProfiles = async () => visibleProfiles(await getAllProfilesWithHidden());

export const saveBusinessProfile = async (profile, { switching = false } = {}) => {
  const res = await apiFetch(`${API}/profiles`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hiddenKeyHeader(profile.id), ...switchHeader(switching) }, body: JSON.stringify(profile) });
  if (res.id) profile.id = res.id;
  if (openedHidden.has(profile.id)) openedHidden.set(profile.id, { ...openedHidden.get(profile.id), profile: { ...profile, hidden: true } });
  return profile;
};

// v1.10.89 (#151) - open another business: the one open now is kept in Your
// businesses first (it was lost when it had never been saved there), then the
// other is read fresh, never from a list loaded earlier. `current` is the
// Settings form (with its copy's id); else what is saved. Returns its details.
export const switchBusiness = async (bp, current = null) => {
  const [now, list] = [current || await getProfile(), await getAllProfilesWithHidden()];
  const open = visibleProfiles(list);
  const closedHidden = list.some((p) => p.hidden && p.isActive && !openedHidden.has(p.id));
  let next = open.find((p) => p.id === bp.id) || bp;
  if (now?.businessName?.trim() && !closedHidden) {
    const kept = findSameBusiness(open, now);
    const saved = await saveBusinessProfile({ ...now, id: current?.id || kept?.id }, { switching: !current });
    if (saved.id === bp.id) next = saved; // already open: its latest details, not the older copy
  }
  const { id: _id, hidden: _hidden, isActive: _active, ...loaded } = next;
  await saveProfile(loaded, { switching: true });
  hideCompaniesAgain(bp.id);
  window.dispatchEvent(new Event('fgsb:profiles-changed'));
  return loaded;
};

// v1.10.85 (#125) - companies hidden behind their own PIN. The list from the
// server marks them `hidden`; they are left out of every company list until
// their PIN is typed in this window, and hidden again on a switch to another
// company or a restart (opened ids live only in memory).
// Opened in this window: id -> { profile, key }. The server lists a hidden
// company as a bare entry; opening it with its PIN gives its details and a
// key that saving or deleting it needs (X-Hidden-Key).
const openedHidden = new Map();
export const visibleProfiles = (list) => (list || [])
  .map((p) => (p.hidden && openedHidden.has(p.id) ? { ...openedHidden.get(p.id).profile, isActive: p.isActive } : p))
  .filter((p) => !p.hidden || openedHidden.has(p.id));
export const hasHiddenProfiles = (list) => (list || []).some((p) => p.hidden && !openedHidden.has(p.id));
export const isOpenedHidden = (id) => openedHidden.has(id);
export const openHiddenCompanies = async (pin) => {
  const res = await apiFetch(`${API}/profiles/unlock`, { method: 'POST', body: JSON.stringify({ pin }) });
  (res.profiles || []).forEach(({ key, ...profile }) => openedHidden.set(profile.id, { profile, key }));
  return res.ids || [];
};
export const keepOpened = (profile, key) => { if (profile?.id && key) openedHidden.set(profile.id, { profile, key }); };
export const hideCompaniesAgain = (keepId) => {
  for (const id of [...openedHidden.keys()]) if (id !== keepId) openedHidden.delete(id);
};
const hiddenKeyHeader = (id) => (openedHidden.has(id) ? { 'X-Hidden-Key': openedHidden.get(id).key } : {});
export const setCompanyHidePin = (id, pin, currentPin) => apiFetch(`${API}/profiles/${encodeURIComponent(id)}/hide-pin`,
  { method: 'POST', body: JSON.stringify({ pin, currentPin }) });

export const deleteBusinessProfile = async (id) => {
  return apiFetch(`${API}/profiles/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', ...hiddenKeyHeader(id) } });
};

// ---- Export / Import ----
// localStorage keys that are part of the "user's data" and should ride along in any
// backup. Each key is documented with what it stores and whether losing it matters.
// Exact keys we back up + restore. Wildcard patterns handled separately
// below because localStorage doesn't have a native "keys matching pattern"
// API — we iterate localStorage and match.
const EXPORTABLE_LOCALSTORAGE_KEYS = [
  'gst_customUnits',                 // user-defined units for line items
  'gst_regionMode',                  // 'india' | 'international' | 'both'
  'gst_enabledModules',              // map of disabled feature toggles
  'gst_businessType',                // v1.10.83 — business type picked in Settings / first run
  BIZ_MARK,                          // v1.10.89 — whose business type, features and print style these are
  'gst_offlineMode',                 // v1.10.83 — Offline mode: no automatic internet use
  'gst_menuOrder',                   // v1.10.83 — sidebar order (v1.10.86: with groups)
  'gst_menuClosed',                  // v1.10.86 — sidebar groups that are closed
  'gst_menuHidden',                  // v1.10.86 — items taken out of the menu (Customise menu)
  'gst_filing_status',               // GSTR-1/3B "Filed" pill states per period key
  'gst_printSettings',               // v1.8.4 — thermal printer defaults (font, weight, all-caps, etc.)
  'gst_itrCalcInputs',               // v1.7.0 — regime calculator inputs
  'gst_itrPresumptive',              // v1.8.0 — presumptive taxation state
  'gst_itrAdvanceTax',               // v1.8.0 — advance tax state
  'gst_stockAlertSettings',          // v1.6.3 — low-stock threshold + on/off
  'freegstbill_invoiceOptions',      // per-invoice display preference defaults
  'freegstbill_theme',               // light/dark (was written as 'theme' in the old whitelist — typo)
  'freegstbill_onboarded',           // skip welcome wizard on next launch
  'freegstbill_dismissedUpdate',     // version the user dismissed the update banner for
  'freegstbill_pwa_dismissed_at',    // 14-day PWA-install-banner cooldown timestamp
];

// Keys matched by prefix. Currently used for per-profile last-used payment
// account (gst_lastUsedAccountId_<profileId>) so multi-account preferences
// survive backup/restore.
const EXPORTABLE_LOCALSTORAGE_PREFIXES = [
  'gst_lastUsedAccountId_',
];

const collectLocalStorage = () => {
  const out = {};
  EXPORTABLE_LOCALSTORAGE_KEYS.forEach(k => {
    try { const v = localStorage.getItem(k); if (v !== null) out[k] = v; } catch { /* sandboxed */ }
  });
  // Prefix-matched keys — iterate all localStorage keys and include any hit.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (EXPORTABLE_LOCALSTORAGE_PREFIXES.some(p => k.startsWith(p))) {
        out[k] = localStorage.getItem(k);
      }
    }
  } catch { /* sandboxed */ }
  return out;
};

const isRestorable = (k) => EXPORTABLE_LOCALSTORAGE_KEYS.includes(k)
  || EXPORTABLE_LOCALSTORAGE_PREFIXES.some(p => k.startsWith(p));

const restoreLocalStorage = (map) => {
  if (!map || typeof map !== 'object') return;
  // v1.10.89 (#279) - whose settings they are first, so they are kept as that business's.
  const entries = Object.entries(map).sort(([a], [b]) => (b === BIZ_MARK) - (a === BIZ_MARK));
  entries.forEach(([k, v]) => {
    if (!isRestorable(k)) return; // ignore foreign keys — never let a backup smuggle unrelated writes in
    try { localStorage.setItem(k, v); } catch { /* ignore */ }
  });
};

// Cached app version — pulled from server once per session via /api/version so the
// frontend doesn't have to ship its own copy of package.json. Falls back to 'unknown'
// only if the server is unreachable, which only happens during the brief startup
// window before the user opens the app.
let cachedAppVersion = null;
const getAppVersion = async () => {
  if (cachedAppVersion) return cachedAppVersion;
  try {
    const { current } = await apiFetch(`${API}/version`);
    if (current) { cachedAppVersion = current; return current; }
  } catch { /* server down — best effort */ }
  return 'unknown';
};

// Full export. Returns the JSON-serialised bundle (server data + localStorage).
// Pass `selection` to limit what's included — undefined ⇒ everything.
//
// `selection` shape: { profile, profiles, bills, clients, products, expenses,
//   purchases, recurring, receipts, termsTemplates, meta, localStorage } — each bool.
// v1.10.69 - starting an update. The "Update Now" buttons used to be links to
// freegstbill-update://run, a URL protocol that the OLD Install FreeGSTBill.bat
// registered in the registry. The HTA launcher replaced that installer in
// v1.10.44 and registers no protocol, so on every install made since then the
// button did nothing at all - no error, no window, nothing. The Control Panel
// already ran the update properly through the server; these now do the same.
// v1.10.86 - a progress window shows each step (updateNotice.js
// setUpdateProgress -> components/UpdateOverlay.jsx). While the server works,
// its step is asked for every second (/api/control-panel/update-progress).
// A ZIP copy restarts by itself afterwards, so the page reloads on the new
// version. A copy that cannot update itself (hint: .deb, AppImage, Docker,
// Mac app) shows no window: the caller keeps its own message.
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const versionNow = () => fetch('/api/version', { cache: 'no-store' }).then((r) => r.json());

const startOnlineUpdate = () => fetch('/api/control-panel/launch-script', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'update' }),
});

export const runUpdateNow = async (start = startOnlineUpdate) => {
  setUpdateProgress({ step: 'Starting the update...', pct: 3 });
  const result = await updateSteps(start);
  if (result.hint) setUpdateProgress(null);
  else if (!result.ok) setUpdateProgress({ error: result.error });
  return result;
};

// v1.10.90 (#292) - Update from a file: the Setup or ZIP the user picked goes
// to the server, which checks it again and installs it the online update's
// way; from there the same steps (progress, restart, reload).
// The name is only shown in the server's Yes window on the PC.
export const runUpdateFromFile = (file) => runUpdateNow(() => fetch('/api/control-panel/update-from-file', {
  method: 'POST',
  headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || '') },
  body: file,
}));

const updateSteps = async (start) => {
  let polling = true;
  const poll = async () => {
    while (polling) {
      await pause(1000);
      try {
        const p = await (await fetch('/api/control-panel/update-progress', { cache: 'no-store' })).json();
        if (polling && p.step) setUpdateProgress({ step: p.step, pct: p.pct });
      } catch { /* the next try */ }
    }
  };
  try {
    poll();
    const first = await versionNow().catch(() => ({}));
    const res = await start();
    const data = await res.json();
    polling = false;
    if (!data.ok) return { ok: false, hint: !!data.hint, downloadUrl: data.downloadUrl, stdout: data.stdout, stderr: data.stderr, error: data.error || data.stderr || 'The update script did not finish.' };
    // v1.10.84 - a copy installed by the Windows Setup: the new Setup is now
    // running. It stops this server, installs and starts the new version;
    // reload when the new version answers, so nobody has to.
    if (data.installer) {
      setUpdateProgress({ step: 'Installing the new version. The app closes and opens again by itself in about a minute.', pct: null });
      // If the Setup fails it starts the old version again: the server goes
      // away and comes back with the same version (a new process).
      let wentAway = false;
      for (let i = 0; i < 120; i++) {
        await pause(3000);
        try {
          const v = await versionNow();
          if (v.current && v.current !== data.version) { window.location.reload(); return { ok: true }; }
          if (v.pid && first.pid && v.pid !== first.pid) wentAway = true;
          if (wentAway && i > 10) {
            return { ok: false, error: `The update did not install; you still have version ${v.current} and your books are as they were. What happened is written in ${data.log}.` };
          }
        } catch { wentAway = true; /* stopped for the update: still installing */ }
      }
      return { ok: false, error: `The new version did not start within 6 minutes. Open Free GST Billing again from its icon. What happened is written in ${data.log}.` };
    }
    // v1.10.86 - a ZIP copy: the new files are in, but this server is still
    // the old program. Restart it (Control Panel's Restart) and reload once a
    // new process answers.
    setUpdateProgress({ step: 'Starting the new version...', pct: 97 });
    const restarted = await fetch('/api/control-panel/restart', { method: 'POST' }).then((r) => r.json()).catch(() => ({}));
    if (restarted.ok) {
      for (let i = 0; i < 40; i++) {
        await pause(750);
        try {
          const v = await versionNow();
          if (v.pid && v.pid !== first.pid) { window.location.reload(); return { ok: true }; }
        } catch { /* still starting */ }
      }
    }
    return { ok: false, error: 'The new version is in place, but the app could not restart by itself. Close Free GST Billing and open it again from its icon.' };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally {
    polling = false;
  }
};

export const exportAllData = async (selection) => {
  const [all, version] = await Promise.all([apiFetch(`${API}/export`), getAppVersion()]);
  const sel = selection || { profile: true, profiles: true, bills: true, clients: true, products: true, expenses: true, purchases: true, recurring: true, receipts: true, termsTemplates: true, meta: true, localStorage: true };

  const data = { exportedAt: new Date().toISOString(), version, __freegstbill_backup: true };
  if (sel.profile)        data.profile = all.profile;
  if (sel.profiles)       data.profiles = all.profiles;
  // v1.10.90 (ERR-122) - saved records hold only a picture's address; the pictures travel with them.
  if (all.pictures && Object.keys(all.pictures).length) data.pictures = all.pictures;
  if (sel.bills)          data.bills = all.bills;
  if (sel.clients)        data.clients = all.clients;
  if (sel.termsTemplates) data.termsTemplates = all.termsTemplates;
  if (sel.products)       data.products = all.products;
  // v1.10.83 (#115) - production entries travel with products: stock is the result of both.
  if (sel.products && all.productions) data.productions = all.productions;
  if (sel.products && all.stockAdjustments) data.stockAdjustments = all.stockAdjustments; // v1.10.85 - so do stock adjustments
  if (sel.expenses)       data.expenses = all.expenses;
  if (sel.expenses)       data.cashBook = all.cashBook; // v1.10.83 - the cash book travels with expenses
  if (sel.expenses)       data.bankStatements = all.bankStatements; // v1.10.85 (#175) - so do bank statements
  if (sel.expenses)       data.transfers = all.transfers; // v1.10.88 (#245) - and Cash & bank transfers
  if (sel.expenses)       Object.assign(data, { staff: all.staff, attendance: all.attendance }); // v1.10.90 (#298) - salaries are expenses
  if (sel.recurring)      data.recurring = all.recurring;
  if (sel.receipts)       data.receipts = all.receipts;
  if (sel.purchases)      data.purchases = all.purchases;
  if (sel.purchases)      data.purchaseOrders = all.purchaseOrders; // v1.10.83 (#112) - travel with purchase bills
  if (sel.purchases)      data.debitNotes = all.debitNotes; // v1.10.85 (#168) - so do purchase returns
  if (sel.purchases)      data.suppliers = all.suppliers; // v1.10.87 (#194) - and saved suppliers
  if (sel.purchases)      Object.assign(data, { jobWork: all.jobWork, clientMaterial: all.clientMaterial }); // v1.10.90 (#297)
  if (sel.meta)           data.meta = all.meta; // includes regionMode, enabledModules, etc. on server
  if (sel.localStorage) {
    // v1.10.89 (#279) - with each business's own settings, kept in the data folder.
    await flushPrefs();
    const copies = Object.entries(await readPrefs().catch(() => ({}))).filter(([k]) => isBizCopy(k));
    data.localStorage = { ...collectLocalStorage(), ...Object.fromEntries(copies) };
  }

  return JSON.stringify(data, null, 2);
};

// Inspect a backup file without committing — returns counts so the UI can show
// what's in it before the user picks what to restore.
export const inspectBackup = (jsonString) => {
  let data;
  try { data = JSON.parse(jsonString); }
  catch { throw new Error('Not a valid JSON file'); }
  return {
    valid: !!data && (data.__freegstbill_backup || data.bills || data.profile),
    exportedAt: data.exportedAt || null,
    version: data.version || null,
    counts: {
      profile: data.profile && Object.keys(data.profile).length > 0 ? 1 : 0,
      profiles: Array.isArray(data.profiles) ? data.profiles.length : 0,
      bills: Array.isArray(data.bills) ? data.bills.length : 0,
      clients: Array.isArray(data.clients) ? data.clients.length : 0,
      termsTemplates: Array.isArray(data.termsTemplates) ? data.termsTemplates.length : 0,
      products: Array.isArray(data.products) ? data.products.length : 0,
      expenses: Array.isArray(data.expenses) ? data.expenses.length : 0,
      purchases: Array.isArray(data.purchases) ? data.purchases.length : 0,
      recurring: Array.isArray(data.recurring) ? data.recurring.length : 0,
      receipts: Array.isArray(data.receipts) ? data.receipts.length : 0,
      meta: data.meta ? Object.keys(data.meta).length : 0,
      localStorage: data.localStorage ? Object.keys(data.localStorage).length : 0,
    },
    raw: data,
  };
};

// Selective import. `selection` is the same shape as for exportAllData.
export const importData = async (jsonString, selection) => {
  const inspected = typeof jsonString === 'string' ? inspectBackup(jsonString) : { raw: jsonString };
  const data = inspected.raw;
  const sel = selection || { profile: true, profiles: true, bills: true, clients: true, products: true, expenses: true, purchases: true, recurring: true, receipts: true, termsTemplates: true, meta: true, localStorage: true };

  // Build a filtered payload — never touch collections the user didn't tick.
  const payload = {};
  if (sel.profile && data.profile)               payload.profile = data.profile;
  if (sel.profiles && data.profiles)             payload.profiles = data.profiles;
  if (sel.bills && data.bills)                   payload.bills = data.bills;
  if (sel.clients && data.clients)               payload.clients = data.clients;
  if (sel.termsTemplates && data.termsTemplates) payload.termsTemplates = data.termsTemplates;
  if (sel.products && data.products)             payload.products = data.products;
  if (sel.products && data.productions)          payload.productions = data.productions;
  if (sel.products && data.stockAdjustments)     payload.stockAdjustments = data.stockAdjustments;
  if (sel.expenses && data.expenses)             payload.expenses = data.expenses;
  if (sel.expenses && data.cashBook)             payload.cashBook = data.cashBook;
  if (sel.expenses && data.bankStatements)       payload.bankStatements = data.bankStatements;
  if (sel.expenses && data.transfers)            payload.transfers = data.transfers;
  if (sel.expenses && data.staff)                payload.staff = data.staff; // v1.10.90 (#298)
  if (sel.expenses && data.attendance)           payload.attendance = data.attendance;
  if (sel.recurring && data.recurring)           payload.recurring = data.recurring;
  if (sel.receipts && data.receipts)             payload.receipts = data.receipts;
  if (sel.purchases && data.purchases)           payload.purchases = data.purchases;
  if (sel.purchases && data.purchaseOrders)      payload.purchaseOrders = data.purchaseOrders;
  if (sel.purchases && data.debitNotes)          payload.debitNotes = data.debitNotes;
  if (sel.purchases && data.suppliers)           payload.suppliers = data.suppliers;
  if (sel.purchases && data.jobWork)             payload.jobWork = data.jobWork; // v1.10.90 (#297)
  if (sel.purchases && data.clientMaterial)      payload.clientMaterial = data.clientMaterial;
  if (sel.meta && data.meta)                     payload.meta = data.meta;
  if (data.pictures)                             payload.pictures = data.pictures; // v1.10.90 (ERR-122)

  const result = await apiFetch(`${API}/import`, { method: 'POST', body: JSON.stringify(payload) });

  if (sel.localStorage && data.localStorage) {
    const copies = Object.entries(data.localStorage).filter(([k, v]) => isBizCopy(k) && typeof v === 'string');
    if (copies.length) await writePrefs(Object.fromEntries(copies)).catch(() => {});
    restoreLocalStorage(data.localStorage);
  }

  return result;
};

// v1.10.90 (#294) - a backup of one company, and its restore into that company
// alone. What goes in the file and what a restore may change: companyBackup.js.
export const exportCompanyData = async (company) => {
  await flushPrefs();
  const [all, version, prefs] = await Promise.all([apiFetch(`${API}/export`), getAppVersion(), readPrefs().catch(() => ({}))]);
  return JSON.stringify(pickCompany(all, company, prefs, { exportedAt: new Date().toISOString(), version }), null, 2);
};

// file: the parsed backup (readCompanyBackup). Two imports: the company's own
// records with the overwrite choice, then the shared lists and settings
// without it, so they only ever add what is missing.
export const importCompanyData = async (file, overwrite) => {
  const plan = planCompanyRestore(file, await apiFetch(`${API}/export`), overwrite);
  const post = (q, body) => apiFetch(`${API}/import${q}`, { method: 'POST', body: JSON.stringify(body) });
  const own = await post(overwrite ? '?overwrite=1' : '', plan.own);
  const shared = await post('', plan.shared);
  // The company's own settings copies, only those missing here, and not while
  // it is the business on screen (the browser holds its live settings then).
  if (Object.keys(plan.settings).length && liveBusiness() !== plan.key) {
    const here = await readPrefs().catch(() => null);
    const add = here ? Object.fromEntries(Object.entries(plan.settings).filter(([k]) => here[k] == null)) : {};
    if (Object.keys(add).length) await writePrefs(add).catch(() => {});
  }
  return { own, shared, dropped: plan.dropped, company: plan.company };
};
