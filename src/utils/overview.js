/*
 * v1.10.88 - Reports -> Overview: the business on one page (cards and charts).
 *
 * Every figure comes from the rules the other reports already use, so the
 * Overview never disagrees with them:
 *   - sales: real sales only (countsAsSales), credit notes take off
 *     (salesSign), quotes / challans / cancelled count nothing; before tax,
 *     as Profit & Loss counts them (total less GST and TCS);
 *   - profit: Profit & Loss's net profit (sales - cost of goods sold, from
 *     costOfGoodsSold - expenses before GST);
 *   - foreign-currency invoices in the business's own currency at the rate
 *     saved on each (billsInInr); one with no rate is left out and counted;
 *   - what clients owe: the Outstanding & Aging tab's rows (agingRows, used by
 *     that tab too); what you owe suppliers: purchaseBalance after returns;
 *   - GST by month: GSTR-3B's way: output tax by head, ITC from purchase bills
 *     and expenses less purchase returns (netItc), set off with setOffITC.
 *
 * Pure: no React, no storage (tested in scripts/overview-test.mjs).
 */
import {
  belongsToProfile, isCancelledBill, salesSign, countsAsSales, isCreditNote, amountDue,
  parseLocalDate, getFinancialYearStart, toLocalIsoDate, setOffITC, placeOfSupplyLabel,
  trackedStock, findLowStock,
} from '../utils.js';
import { billCurrency, billsInInr, baseCurrencyOf } from './fx.js';
import { allocatedByReceipt, onAccountPart } from './receiptAlloc.js';
import { costOfGoodsSold } from './products.js';
import { productSales } from './stock.js';
import { purchaseTotals } from './purchaseOrders.js';
import { purchaseBalance, purchaseOwed, hasPurchasePayments } from './purchasePayments.js';
import { expensePaid } from './expensePayment.js';
import { withReturns, purchaseReturnsTax, netItc, pendingCredits } from './debitNotes.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const pad = (n) => String(n).padStart(2, '0');
const day = (d) => String(d || '').slice(0, 10);
const inRange = (d, range) => !!d && day(d) >= range.from && day(d) <= range.to;
const sum = (list, f) => r2(list.reduce((s, x) => s + (Number(f(x)) || 0), 0));
const lastDay = (y, m) => new Date(y, m, 0).getDate();
const DAY_MS = 86400000;
const daysBetween = (a, b) => Math.round((parseLocalDate(day(b)) - parseLocalDate(day(a))) / DAY_MS);

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (ym) => `${MONTH_SHORT[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;

// ---- Periods ----------------------------------------------------------------
// 'month' | 'quarter' (April-June, July-September...) | 'fy' | 'custom'.
// A custom range with the dates the wrong way round is turned round.
export function periodFor(kind, today = toLocalIsoDate(new Date()), custom = {}) {
  const [y, m] = today.split('-').map(Number);
  if (kind === 'month') return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay(y, m))}` };
  if (kind === 'quarter') {
    const start = m - ((m - 4 + 12) % 3); // 4, 7, 10 or 1
    const end = start + 2;
    return { from: `${y}-${pad(start)}-01`, to: `${y}-${pad(end)}-${pad(lastDay(y, end))}` };
  }
  if (kind === 'custom' && custom.from && custom.to) {
    return custom.from <= custom.to ? { from: custom.from, to: custom.to } : { from: custom.to, to: custom.from };
  }
  const fy = getFinancialYearStart(new Date(y, m - 1, 1));
  return { from: `${fy}-04-01`, to: `${fy + 1}-03-31` };
}

// The same dates a year earlier (29 February becomes the 28th).
const yearBack = (d) => {
  const [y, m, dd] = d.split('-').map(Number);
  return `${y - 1}-${pad(m)}-${pad(Math.min(dd, lastDay(y - 1, m)))}`;
};
export const lastYear = (range) => ({ from: yearBack(range.from), to: yearBack(range.to) });

// The months of a range as 'YYYY-MM', the last 12 at most.
export function monthsOf(range) {
  const out = [];
  let [y, m] = range.from.split('-').map(Number);
  const end = range.to.slice(0, 7);
  while (`${y}-${pad(m)}` <= end) {
    out.push(`${y}-${pad(m)}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out.slice(-12);
}
const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return { from: `${ym}-01`, to: `${ym}-${pad(lastDay(y, m))}` };
};

// % change from last year, or null when last year was 0 (no % to give).
export const changePct = (now, before) => (Math.abs(before) < 0.005 ? null : Math.round(((now - before) / Math.abs(before)) * 100));

// ₹1.2 Cr / ₹3.4 L / ₹12.5k / ₹950, for labels under bars (the full amount is
// in the bar's name for screen readers).
export function shortMoney(n, sym = '₹') {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  const fmt = (x) => String(Math.round(x * 10) / 10);
  if (a >= 1e7) return `${s}${sym}${fmt(a / 1e7)} Cr`;
  if (a >= 1e5) return `${s}${sym}${fmt(a / 1e5)} L`;
  if (a >= 1e3) return `${s}${sym}${fmt(a / 1e3)}k`;
  return `${s}${sym}${Math.round(a)}`;
}

// ---- The records of the business, in its own currency -----------------------
// bills: every bill (any business); the rest likewise. Receipts against an
// invoice are already on that invoice's payments (the Dashboard puts them
// there), so only receipts against no invoice (an advance, an opening
// balance) are counted on their own.
export function prepare({ bills = [], purchases = [], expenses = [], receipts = [], products = [], debitNotes = [], profile = null } = {}) {
  const own = (r) => belongsToProfile(r, profile);
  const base = baseCurrencyOf(profile);
  const live = (bills || []).filter((b) => b?.data && own(b) && !isCancelledBill(b) && salesSign(b) !== 0);
  const { bills: sales, missing } = billsInInr(live, base);
  const dns = (debitNotes || []).filter(own);
  const parts = allocatedByReceipt(bills);
  return {
    base,
    sales,
    noRate: missing.length,
    purchases: withReturns((purchases || []).filter(own), dns),
    expenses: (expenses || []).filter((e) => own(e) && (e.currency || base) === base),
    // v1.10.88 - a split receipt (Settle oldest first): only what is on no invoice.
    receipts: (receipts || []).filter((r) => own(r) && !r.billId && !r.againstInvoice && (r.currency || base) === base)
      .map((r) => onAccountPart(r, parts)).filter(Boolean),
    debitNotes: dns,
    products: products || [],
  };
}

// Sales before tax, as Profit & Loss: total less GST and TCS, negative for a credit note.
export const netSale = (b) => salesSign(b) * ((Number(b.totalAmount) || 0) - (Number(b.totalTaxAmount) || 0) - (Number(b.data?.totals?.tcsAmount) || 0));
const purchaseTaxable = (p) => (Array.isArray(p.items) && p.items.length
  ? purchaseTotals(p.items).taxable
  : (Number(p.totalAmount) || 0) - (Number(p.totalTax) || 0));
const purchaseTax = (p) => Number(p.totalTax) || (Array.isArray(p.items) ? purchaseTotals(p.items).tax : 0);
const expenseNet = (e) => (Number(e.amount) || 0) - (Number(e.gstAmount) || 0);
const clientOf = (b) => String(b.clientName || b.data?.client?.name || '').trim() || 'No name';

// Money received: invoice payments (a refund on a credit note counts minus)
// and receipts against no invoice. { date, amount, mode }.
// v1.10.90 (#304) - client credit or a credit note used on an invoice
// (credit-applied) is no money, as in the cash book.
export function moneyIn(prep) {
  const fromBills = prep.sales.flatMap((b) => (b.payments || []).filter((p) => Number(p?.amount) > 0 && !/^credit-/.test(String(p.mode || ''))).map((p) => ({
    date: day(p.date || b.invoiceDate), amount: (isCreditNote(b) ? -1 : 1) * Number(p.amount), mode: p.mode,
  })));
  const fromReceipts = prep.receipts.filter((r) => Number(r.amount) > 0)
    .map((r) => ({ date: day(r.date), amount: Number(r.amount), mode: r.paymentMode }));
  return [...fromBills, ...fromReceipts];
}

// Money paid out: payments to suppliers on purchase bills (an older bill
// marked Paid with no payments counts its whole amount on its date) and what
// was paid on expenses.
export function moneyOut(prep) {
  const fromPurchases = prep.purchases.flatMap((p) => (hasPurchasePayments(p)
    ? p.payments.filter((x) => Number(x?.amount) > 0).map((x) => ({ date: day(x.date || p.date), amount: Number(x.amount) }))
    : (p.paymentStatus === 'Paid' ? [{ date: day(p.date), amount: purchaseOwed(p) }] : [])));
  const fromExpenses = prep.expenses.map((e) => ({ date: day(e.date), amount: expensePaid(e) })).filter((x) => x.amount > 0);
  return [...fromPurchases, ...fromExpenses];
}

// ---- What clients owe (the Outstanding & Aging tab) ---------------------------
// Unpaid sales (a quote, challan or credit note is never owed), less TDS the
// client deducts; days overdue from the due date (else the invoice date).
// bucket: 'current' (0-30), '31to60', '61to90', '90plus'.
export function agingRows(bills, today = new Date()) {
  return (bills || []).filter((b) => countsAsSales(b) && b.status !== 'paid').map((b) => {
    const dueDate = b.data?.details?.dueDate || b.invoiceDate;
    const due = dueDate ? parseLocalDate(dueDate) : null;
    const daysOverdue = (due && !isNaN(due.getTime())) ? Math.max(0, Math.floor((today - due) / DAY_MS)) : 0;
    const bucket = daysOverdue > 90 ? '90plus' : daysOverdue > 60 ? '61to90' : daysOverdue > 30 ? '31to60' : 'current';
    return {
      clientName: b.clientName || 'Unknown', invoiceNumber: b.invoiceNumber, invoiceDate: b.invoiceDate, dueDate,
      totalAmount: b.totalAmount || 0, paidAmount: b.paidAmount || 0,
      outstanding: amountDue(b) - (b.paidAmount || 0), daysOverdue, bucket, currency: billCurrency(b),
    };
  }).filter((r) => r.outstanding > 0);
}

export const AGE_BUCKETS = [['current', '0-30 days'], ['31to60', '31-60 days'], ['61to90', '61-90 days'], ['90plus', 'Over 90 days']];

export function owedByAge(prep, today = new Date()) {
  const rows = agingRows(prep.sales, today);
  const buckets = AGE_BUCKETS.map(([id, label]) => {
    const inB = rows.filter((r) => r.bucket === id);
    return { id, label, amount: sum(inB, (r) => r.outstanding), count: inB.length };
  });
  const byClient = {};
  rows.forEach((r) => { byClient[r.clientName] = (byClient[r.clientName] || 0) + r.outstanding; });
  const top = Object.entries(byClient).sort((a, b) => b[1] - a[1])[0];
  return {
    total: sum(rows, (r) => r.outstanding), count: rows.length,
    overdue: rows.filter((r) => r.daysOverdue > 0).length,
    buckets, mostOwed: top ? { name: top[0], amount: r2(top[1]) } : null,
  };
}

export function owedToSuppliers(prep) {
  const open = prep.purchases.map((p) => purchaseBalance(p)).filter((x) => x > 0.005);
  // v1.10.90 (#274, #304) - less debit notes on no bill not adjusted yet.
  // ponytail: netted on the total, not supplier by supplier; per supplier if the headline ever needs it.
  const back = sum(pendingCredits(prep.debitNotes, prep.purchases), (c) => c.amount);
  return { amount: Math.max(0, r2(sum(open, (x) => x) - back)), count: open.length };
}

// Average days from the invoice date to the last payment, over the invoices
// of the period that are fully paid (and have their payments recorded).
export function daysToPay(prep, range) {
  const paid = prep.sales.filter((b) => countsAsSales(b) && b.status === 'paid' && inRange(b.invoiceDate, range) && (b.payments || []).length);
  const days = paid.map((b) => Math.max(0, daysBetween(b.invoiceDate, b.payments.map((p) => day(p.date || b.invoiceDate)).sort().pop())));
  return { days: days.length ? Math.round(days.reduce((s, d) => s + d, 0) / days.length) : null, count: days.length };
}

// ---- GST by month (GSTR-3B's maths) ------------------------------------------
// Output tax of tax invoices less credit notes, head by head (never below 0);
// ITC from purchase bills and expenses (IGST when inter-state, else half CGST
// half SGST), less purchase returns; set off in the legal order.
export function gstForRange(prep, range) {
  const bills = prep.sales.filter((b) => ['tax-invoice', 'credit-note'].includes(b.invoiceType || 'tax-invoice') && inRange(b.invoiceDate, range));
  const head = (k) => Math.max(0, sum(bills, (b) => salesSign(b) * (Number(b.data?.totals?.[k]) || 0)));
  const out = { igst: head('igst'), cgst: head('cgst'), sgst: r2(head('sgst') + head('utgst')) };
  const split = (tax, inter) => {
    if (inter) return { igst: tax, cgst: 0, sgst: 0 };
    const half = r2(tax / 2);
    return { igst: 0, cgst: half, sgst: tax - half };
  };
  const credits = [
    ...prep.expenses.filter((e) => inRange(e.date, range)).map((e) => split(Number(e.gstAmount) || 0, !!e.interstate)),
    ...prep.purchases.filter((p) => inRange(p.date, range)).map((p) => split(purchaseTax(p), !!p.interstate)),
  ];
  const gross = ['igst', 'cgst', 'sgst'].reduce((acc, k) => ({ ...acc, [k]: sum(credits, (c) => c[k]) }), { cess: 0 });
  const { avl, rev } = netItc(gross, purchaseReturnsTax(prep.debitNotes, (d) => inRange(d, range)));
  const setOff = setOffITC({ igst: out.igst + rev.igst, cgst: out.cgst + rev.cgst, sgst: out.sgst + rev.sgst }, avl);
  const tot = (o) => r2(o.igst + o.cgst + o.sgst);
  return { output: tot(out), itc: tot(avl), payable: tot(setOff.payable) };
}
export const gstByMonth = (prep, months) => months.map((ym) => ({ month: ym, ...gstForRange(prep, monthRange(ym)) }));

// ---- The headline cards --------------------------------------------------------
export function headline(prep, range, today = toLocalIsoDate(new Date())) {
  const bills = prep.sales.filter((b) => inRange(b.invoiceDate, range));
  const sales = sum(bills, netSale);
  const cogs = costOfGoodsSold(bills, prep.products).cost;
  const expenses = sum(prep.expenses.filter((e) => inRange(e.date, range)), expenseNet);
  // The GST card: the latest month of the period that has started.
  const gstMonth = (range.to < today ? range.to : today).slice(0, 7);
  return {
    sales,
    cogs,
    expenses,
    profit: r2(sales - cogs - expenses),
    purchases: sum(prep.purchases.filter((p) => inRange(p.date, range)), purchaseTaxable),
    received: sum(moneyIn(prep).filter((x) => inRange(x.date, range)), (x) => x.amount),
    paidOut: sum(moneyOut(prep).filter((x) => inRange(x.date, range)), (x) => x.amount),
    gstMonth,
    gst: gstForRange(prep, monthRange(gstMonth)).payable,
  };
}

// ---- Month by month --------------------------------------------------------------
export function cashByMonth(prep, months) {
  const ins = moneyIn(prep), outs = moneyOut(prep);
  return months.map((ym) => {
    const received = sum(ins.filter((x) => x.date.startsWith(ym)), (x) => x.amount);
    const paidOut = sum(outs.filter((x) => x.date.startsWith(ym)), (x) => x.amount);
    return { month: ym, received, paidOut, left: r2(received - paidOut) };
  });
}
export const salesByMonth = (prep, months) => months.map((ym) => ({
  month: ym, sales: sum(prep.sales.filter((b) => day(b.invoiceDate).startsWith(ym)), netSale),
}));

// ---- Who and what --------------------------------------------------------------
const topOf = (map, n) => Object.entries(map).map(([name, v]) => ({ name, ...v, amount: r2(v.amount) }))
  .filter((x) => x.amount > 0.005).sort((a, b) => b.amount - a.amount).slice(0, n);
// v1.10.90 (speed) - added up in place: copying the whole object for each
// record made 800 clients x 6,000 invoices a long wait.
const groupBy = (list, keyOf, amountOf) => {
  const acc = new Map();
  for (const x of list) {
    const k = String(keyOf(x));
    const prev = acc.get(k) || { amount: 0, count: 0 };
    acc.set(k, { amount: prev.amount + amountOf(x), count: prev.count + (amountOf(x) > 0 ? 1 : 0) });
  }
  return Object.fromEntries(acc);
};

export const topClients = (prep, range, n = 10) => topOf(groupBy(prep.sales.filter((b) => inRange(b.invoiceDate, range)), clientOf, netSale), n);

const lineName = (it) => String(it?.name || it?.description || '').trim();
// Top products by sales (before tax, productSales), with profit = sales less
// the cost of goods sold (costOfGoodsSold of that product's lines alone).
// profit is null when a line has no purchase price, so it cannot be known.
export function topProducts(prep, range, n = 5) {
  const bills = prep.sales.filter((b) => inRange(b.invoiceDate, range));
  return productSales(bills, prep.products).filter((p) => p.revenue > 0.005)
    .sort((a, b) => b.revenue - a.revenue).slice(0, n).map((p) => {
      const only = bills.map((b) => ({ ...b, data: { ...b.data, items: (b.data.items || []).filter((it) => !it.isCharge && lineName(it) === p.name) } }));
      const c = costOfGoodsSold(only, prep.products);
      const profit = c.missing.length ? null : r2(p.revenue - c.cost);
      return { name: p.name, qty: p.qty, sales: p.revenue, profit, margin: profit === null ? null : Math.round((profit / p.revenue) * 100) };
    });
}

// Products with stock that have not sold in `days` days (or never), longest first.
export function notSelling(prep, today = toLocalIsoDate(new Date()), days = 90, n = 10) {
  const last = {};
  for (const b of prep.sales) {
    if (!countsAsSales(b)) continue;
    for (const it of b.data?.items || []) {
      for (const k of [it.productId, lineName(it).toLowerCase()].filter(Boolean)) {
        if (!last[k] || b.invoiceDate > last[k]) last[k] = b.invoiceDate;
      }
    }
  }
  return prep.products.map((p) => {
    const sold = [last[p.id], last[String(p.name || '').trim().toLowerCase()]].filter(Boolean).sort().pop() || '';
    return { name: p.name, stock: trackedStock(p), lastSold: sold, days: sold ? daysBetween(sold, today) : null };
  }).filter((p) => p.stock > 0 && (p.days === null || p.days >= days))
    .sort((a, b) => (b.days ?? Infinity) - (a.days ?? Infinity)).slice(0, n);
}

export const lowStock = (prep, threshold, n = 10) => findLowStock(prep.products, threshold)
  .map((p) => ({ name: p.name, stock: trackedStock(p) })).sort((a, b) => a.stock - b.stock).slice(0, n);

// ---- How you were paid -------------------------------------------------------------
export const PAY_MODES = [['upi', 'UPI'], ['bank', 'Bank'], ['cash', 'Cash'], ['card', 'Card'], ['cheque', 'Cheque'], ['other', 'Other']];
const modeOf = (m) => {
  const k = String(m || '').trim().toLowerCase();
  if (k.startsWith('bank') || ['neft', 'rtgs', 'imps'].includes(k)) return 'bank';
  return PAY_MODES.some(([id]) => id === k) ? k : 'other';
};
export function paymentModes(prep, range) {
  const ins = moneyIn(prep).filter((x) => x.amount > 0 && inRange(x.date, range));
  const total = sum(ins, (x) => x.amount);
  return PAY_MODES.map(([id, label]) => {
    const amount = sum(ins.filter((x) => modeOf(x.mode) === id), (x) => x.amount);
    return { id, label, amount, share: total ? Math.round((amount / total) * 1000) / 10 : 0 };
  }).filter((x) => x.amount > 0);
}

// ---- Expenses, days, states, suppliers ---------------------------------------------
export const expensesByCategory = (prep, range, n = 10) => topOf(groupBy(prep.expenses.filter((e) => inRange(e.date, range)),
  (e) => String(e.category || '').trim() || 'Other', expenseNet), n);

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// Share of the period's invoices (not credit notes) made on each weekday.
export function weekdayShares(prep, range) {
  const bills = prep.sales.filter((b) => countsAsSales(b) && inRange(b.invoiceDate, range));
  const counts = WEEKDAYS.map(() => 0);
  bills.forEach((b) => { counts[(parseLocalDate(day(b.invoiceDate)).getDay() + 6) % 7] += 1; });
  return WEEKDAYS.map((d, i) => ({ day: d, count: counts[i], share: bills.length ? Math.round((counts[i] / bills.length) * 100) : 0 }));
}

// Sales before tax by place of supply (a client abroad: their country).
const stateOf = (b) => {
  const pos = b.data?.details?.placeOfSupply || b.data?.client?.state || '';
  return pos ? placeOfSupplyLabel(pos) : (String(b.data?.client?.country || '').trim() || 'Not given');
};
export const salesByState = (prep, range, n = 10) => topOf(groupBy(prep.sales.filter((b) => inRange(b.invoiceDate, range)), stateOf, netSale), n);

export const purchasesBySupplier = (prep, range, n = 10) => topOf(groupBy(prep.purchases.filter((p) => inRange(p.date, range)),
  (p) => String(p.supplierName || '').trim() || 'No name', purchaseTaxable), n);
