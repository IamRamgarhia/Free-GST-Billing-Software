// v1.10.90 (#294) - a backup file of one company (business profile), and the
// plan for restoring it into that company alone. Pure: store.js fetches and
// saves, components/CompanyBackup.jsx shows it. Tested in
// scripts/company-backup-test.mjs.
//
// Which data is whose (the rule):
//   Per company - every record that names its seller: invoices by
//     data.profile, everything else by ownerGstin / ownerName (stamped since
//     v1.10.65): invoices, receipts, expenses, purchase bills, purchase orders,
//     purchase returns, suppliers, recurring invoices, production entries,
//     cash book, bank statements, transfers, and (v1.10.90, every business
//     fully separate) clients, products (with their stock) and stock
//     adjustments. In the file only when they belong to the company for sure.
//     Old records that name no seller show under every company, so they are
//     no one company's: they stay in the full backup (and Assign to a
//     business) only. Except old clients, products and stock adjustments
//     with no owner yet (before each business got its own copy): the file
//     carries the ones the company's records use, and a restore stamps the
//     company on them (ownerGstin / ownerName).
//   The company itself - its own entry in data/profiles (never its hide PIN).
//     A restore adds it when it is missing here (a company deleted since) and
//     otherwise leaves the business details as they are. Terms templates are
//     left to the full backup.
//   Settings - from meta.json only what is the company's own: its number
//     series, its counters (counter_X@<business>) and its own invoice settings
//     (<setting>@@<business>), plus the shared cost-centre list; merged the way
//     a normal import merges (existing series kept, the higher counter wins,
//     missing ones added). v1.10.90 - and Your fields (customFieldDefs), the
//     missing ones added. From the settings copies (#279) only the company's
//     own, added when missing. Never profile.json (the business on screen),
//     the PIN or the rest of meta.json.
//   Pictures - those the carried records point at (they are checked by name
//     on the server, so a picture can only be added, never changed).
import { belongsToProfile, isUnassignedToBusiness, businessKeyOf, clientKey } from '../utils.js';
import { isBizCopy } from './bizKeys.js';

export const COMPANY_MARK = '__freegstbill_company_backup';
// v1.10.90 - the lists that were shared by every company until each got its own.
const ONCE_SHARED = ['clients', 'products', 'stockAdjustments'];
export const OWN_LISTS = ['bills', 'receipts', 'expenses', 'purchases', 'purchaseOrders', 'debitNotes', 'suppliers', 'recurring', 'productions', 'cashBook', 'bankStatements', 'transfers', ...ONCE_SHARED];
const PICTURE_URL = '/api/pictures/'; // as utils/pictureStore.js (server only)

export const ownedBy = (record, company) => !!record && !isUnassignedToBusiness(record) && belongsToProfile(record, company);
const sameCompany = (p, key) => !!p && businessKeyOf(p) === key;
const noLock = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => !['hideLock', 'hidden', 'isActive'].includes(k)));

// The client names and product ids any of these records use (kits: their parts too).
function usedBy(records) {
  const names = new Set();
  const ids = new Set();
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'clientName' && typeof x === 'string') names.add(clientKey(x));
      else if (k === 'productId' && x) ids.add(String(x));
      else walk(x);
    }
  };
  walk(records);
  return { names, ids };
}

function ownMeta(meta, key) {
  const out = {};
  const series = meta?.invoiceNumberSeries?.[key];
  if (series) out.invoiceNumberSeries = { [key]: series };
  // Its own cost centres (and any filed under no business), not every company's.
  const centres = (Array.isArray(meta?.costCentres) ? meta.costCentres : []).filter((c) => !c?.business || c.business === key);
  if (centres.length) out.costCentres = centres;
  // v1.10.90 - Your fields: one list for all companies (a field can be limited to some).
  if (Array.isArray(meta?.customFieldDefs) && meta.customFieldDefs.length) out.customFieldDefs = meta.customFieldDefs;
  for (const [k, v] of Object.entries(meta || {})) {
    if ((k.startsWith('counter_') && k.endsWith(`@${key}`)) || k.endsWith(`@@${key}`)) out[k] = v;
  }
  return out;
}

const picturesIn = (pictures, text) => Object.fromEntries(
  Object.entries(pictures || {}).filter(([name]) => text.includes(PICTURE_URL + name)));

// all: what GET /api/export answers. company: the business profile.
// prefs: the settings copies (local-prefs.json). -> the backup file's object.
export function pickCompany(all, company, prefs = {}, stamp = {}) {
  const key = businessKeyOf(company);
  if (!key) throw new Error('This company has no name or GSTIN yet.');
  const own = Object.fromEntries(OWN_LISTS.map((k) => [k, (all?.[k] || []).filter((r) => ownedBy(r, company))]));
  const profile = (all?.profiles || []).find((p) => p?.id && p.id === company.id) || company;
  // Old clients / products / stock adjustments with no owner yet: the ones this
  // company's records use (kits: their parts too).
  const loose = (k) => (all?.[k] || []).filter((r) => r && isUnassignedToBusiness(r));
  const used = usedBy(own);
  const usedId = (p) => used.ids.has(String(p?.id));
  const parts = usedBy(loose('products').filter(usedId)).ids;
  const products = [...own.products, ...loose('products').filter((p) => usedId(p) || parts.has(String(p?.id)))];
  const carried = new Set(products.map((p) => String(p?.id)));
  const body = {
    profiles: [noLock(profile)],
    ...own,
    clients: [...own.clients, ...loose('clients').filter((c) => used.names.has(clientKey(c?.name)))],
    products,
    stockAdjustments: [...own.stockAdjustments, ...loose('stockAdjustments').filter((a) => carried.has(String(a?.productId)))],
  };
  return {
    [COMPANY_MARK]: { gstin: company.gstin || '', name: company.businessName || '', key },
    exportedAt: stamp.exportedAt || '',
    version: stamp.version || '',
    ...body,
    meta: ownMeta(all?.meta, key),
    settings: Object.fromEntries(Object.entries(prefs || {}).filter(([k, v]) => isBizCopy(k) && k.endsWith(`@@${key}`) && typeof v === 'string')),
    pictures: picturesIn(all?.pictures, JSON.stringify(body)),
  };
}

// "DiceCodes" - characters Windows refuses in a name are dropped. v1.10.90 -
// also the company's folder inside its backup folder (server.js), so no dots
// at the end (Windows drops them) and never "." or "..".
export const companySafeName = (name) => {
  const clean = String(name || '').replace(/[<>:"/\\|?*]/g, ' ').split('').filter((ch) => ch.charCodeAt(0) >= 32).join('');
  return clean.replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Company';
};
// "DiceCodes backup 2026-12-26.json"
export const companyFileName = (name, date) => `${companySafeName(name)} backup ${date}.json`;

// The file's text -> its object, or an error that says what to use instead.
export function readCompanyBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('This is not a backup file (it could not be read).'); }
  const head = file?.[COMPANY_MARK];
  if (!head || !businessKeyOf({ gstin: head.gstin, businessName: head.name })) {
    throw new Error('This is not a one-company backup. For a full backup file, use Import Backup.');
  }
  return file;
}

export const companyOf = (file) => ({ gstin: file?.[COMPANY_MARK]?.gstin || '', businessName: file?.[COMPANY_MARK]?.name || '' });
export const recordCount = (file) => OWN_LISTS.reduce((n, k) => n + (Array.isArray(file?.[k]) ? file[k].length : 0), 0);

// file: a one-company backup. current: GET /api/export now. overwrite: replace
// the company's records already here with the file's copy.
// -> { own, shared, settings, dropped }: own goes to /api/import with the
// overwrite flag (clients, products and stock adjustments too, since each
// company has its own), shared (the company's entry and settings) ALWAYS
// without it: only what is missing here is added.
// Whatever the file holds, only records of its company get through, and with
// overwrite a record here under the same id must be that company's too, so a
// changed file or a clash of ids can never replace another company's record.
export function planCompanyRestore(file, current, overwrite) {
  const company = companyOf(file);
  const key = businessKeyOf(company);
  if (!key) throw new Error('This is not a one-company backup.');
  let dropped = 0;
  const keep = (list, mine, here) => {
    const onDisk = new Map((here || []).filter((r) => r?.id).map((r) => [r.id, r]));
    return (Array.isArray(list) ? list : []).filter((r) => {
      if (!r?.id || typeof r !== 'object' || !mine(r)) { dropped++; return false; }
      const there = onDisk.get(r.id);
      if (overwrite && there && !mine(there)) { dropped++; return false; }
      return true;
    });
  };
  // A client, product or stock adjustment with no owner (an older file, or one
  // made before each company got its own) becomes this company's.
  const stamp = (r) => (r && typeof r === 'object' && isUnassignedToBusiness(r)
    ? { ...r, ownerGstin: company.gstin, ownerName: company.businessName } : r);
  const own = {};
  for (const k of OWN_LISTS) {
    const list = ONCE_SHARED.includes(k) && Array.isArray(file[k]) ? file[k].map(stamp) : file[k];
    own[k] = keep(list, (r) => ownedBy(r, company), current?.[k]);
  }
  own.pictures = file.pictures && typeof file.pictures === 'object' ? file.pictures : {};
  const meta = ownMeta(file.meta, key);
  const profiles = (Array.isArray(file.profiles) ? file.profiles : []).filter((p) => p?.id && sameCompany(p, key)).map(noLock);
  const shared = { profiles, ...(Object.keys(meta).length ? { meta } : {}) };
  const settings = Object.fromEntries(Object.entries(file.settings || {})
    .filter(([k, v]) => isBizCopy(k) && k.endsWith(`@@${key}`) && typeof v === 'string'));
  return { company, key, own, shared, settings, dropped };
}

// The two import answers -> { done, kept } counts for the message.
export const restoreCounts = (...answers) => answers.reduce((acc, a) => {
  for (const [k, v] of Object.entries(a || {})) {
    if (k.endsWith('Count')) acc.done += Number(v) || 0;
    if (k.endsWith('Skipped')) acc.kept += Number(v) || 0;
  }
  return acc;
}, { done: 0, kept: 0 });
