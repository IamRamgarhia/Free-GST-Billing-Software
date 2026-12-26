// v1.10.88 - hints under an invoice line (New Invoice): the rate this client
// was last billed for the product, the stock left against the quantity, and
// HSN codes whose description matches the item's name. Pure (no React, no
// fetch), so scripts/line-hints-test.mjs runs them in Node.
import { clientKey, belongsToProfile, countsAsSales, trackedStock, stockQty, freeQtyOf, lineFactor } from '../utils.js';
import { billCurrency } from './fx.js';
import { isKit, kitAvailable } from './manufacturing.js';
import { HSN_RATES, SAC_RATES } from './hsnRates.js';

// The latest sale to this client of this product (same product, else same
// name; same unit, currency and "prices include tax"): { rate, date, invoiceNumber } or null.
// Cancelled invoices, quotations, challans and other businesses' bills are left out.
export function lastBilledRate({ bills, clientName, productId, name, unit, currency, taxInclusive, excludeId, profile }) {
  const who = clientKey(clientName);
  const what = clientKey(name);
  if (!who || (!productId && !what)) return null;
  let best = null;
  for (const b of bills || []) {
    if (b.id === excludeId || clientKey(b.clientName) !== who || !countsAsSales(b)) continue;
    if (!belongsToProfile(b, profile) || billCurrency(b) !== (currency || 'INR')) continue;
    if (!!b.data?.taxInclusive !== !!taxInclusive) continue;
    const date = String(b.invoiceDate || b.data?.details?.invoiceDate || '');
    if (best && date < best.date) continue;
    const line = (b.data?.items || []).find((it) => Number(it.rate) > 0
      && (it.unit || '') === (unit || '')
      && (productId ? it.productId === productId : clientKey(it.name) === what));
    if (line) best = { rate: Number(line.rate), date, invoiceNumber: b.invoiceNumber || b.id || '' };
  }
  return best;
}

// v1.10.90 (#312) - past sale prices of the products on an invoice, in one
// pass over the bills already loaded: Map(`productId|unit` -> sales, newest
// first: { date, client, qty, rate, invoiceNumber }). Same rules as
// lastBilledRate (sales only, this business, same currency and "prices
// include tax", same unit). `keys`: the `productId|unit` keys on the invoice.
export function salePriceHistory({ bills, keys, currency, taxInclusive, excludeId, profile }) {
  const out = new Map([...new Set(keys || [])].map((k) => [k, []]));
  if (!out.size) return out;
  for (const b of bills || []) {
    if (b.id === excludeId || !countsAsSales(b) || !belongsToProfile(b, profile)) continue;
    if (billCurrency(b) !== (currency || 'INR') || !!b.data?.taxInclusive !== !!taxInclusive) continue;
    const date = String(b.invoiceDate || b.data?.details?.invoiceDate || '');
    for (const it of b.data?.items || []) {
      const list = it.productId && Number(it.rate) > 0 && out.get(`${it.productId}|${it.unit || ''}`);
      if (list) list.push({ date, client: b.clientName || '', qty: Number(it.quantity) || 0, rate: Number(it.rate), invoiceNumber: b.invoiceNumber || b.id || '' });
    }
  }
  for (const list of out.values()) list.sort((a, b) => b.date.localeCompare(a.date));
  return out;
}

// The last `max` of those sales, this client's first (each part newest first).
export function recentPrices(sales, clientName, max = 5) {
  const who = clientKey(clientName);
  const theirs = who ? (sales || []).filter((s) => clientKey(s.client) === who) : [];
  const others = (sales || []).filter((s) => !theirs.includes(s));
  return [...theirs, ...others].slice(0, max).map((s) => ({ ...s, theirs: theirs.includes(s) }));
}

// Document types that take stock out: sales and delivery challans (as STOCK_SIGN in utils.js).
const TAKES_STOCK = ['tax-invoice', 'bill-of-supply', 'composition', 'delivery-challan'];

// The stock a picked product has against this line: { stock, need, short } or
// null for a service or a product whose stock is not counted. A kit counts
// how many its items allow. `applied`: what the saved invoice being edited
// already took out (appliedStock), put back so the line is not counted twice.
// ponytail: per line; two lines of one product are each checked alone.
export function lineStock({ item, product, products, invoiceType, applied }) {
  if (!product) return null;
  const kit = isKit(product);
  let stock = kit ? kitAvailable(product, products) : trackedStock(product);
  if (stock === null || stock === undefined) return null;
  if (!kit) stock = Math.round((stock - (Number(applied?.[product.id]) || 0)) * 1000) / 1000;
  const need = kit ? (Number(item?.quantity) || 0) + freeQtyOf(item) : stockQty(item); // v1.10.90 (#276) free units leave too
  return { stock, need, short: TAKES_STOCK.includes(invoiceType || 'tax-invoice') && need > stock + 1e-9, perUnit: lineFactor(item) };
}

// Up to `max` HSN / SAC codes whose description shares a word with the item
// name ("Steel chair" -> 9401 Seats, chairs, sofas). A hint to click, never filled.
const STOP = new Set(['and', 'the', 'for', 'with', 'other', 'others', 'all', 'any', 'etc', 'new', 'per', 'set', 'pack',
  'packed', 'packaged', 'loose', 'labelled', 'fresh', 'piece', 'pieces', 'pcs', 'nos', 'above', 'small', 'big', 'large',
  'parts', 'accessories', 'services', 'service', 'articles', 'goods', 'items', 'item', 'most', 'rate', 'pre']);
const words = (s) => String(s || '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3 && !STOP.has(w));
const stem = (w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const sameWord = (a, b) => {
  const x = stem(a); const y = stem(b);
  return x === y || (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x)));
};

export function hsnSuggestions(name, max = 3) {
  const typed = [...new Set(words(name))];
  if (!typed.length) return [];
  const all = [...Object.entries(HSN_RATES), ...Object.entries(SAC_RATES)];
  return all
    .map(([code, e], i) => {
      const label = words(e.label);
      return { code, label: e.label, i, score: typed.filter((t) => label.some((w) => sameWord(t, w))).length };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .map(({ code, label }) => ({ code, label }));
}
