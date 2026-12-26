// v1.10.80 (#101) - bulk CSV import / export of sales invoices and purchase
// bills. Requested: "please consider adding a bulk csv import/export feature
// both sales and purchases."
//
// One row per item line; rows with the same invoice number (and, for
// purchases, the same supplier) make one bill. Column names are matched
// loosely (case, spaces, _ and - ignored, a few common aliases). The export
// writes exactly the columns the import reads, so a file can be exported,
// edited in a spreadsheet and imported again.
//
// Pure functions only (no fetch / React), so scripts/csv-test.mjs can test them.
import { excelSerialToIso } from './xlsxRead.js';
import { purchaseTotals, lineDiscountFields } from './purchaseOrders.js';
import { parseExpiry } from './batches.js';
import { kitLineFields } from './manufacturing.js';
import {
  computeInvoiceTotals, GST_SPLIT_EXACT, stockEffect, toCsvLine, INVOICE_TYPES, getStateCode,
  stateNameForCode, resolveLineDiscount, spreadBillDiscount, clientKey,
} from '../utils.js';
import { cleanValues, firstProblem, fieldsFor, csvHeaders, csvCells } from './customFields.js';
import { fillFromProduct, withLineFields } from './lineFields.js';
import { invoiceFieldsPatch } from './customFieldValues.js';

// ---------------------------------------------------------------- parsing --

// RFC 4180 CSV: quoted fields, "" inside quotes, commas and line breaks
// inside quotes, CRLF or LF, and Excel's byte-order mark.
export function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

const parseCsvOrRows = (input) => (Array.isArray(input) ? input : parseCsv(input));
export const norm = (h) => String(h || '').toLowerCase().replace(/[\s_\-.%()/#*]+/g, '');

// Rows as objects keyed by canonical field name. `fields` maps each canonical
// name to the accepted header spellings, the preferred one first.
// v1.10.84 (#130) - `input` is CSV text or rows already read (an .xlsx sheet).
// The header is the row, among the first 8, that names the most columns:
// Vyapar puts the business and report name above it. A closing "Total" row is
// not data. When two columns fit (Vyapar has "Tax Percent" and "Tax"), the
// spelling listed first wins.
export function rowsToRecords(input, fields) {
  const table = (Array.isArray(input) ? input : parseCsv(input))
    .map((r) => (Array.isArray(r) ? r : []))
    .filter((r) => r.some((c) => String(c ?? '').trim() !== ''));
  if (table.length < 2) return { records: [], missing: [], unknown: [] };
  const wanted = new Set(Object.values(fields).flat().map(norm));
  let at = 0;
  let best = 0;
  table.slice(0, 8).forEach((r, i) => {
    const hits = r.filter((h) => wanted.has(norm(h))).length;
    if (hits > best) { best = hits; at = i; }
  });
  const header = table[at].map(norm);
  const colOf = {};
  for (const [field, aliases] of Object.entries(fields)) {
    for (const a of aliases) {
      const idx = header.indexOf(norm(a));
      if (idx >= 0 && !Object.values(colOf).includes(idx)) { colOf[field] = idx; break; }
    }
  }
  const known = new Set(Object.values(colOf));
  const unknown = table[at].filter((_, i) => !known.has(i) && String(table[at][i]).trim());
  const records = table.slice(at + 1)
    .filter((r) => norm(r.find((c) => String(c ?? '').trim() !== '')) !== 'total')
    .map((r) => {
      const rec = { _line: table.indexOf(r) + 1 };
      for (const [field, idx] of Object.entries(colOf)) rec[field] = String(r[idx] ?? '').trim();
      return rec;
    });
  return { records, colOf, unknown };
}

// v1.10.90 - Your fields (customFields.js) in a CSV. Each field is read from
// the column named like it, also a column the app reads too (an "Order ID"
// field and Buyer Order No both get that cell). Cells by row (_line).
export function fieldCellsByLine(input, defs) {
  if (!(defs || []).length) return new Map();
  const { records } = rowsToRecords(input, Object.fromEntries(defs.map((f) => [f.id, [f.label]])));
  return new Map(records.map((r) => [r._line, r]));
}
// A row's values for these fields, on top of `base` (what the record already
// has), and the first problem: a required field left empty, a number or date
// that is not one, a value not in the list. A date may be DD-MM-YYYY too.
export function csvFieldValues(defs, cells, base = {}) {
  const raw = { ...(base || {}) };
  for (const f of defs || []) {
    const v = String(cells?.[f.id] ?? '').trim();
    if (v) raw[f.id] = f.type === 'date' ? toIsoDate(v) || v : v;
  }
  return { values: cleanValues(defs, raw), problem: firstProblem(defs, raw) };
}

// "1,234.50", "₹ 99", "(12)" -> numbers; '' -> fallback.
export const toNum = (v, fallback = 0) => {
  const s = String(v ?? '').replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
  if (s === '') return fallback;
  const n = Number(/^\(.*\)$/.test(s) ? `-${s.slice(1, -1)}` : s);
  return Number.isFinite(n) ? n : NaN;
};

// YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY, DD-Mon-YYYY -> YYYY-MM-DD.
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
export function toIsoDate(v) {
  const s = String(v || '').trim();
  // An Excel date cell read from an .xlsx is its day number (#130).
  if (/^\d{5}(\.\d+)?$/.test(s) && Number(s) >= 20000 && Number(s) < 80000) return excelSerialToIso(s);
  let y; let m; let d;
  let mt = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (mt) [, y, m, d] = mt.map(Number);
  else if ((mt = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) { [, d, m, y] = mt.map(Number); if (y < 100) y += 2000; }
  else if ((mt = /^(\d{1,2})[-\s]([A-Za-z]{3,4})[-\s,]*(\d{2,4})$/.exec(s))) {
    d = Number(mt[1]); m = MON[mt[2].toLowerCase()]; y = Number(mt[3]); if (y < 100) y += 2000;
  } else return '';
  const dt = new Date(y, (m || 0) - 1, d);
  if (!m || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// 10/01/2026 is 10 January day first and 1 October month first, and nothing
// in the date says which. Day first is the rule here (India's way). A file that
// is clearly month first (some date like 10/25/2026, as US Excel writes) is
// refused as a whole, since its other dates would be read wrongly without an
// error; a file whose dates could be either gets a warning to check one.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dateOrderNote(values) {
  let dayFirst = false; let monthFirst = false; let example = '';
  for (const v of values || []) {
    const m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}$/.exec(String(v || '').trim());
    if (!m) continue;
    const a = Number(m[1]); const b = Number(m[2]);
    if (a > 12) dayFirst = true;
    else if (b > 12) monthFirst = true;
    else if (a !== b && !example) example = String(v).trim();
  }
  if (monthFirst && !dayFirst) {
    return { error: 'The dates are month first (MM/DD/YYYY, as US Excel writes them). Change the date columns to DD-MM-YYYY or YYYY-MM-DD and choose the file again.' };
  }
  if (example && !dayFirst) {
    const [y, mo, d] = toIsoDate(example).split('-').map(Number);
    return { warning: `Dates are read day first: ${example} is ${d} ${MONTHS[mo - 1]} ${y}. If your file puts the month first, change the dates to DD-MM-YYYY before importing.` };
  }
  return {};
}

const yes = (v) => /^(y|yes|true|1|inter|interstate|igst)$/i.test(String(v || '').trim());
// A state given as a name, a 2-digit code or a GSTIN -> the State dropdown's spelling.
export const stateName = (v) => {
  const s = String(v || '').trim();
  if (!s) return '';
  const code = /^\d{1,2}$/.test(s) ? s.padStart(2, '0') : getStateCode(s);
  return stateNameForCode(code) || s;
};
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Type label or prefix -> invoice type key (tax-invoice when blank).
const TYPE_ALIASES = Object.fromEntries(Object.entries(INVOICE_TYPES).flatMap(([key, t]) => [
  [norm(key), key], [norm(t.label), key], [norm(t.prefix), key], [norm(t.title), key],
]));
TYPE_ALIASES[norm('invoice')] = 'tax-invoice';
TYPE_ALIASES[norm('estimate')] = 'proforma';
// Vyapar's "Transaction Type" (#130).
TYPE_ALIASES[norm('sale')] = 'tax-invoice';
const CANCELLED = /cancel/i;
const typeOf = (v) => (String(v || '').trim() ? TYPE_ALIASES[norm(v)] || null : 'tax-invoice');

// ------------------------------------------------------------------ sales --

export const SALES_COLUMNS = [
  'Invoice Number', 'Invoice Date', 'Invoice Type', 'Due Date',
  'Client Name', 'Client GSTIN', 'Client State', 'Client Address', 'Client Country', 'Place of Supply',
  'Item Name', 'HSN/SAC', 'Quantity', 'Unit', 'Rate', 'Discount', 'GST %', 'Cess %', 'Prices Include Tax', 'Notes',
  // Per invoice (read from its first row), so an export re-imports to the same total.
  'Bill Discount', 'Round Off',
];
const SALES_FIELDS = {
  invoiceNumber: ['Invoice Number', 'Invoice No', 'Inv No', 'Bill No', 'Number', 'Invoice No./Txn No.'],
  invoiceDate: ['Invoice Date', 'Date', 'Bill Date'],
  invoiceType: ['Invoice Type', 'Type', 'Document Type', 'Transaction Type'],
  dueDate: ['Due Date', 'Due'],
  clientName: ['Client Name', 'Client', 'Customer', 'Customer Name', 'Party', 'Party Name', 'Buyer'],
  clientGstin: ['Client GSTIN', 'GSTIN', 'Customer GSTIN', 'Party GSTIN', 'Buyer GSTIN'],
  clientState: ['Client State', 'State', 'Customer State'],
  clientAddress: ['Client Address', 'Address'],
  clientCountry: ['Client Country', 'Country'],
  placeOfSupply: ['Place of Supply', 'POS'],
  itemName: ['Item Name', 'Item', 'Product', 'Description', 'Particulars'],
  hsn: ['HSN/SAC', 'HSN', 'SAC', 'HSN Code'],
  quantity: ['Quantity', 'Qty'],
  unit: ['Unit', 'UOM', 'UQC'],
  rate: ['Rate', 'Price', 'Unit Price', 'UnitPrice', 'Price/Unit', 'Price per Unit'],
  discount: ['Discount', 'Discount Amount'],
  taxPercent: ['GST Rate', 'Tax Rate', 'Tax Percent', 'GST %', 'Tax %', 'GST', 'Tax'],
  cessPercent: ['Cess %', 'Cess', 'Cess Rate'],
  taxInclusive: ['Prices Include Tax', 'Tax Inclusive', 'Inclusive'],
  notes: ['Notes', 'Note', 'Remarks'],
  billDiscount: ['Bill Discount', 'Invoice Discount'],
  // v1.10.85 (#190) - Yes: the bill discount is a trade discount, taken before GST.
  billDiscountBeforeGst: ['Bill Discount Before GST', 'Discount Before GST'],
  roundOff: ['Round Off', 'Round-off', 'Rounding'],
  // v1.10.85 (#172) - the order and dispatch details, so a marketplace order ID
  // or a courier's AWB lands in the invoice (and its search finds it).
  buyerOrderNo: ['Buyer Order No', "Buyer's Order No", 'Order No', 'Order Number', 'Order ID', 'Order Id'],
  dispatchDocNo: ['Dispatch Doc No', 'AWB', 'AWB No', 'AWB Number', 'Tracking ID', 'Tracking Id', 'Tracking Number'],
  dispatchedThrough: ['Dispatched Through', 'Courier', 'Carrier', 'Courier Name'],
};

// v1.10.86 (#213) - why a file gave nothing to import, saying what to do.
// "The file has no rows under the header." alone left a seller with a
// marketplace orders file stuck. Order-file columns that are not our format:
const MARKET_COLS = ['Order Id', 'Order ID', 'Sub Order No', 'Sub Order ID', 'AWB', 'AWB No', 'AWB Number', 'SKU', 'Order Status',
  'amazon-order-id', 'order-item-id', 'Order Item ID', 'Tracking ID', 'FSN'];
const MARKET_NORMS = new Set(MARKET_COLS.map(norm));
export function emptyImportMessage(input, { flipkart = false, cancelled = 0 } = {}) {
  if (flipkart) return 'This is a Flipkart orders file, but none of its orders has an invoice number yet (orders not yet invoiced or shipped are skipped). Download the report again after the orders are invoiced.';
  if (cancelled) return `All ${cancelled === 1 ? 'the invoices in the file are' : `${cancelled} invoices in the file are`} cancelled, so there is nothing to import.`;
  if (unclosedQuote(input)) {
    return 'A cell has an opening quote (") with no closing quote, so the rest of the file was read as one cell. Open the file in Excel and save it again as CSV.';
  }
  const cols = marketplaceColumns(parseCsvOrRows(input));
  if (cols) return `This looks like a marketplace orders file (${cols.join(', ')}). Only Flipkart's order report can be imported directly. For others, download the Template here and copy the columns over.`;
  return 'The file has no rows under the header.';
}
// An opening quote with no closing one makes the rest of the file one cell.
const unclosedQuote = (input) => typeof input === 'string' && (input.match(/"/g) || []).length % 2 === 1
  && parseCsv(input).length < input.split(/\r?\n/).filter((l) => l.trim()).length;
// Nothing to import, or a file read wrongly: one message for the whole file.
const wholeFileProblem = (input, records, colOf, market) => !records.length || unclosedQuote(input)
  || (!market && colOf?.invoiceNumber === undefined && !!marketplaceColumns(parseCsvOrRows(input)));
// The marketplace order columns in the file's header (2 or more), else null.
function marketplaceColumns(table) {
  for (const r of (table || []).slice(0, 5)) {
    const hits = (Array.isArray(r) ? r : []).map((c) => String(c ?? '').trim()).filter((c) => MARKET_NORMS.has(norm(c)));
    if (hits.length >= 2) return hits.slice(0, 4);
  }
  return null;
}

/**
 * CSV text -> sales bills ready for saveBill, built the way the invoice screen
 * builds them (computeInvoiceTotals, data.profile, stock record).
 * opts: { profile, products, adjustStock, existingIds:Set, makeId? }
 * v1.10.90 - fieldDefs (all of Your fields) and businessKey: the invoice and
 * line fields of each invoice's type are read from columns named like them.
 * Returns { bills, errors: [string], skipped: [invoiceNumber], newClients: [client] }.
 */
export function salesCsvToBills(text, { profile = {}, products = [], adjustStock = false, existingIds = new Set(), clients = [], received = null, fieldDefs = [], businessKey = '' } = {}) {
  // v1.10.85 (#172) - a Flipkart orders report is read as sales invoices.
  const market = marketplaceOrdersTable(text);
  const { records: all, colOf } = rowsToRecords(market ? market.table : text, SALES_FIELDS);
  // Vyapar lists cancelled sales too ("Sale[Cancelled]"): they are not imported.
  const records = all.filter((r) => !CANCELLED.test(r.invoiceType || ''));
  const cancelled = new Set(all.filter((r) => CANCELLED.test(r.invoiceType || '')).map((r) => r.invoiceNumber)).size;
  const errors = [];
  // v1.10.86 (#213) - a marketplace file with no Invoice Number column: one message, not one per row.
  if (wholeFileProblem(text, records, colOf, market)) {
    const none = !records.length;
    return { bills: [], errors: [emptyImportMessage(text, { flipkart: none && !!market, cancelled: none ? cancelled : 0 })], skipped: [], newClients: [], warnings: [] };
  }
  const order = dateOrderNote(records.flatMap((r) => [r.invoiceDate, r.dueDate]));
  if (order.error) return { bills: [], errors: [order.error], skipped: [], newClients: [], warnings: [] };
  const input = market ? market.table : text;
  const placeDefs = (place) => (fieldDefs || []).filter((f) => f.place === place);
  const invoiceCells = fieldCellsByLine(input, placeDefs('invoice'));
  const lineCells = fieldCellsByLine(input, placeDefs('line'));
  const groups = new Map();
  for (const r of records) {
    if (!r.invoiceNumber) { errors.push(`Row ${r._line}: no invoice number.`); continue; }
    if (!groups.has(r.invoiceNumber)) groups.set(r.invoiceNumber, []);
    groups.get(r.invoiceNumber).push(r);
  }
  const productByName = new Map((products || []).map((p) => [String(p.name || '').trim().toLowerCase(), p]));
  // v1.10.86 (#202) - by the client name key (extra spaces do not count).
  const knownClients = new Map((clients || []).map((c) => [clientKey(c.name), c]));
  const clientByGstin = new Map((clients || []).filter((c) => String(c.gstin || '').trim()).map((c) => [String(c.gstin).trim().toUpperCase(), c]));
  const newClientByGstin = new Map();
  const bills = [];
  const skipped = [];
  const newClients = new Map();
  for (const [invoiceNumber, rows] of groups) {
    const head = rows[0];
    const fail = (msg) => errors.push(`Invoice ${invoiceNumber}: ${msg}`);
    if (existingIds.has(invoiceNumber)) { skipped.push(invoiceNumber); continue; }
    const invoiceDate = toIsoDate(head.invoiceDate);
    if (!invoiceDate) { fail(`date "${head.invoiceDate || ''}" is not a date (use YYYY-MM-DD or DD-MM-YYYY).`); continue; }
    const invoiceType = typeOf(head.invoiceType);
    if (!invoiceType) { fail(`unknown invoice type "${head.invoiceType}".`); continue; }
    if (!head.clientName) { fail('no client name.'); continue; }
    // Rows are grouped by number, so two different invoices sharing a number
    // (numbering restarted each year, e.g. a Tally export) would merge into
    // one bill under the first row's client and date. Refuse instead.
    const sameName = (s) => String(s || '').trim().toLowerCase() === head.clientName.trim().toLowerCase();
    const clash = rows.find((r) => (r.invoiceDate && toIsoDate(r.invoiceDate) !== invoiceDate) || (r.clientName && !sameName(r.clientName)));
    if (clash) { fail(`row ${clash._line} has a different date or client than row ${head._line}. Two invoices can't share a number: give one of them its own number.`); continue; }
    const dueDate = head.dueDate ? toIsoDate(head.dueDate) : '';
    if (head.dueDate && !dueDate) { fail(`due date "${head.dueDate}" is not a date.`); continue; }
    // v1.10.90 - Your fields for this company and invoice type, as on the invoice screen.
    const invoiceDefs = fieldsFor(fieldDefs, 'invoice', { businessKey, docType: invoiceType });
    const lineDefs = fieldsFor(fieldDefs, 'line', { businessKey, docType: invoiceType });
    const own = csvFieldValues(invoiceDefs, invoiceCells.get(head._line));
    if (own.problem) { fail(`row ${head._line}: ${own.problem}.`); continue; }

    const items = [];
    let bad = false;
    rows.forEach((r, i) => {
      const quantity = toNum(r.quantity, 1);
      const rate = toNum(r.rate, NaN);
      const discount = toNum(amountPart(r.discount), 0);
      const taxPercent = toNum(percentPart(r.taxPercent), 0);
      const cessPercent = toNum(r.cessPercent, 0);
      if (!r.itemName) { fail(`row ${r._line} has no item name.`); bad = true; return; }
      for (const [label, v] of [['quantity', quantity], ['rate', rate], ['discount', discount], ['GST %', taxPercent], ['cess %', cessPercent]]) {
        if (!Number.isFinite(v) || v < 0) { fail(`row ${r._line}: ${label} must be a number, 0 or more.`); bad = true; return; }
      }
      if (taxPercent > 100) { fail(`row ${r._line}: GST % over 100.`); bad = true; return; }
      const product = productByName.get(r.itemName.trim().toLowerCase());
      // A matched product fills the line fields it carries (fromProduct) that the row leaves empty.
      const line = csvFieldValues(lineDefs, lineCells.get(r._line), fillFromProduct(lineDefs, {}, product));
      if (line.problem) { fail(`row ${r._line}: ${line.problem}.`); bad = true; return; }
      items.push({
        id: `imp-${i + 1}`, name: r.itemName, description: '', hsn: r.hsn || product?.hsn || '',
        quantity, unit: r.unit || product?.unit || 'Nos', rate, discount, discountType: 'fixed',
        taxPercent, cessPercent,
        // Linked to the product only when stock is to follow these bills.
        // v1.10.88 (#244) - a kit's items, so they leave stock instead.
        ...(adjustStock && product ? { productId: product.id, ...(kitLineFields(product).kitItems ? kitLineFields(product) : {}) } : {}),
        ...(Object.keys(line.values).length ? { custom: line.values } : {}),
      });
    });
    if (bad) continue;

    const typeCfg = INVOICE_TYPES[invoiceType];
    const showGST = typeCfg.showGST;
    const taxInclusive = showGST && yes(head.taxInclusive);
    // #132: a GSTIN already known is that client, even under a mistyped name;
    // the invoice takes the saved (or first) name, so no duplicate is made.
    const rowGstin = String(head.clientGstin || '').trim().toUpperCase();
    const byGstin = rowGstin ? (clientByGstin.get(rowGstin) || newClientByGstin.get(rowGstin)) : null;
    const saved = byGstin || knownClients.get(clientKey(head.clientName));
    const client = {
      ...(saved || {}),
      name: byGstin ? byGstin.name : head.clientName,
      gstin: (head.clientGstin || saved?.gstin || '').toUpperCase(),
      state: stateName(head.clientState) || saved?.state || stateName((head.clientGstin || '').slice(0, 2)),
      address: head.clientAddress || saved?.address || '',
      country: head.clientCountry || saved?.country || '',
    };
    if (!saved && !newClients.has(client.name.toLowerCase())) {
      const added = { name: client.name, gstin: client.gstin, state: client.state, address: client.address, country: client.country };
      newClients.set(client.name.toLowerCase(), added);
      if (rowGstin) newClientByGstin.set(rowGstin, added);
    }
    const details = {
      invoiceNumber, invoiceDate, dueDate, placeOfSupply: stateName(head.placeOfSupply),
      ...(head.buyerOrderNo ? { buyerOrderNo: head.buyerOrderNo } : {}),
      ...(head.dispatchDocNo ? { dispatchDocNo: head.dispatchDocNo } : {}),
      ...(head.dispatchedThrough ? { dispatchedThrough: head.dispatchedThrough } : {}),
      // Values, and what prints (printFields), kept as the invoice screen keeps them.
      ...(invoiceDefs.length ? invoiceFieldsPatch(invoiceDefs, { custom: own.values }) : {}),
    };
    const billDiscount = toNum(head.billDiscount, 0);
    if (!Number.isFinite(billDiscount) || billDiscount < 0) { fail('Bill Discount must be a number, 0 or more.'); continue; }
    const invoiceOptions = {
      showGST, showPlaceOfSupply: showGST, currency: 'INR', showRoundOff: yes(head.roundOff), gstSplit: GST_SPLIT_EXACT,
      ...(billDiscount > 0 ? { invoiceDiscountType: 'fixed', invoiceDiscountValue: billDiscount } : {}),
      ...(billDiscount > 0 && yes(head.billDiscountBeforeGst) ? { invoiceDiscountBeforeGst: true } : {}),
    };
    const totals = computeInvoiceTotals({ items, profile, client, details, showGST, taxInclusive, invoiceOptions });
    // #190 - the lines are saved with their part of a before-GST discount (GSTR-1 reads them).
    // v1.10.90 - with each line's Your fields and what they print.
    const savedItems = withLineFields(spreadBillDiscount(items, invoiceOptions, !showGST || taxInclusive), lineDefs);
    bills.push({
      id: invoiceNumber,
      clientName: client.name,
      invoiceNumber,
      invoiceDate,
      invoiceType,
      currency: 'INR',
      totalAmount: totals.total,
      totalTaxAmount: totals.totalTaxAmount,
      ...paidPart(received?.get(invoiceNumber), totals.total, invoiceDate),
      importedAt: new Date().toISOString(),
      data: {
        profile, client, details, items: savedItems, totals, invoiceType,
        customTerms: '', customNotes: head.notes || '', extraSections: [], invoiceOptions, taxInclusive,
        stockApplied: stockEffect(items, invoiceType, 'unpaid'),
      },
    });
  }
  const warnings = order.warning ? [order.warning] : [];
  if (cancelled) warnings.push(`${cancelled} cancelled invoice${cancelled === 1 ? ' was' : 's were'} left out.`);
  if (market) warnings.push(...market.notes);
  return { bills, errors, skipped, newClients: [...newClients.values()], warnings };
}

// v1.10.84 (#130) - Vyapar writes "297.16 (18.0%)" (tax and its rate) and
// "888.94 (35.0%)" (a discount and its rate) in one cell; also "GST@18%".
export const percentPart = (v) => {
  const m = /([\d.]+)\s*%/.exec(String(v ?? ''));
  return m ? m[1] : v;
};
export const amountPart = (v) => String(v ?? '').replace(/\s*\([^)]*\)\s*$/, '');

// What a sales report says was received, by invoice number: Vyapar's "Sale
// Report" sheet ("Received Amount" or "Received/Paid Amount").
export function receivedByInvoice(input) {
  const { records } = rowsToRecords(input, {
    invoiceNumber: SALES_FIELDS.invoiceNumber,
    received: ['Received Amount', 'Received/Paid Amount', 'Received', 'Amount Received', 'Paid Amount'],
  });
  const map = new Map();
  for (const r of records) {
    const n = toNum(r.received, NaN);
    if (r.invoiceNumber && Number.isFinite(n) && n > 0) map.set(r.invoiceNumber, (map.get(r.invoiceNumber) || 0) + n);
  }
  return map;
}

// Status and one payment for what was received (never more than the total).
const paidPart = (got, total, date) => {
  const amount = r2(Math.min(Number(got) || 0, Number(total) || 0));
  if (amount <= 0.005) return { status: 'unpaid', paidAmount: 0, payments: [] };
  return {
    status: amount >= (Number(total) || 0) - 0.005 ? 'paid' : 'partial',
    paidAmount: amount,
    payments: [{ id: `pay_imp_${date}_${Math.random().toString(36).slice(2, 8)}`, amount, date, mode: 'other', note: 'Imported' }],
  };
};

// Bills -> CSV in the import's own columns (one row per item).
// v1.10.90 - then Your fields: invoiceDefs (each row of an invoice repeats
// them) and lineDefs.
export function billsToSalesCsv(bills, invoiceDefs = [], lineDefs = []) {
  const lines = [toCsvLine([...SALES_COLUMNS, ...csvHeaders(invoiceDefs), ...csvHeaders(lineDefs)])];
  for (const b of bills || []) {
    const d = b.data || {};
    const c = d.client || {};
    const type = b.invoiceType || d.invoiceType || 'tax-invoice';
    const showGST = typeof d.invoiceOptions?.showGST === 'boolean' ? d.invoiceOptions.showGST : INVOICE_TYPES[type]?.showGST !== false;
    for (const it of d.items || []) {
      lines.push(toCsvLine([
        b.invoiceNumber, b.invoiceDate, INVOICE_TYPES[type]?.label || '',
        d.details?.dueDate || '', c.name || b.clientName || '', c.gstin || '', c.state || '', c.address || '', c.country || '',
        d.details?.placeOfSupply || '', it.name || '', it.hsn || '', Number(it.quantity) || 0, it.unit || '',
        Number(it.rate) || 0,
        // The discount as the amount it came to, so a percent or per-unit
        // discount re-imports as the same rupees off the line.
        r2(resolveLineDiscount(it, !showGST || !!d.taxInclusive)),
        Number(it.taxPercent) || 0, Number(it.cessPercent) || 0, d.taxInclusive ? 'Yes' : 'No', d.customNotes || '',
        r2(d.totals?.invoiceDiscountAmount) || '', Number(d.totals?.roundOff) ? 'Yes' : 'No',
        ...csvCells(invoiceDefs, d.details?.custom), ...csvCells(lineDefs, it.custom),
      ]));
    }
  }
  return lines.join('\n');
}

// -------------------------------------------------------------- purchases --

// v1.10.88 (#255) - MRP, Discount Percent and Discount Amount (all optional).
export const PURCHASE_COLUMNS = [
  'Invoice Number', 'Invoice Date', 'Supplier Name', 'Supplier GSTIN', 'Supplier Address',
  'Item Name', 'HSN/SAC', 'Quantity', 'Rate', 'MRP', 'Discount Percent', 'Discount Amount', 'GST %', 'Cess %', 'Inter-state', 'Payment Status', 'Note',
];
const PURCHASE_FIELDS = {
  invoiceNumber: ['Invoice Number', 'Invoice No', 'Bill No', 'Bill Number', 'Number', 'Supplier Invoice No'],
  date: ['Invoice Date', 'Date', 'Bill Date'],
  supplierName: ['Supplier Name', 'Supplier', 'Vendor', 'Vendor Name', 'Party', 'Party Name'],
  supplierGstin: ['Supplier GSTIN', 'GSTIN', 'Vendor GSTIN', 'Party GSTIN'],
  supplierAddress: ['Supplier Address', 'Address'],
  itemName: ['Item Name', 'Item', 'Product', 'Description', 'Particulars'],
  hsn: ['HSN/SAC', 'HSN', 'SAC', 'HSN Code'],
  quantity: ['Quantity', 'Qty'],
  rate: ['Rate', 'Price', 'Unit Price', 'UnitPrice', 'Price/Unit', 'Price per Unit'],
  taxPercent: ['GST Rate', 'Tax Rate', 'Tax Percent', 'GST %', 'Tax %', 'GST', 'Tax'],
  cessPercent: ['Cess %', 'Cess', 'Cess Rate'],
  interstate: ['Inter-state', 'Interstate', 'IGST', 'Inter State'],
  paymentStatus: ['Payment Status', 'Status', 'Paid'],
  note: ['Note', 'Notes', 'Remarks'],
  // v1.10.88 (#229) - optional; not in the template or the export, read when a file has them.
  batch: ['Batch', 'Batch No', 'Batch No.', 'Batch Number'],
  expiry: ['Expiry', 'Expiry Date', 'Exp', 'Exp.', 'Exp Date'],
  // v1.10.88 (#255) - optional; in the template and the export too. A header
  // like "Disc %" is read as the percent (see percentHeaders).
  mrp: ['MRP', 'Max Retail Price', 'Maximum Retail Price'],
  discountPercent: ['Discount Percent', 'Disc Percent', 'Discount Rate', 'Disc Rate', 'Discount Pct', 'Disc Pct'],
  discountAmount: ['Discount Amount', 'Disc Amount', 'Discount Amt', 'Disc Amt', 'Discount', 'Disc', 'Discount Rs'],
};
// Headers lose their % when matched ("Discount %" reads as "Discount"), so a
// discount header with a % in it is renamed "Discount Percent" first (in the
// rows above the data: the header is among the first 8).
const PERCENT_HEAD = /^\s*disc(ount)?\.?\s*(%|\(%\)|in %)\s*$/i;
const percentHeaders = (input) => parseCsvOrRows(input).map((r, i) => (i < 8 && Array.isArray(r)
  ? r.map((c) => (PERCENT_HEAD.test(String(c ?? '')) ? 'Discount Percent' : c)) : r));
const PAYMENT_STATUSES = ['Unpaid', 'Partial', 'Paid'];

/**
 * CSV text -> purchase records ready for savePurchase.
 * opts: { profile, existing: [purchases] } - a bill already booked (same
 * supplier GSTIN or name, same invoice number) is skipped.
 * `inferInterstate(gstin)` (optional) fills Inter-state when the column is blank.
 */
export function purchaseCsvToRecords(input, { profile = {}, existing = [], inferInterstate = null } = {}) {
  const { records, colOf } = rowsToRecords(percentHeaders(input), PURCHASE_FIELDS);
  const errors = [];
  // v1.10.86 (#213) - say why, and what to do.
  if (wholeFileProblem(input, records, colOf, null)) {
    return { purchases: [], errors: [emptyImportMessage(input)], skipped: [], warnings: [] };
  }
  const order = dateOrderNote(records.map((r) => r.date));
  if (order.error) return { purchases: [], errors: [order.error], skipped: [], warnings: [] };
  const keyOf = (gstin, name, num) => `${(gstin || name || '').trim().toUpperCase()}::${String(num || '').trim().toUpperCase()}`;
  // A booked bill is found by GSTIN or by supplier name, so a CSV row that
  // leaves out the GSTIN still matches a bill saved with one.
  const booked = new Set((existing || []).flatMap((p) => [
    p.supplierGstin && keyOf(p.supplierGstin, '', p.invoiceNumber),
    p.supplierName && keyOf('', p.supplierName, p.invoiceNumber),
  ].filter(Boolean)));
  const isBooked = (r) => (r.supplierGstin && booked.has(keyOf(r.supplierGstin, '', r.invoiceNumber)))
    || (r.supplierName && booked.has(keyOf('', r.supplierName, r.invoiceNumber)));
  const groups = new Map();
  for (const r of records) {
    if (!r.invoiceNumber) { errors.push(`Row ${r._line}: no invoice number.`); continue; }
    if (!r.supplierName && !r.supplierGstin) { errors.push(`Row ${r._line}: no supplier name or GSTIN.`); continue; }
    const key = keyOf(r.supplierGstin, r.supplierName, r.invoiceNumber);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const purchases = [];
  const skipped = [];
  for (const rows of groups.values()) {
    const head = rows[0];
    const label = `${head.supplierName || head.supplierGstin} ${head.invoiceNumber}`;
    const fail = (msg) => errors.push(`Bill ${label}: ${msg}`);
    if (isBooked(head)) { skipped.push(label); continue; }
    const date = toIsoDate(head.date);
    if (!date) { fail(`date "${head.date || ''}" is not a date (use YYYY-MM-DD or DD-MM-YYYY).`); continue; }
    const items = [];
    let bad = false;
    for (const r of rows) {
      const quantity = toNum(r.quantity, 1);
      const rate = toNum(r.rate, NaN);
      const taxPercent = toNum(r.taxPercent, 0);
      const cessPercent = toNum(r.cessPercent, 0);
      if (!r.itemName) { fail(`row ${r._line} has no item name.`); bad = true; break; }
      // v1.10.86 (#213) - a return in the file says where returns go.
      if (quantity < 0) { fail(`row ${r._line}: returns (negative quantities) are not imported. Record them as a return to supplier on the bill (Purchases → bill → Return to supplier).`); bad = true; break; }
      if (![quantity, rate, taxPercent, cessPercent].every((v) => Number.isFinite(v) && v >= 0) || taxPercent > 100) {
        fail(`row ${r._line}: quantity, rate, GST % and cess % must be numbers, 0 or more.`); bad = true; break;
      }
      const expiry = parseExpiry(r.expiry);
      if (expiry === null) { fail(`row ${r._line}: expiry "${r.expiry}" is not a month and year (use MM/YYYY, for example 03/2027).`); bad = true; break; }
      // v1.10.88 (#255) - MRP on any line; a discount off the line, before GST,
      // as the purchase form takes it (#171): a percent, else an amount. When a
      // file has both (one worked out from the other), the percent is used.
      const mrp = toNum(r.mrp, 0);
      const discPct = toNum(r.discountPercent, 0);
      const discAmt = toNum(r.discountAmount, 0);
      if (![mrp, discPct, discAmt].every((v) => Number.isFinite(v) && v >= 0)) {
        fail(`row ${r._line}: MRP and discount must be numbers, 0 or more.`); bad = true; break;
      }
      if (discPct > 100) { fail(`row ${r._line}: Discount Percent cannot be more than 100.`); bad = true; break; }
      if (!(discPct > 0) && discAmt > quantity * rate + 0.005) { fail(`row ${r._line}: Discount Amount is more than quantity x rate.`); bad = true; break; }
      const discount = discPct > 0 ? { discount: discPct, discountType: 'percent' } : { discount: discAmt, discountType: 'fixed' };
      items.push({ name: r.itemName, hsn: r.hsn || '', quantity, rate, taxPercent, cessPercent,
        ...lineDiscountFields(discount), ...(mrp > 0 ? { mrp } : {}),
        ...(r.batch ? { batch: r.batch } : {}), ...(r.batch && expiry ? { expiry } : {}) });
    }
    if (bad) continue;
    // Same arithmetic as the purchase form (v1.10.85: the shared purchaseTotals).
    const t = purchaseTotals(items);
    const gstin = (head.supplierGstin || '').toUpperCase();
    const inferred = head.interstate === '' && inferInterstate ? inferInterstate(gstin) : null;
    const status = PAYMENT_STATUSES.find((s) => s.toLowerCase() === String(head.paymentStatus || '').trim().toLowerCase()) || 'Unpaid';
    purchases.push({
      date,
      supplierName: head.supplierName || gstin,
      supplierAddress: head.supplierAddress || '',
      supplierGstin: gstin,
      invoiceNumber: head.invoiceNumber,
      ownerGstin: profile?.gstin || '',
      ownerName: profile?.businessName || '',
      items,
      totalAmount: t.total,
      totalTax: t.tax,
      taxableAmount: t.taxable,
      applyRoundOff: false,
      roundOff: 0,
      paymentStatus: status,
      interstate: typeof inferred === 'boolean' ? inferred : yes(head.interstate),
      note: head.note || '',
      importedAt: new Date().toISOString(),
    });
  }
  return { purchases, errors, skipped, warnings: order.warning ? [order.warning] : [] };
}

// Purchases -> CSV in the import's own columns (one row per item).
export function purchasesToCsv(purchases) {
  const lines = [toCsvLine(PURCHASE_COLUMNS)];
  for (const p of purchases || []) {
    for (const it of p.items || []) {
      lines.push(toCsvLine([
        p.invoiceNumber || '', p.date || '', p.supplierName || '', p.supplierGstin || '', p.supplierAddress || '',
        it.name || '', it.hsn || '', Number(it.quantity) || 0, Number(it.rate) || 0,
        // #255 - the line's own discount as it was typed (% or rupees); the share
        // of a discount on the whole bill is not a column, so it is left out.
        Number(it.mrp) > 0 ? Number(it.mrp) : '',
        it.discountType === 'percent' && Number(it.discount) > 0 ? Number(it.discount) : '',
        it.discountType !== 'percent' && Number(it.discount) > 0 ? Number(it.discount) : '',
        Number(it.taxPercent) || 0,
        Number(it.cessPercent) || 0, p.interstate ? 'Yes' : 'No', p.paymentStatus || 'Unpaid', p.note || '',
      ]));
    }
  }
  return lines.join('\n');
}

// Templates with one example bill, for the "Download template" buttons.
export const SALES_TEMPLATE = [
  toCsvLine(SALES_COLUMNS),
  toCsvLine(['INV/2026-27/0101', '2026-10-01', 'Tax Invoice', '2026-10-31', 'Sharma Traders', '27ABCDE1234F1Z5', 'Maharashtra', 'Shop 4, MG Road, Pune', 'India', '', 'Steel rod 8mm', '7214', 10, 'Kg', 72, 0, 18, 0, 'No', '', '', 'No']),
  toCsvLine(['INV/2026-27/0101', '2026-10-01', 'Tax Invoice', '2026-10-31', 'Sharma Traders', '27ABCDE1234F1Z5', 'Maharashtra', 'Shop 4, MG Road, Pune', 'India', '', 'Cutting charges', '998898', 1, 'Nos', 150, 0, 18, 0, 'No', '', '', 'No']),
].join('\n');
export const PURCHASE_TEMPLATE = [
  toCsvLine(PURCHASE_COLUMNS),
  toCsvLine(['SUP/552', '2026-10-03', 'Gupta Steel', '27AAACG1234K1Z2', 'Bhosari, Pune', 'Steel rod 8mm', '7214', 100, 60, '', '', '', 18, 0, 'No', 'Unpaid', '']),
  toCsvLine(['SUP/552', '2026-10-03', 'Gupta Steel', '27AAACG1234K1Z2', 'Bhosari, Pune', 'Hacksaw blade', '8202', 10, 50, 75, 10, '', 18, 0, 'No', 'Unpaid', '']),
].join('\n');

// #170 - items of imported invoices that are not yet in Products become
// products (name, HSN, unit, rate, GST, cess; stock 0), one per name, as the
// purchase import already does. Products already saved are never changed.
export function newProductsFromBills(bills, products = []) {
  const known = new Set(products.map((p) => String(p.name || '').trim().toLowerCase()));
  const out = [];
  for (const bill of bills) {
    for (const it of bill?.data?.items || []) {
      const name = String(it.name || '').trim();
      const key = name.toLowerCase();
      if (!name || known.has(key)) continue;
      known.add(key);
      out.push({ name, hsn: it.hsn || '', unit: it.unit || 'Nos', sellingPrice: it.rate, rate: it.rate,
        taxPercent: it.taxPercent, cessPercent: it.cessPercent || 0, stock: 0, description: '' });
    }
  }
  return out;
}

// v1.10.85 (#172, #179) - a Flipkart seller's orders report (Seller Hub ->
// Orders -> download; columns Order Id, FSN, Invoice No., Tracking ID...) as
// the generic sales table above. One row per order item:
// - Invoice Amount is the GST-inclusive amount the buyer was billed (it
//   includes Flipkart's contribution), so the rate is that / Quantity;
// - CGST / SGST / IGST hold the tax RATES ("NA" when not charged);
// - dates are mm/dd/yy; the order ID and the tracking ID (AWB) go into the
//   invoice's order details, and the courier is "Flipkart".
// Returned orders are imported as the sales they were; a note says how many,
// so the returns can be recorded as credit notes. null when not a Flipkart file.
export function marketplaceOrdersTable(input) {
  const table = Array.isArray(input) ? input : parseCsv(String(input || ''));
  const needed = ['FSN', 'Order Id', 'Tracking ID', 'Invoice No.'];
  const at = table.slice(0, 5).findIndex((r) => Array.isArray(r) && needed.every((h) => r.map((c) => String(c).trim()).includes(h)));
  if (at < 0) return null;
  const head = table[at].map((c) => String(c).trim());
  const get = (r, name) => { const i = head.indexOf(name); return i >= 0 ? String(r[i] ?? '').trim() : ''; };
  const num = (v) => { const n = Number(String(v).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0; };
  const dateCol = head.find((h) => /^Invoice Date/i.test(h)) || 'Invoice Date';
  const iso = (v) => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v);
    if (!m) return v;
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  };
  const out = [['Invoice Number', 'Invoice Date', 'Invoice Type', 'Client Name', 'Client State', 'Client Address', 'Place of Supply',
    'Item Name', 'HSN/SAC', 'Quantity', 'Rate', 'GST %', 'Prices Include Tax', 'Notes', 'Buyer Order No', 'Dispatch Doc No', 'Dispatched Through']];
  let returned = 0;
  for (const r of table.slice(at + 1)) {
    if (!Array.isArray(r) || !get(r, 'Invoice No.')) continue;
    const qty = num(get(r, 'Quantity')) || 1;
    const igst = num(get(r, 'IGST'));
    const gst = igst > 0 ? igst : num(get(r, 'CGST')) + num(get(r, 'SGST'));
    const state = get(r, 'Order State');
    if (/return/i.test(state)) returned += 1;
    const address = [get(r, 'Address Line 1'), get(r, 'Address Line 2'), get(r, 'City'), get(r, 'PIN Code')].filter(Boolean).join(', ');
    out.push([
      get(r, 'Invoice No.'), iso(get(r, dateCol)), 'tax-invoice', get(r, 'Buyer name') || get(r, 'Ship to name') || 'Flipkart customer',
      get(r, 'State'), address, get(r, 'State'),
      get(r, 'Product') || get(r, 'SKU'), get(r, 'HSN CODE'), String(qty),
      String(Math.round((num(get(r, 'Invoice Amount')) / qty) * 100) / 100), String(gst), 'Yes',
      `Flipkart order ${get(r, 'Order Id')}${state ? ` (${state})` : ''}`,
      get(r, 'Order Id'), get(r, 'Tracking ID'), 'Flipkart',
    ]);
  }
  // v1.10.86 (#197) - each note says how to record a return: scan its label on the Dashboard.
  const notes = ['Flipkart orders report: each order is imported as a tax invoice, with its order ID and tracking ID (AWB) in the order details. Returned parcel? Scan its label in the Dashboard search box.'];
  if (returned) notes.push(`${returned} order${returned === 1 ? ' was' : 's were'} returned or have a return requested: they are imported as the sales they were. Record each return as a Credit Note: scan its label (or type its order ID) in the Dashboard search box and click Return / credit note.`);
  return { table: out, source: 'Flipkart', notes };
}
