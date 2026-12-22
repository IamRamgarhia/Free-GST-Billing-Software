// v1.10.90 (#311) - IMEI / serial stock, for mobile shops: every serial number
// or IMEI on a purchase bill line (serialNo, #160) followed through the
// invoices (serialNo on a sales line, #319), credit notes and debit notes.
//   In stock  bought and not sold, or returned Good by the client;
//   Sold      the last thing that happened to it was a sale;
//   Returned by client   returned by the client not Good;
//   Returned to supplier on a debit note (v1.10.90: its number, supplier, date).
// Serials are matched trimmed and in any capitals; one box holds several,
// split on commas or new lines. Worked out in one pass over the documents
// (the screens memoise it). Pure: no React, no storage
// (scripts/imei-stock-test.mjs).
import { salesSign, calculateLineItemTax, formatShortDate } from '../utils.js';
import { purchaseUnitCost } from './purchaseOrders.js';
import { productKey } from './purchaseStock.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const splitSerials = (s) => String(s ?? '').split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
export const serialKey = (s) => String(s ?? '').trim().toLowerCase();
// Same day: bought, then sold, then returned.
const ORDER = { buy: 0, sell: 1, cn: 2, dn: 3 };
export const SERIAL_STATUS = { in: 'In stock', sold: 'Sold', returned: 'Returned by client', supplier: 'Returned to supplier' };

const backNote = (e) => (e.kind === 'dn'
  ? `Returned to ${e.party || 'the supplier'} on ${e.docNo || 'a debit note'}${e.date ? `, ${formatShortDate(e.date)}` : ''}`
  : `Returned by the client on ${e.docNo || 'a credit note'}${e.good ? '' : ` (${e.condition})`}`);

// One row per serial: { key, serial, product, productId, bought, supplier,
// purchaseNo, purchaseId, boughtOn, cost, status, sale, back, notes }.
// sale / back: the last sale and the last return ({ docNo, docId, party,
// date, price }), or null. A serial sold but on no purchase bill is listed
// too (bought: false).
export function serialStock({ purchases = [], bills = [], debitNotes = [] } = {}) {
  const events = new Map();
  const add = (serial, ev) => {
    const k = serialKey(serial);
    const list = events.get(k);
    if (list) list.push({ ...ev, serial }); else events.set(k, [{ ...ev, serial }]);
  };
  for (const p of purchases || []) {
    for (const it of p?.items || []) {
      for (const s of splitSerials(it?.serialNo)) {
        add(s, { kind: 'buy', date: p.date || '', product: it.name || '', productId: it.productId || '',
          party: p.supplierName || '', docNo: p.invoiceNumber || '', docId: p.id, price: r2(purchaseUnitCost(it)) });
      }
    }
  }
  for (const b of bills || []) {
    const sign = salesSign(b);
    if (!sign) continue; // quotes, challans, cancelled
    const incl = !!(b.data?.totals?.taxInclusive ?? b.data?.taxInclusive);
    for (const it of b.data?.items || []) {
      const serials = splitSerials(it?.serialNo);
      if (!serials.length) continue;
      const q = Number(it.quantity) || 0;
      const price = q > 0 ? r2(calculateLineItemTax(it, incl).afterDiscount / q) : 0;
      const condition = it.returnCondition || 'Good';
      for (const s of serials) {
        add(s, { kind: sign > 0 ? 'sell' : 'cn', date: b.invoiceDate || '', product: it.name || '', productId: it.productId || '',
          party: b.clientName || b.data?.client?.name || '', docNo: b.invoiceNumber || b.id || '', docId: b.id, price,
          condition, good: condition === 'Good' });
      }
    }
  }
  // v1.10.90 - the serials on debit note lines (returned to the supplier).
  for (const dn of debitNotes || []) {
    if (!dn || dn.cancelled) continue;
    for (const it of dn.items || []) {
      for (const s of splitSerials(it?.serialNo)) {
        add(s, { kind: 'dn', date: dn.date || '', product: it.name || '', productId: it.productId || '',
          party: dn.supplierName || '', docNo: dn.dnNumber || '', docId: dn.id });
      }
    }
  }
  const rows = [];
  for (const [key, list] of events) {
    list.sort((a, b) => String(a.date).localeCompare(String(b.date)) || ORDER[a.kind] - ORDER[b.kind]);
    let status = 'in', buy = null, sale = null, back = null, buys = 0, soldTwice = false;
    for (const e of list) {
      if (e.kind === 'buy') { buys += 1; buy = e; back = null; status = 'in'; }
      else if (e.kind === 'sell') { soldTwice = soldTwice || status === 'sold'; sale = e; back = null; status = 'sold'; }
      else { back = e; status = e.kind === 'dn' ? 'supplier' : e.good ? 'in' : 'returned'; }
    }
    const first = buy || list[0];
    const notes = [
      back ? backNote(back) : '',
      buy ? '' : 'Not on any purchase bill',
      buys > 1 ? `On ${buys} purchase bills` : '',
      soldTwice ? 'Sold twice' : '',
    ].filter(Boolean);
    rows.push({
      key, serial: first.serial, product: first.product, productId: first.productId, bought: !!buy,
      supplier: buy?.party || '', purchaseNo: buy?.docNo || '', purchaseId: buy?.docId || null, boughtOn: buy?.date || '', cost: buy ? buy.price : null,
      status, sale, back, notes,
    });
  }
  return rows.sort((a, b) => a.product.localeCompare(b.product) || a.serial.localeCompare(b.serial));
}

// Search box: serial, product, supplier, client or a bill number.
export const serialRowMatches = (row, query) => {
  const q = serialKey(query);
  if (!q) return true;
  return [row.serial, row.product, row.supplier, row.purchaseNo, row.sale?.party, row.sale?.docNo, row.back?.docNo]
    .some((v) => String(v || '').toLowerCase().includes(q));
};

// How many of each product are in stock, sold, returned by the client and returned to the supplier.
export function serialCounts(rows) {
  const by = new Map();
  for (const r of rows || []) {
    const name = r.product || '-';
    const c = by.get(name) || { product: name, in: 0, sold: 0, returned: 0, supplier: 0, total: 0 };
    by.set(name, { ...c, [r.status]: c[r.status] + 1, total: c.total + 1 });
  }
  return [...by.values()].sort((a, b) => a.product.localeCompare(b.product));
}

// ---- While billing ----
const productKeys = (it) => [it?.productId ? `id:${it.productId}` : '', `name:${productKey(it?.name)}`].filter((k) => k && k !== 'name:'); // (no id: no '' key, which matched every line with no id)

// The lookups the invoice editor needs: in-stock serials by product, every
// serial by key, and the products whose purchases carry serials.
export function serialIndex(rows) {
  const inStock = new Map();
  const byKey = new Map();
  const tracked = new Set();
  for (const r of rows || []) {
    byKey.set(r.key, r);
    if (!r.bought) continue;
    const keys = productKeys({ productId: r.productId, name: r.product });
    for (const k of keys) tracked.add(k);
    if (r.status !== 'in') continue;
    for (const k of keys) { if (!inStock.has(k)) inStock.set(k, []); inStock.get(k).push(r.serial); } // built here, so pushed (thousands of one model)
  }
  return { inStock, byKey, tracked };
}

// The text after the last comma / new line, while it is still being typed.
const typingPart = (text) => (/[\n,]\s*$/.test(String(text || '')) ? '' : serialKey(splitSerials(text).pop()));

// In-stock serials of this line's product that no line of the invoice has
// yet (used: Set of serial keys on the invoice), narrowed to the one being
// typed.
export function serialChoicesFor(index, item, used = new Set()) {
  if (!index || !item) return [];
  const all = [...new Set(productKeys(item).flatMap((k) => index.inStock.get(k) || []))];
  const part = typingPart(item.serialNo);
  return all.filter((s) => !used.has(serialKey(s)) && (!part || serialKey(s).includes(part)));
}

// The box's text with a picked serial: it replaces the part being typed when
// that part is in it, else goes at the end.
export function withSerialPicked(text, serial) {
  const list = splitSerials(text);
  const part = typingPart(text);
  if (part && serialKey(serial).includes(part)) list.pop();
  return [...list, serial].join(', ');
}

// A warning for a sales line, '' when all is well (never blocks): a serial
// already sold, sent back or returned damaged, typed twice on the invoice
// (counts: Map key -> times on the invoice), or not on any purchase bill of
// a product whose purchases carry serials.
export function serialWarning(index, item, counts = new Map()) {
  if (!index || !item) return '';
  const tracked = productKeys(item).some((k) => index.tracked.has(k));
  const out = [];
  for (const s of splitSerials(item.serialNo)) {
    const k = serialKey(s);
    const r = index.byKey.get(k);
    if (r?.status === 'sold') out.push(`${s} was already sold on ${r.sale.docNo}${r.sale.party ? ` to ${r.sale.party}` : ''}`);
    else if (r?.status === 'returned' || r?.status === 'supplier') out.push(`${s}: ${backNote(r.back)}`);
    else if (!r?.bought && tracked) out.push(`${s} is not on any purchase bill`);
    if ((counts.get(k) || 0) > 1) out.push(`${s} is typed more than once on this invoice`);
  }
  return [...new Set(out)].join('. ');
}

// Map serial key -> times on these lines.
export function serialCountsOn(items) {
  const m = new Map();
  for (const it of items || []) for (const s of splitSerials(it?.serialNo)) m.set(serialKey(s), (m.get(serialKey(s)) || 0) + 1);
  return m;
}

// ---- v1.10.90 (#311) A part return on a credit note ----
// A credit note made from an invoice copies the line's serials. With fewer
// going back than on the line: the first `qty` of them (whole units); the
// text as it is when they fit or the quantity is not a number above 0.
export function serialsForQty(text, qty) {
  const list = splitSerials(text);
  const n = Math.floor(Number(qty));
  if (!(Number(qty) > 0) || list.length <= n) return text;
  return list.slice(0, n).join(', ');
}
// The serials of the invoice line (fromText) not on the credit note line: offered to swap in.
export function returnSerialChoices(fromText, item) {
  const on = new Set(splitSerials(item?.serialNo).map(serialKey));
  return splitSerials(fromText).filter((s) => !on.has(serialKey(s)));
}
// '' unless the line has more serials than its quantity.
export function returnSerialWarning(item) {
  const n = splitSerials(item?.serialNo).length;
  const q = Number(item?.quantity) || 0;
  return n > q ? `${n} serial numbers for ${q} going back: keep only the ones coming back` : '';
}
