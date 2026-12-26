// v1.10.77 (#85) - product helpers for bulk edit and the stock report.
import { appliedStock, isCancelledBill, isServiceProduct, salesSign, stockQty, belongsToProfile } from '../utils.js';
import { unitCost } from './manufacturing.js';
import { parseDiscountCell } from './priceLevels.js';
import { billRate } from './fx.js';

const num = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v));

// One edited row of the bulk-edit grid -> the product to save, or { error }.
// Same rules as the single product form: a name is required, GST % 0-100,
// and the selling price is mirrored to `rate` for older readers.
export const bulkRowToProduct = (product, edits) => {
  const merged = { ...product, ...edits };
  const name = String(merged.name ?? '').trim();
  if (!name) return { error: 'a product needs a name' };
  const gst = num(merged.taxPercent);
  if (!Number.isFinite(gst) || gst < 0 || gst > 100) return { error: `${name}: GST % must be 0 to 100` };
  for (const k of ['purchasePrice', 'sellingPrice', 'stock']) {
    if (!Number.isFinite(num(merged[k]))) return { error: `${name}: ${k === 'stock' ? 'stock' : 'price'} must be a number` };
  }
  // v1.10.87 (#219) - the Default discount cell: "10%" or an amount; blank removes it.
  const disc = 'defaultDiscount' in edits ? parseDiscountCell(edits.defaultDiscount) : null;
  if (disc?.error) return { error: `${name}: ${disc.error} (10% or an amount)` };
  const sellingPrice = num(edits.sellingPrice ?? product.sellingPrice ?? product.rate);
  // #121 - a service keeps no stock; a blank stock stays "not tracked" (it
  // used to become 0, so editing a price made it "Out of Stock").
  const blank = merged.stock === '' || merged.stock === null || merged.stock === undefined;
  return {
    product: {
      ...product,
      name,
      hsn: String(merged.hsn ?? '').trim(),
      purchasePrice: num(merged.purchasePrice),
      sellingPrice,
      rate: sellingPrice,
      taxPercent: gst,
      unit: merged.unit || 'Nos',
      stock: isServiceProduct(merged) || blank ? undefined : num(merged.stock),
      ...(disc || {}),
    },
  };
};

// Each business keeps its own products and stock, so only the open business's
// moves count: a purchase line with no productId finds its product by name, and
// another business's purchase of a same-named item would count here otherwise.
// lists: { bills, purchases, ... } -> the same lists, only `profile`'s records
// (those that name no business count everywhere, as belongsToProfile says).
export const businessMoves = (lists, profile) => Object.fromEntries(Object.entries(lists)
  .map(([k, rows]) => [k, (rows || []).filter((r) => belongsToProfile(r, profile))]));

// Closing stock of each product at the end of a day (YYYY-MM-DD), worked
// back from today's stock: take off what purchases dated after it brought in,
// and add back what invoices dated after it took out (each invoice's own
// stock record, see appliedStock). Stock typed in by hand on the Products
// screen has no date, so it counts as if it happened today.
// v1.10.83 (#115) - production entries dated after it are undone the same
// way, from each entry's own stock record (raw materials back, made goods out).
// v1.10.83 (#121) - services have no stock and are left out.
// v1.10.85 (#168) - purchase returns (debit notes) dated after it are undone
// from their own stock record too (the goods sent back come back).
// v1.10.85 (#148) - quantities in the base unit (2 boxes of 12 = 24 Pcs).
// v1.10.85 - stock adjustments (damaged, found, ...) dated after it are undone
// from their own stock record, like production entries.
// Returns Map(productId -> quantity).
export const closingStock = (products, bills, purchases, asOf, productions = [], debitNotes = [], adjustments = []) => {
  const qty = new Map((products || []).filter((p) => !isServiceProduct(p)).map((p) => [p.id, Number(p.stock) || 0]));
  const byName = new Map((products || []).map((p) => [String(p.name || '').trim().toLowerCase(), p.id]));
  for (const pur of purchases || []) {
    if (!pur?.date || pur.date <= asOf) continue;
    for (const it of pur.items || []) {
      const id = it.productId || byName.get(String(it.name || '').trim().toLowerCase());
      if (id && qty.has(id)) qty.set(id, qty.get(id) - stockQty(it)); // v1.10.90 (#276) free units came in too
    }
  }
  for (const b of bills || []) {
    if (!b?.invoiceDate || b.invoiceDate <= asOf || isCancelledBill(b)) continue;
    for (const [id, change] of Object.entries(appliedStock(b))) {
      if (qty.has(id)) qty.set(id, qty.get(id) - change);
    }
  }
  for (const pr of [...(productions || []), ...(debitNotes || []), ...(adjustments || [])]) {
    if (!pr?.date || pr.date <= asOf) continue;
    for (const [id, change] of Object.entries(pr.stockApplied || {})) {
      if (qty.has(id)) qty.set(id, qty.get(id) - (Number(change) || 0));
    }
  }
  for (const [id, q] of qty) qty.set(id, Math.round(q * 1000) / 1000);
  return qty;
};

// Value of a quantity at the product's purchase price (cost), or at its
// selling price when no purchase price is known.
export const stockValueOf = (product, quantity) => {
  const cost = Number(product?.purchasePrice) || 0;
  const price = cost > 0 ? cost : (Number(product?.sellingPrice) || Number(product?.rate) || 0);
  return { price, value: Math.round(price * (Number(quantity) || 0) * 100) / 100, atCost: cost > 0 };
};

// v1.10.84 (#146) - cost of goods sold, for Profit & Loss: quantity sold x
// the product's Purchase price. Profit used to be sales minus Expenses only, so
// with no expenses entered all the sales showed as profit. Credit notes
// (salesSign -1) take their goods back out; quotes and challans (0) count
// nothing. A line finds its product by productId, else by name. Services,
// charge lines (delivery) and SAC lines (99...) cost nothing. A goods line
// whose product has no purchase price, or that is not a product at all, counts
// 0 and its name is listed in `missing` so the report can ask for the price.
// v1.10.90 (#315) - the product lookup is made once and shared by every bill.
const productLookup = (products) => ({
  products,
  byId: new Map((products || []).map((p) => [p.id, p])),
  byName: new Map((products || []).map((p) => [String(p.name || '').trim().toLowerCase(), p])),
});
// One bill's cost (signed), adding the names with no purchase price to `missing`.
const billCost = (bill, { products, byId, byName }, missing) => {
  const sign = salesSign(bill);
  let cost = 0;
  if (!sign) return 0;
  for (const it of bill.data?.items || []) {
    const qty = stockQty(it); // #148 - the purchase price is per base unit; v1.10.90 (#276) free units sold cost too
    if (!qty || it.isCharge || /^99/.test(String(it.hsn || '').trim())) continue;
    const p = (it.productId && byId.get(it.productId)) || byName.get(String(it.name || '').trim().toLowerCase());
    if (isServiceProduct(p)) continue;
    // v1.10.88 (#244) - a kit with no purchase price costs what its items cost.
    const price = Number(p?.purchasePrice) || (p?.kit ? unitCost(p, products) : 0);
    if (price > 0) cost += sign * qty * price;
    else if (String(it.name || '').trim()) missing.add(String(p?.name || it.name).trim());
  }
  return cost;
};
export const costOfGoodsSold = (bills, products) => {
  const lookup = productLookup(products);
  const missing = new Set();
  let cost = 0;
  for (const bill of bills || []) cost += billCost(bill, lookup, missing);
  return { cost: Math.round(cost * 100) / 100, missing: [...missing] };
};

// v1.10.90 (#315) - the profit on each invoice, for the Dashboard's Profit
// column: its sale value before tax (total - GST - TCS, as Profit & Loss
// counts revenue) minus the cost of its goods (as costOfGoodsSold, so the
// column adds up to the Profit & Loss gross profit). In the invoice's own
// currency: a foreign invoice's cost is divided by its exchange rate.
// Map(bill id -> profit), or null for that bill when the profit is unknown:
// a goods line with no purchase price, a foreign invoice with no rate, or a
// document that is no sale (quote, challan, cancelled).
export const invoiceProfits = (bills, products, base = 'INR') => {
  const lookup = productLookup(products);
  const out = new Map();
  for (const b of bills || []) {
    const sign = salesSign(b);
    const missing = new Set();
    const cost = sign ? billCost(b, lookup, missing) : 0;
    const rate = billRate(b, base);
    if (!sign || missing.size || (cost && !rate)) { out.set(b.id, null); continue; }
    const sale = sign * ((Number(b.totalAmount) || 0) - (Number(b.totalTaxAmount) || 0) - (Number(b.data?.totals?.tcsAmount) || 0));
    out.set(b.id, Math.round((sale - (cost ? cost / rate : 0)) * 100) / 100);
  }
  return out;
};

// v1.10.85 (idea from PR #178) - the cost of goods for a report shown in a
// foreign currency: purchase prices are in the business's own currency, so
// each invoice's cost is divided by the exchange rate saved on it (rupees per
// unit of the invoice's currency). An invoice without a rate cannot be
// converted: it is counted in `noRate` and adds nothing.
export const costOfGoodsSoldIn = (bills, products, base, rateOf) => {
  let cost = 0;
  let noRate = 0;
  const missing = new Set();
  const lookup = productLookup(products); // v1.10.90 (speed) - once, not once per bill (15 s with 10,000 bills)
  for (const bill of bills || []) {
    const c = Math.round(billCost(bill, lookup, missing) * 100) / 100;
    if (!c) continue;
    const rate = rateOf(bill, base);
    if (rate > 0) cost += c / rate;
    else noRate += 1;
  }
  return { cost: Math.round(cost * 100) / 100, missing: [...missing], noRate };
};
