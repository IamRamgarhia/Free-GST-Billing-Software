// v1.10.88 (#229, #192) - batch number and expiry, for medicine businesses
// (Settings -> Features -> Batch and expiry; off unless switched on).
//
// Batch stock is NOT stored anywhere. It is worked out from the documents
// that already move stock: a purchase line adds to its batch, an invoice or
// challan line takes from it, a credit note line puts back and a debit note
// line takes out. Each bill's sign comes from its own stock record
// (appliedStock), so a cancelled, deleted, converted or edited bill counts
// exactly what it did to product stock - never twice. Whatever of a
// product's stock no batch accounts for (stock from before the switch, typed
// in by hand, adjusted, made) is "Unbatched", and sellable.
//
// A line keeps `batch` (as typed) and `expiry` ('YYYY-MM', the month printed
// on the pack); a purchase line may keep `mrp` too. Pure: no React, no
// storage (tested in scripts/batch-stock-test.mjs).
import { appliedStock, baseQty, stockQty, lineFactor, roundQty, toLocalIsoDate } from '../utils.js';
import { lineFinder } from './purchaseStock.js';

export const BATCH_MODULE = 'batches';
export const UNBATCHED = 'Unbatched';
export const DEFAULT_EXPIRY_DAYS = 90;

const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
// "b 12 " and "B 12" are the same batch.
export const batchKey = (b) => clean(b).toUpperCase();
export const tracksBatches = (p) => !!p?.trackBatches && p?.kind !== 'service';

// ---- Expiry: 'YYYY-MM' ----
// Typed as 03/27, 3/2027, 03-2027, 31/03/2027, 2027-03 or 2027-03-31.
// '' when blank, null when it cannot be read.
export function parseExpiry(text) {
  const s = clean(text);
  if (!s) return '';
  let m = s.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/);
  let y; let mo;
  if (m) { y = Number(m[1]); mo = Number(m[2]); } else {
    m = s.match(/^(?:\d{1,2}[-/.])?(\d{1,2})[-/.](\d{2}|\d{4})$/);
    if (!m) return null;
    mo = Number(m[1]); y = Number(m[2]);
    if (y < 100) y += 2000;
  }
  if (mo < 1 || mo > 12 || y < 2000 || y > 2099) return null;
  return `${y}-${String(mo).padStart(2, '0')}`;
}
// 'YYYY-MM' -> '03/2027' (as on the pack).
export const expiryText = (ym) => (/^\d{4}-\d{2}$/.test(String(ym || '')) ? `${ym.slice(5, 7)}/${ym.slice(0, 4)}` : '');
// Medicine marked EXP 03/2027 can be sold until the end of March 2027.
export const isExpired = (ym, today = toLocalIsoDate(new Date())) => !!ym && ym < String(today).slice(0, 7);
// Days from today to the last day of the expiry month (negative once expired).
export function daysToExpiry(ym, today = toLocalIsoDate(new Date())) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return null;
  const [y, m] = ym.split('-').map(Number);
  const end = Date.UTC(y, m, 0); // day 0 of the next month = the last day
  const [ty, tm, td] = String(today).split('-').map(Number);
  return Math.round((end - Date.UTC(ty, tm - 1, td)) / 86400000);
}

// The batch fields a copied line keeps (none for a line without a batch).
export const batchLineFields = (it) => ({
  ...(clean(it?.batch) ? { batch: clean(it.batch) } : {}),
  ...(it?.expiry ? { expiry: it.expiry } : {}),
});

// ---- Batch stock ----
// Every document's effect on each batch of each batch-tracked product:
// { byProduct: Map(productId -> Map(batchKey -> { batch, expiry, mrp, qty })),
//   held: Map(productId -> qty) }.
// `asOf` (YYYY-MM-DD) counts only documents dated on or before it (the stock
// report). `excludeBillId` leaves out the invoice being edited, so its lines
// see the stock they can take; `held` is what that bill did to each product.
// It may be a list: an invoice that takes over a sales order's challans
// leaves out those challans too.
export function batchMoves({ products = [], bills = [], purchases = [], debitNotes = [], asOf = '', excludeBillId = null } = {}) {
  const tracked = (products || []).filter(tracksBatches);
  const ids = new Set(tracked.map((p) => p.id));
  const byProduct = new Map();
  const held = new Map();
  const after = (date) => asOf && (!date || String(date).slice(0, 10) > asOf);
  const skip = new Set([].concat(excludeBillId ?? []).filter(Boolean));
  const add = (pid, it, qty, fromPurchase) => {
    const key = batchKey(it.batch);
    if (!key || !qty) return;
    if (!byProduct.has(pid)) byProduct.set(pid, new Map());
    const map = byProduct.get(pid);
    const row = map.get(key) || { batch: clean(it.batch), expiry: '', mrp: 0, qty: 0 };
    // The purchase bill says what the expiry and MRP are; a sale line only fills a gap.
    const expiry = fromPurchase ? (it.expiry || row.expiry) : (row.expiry || it.expiry || '');
    const mrp = fromPurchase && Number(it.mrp) > 0 ? Number(it.mrp) : row.mrp;
    map.set(key, { ...row, expiry, mrp, qty: roundQty(row.qty + qty) });
  };
  if (!ids.size) return { byProduct, held };
  const findLine = lineFinder(products); // v1.10.90 (speed) - the lookups made once
  for (const pur of purchases || []) {
    if (after(pur?.date)) continue;
    for (const it of pur?.items || []) {
      // Matched as saving the bill matched it (productId, then name), so the
      // batch lands on the product whose stock the line moved.
      const prod = findLine(it);
      if (prod && ids.has(prod.id)) add(prod.id, it, stockQty(it), true); // v1.10.90 (#276) free units too, as product stock
    }
  }
  // Invoices, challans and credit notes: the sign of the bill's own stock record.
  const fromRecord = (items, applied, onLine) => {
    for (const it of items || []) {
      const change = Number(applied[it?.productId]) || 0;
      // #240 - a damaged, wrong, used, missing or lost return goes back to no
      // batch (stockEffect leaves it out); only credit notes put stock back.
      if (change > 0 && (it?.returnCondition ?? 'Good') !== 'Good') continue;
      if (ids.has(it?.productId) && change) onLine(it, Math.sign(change) * stockQty(it));
    }
  };
  for (const b of bills || []) {
    if (!b?.data || after(b.invoiceDate)) continue;
    const applied = appliedStock(b);
    if (skip.has(b.id)) {
      for (const [pid, q] of Object.entries(applied)) if (ids.has(pid)) held.set(pid, roundQty((held.get(pid) || 0) + (Number(q) || 0)));
      continue;
    }
    fromRecord(b.data.items, applied, (it, q) => add(it.productId, it, q, false));
  }
  // Debit notes: their lines find the product as their stock record did (debitNoteStock).
  for (const dn of debitNotes || []) {
    if (!dn || dn.cancelled || after(dn.date)) continue;
    const applied = dn.stockApplied || {};
    for (const it of dn.items || []) {
      const prod = findLine(it);
      if (prod && ids.has(prod.id) && Number(applied[prod.id])) add(prod.id, it, Math.sign(Number(applied[prod.id])) * stockQty(it), false);
    }
  }
  return { byProduct, held };
}

// Named batches first by expiry (undated after them), Unbatched last.
const byExpiry = (a, b) => (a.unbatched - b.unbatched)
  || ((a.expiry ? 0 : 1) - (b.expiry ? 0 : 1))
  || String(a.expiry).localeCompare(String(b.expiry))
  || String(a.batch).localeCompare(String(b.batch));

// One product's batches: [{ key, batch, expiry, mrp, qty, unbatched }]. The
// Unbatched row is the stock no batch accounts for (shown while it is not 0).
// `stock` defaults to the product's own (the stock report passes its closing
// stock). The rows always add up to that stock.
export function productBatches(product, moves, stock = product?.stock) {
  if (!product) return [];
  const map = moves?.byProduct?.get(product.id) || new Map();
  const named = [...map.entries()].map(([key, r]) => ({ key, ...r, unbatched: false }));
  const total = roundQty((Number(stock) || 0) - (Number(moves?.held?.get(product.id)) || 0));
  const rest = roundQty(total - named.reduce((s, r) => s + r.qty, 0));
  const rows = rest ? [...named, { key: '', batch: UNBATCHED, expiry: '', mrp: 0, qty: rest, unbatched: true }] : named;
  return rows.sort(byExpiry);
}

// First expiry, first out: the earliest-expiring batch with stock that has
// not expired; else Unbatched stock; else null (the line stays Unbatched).
export function pickBatch(rows, today = toLocalIsoDate(new Date())) {
  const list = rows || [];
  return list.find((r) => !r.unbatched && r.qty > 0 && !isExpired(r.expiry, today))
    || list.find((r) => r.unbatched && r.qty > 0)
    || null;
}

// The fields a line gets when this batch is picked ('' = Unbatched). The
// batch's MRP (from its purchase bill) replaces the line's MRP when it has one.
export const lineWithBatch = (line, row) => {
  const next = { ...line, batch: row && !row.unbatched ? row.batch : '', expiry: row && !row.unbatched ? row.expiry || '' : '' };
  return row && Number(row.mrp) > 0 ? { ...next, mrp: Number(row.mrp) } : next;
};

// v1.10.88 (#229) - a delivery challan made from a sales order: each line of
// a batch-tracked product with no batch yet starts on the batch that expires
// first (pickBatch's rule: stock left, not expired), split across the next
// ones when it does not hold it all; whatever no batch holds stays Unbatched.
// A split line keeps its order line (orderLine) so the order adds up.
// `rowsOf(productId)` gives productBatches (null for a product without).
export function splitByBatch(items, rowsOf, today = toLocalIsoDate(new Date())) {
  const used = new Map(); // two lines of one product share its batches
  return (items || []).flatMap((it) => {
    const rows = it?.productId && !batchKey(it.batch) ? rowsOf(it.productId) : null;
    if (!rows) return [it];
    let left = baseQty(it);
    const parts = [];
    for (const r of rows) {
      const k = `${it.productId}|${r.key}`;
      const free = roundQty(r.qty - (used.get(k) || 0));
      if (left <= 0 || r.unbatched || !(free > 0) || isExpired(r.expiry, today)) continue;
      const q = Math.min(left, free);
      used.set(k, roundQty((used.get(k) || 0) + q));
      parts.push([r, q]);
      left = roundQty(left - q);
    }
    if (!parts.length) return [it];
    if (left > 0) parts.push([null, left]);
    return parts.map(([r, q], n) => ({
      ...lineWithBatch(it, r),
      ...(n && it.id ? { id: `${it.id}-${n}`, orderLine: it.orderLine || it.id } : {}),
      quantity: roundQty(q / lineFactor(it)),
    }));
  });
}

// v1.10.88 - a gentle warning (never a block) when a sale or challan takes
// more from a batch than it has left: { lineId: 'Only 3 left in batch B12.' }.
// `rowsOf(productId)` gives productBatches with this bill counted back (null
// for a product without batches). Lines of the bill on the same batch count
// together, in the base unit (2 boxes of 10 = 20).
export function batchShortfalls(items, rowsOf) {
  const keyOf = (it) => `${it.productId}|${batchKey(it.batch)}`;
  const lines = (items || []).filter((it) => it?.productId && stockQty(it) > 0 && rowsOf(it.productId));
  const taken = new Map();
  for (const it of lines) taken.set(keyOf(it), roundQty((taken.get(keyOf(it)) || 0) + stockQty(it)));
  const out = {};
  for (const it of lines) {
    const row = rowsOf(it.productId).find((r) => r.key === batchKey(it.batch));
    const left = Math.max(0, row ? row.qty : 0);
    if (taken.get(keyOf(it)) > left) out[it.id] = `Only ${left} left in ${batchKey(it.batch) ? `batch ${row?.batch || clean(it.batch)}` : UNBATCHED}.`;
  }
  return out;
}

// The bell: batches with stock left that expire within `days`, and those
// already expired. Soonest first.
export function expiryAlerts(products, moves, { days = DEFAULT_EXPIRY_DAYS, today = toLocalIsoDate(new Date()) } = {}) {
  const expiring = [];
  const expired = [];
  for (const p of (products || []).filter(tracksBatches)) {
    for (const r of productBatches(p, moves)) {
      if (r.unbatched || !(r.qty > 0) || !r.expiry) continue;
      const left = daysToExpiry(r.expiry, today);
      const row = { productId: p.id, name: p.name || '', batch: r.batch, expiry: r.expiry, qty: r.qty, days: left };
      if (isExpired(r.expiry, today)) expired.push(row);
      else if (left <= Number(days)) expiring.push(row);
    }
  }
  const soonest = (a, b) => String(a.expiry).localeCompare(String(b.expiry)) || a.name.localeCompare(b.name);
  return { expiring: expiring.sort(soonest), expired: expired.sort(soonest) };
}

// "B12 · Exp 03/2027", for small print under a line.
export const batchNote = (it) => [
  clean(it?.batch) ? `Batch ${clean(it.batch)}` : '',
  expiryText(it?.expiry) ? `Exp ${expiryText(it.expiry)}` : '',
].filter(Boolean).join(' · ');
