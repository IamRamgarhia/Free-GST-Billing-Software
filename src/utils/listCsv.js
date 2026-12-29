// v1.10.83 (#121) - Products and Clients CSV import, and their sample files.
// Reported: "for import features where are the sample files to fill data".
// Pure functions (no fetch / React), so scripts/csv-test.mjs can import each
// sample back through the same code the screens use. Headings are matched
// loosely (case, spaces, %, / ignored), so the Products export imports back.
import { toCsvLine, localToday, clientKey, decodeGstin } from '../utils.js';
import { openingFields, openingOf } from './clientLedger.js';
import { supplierOpeningOf, supplierOpeningFields, validateSupplierOpening } from './purchasePayments.js';
import { rowsToRecords, toNum, percentPart, norm, fieldCellsByLine, csvFieldValues, toIsoDate, stateName } from './bulkCsv.js';
import { barcodeProblem, normaliseBarcode } from './barcode.js';
import { normaliseCategory, CATEGORY_LEVELS } from './stock.js';
import { levelCsvFields, levelCsvHeaders, levelPricesFromRecord, parseDiscountCell } from './priceLevels.js';
import { csvHeaders, csvCells } from './customFields.js';

// v1.10.90 - Your fields (customFields.js) as columns: each is read from the
// column named like it (fieldCellsByLine), also when the app reads that
// column too. Required fields and list choices are checked per row.
const withCustom = (values) => (Object.keys(values).length ? { custom: values } : {});
// A sample file with the fields' columns added (empty in the example rows).
export function sampleWithFields(sample, defs) {
  const heads = csvHeaders(defs);
  if (!heads.length) return sample;
  const [first, ...rest] = sample.split('\n');
  return [`${first},${toCsvLine(heads)}`, ...rest.map((line) => line + ','.repeat(heads.length))].join('\n');
}

const PRODUCT_FIELDS = {
  name: ['name', 'product', 'product name', 'item', 'item name'],
  type: ['type', 'kind', 'goods or service', 'goods/service'],
  hsn: ['hsn', 'hsn code', 'sac', 'sac code', 'hsn/sac'],
  unit: ['unit'],
  purchasePrice: ['purchase price', 'cost', 'cost price'],
  sellingPrice: ['selling price', 'rate', 'price', 'sale price'],
  // v1.10.86 - (#189, #192) optional; MRP already includes tax, so it is kept as typed.
  mrp: ['mrp', 'm.r.p.', 'maximum retail price', 'max retail price'],
  // v1.10.87 (#219) - optional: "10%" or an amount, filled on invoice lines.
  defaultDiscount: ['default discount'],
  taxPercent: ['gst%', 'gst rate', 'tax%', 'tax rate', 'tax', 'taxpercent'],
  stock: ['stock', 'quantity', 'opening stock', 'opening stock quantity', 'opening qty', 'stock quantity'],
  description: ['description'],
  // v1.10.84 (#130) - Vyapar's item file says whether its prices hold the tax.
  taxInclusive: ['tax inclusive', 'tax inclusive (y/n)', 'inclusive of tax'],
  // v1.10.85 (#137) - the product's barcode (optional, one per product).
  barcode: ['barcode', 'bar code', 'barcode no', 'ean', 'upc'],
  // v1.10.85 (#142, #148) - category (levels joined by >) and brand, optional.
  category: ['category', 'item category', 'group', 'stock group', 'item group'],
  brand: ['brand', 'make', 'brand name'],
};

const CLIENT_FIELDS = {
  name: ['name', 'client', 'client name', 'customer', 'customer name', 'party name', 'party'],
  gstin: ['gstin', 'gst number', 'gst no'],
  phone: ['phone', 'mobile', 'phone number', 'phone no', 'mobile no', 'contact no', 'party phone no'],
  email: ['email', 'email id'],
  address: ['address', 'billing address'],
  // (#345) - City and PIN code, as on the client form.
  city: ['city', 'town', 'city / town'],
  pin: ['pin code', 'pin', 'pincode', 'postal code', 'zip', 'zip code', 'post code'],
  state: ['state'],
  // (#300) - optional: the client's group, as on the client form.
  group: ['group', 'client group', 'tag', 'client tag'],
  // v1.10.86 (#214) - optional: what they owed you when you started (a
  // minus amount: their advance), as on 1 April of this financial year.
  openingBalance: ['opening balance', 'opening bal', 'opening balance amount'],
};

// Already in the list (trimmed name, any case), or a repeat inside the file.
const dedupe = (existing) => {
  // v1.10.86 (#202) - the client name key: extra spaces do not count either.
  const known = new Set((existing || []).map((x) => clientKey(x.name)));
  return (name) => {
    const k = clientKey(name);
    if (known.has(k)) return true;
    known.add(k);
    return false;
  };
};

// v1.10.84 (#134) - a saved product with empty details gets them from the
// file; a value already there is never changed. 0 counts as empty for the
// prices, and for GST % only when the product has no HSN either (left so by an
// import that read only the name; an exempt item with its HSN keeps its 0%).
const blank = (v) => v === undefined || v === null || String(v).trim() === '';
const FILL = {
  hsn: blank, unit: blank, description: blank, stock: blank, barcode: blank, category: blank, brand: blank,
  purchasePrice: (v) => blank(v) || Number(v) === 0,
  sellingPrice: (v) => blank(v) || Number(v) === 0,
  mrp: (v) => blank(v) || Number(v) === 0,
  defaultDiscount: (v) => blank(v) || Number(v) === 0,
  taxPercent: (v, p) => blank(v) || (Number(v) === 0 && blank(p.hsn)),
};
export function fillBlanks(saved, fresh) {
  const add = {};
  for (const [k, isEmpty] of Object.entries(FILL)) {
    if (isEmpty(saved[k], saved) && !FILL[k](fresh[k], fresh)) add[k] = fresh[k];
  }
  if ('sellingPrice' in add) add.rate = add.sellingPrice; // mirror for older readers
  if ('defaultDiscount' in add) add.defaultDiscountType = fresh.defaultDiscountType; // #219 - the pair goes together
  // v1.10.85 - a level price the saved product does not have yet.
  const levelAdd = Object.fromEntries(Object.entries(fresh.levelPrices || {}).filter(([id]) => !(Number(saved.levelPrices?.[id]) > 0)));
  if (Object.keys(levelAdd).length) add.levelPrices = { ...(saved.levelPrices || {}), ...levelAdd };
  // v1.10.90 - and Your fields the saved product has no value for.
  const customAdd = Object.fromEntries(Object.entries(fresh.custom || {}).filter(([id]) => blank(saved.custom?.[id])));
  if (Object.keys(customAdd).length) add.custom = { ...(saved.custom || {}), ...customAdd };
  return Object.keys(add).length ? { ...saved, ...add } : null;
}

// v1.10.85 - `levels` (Price levels on): each level's "<name> price" column
// is read into levelPrices; a saved product without level prices gets them.
// Rows (CSV text or a sheet) -> { products, updates, skipped, errors }. A row
// with a problem is left out and named in errors. A name already saved is not
// added again (importing twice is safe): its empty details are filled in
// (updates), or it is skipped when there is nothing to fill.
// v1.10.85 - with Barcodes off (barcodes: false) the Barcode column is ignored.
// v1.10.90 - defs: the product fields of Your fields, read into `custom`.
export function productsCsvToList(text, existing = [], levels = [], { barcodes = true, defs = [] } = {}) {
  const fields = { ...PRODUCT_FIELDS, ...levelCsvFields(levels) };
  let { records, unknown } = rowsToRecords(text, fields);
  const cells = fieldCellsByLine(text, defs);
  // With price levels on, a "... price" column that is not one of them (a
  // level renamed since the export, a typo) is named on each row that fills
  // it, instead of its prices being dropped without a word. One of Your fields is not.
  const ownCols = new Set((defs || []).map((f) => norm(f.label)));
  const stray = levels.length ? (unknown || []).filter((h) => /price$/i.test(String(h).trim()) && !ownCols.has(norm(h))) : [];
  if (stray.length) ({ records } = rowsToRecords(text, { ...fields, ...Object.fromEntries(stray.map((h, i) => [`stray${i}`, [h]])) }));
  const key = (n) => String(n || '').trim().toLowerCase();
  const saved = new Map((existing || []).map((p) => [key(p.name), p]));
  const seen = new Set();
  const out = { products: [], updates: [], skipped: 0, errors: [] };
  // #137 - barcodes already taken: saved products, then rows added from this file.
  const codes = (existing || []).filter((p) => p.barcode).map((p) => ({ id: p.id, name: p.name, barcode: p.barcode }));
  for (const r of records) {
    const name = r.name || '';
    if (!name) continue;
    const type = String(r.type || '').toLowerCase();
    if (type && !/^(goods?|g|products?|services?|s)$/.test(type)) { out.errors.push(`Row ${r._line} (${name}): Type must be Goods or Service`); continue; }
    const service = type.startsWith('s');
    const nums = { purchasePrice: toNum(r.purchasePrice), sellingPrice: toNum(r.sellingPrice), mrp: toNum(r.mrp), taxPercent: toNum(percentPart(r.taxPercent)), stock: toNum(r.stock, null) };
    const bad = Object.entries(nums).find(([k, v]) => (k === 'stock' ? v !== null && !Number.isFinite(v) : !Number.isFinite(v)));
    if (bad) { out.errors.push(`Row ${r._line} (${name}): ${bad[0] === 'stock' ? 'stock' : bad[0] === 'taxPercent' ? 'GST %' : 'price'} must be a number`); continue; }
    if (nums.taxPercent < 0 || nums.taxPercent > 100) { out.errors.push(`Row ${r._line} (${name}): GST % must be 0 to 100`); continue; }
    const disc = parseDiscountCell(r.defaultDiscount);
    if (disc.error) { out.errors.push(`Row ${r._line} (${name}): ${disc.error} (10% or an amount)`); continue; }
    const lv = levelPricesFromRecord(r, levels, toNum);
    if (lv.error) { out.errors.push(`Row ${r._line} (${name}): ${lv.error}`); continue; }
    const strayCol = stray.find((h, i) => String(r[`stray${i}`] ?? '').trim());
    if (strayCol) { out.errors.push(`Row ${r._line} (${name}): "${strayCol}" is not one of your price levels (${levelCsvHeaders(levels).join(', ')}, or Level 1 price...)`); continue; }
    if (seen.has(key(name))) { out.skipped++; continue; }
    // A barcode is used only for a new product, or a saved one without one;
    // one that another product has (saved, or higher up in the file) is refused.
    const old = saved.get(key(name));
    // v1.10.90 - a saved product's own values count (a required one it has may be left empty).
    const own = csvFieldValues(defs, cells.get(r._line), old?.custom);
    if (own.problem) { out.errors.push(`Row ${r._line} (${name}): ${own.problem}`); continue; }
    const code = barcodes ? normaliseBarcode(r.barcode) : '';
    // Excel shows a long number code as 8.90123E+12 and saves it so: the digits are lost.
    if (/^\d+(\.\d+)?e\+\d+$/i.test(code)) {
      out.errors.push(`Row ${r._line} (${name}): the barcode ${code} was turned into a number by Excel and its digits are lost. In Excel, set the Barcode column to Text, type the codes again and save`);
      continue;
    }
    const ownId = old ? old.id : `_row${r._line}`;
    if (code && !(old && old.barcode)) {
      const problem = barcodeProblem(code, codes, ownId);
      if (problem) { out.errors.push(`Row ${r._line} (${name}): ${problem}`); continue; }
      codes.push({ id: ownId, name, barcode: code });
    }
    seen.add(key(name));
    // Our product prices are before tax: take the tax out of an inclusive one.
    // v1.10.85 - the level prices too.
    const inclusive = /^(y|yes|true|1)$/i.test(String(r.taxInclusive || '').trim()) && nums.taxPercent > 0;
    const exTax = (v) => (inclusive ? Math.round(v / (1 + nums.taxPercent / 100) * 100) / 100 : v);
    nums.sellingPrice = exTax(nums.sellingPrice);
    const levelPrices = Object.fromEntries(Object.entries(lv.prices).map(([id, v]) => [id, exTax(v)]));
    const product = {
      name,
      ...(service ? { kind: 'service' } : {}),
      hsn: r.hsn || '',
      purchasePrice: nums.purchasePrice,
      sellingPrice: nums.sellingPrice,
      rate: nums.sellingPrice, // mirror for older readers
      ...(nums.mrp > 0 ? { mrp: nums.mrp } : {}),
      ...(disc.defaultDiscount ? disc : {}),
      taxPercent: nums.taxPercent,
      unit: r.unit || 'Nos',
      // A service has no stock; goods with a blank stock are "not tracked yet".
      ...(!service && nums.stock !== null ? { stock: nums.stock } : {}),
      description: r.description || '',
      ...(code ? { barcode: code } : {}),
      // A category deeper than 4 levels keeps its first 4.
      ...(r.category ? { category: normaliseCategory(r.category).split(' > ').slice(0, CATEGORY_LEVELS).join(' > ') } : {}),
      ...(String(r.brand || '').trim() ? { brand: String(r.brand).trim() } : {}),
      ...(Object.keys(levelPrices).length ? { levelPrices } : {}),
      ...withCustom(own.values),
    };
    if (!old) { out.products.push(product); continue; }
    const filled = fillBlanks(old, product);
    if (filled) out.updates.push(filled); else out.skipped++;
  }
  return out;
}

// v1.10.85 - a price level name that would make its CSV column ("<name>
// price") read as another product column, or another level's: Selling
// (Selling price), Sale, Purchase, Cost, MRP, Rate, "Level 2" and the like.
// Settings refuses it. Returns the problem, or ''.
const RESERVED_LEVEL_WORDS = ['mrp', 'sale', 'sales', 'selling', 'sell', 'purchase', 'cost', 'rate', 'price', 'box', 'list', 'unit', 'base', 'default'];
export function levelNameProblem(names) {
  const used = (names || []).map((n) => String(n ?? '').trim()).filter(Boolean);
  const aliases = new Set(Object.values(PRODUCT_FIELDS).flat().map(norm));
  for (const n of used) {
    const k = norm(n);
    if (RESERVED_LEVEL_WORDS.includes(k) || aliases.has(k) || aliases.has(norm(`${n} price`)) || /^(pricelevel|level)\d*$/.test(k)) {
      return `"${n}" cannot be a price level name: its column "${n} price" would be read as another column. Try a name like Retail, Wholesale or Dealer.`;
    }
  }
  const first = used.map((n) => used.findIndex((m) => norm(m) === norm(n)));
  const dupAt = first.findIndex((f, i) => f !== i);
  return dupAt >= 0 ? `Two price levels are both called "${used[first[dupAt]]}".` : '';
}

// v1.10.90 - defs: the client fields of Your fields, read into `custom`.
export function clientsCsvToList(text, existing = [], today = '', defs = []) {
  const { records } = rowsToRecords(text, CLIENT_FIELDS);
  const cells = fieldCellsByLine(text, defs);
  const seen = dedupe(existing);
  const out = { clients: [], skipped: 0, errors: [] };
  for (const r of records) {
    const name = r.name || '';
    if (!name) continue;
    const opening = toNum(r.openingBalance);
    if (!Number.isFinite(opening)) { out.errors.push(`Row ${r._line} (${name}): Opening Balance must be a number`); continue; }
    if (seen(name)) { out.skipped++; continue; }
    const own = csvFieldValues(defs, cells.get(r._line));
    if (own.problem) { out.errors.push(`Row ${r._line} (${name}): ${own.problem}`); continue; }
    out.clients.push({
      name, address: r.address || '', city: r.city || '', pin: r.pin || '', state: r.state || '', gstin: (r.gstin || '').toUpperCase(), email: r.email || '', phone: r.phone || '',
      ...(String(r.group || '').trim() ? { group: String(r.group).trim().replace(/\s+/g, ' ') } : {}),
      ...(Math.abs(opening) > 0.005 ? openingFields({ openingBalance: Math.abs(opening), openingBalanceType: opening < 0 ? 'advance' : 'receivable' }, '', today || localToday()) : {}),
      ...withCustom(own.values),
    });
  }
  return out;
}

// v1.10.90 (#300) - the Clients list as a CSV in the import's own columns,
// so it imports back. Opening Balance: with this business (minus: their advance).
export const CLIENT_COLUMNS = ['Name', 'GSTIN', 'Phone', 'Email', 'Address', 'City', 'PIN code', 'State', 'Group', 'Opening Balance'];
export const clientCsvRow = (c, defs, profile) => [c.name || '', c.gstin || '', c.phone || '', c.email || '', c.address || '', c.city || '', c.pin || '', c.state || '',
  c.group || '', openingOf(c, profile) || '', ...csvCells(defs, c.custom)];

// v1.10.90 - Purchases -> Suppliers: import and export, as for clients.
const SUPPLIER_FIELDS = {
  name: ['name', 'supplier', 'supplier name', 'vendor', 'vendor name', 'party name', 'party'],
  gstin: ['gstin', 'supplier gstin', 'gst number', 'gst no'],
  phone: CLIENT_FIELDS.phone,
  email: CLIENT_FIELDS.email,
  address: CLIENT_FIELDS.address,
  state: CLIENT_FIELDS.state,
  drugLicence: ['drug licence no', 'drug licence', 'drug license no', 'drug license', 'dl no'],
  // What you owed them when you started (a minus amount: they owed you), and its date.
  openingBalance: CLIENT_FIELDS.openingBalance,
  openingDate: ['opening balance date', 'opening date', 'as on'],
};
export const SUPPLIER_COLUMNS = ['Name', 'GSTIN', 'Phone', 'Email', 'Address', 'State', 'Drug Licence No.', 'Opening Balance', 'Opening Balance Date'];
export const supplierCsvRow = (s, defs) => [s.name || '', s.gstin || '', s.phone || '', s.email || '', s.address || '', s.state || '',
  s.drugLicence || '', supplierOpeningOf(s) || '', supplierOpeningOf(s) ? s.openingBalanceDate || '' : '', ...csvCells(defs, s.custom)];
export const SUPPLIERS_SAMPLE = [
  toCsvLine(SUPPLIER_COLUMNS),
  toCsvLine(['Demo Paper Mills', '27AAAAA0000A1Z2', '9800000011', 'sales@demo-paper.example', 'Plot 7, Demo MIDC, Pune', 'Maharashtra', '', 12000, '2026-04-01']),
  toCsvLine(['Sample Packaging', '', '9800000012', '', '3 Sample Lane, Surat', 'Gujarat', '', '', '']),
].join('\n');

// A saved supplier with empty details gets them from the file; nothing
// already filled is changed (as for products, #134). null: nothing to fill.
const SUPPLIER_FILL = ['gstin', 'address', 'phone', 'email', 'drugLicence'];
function fillSupplier(saved, fresh) {
  const add = Object.fromEntries(SUPPLIER_FILL.filter((k) => blank(saved[k]) && !blank(fresh[k])).map((k) => [k, fresh[k]]));
  // A GSTIN brings its state; else the state only when none is saved.
  const state = (add.gstin && fresh.state) || (blank(saved.state) && fresh.state) ? { state: fresh.state } : {};
  const opening = supplierOpeningOf(saved) === 0 && fresh.openingBalance
    ? { openingBalance: fresh.openingBalance, openingBalanceDate: fresh.openingBalanceDate, openingBalanceType: fresh.openingBalanceType } : {};
  const customAdd = Object.fromEntries(Object.entries(fresh.custom || {}).filter(([id]) => blank(saved.custom?.[id])));
  const custom = Object.keys(customAdd).length ? { custom: { ...(saved.custom || {}), ...customAdd } } : {};
  const patch = { ...add, ...state, ...opening, ...custom };
  return Object.keys(patch).length ? { ...saved, ...patch } : null;
}

// Rows -> { suppliers, updates, skipped, errors }. A supplier is found by
// GSTIN, then by name, so none is added twice (also a repeat inside the
// file): a saved one gets its empty details filled in (updates), or is skipped.
export function suppliersCsvToList(text, existing = [], today = '', defs = []) {
  const { records } = rowsToRecords(text, SUPPLIER_FIELDS);
  const cells = fieldCellsByLine(text, defs);
  const nameKey = (n) => String(n || '').trim().toLowerCase();
  const gstinKey = (g) => String(g || '').replace(/\s+/g, '').toUpperCase();
  const byGstin = new Map((existing || []).filter((x) => gstinKey(x.gstin)).map((x) => [gstinKey(x.gstin), x]));
  const byName = new Map((existing || []).map((x) => [nameKey(x.name), x]));
  const seen = new Set();
  const out = { suppliers: [], updates: [], skipped: 0, errors: [] };
  for (const r of records) {
    const name = String(r.name || '').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const fail = (msg) => out.errors.push(`Row ${r._line} (${name}): ${msg}`);
    const gstin = gstinKey(r.gstin);
    const decoded = gstin ? decodeGstin(gstin) : null;
    if (gstin && !decoded?.checksumOk) { fail(`GSTIN ${gstin} does not look right (15 characters, the last one a check character)`); continue; }
    const email = String(r.email || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fail('the email address does not look right'); continue; }
    const opening = toNum(r.openingBalance);
    if (!Number.isFinite(opening)) { fail('Opening Balance must be a number'); continue; }
    const asOn = r.openingDate ? toIsoDate(r.openingDate) : '';
    if (r.openingDate && !asOn) { fail('Opening Balance Date is not a date (use YYYY-MM-DD or DD-MM-YYYY)'); continue; }
    if (seen.has(nameKey(name)) || (gstin && seen.has(gstin))) { out.skipped++; continue; }
    seen.add(nameKey(name));
    if (gstin) seen.add(gstin);
    const old = (gstin && byGstin.get(gstin)) || byName.get(nameKey(name));
    const own = csvFieldValues(defs, cells.get(r._line), old?.custom);
    if (own.problem) { fail(own.problem); continue; }
    const supplier = {
      name, gstin, email,
      address: String(r.address || '').trim(),
      phone: String(r.phone || '').trim(),
      state: (decoded?.checksumOk && decoded.state) || stateName(r.state),
      drugLicence: String(r.drugLicence || '').trim().slice(0, 80),
      ...(Math.abs(opening) > 0.005 ? supplierOpeningFields({ openingBalance: Math.abs(opening), openingBalanceType: opening < 0 ? 'receivable' : 'payable', openingBalanceDate: asOn }, today || localToday()) : {}),
      ...withCustom(own.values),
    };
    const problem = validateSupplierOpening(supplier);
    if (problem) { fail(problem); continue; }
    if (!old) { out.suppliers.push(supplier); continue; }
    const filled = fillSupplier(old, supplier);
    if (filled) out.updates.push(filled); else out.skipped++;
  }
  return out;
}

// Sample files (demo data, not real businesses) for "Download sample file".
// (#300) - the Category and Brand columns too: the import read them, but the
// sample never showed them, so they looked unsupported.
export const PRODUCTS_SAMPLE = [
  toCsvLine(['Name', 'Type', 'HSN/SAC', 'Unit', 'Purchase Price', 'Selling Price', 'MRP', 'Default Discount', 'GST %', 'Stock', 'Description', 'Category', 'Brand', 'Barcode']),
  toCsvLine(['Demo A4 Paper Ream 75 GSM', 'Goods', '4802', 'Nos', 220, 280, 340, '5%', 18, 50, 'Sample goods row - replace with your own', 'Stationery > Paper', 'Demo Brand', '']),
  toCsvLine(['Demo Printing service', 'Service', '998912', 'Page', '', 5, '', '', 18, '', 'Sample service row - a service has no stock', 'Services', '', '']),
].join('\n');

export const CLIENTS_SAMPLE = [
  toCsvLine(['Name', 'GSTIN', 'Phone', 'Email', 'Address', 'City', 'PIN code', 'State', 'Group']),
  toCsvLine(['Demo Traders', '27AAAAA0000A1Z5', '9800000001', 'accounts@demo-traders.example', 'Shop 4, Demo Market', 'Pune', '411001', 'Maharashtra', 'Dealer']),
  toCsvLine(['Sample Studio', '', '9800000002', 'hello@sample-studio.example', '12 Sample Street', 'Kolkata', '700001', 'West Bengal', 'Retail']),
].join('\n');
