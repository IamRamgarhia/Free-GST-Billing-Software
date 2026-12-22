// v1.10.83 (#121) - Products and Clients CSV import, and their sample files.
// Reported: "for import features where are the sample files to fill data".
// Pure functions (no fetch / React), so scripts/csv-test.mjs can import each
// sample back through the same code the screens use. Headings are matched
// loosely (case, spaces, %, / ignored), so the Products export imports back.
import { toCsvLine, localToday, clientKey } from '../utils.js';
import { openingFields } from './clientLedger.js';
import { rowsToRecords, toNum, percentPart, norm } from './bulkCsv.js';
import { barcodeProblem, normaliseBarcode } from './barcode.js';
import { normaliseCategory, CATEGORY_LEVELS } from './stock.js';
import { levelCsvFields, levelCsvHeaders, levelPricesFromRecord, parseDiscountCell } from './priceLevels.js';
import { csvHeaders, valuesFromCsv } from './customFields.js';

// v1.10.90 - Your fields (customFields.js) as columns: each is read by its
// name. A name the app already uses for a column (Phone, Brand) stays the
// app's own column.
const fieldColumns = (defs) => Object.fromEntries((defs || []).map((f) => [`cf:${f.id}`, [f.label]]));
const fieldValues = (defs, r) => valuesFromCsv(defs, Object.fromEntries((defs || []).map((f) => [f.label, r[`cf:${f.id}`]])));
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
  const fields = { ...PRODUCT_FIELDS, ...levelCsvFields(levels), ...fieldColumns(defs) };
  let { records, unknown } = rowsToRecords(text, fields);
  // With price levels on, a "... price" column that is not one of them (a
  // level renamed since the export, a typo) is named on each row that fills
  // it, instead of its prices being dropped without a word.
  const stray = levels.length ? (unknown || []).filter((h) => /price$/i.test(String(h).trim())) : [];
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
      ...withCustom(fieldValues(defs, r)),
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
  const { records } = rowsToRecords(text, { ...CLIENT_FIELDS, ...fieldColumns(defs) });
  const seen = dedupe(existing);
  const out = { clients: [], skipped: 0, errors: [] };
  for (const r of records) {
    const name = r.name || '';
    if (!name) continue;
    const opening = toNum(r.openingBalance);
    if (!Number.isFinite(opening)) { out.errors.push(`Row ${r._line} (${name}): Opening Balance must be a number`); continue; }
    if (seen(name)) { out.skipped++; continue; }
    out.clients.push({
      name, address: r.address || '', state: r.state || '', gstin: (r.gstin || '').toUpperCase(), email: r.email || '', phone: r.phone || '',
      ...(String(r.group || '').trim() ? { group: String(r.group).trim().replace(/\s+/g, ' ') } : {}),
      ...(Math.abs(opening) > 0.005 ? openingFields({ openingBalance: Math.abs(opening), openingBalanceType: opening < 0 ? 'advance' : 'receivable' }, '', today || localToday()) : {}),
      ...withCustom(fieldValues(defs, r)),
    });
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
  toCsvLine(['Name', 'GSTIN', 'Phone', 'Email', 'Address', 'State', 'Group']),
  toCsvLine(['Demo Traders', '27AAAAA0000A1Z5', '9800000001', 'accounts@demo-traders.example', 'Shop 4, Demo Market, Pune', 'Maharashtra', 'Dealer']),
  toCsvLine(['Sample Studio', '', '9800000002', 'hello@sample-studio.example', '12 Sample Street, Kolkata', 'West Bengal', 'Retail']),
].join('\n');
