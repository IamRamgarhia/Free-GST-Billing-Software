// v1.10.90 (#283, #318 point 6) - Product history: every stock move of one
// product over a period (purchases, sales, sale returns, challans, purchase
// returns, production and stock adjustments), oldest first, with the stock
// after each, its value and the average cost of one unit.
//
// No second stock engine: the stock at the start is closingStock (products.js)
// the day before, and each move is the same record closingStock works back
// through (a purchase line, a bill's appliedStock, a stockApplied record), so
// the last row's stock is the Stock report's closing stock for that day.
//
// Average cost is the moving average: a purchase (or goods made here) at a
// known price mixes into it; everything else moves the stock at the average
// it already has. It starts at the product's purchase price, as the Stock
// report values it. Pure (tested in scripts/product-history-test.mjs).
import { appliedStock, isCancelledBill, baseQty, lineFactor, calculateLineItemTax, roundQty } from '../utils.js';
import { closingStock, stockValueOf, businessMoves } from './products.js';
import { purchaseUnitCost } from './purchaseOrders.js';
import { reasonLabel } from './stock.js';
import { billRate } from './fx.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const nameKey = (s) => String(s || '').trim().toLowerCase();

// The day before a YYYY-MM-DD date.
const dayBefore = (d) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
};

const BILL_LABEL = { 'credit-note': 'Sale return', 'delivery-challan': 'Delivery challan' };

// The moves of one product, each { date, at, type, ref, party, qty (+ in / - out), price | null, priced }.
function movesOf(id, { products, bills, purchases, productions, debitNotes, adjustments }, inRange, base) {
  const byName = new Map((products || []).map((p) => [nameKey(p.name), p.id]));
  const moves = [];
  for (const pur of purchases || []) {
    if (!pur?.date || !inRange(pur.date)) continue;
    let qty = 0; let value = 0;
    for (const it of pur.items || []) {
      if ((it.productId || byName.get(nameKey(it.name))) !== id) continue;
      const q = baseQty(it);
      qty += q;
      value += q * (purchaseUnitCost(it) / lineFactor(it)); // per base unit, after its discount
    }
    if (qty) moves.push({ date: pur.date, at: pur.createdAt || '', type: 'Purchase', ref: pur.invoiceNumber || '', party: pur.supplierName || '', qty, price: value / qty, priced: true });
  }
  for (const b of bills || []) {
    if (!b?.invoiceDate || !inRange(b.invoiceDate) || isCancelledBill(b)) continue;
    const qty = Number(appliedStock(b)[id]) || 0;
    if (!qty) continue;
    // The rate before tax, after discount, per base unit (lines of this product; a kit's items have none).
    const incl = !!(b.data?.totals?.taxInclusive ?? b.data?.taxInclusive);
    let q = 0; let value = 0;
    for (const it of b.data?.items || []) {
      if (it.productId !== id || (Array.isArray(it.kitItems) && it.kitItems.length)) continue;
      q += baseQty(it);
      value += calculateLineItemTax(it, incl).afterDiscount;
    }
    const rate = billRate(b, base);
    moves.push({
      date: b.invoiceDate, at: b.createdAt || '', type: BILL_LABEL[b.invoiceType] || 'Sale', ref: b.invoiceNumber || b.id || '',
      party: b.clientName || b.data?.client?.name || '', qty, price: q && rate ? (value * rate) / q : null, priced: false,
    });
  }
  for (const pr of productions || []) {
    const qty = Number(pr?.stockApplied?.[id]) || 0;
    if (!qty || !pr.date || !inRange(pr.date)) continue;
    const made = qty > 0 && pr.productId === id;
    moves.push({
      date: pr.date, at: pr.createdAt || '', type: made ? 'Made' : 'Used to make', ref: made ? '' : (pr.productName || ''), party: '',
      qty, price: made && Number(pr.cost) > 0 && Number(pr.qty) > 0 ? Number(pr.cost) / Number(pr.qty) : null, priced: made,
    });
  }
  for (const dn of debitNotes || []) {
    const qty = Number(dn?.stockApplied?.[id]) || 0;
    if (qty && dn.date && inRange(dn.date)) moves.push({ date: dn.date, at: dn.createdAt || '', type: 'Purchase return', ref: dn.dnNumber || '', party: dn.supplierName || '', qty, price: null, priced: false });
  }
  for (const a of adjustments || []) {
    const qty = Number(a?.stockApplied?.[id]) || 0;
    if (qty && a.date && inRange(a.date)) moves.push({ date: a.date, at: a.createdAt || '', type: `Adjustment: ${reasonLabel(a.reason)}`, ref: a.note || '', party: '', qty, price: null, priced: false });
  }
  return moves.sort((x, y) => x.date.localeCompare(y.date) || String(x.at).localeCompare(String(y.at)));
}

// records: { products, bills, purchases, productions, debitNotes, adjustments }
// (every business's: only `profile`'s moves count, as each business keeps its
// own products and stock; no profile = all). from / to: YYYY-MM-DD, '' = no limit.
// base: the business's own currency (a foreign invoice's rate is converted).
// Returns { opening, rows, totals, closing } or null for an unknown product.
export function productHistory(records, productId, { from = '', to = '', base = 'INR', profile = null } = {}) {
  const product = (records.products || []).find((p) => p.id === productId);
  if (!product) return null;
  const { products, bills, purchases, productions, debitNotes, adjustments } = records;
  const r = { products, ...businessMoves({ bills, purchases, productions, debitNotes, adjustments }, profile) };
  const startQty = closingStock(r.products, r.bills, r.purchases, from ? dayBefore(from) : '', r.productions, r.debitNotes, r.adjustments).get(productId) ?? 0;
  const inRange = (d) => (!from || d >= from) && (!to || d <= to);
  let stock = startQty;
  let avg = stockValueOf(product, 1).price;
  const opening = { qty: roundQty(startQty), avg: r2(avg), value: r2(Math.max(0, startQty) * avg) };
  const totals = { qtyIn: 0, qtyOut: 0, bought: 0, sold: 0 };
  const rows = movesOf(productId, r, inRange, base).map((m) => {
    if (m.qty > 0 && m.priced && m.price !== null) {
      const held = Math.max(0, stock);
      avg = held + m.qty > 0 ? (held * avg + m.qty * m.price) / (held + m.qty) : m.price;
    }
    stock = roundQty(stock + m.qty);
    if (m.qty > 0) totals.qtyIn += m.qty; else totals.qtyOut -= m.qty;
    if (m.type === 'Purchase') totals.bought += m.qty * m.price;
    if (m.price !== null && (m.type === 'Sale' || m.type === 'Sale return')) totals.sold -= m.qty * m.price;
    return { ...m, qty: roundQty(m.qty), price: m.price === null ? null : r2(m.price), stock, avg: r2(avg), value: r2(Math.max(0, stock) * avg) };
  });
  return {
    product,
    opening,
    rows,
    totals: { qtyIn: roundQty(totals.qtyIn), qtyOut: roundQty(totals.qtyOut), bought: r2(totals.bought), sold: r2(totals.sold) },
    closing: { qty: stock, avg: r2(avg), value: r2(Math.max(0, stock) * avg) },
  };
}
