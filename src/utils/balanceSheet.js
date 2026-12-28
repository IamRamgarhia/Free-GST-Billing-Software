/*
 * v1.10.88 (#245, #148, #189) - a simple balance sheet as on a date, worked
 * out from the books (not an audited statement).
 *
 *   What you own:  cash and bank balances (utils/accounts.js), what clients
 *     owe you, closing stock at purchase price (the Stock report's closingStock),
 *     refunds due from suppliers, things bought for the business (expenses of
 *     category Asset Purchase, at cost), TDS your clients deducted, and GST
 *     input credit carried forward.
 *   What you owe:  suppliers, expenses not paid yet, client advances and
 *     credit notes not refunded, GST to pay, TDS / TCS to deposit.
 *   Suppliers include (#238) the opening balance saved on a supplier (what
 *   you owed them, or they owed you, when you started) less its payments.
 *   Kits (#244) hold no stock of their own: their items do.
 *   Clients include (#214) their opening balance with this business (as on
 *   its date), less the receipts on no invoice that pay it off (clientLedger
 *   openingDue, as the Clients screen counts it); an advance is owed back.
 *   Owner's capital = what you own - what you owe. Next to it, the capital the
 *     records explain: money the owner put in, opening balances, the stock
 *     you started with, less what the owner took out, plus profit so far and
 *     other cash book entries. What is left over is shown as the difference
 *     (opening balances of clients or suppliers, purchases of things that are
 *     not products, entries never made in the app).
 *
 * Profit so far is Profit & Loss's sum (sales before tax - cost of goods sold
 * - expenses before GST) from the first bill to the date, except that GST paid
 * to the government, drawings and asset purchases (expense categories) are not
 * running costs here: they lower GST to pay, the owner's capital and add an
 * asset instead. The app does not record when TDS / TCS is deposited or
 * claimed, so those add up from the first bill. Unpaid expenses use their
 * status today (expenses keep no payment dates).
 *
 * Pure: no React, no storage (tested in scripts/balance-sheet-test.mjs).
 */
import { salesSign, amountDue, belongsToProfile } from '../utils.js';
import { creditNoteUses } from './creditNoteApply.js';
import { prepare, netSale } from './overview.js';
import { costOfGoodsSold, closingStock, stockValueOf, businessMoves } from './products.js';
import { purchaseTotals } from './purchaseOrders.js';
import { purchaseOwed, purchaseTotal, purchaseRcmTax, supplierOpeningOf } from './purchasePayments.js';
import { isKit } from './manufacturing.js';
import { openingOf, openingDue } from './clientLedger.js';
import { expenseDue } from './expensePayment.js';
import { isActiveDebitNote, debitNoteTotals, dnValueOnBill, adjustedOnBill, pendingCredits } from './debitNotes.js';
import { balancesOn } from './accounts.js';

export const GST_PAID_CATEGORY = 'GST Paid';
export const DRAWINGS_CATEGORY = 'Personal / Drawings';
export const ASSET_CATEGORY = 'Asset Purchase';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const day = (d) => String(d || '').slice(0, 10);
const sum = (list, f) => r2((list || []).reduce((s, x) => s + (Number(f(x)) || 0), 0));
const signed = (l) => (l.type === 'out' ? -l.amount : l.amount);

// Stock value at purchase price at the end of `asOf`. Pass only this business's
// records (businessMoves in products.js), as the Stock report does: each
// business keeps its own products and stock.
export function stockValueOn({ products = [], bills = [], purchases = [], productions = [], debitNotes = [], adjustments = [] }, asOf) {
  const qty = closingStock(products, bills, purchases, asOf, productions, debitNotes, adjustments);
  return sum(products.filter((p) => !isKit(p) && (qty.get(p.id) || 0) > 0), (p) => stockValueOf(p, qty.get(p.id)).value);
}

// GST (and cess) on a purchase bill.
const purchaseGst = (p) => {
  if (Array.isArray(p.items) && p.items.length) { const t = purchaseTotals(p.items); return r2(t.tax + t.cess); }
  return r2((Number(p.totalTax) || 0) + (Number(p.totalCess) || 0));
};

// Clients: what they owe (by invoice, payments up to the date), what you owe
// back (overpaid invoices, credit notes not refunded or adjusted), and TDS /
// TCS / GST on the sales. An old invoice marked Paid with no payments owes nothing.
function clientSide(sales, upTo) {
  const out = { owedToYou: 0, owedBack: 0, clientTds: 0, tcs: 0, gst: 0, netSales: 0 };
  for (const b of sales) {
    const sign = salesSign(b);
    const pays = b.payments || [];
    // v1.10.90 (#304) - a credit note used on an invoice is not owed back (it is on that invoice's payments).
    const used = sign < 0 ? creditNoteUses(b, sales).filter((u) => upTo(u.date || b.invoiceDate)).reduce((s, u) => s + u.amount, 0) : 0;
    const paid = used + pays.filter((p) => upTo(p.date || b.invoiceDate)).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const settled = !pays.length && b.status === 'paid';
    const bal = settled ? 0 : sign > 0 ? amountDue(b) - paid : paid - amountDue(b);
    if (bal > 0) out.owedToYou += bal; else out.owedBack -= bal;
    const total = Number(b.totalAmount) || 0;
    out.clientTds += sign * Math.min(Math.max(0, Number(b.data?.totals?.tdsAmount) || 0), total);
    out.tcs += sign * (Number(b.data?.totals?.tcsAmount) || 0);
    out.gst += sign * (Number(b.totalTaxAmount) || 0);
    out.netSales += netSale(b);
  }
  return out;
}

const partyKey = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
// Suppliers: what you owe them (payments and returns up to the date), refunds
// they owe you, TDS you kept back, and the GST on the bills.
function supplierSide(purchases, debitNotes, upTo) {
  const out = { owed: 0, refunds: 0, tds: 0, itc: 0, rcm: 0, returnsItc: 0 };
  const notes = debitNotes.filter((dn) => isActiveDebitNote(dn) && upTo(dn.date));
  const owedTo = new Map(); // supplier -> what their bills still owe
  // v1.10.90 (speed) - each bill's notes looked up, not every note read for every bill.
  const notesOf = (field) => {
    const m = new Map();
    for (const dn of notes) { if (m.has(dn[field])) m.get(dn[field]).push(dn); else m.set(dn[field], [dn]); }
    return m;
  };
  const against = notesOf('purchaseId');
  const adjusted = notesOf('adjustedOn');
  for (const p of purchases) {
    const pays = Array.isArray(p.payments) ? p.payments : [];
    const owed = purchaseOwed(p);
    const paid = pays.filter((x) => upTo(x.date || p.date)).reduce((s, x) => s + (Number(x.amount) || 0), 0);
    // v1.10.90 (#274, #304) - with the debit notes on no bill adjusted on it.
    const returned = (against.get(p.id) || []).reduce((s, dn) => s + dnValueOnBill(p, dn), 0) + adjustedOnBill(p, adjusted.get(p.id) || []);
    const settled = !pays.length && p.paymentStatus === 'Paid';
    const bal = settled ? 0 : owed - paid - returned;
    if (bal > 0) { out.owed += bal; owedTo.set(partyKey(p.supplierName), (owedTo.get(partyKey(p.supplierName)) || 0) + bal); } else out.refunds -= bal;
    out.tds += r2(purchaseTotal(p) - purchaseRcmTax(p) - owed);
    out.itc += purchaseGst(p);
    out.rcm += purchaseRcmTax(p);
  }
  // Debit notes on no bill not adjusted by the date: off what you owe that
  // supplier, and what is more than that they owe you back.
  for (const c of pendingCredits(notes, purchases)) {
    const k = partyKey(c.name);
    const off = Math.min(c.amount, owedTo.get(k) || 0);
    owedTo.set(k, (owedTo.get(k) || 0) - off);
    out.owed -= off;
    out.refunds += c.amount - off;
  }
  out.returnsItc = sum(notes, (dn) => { const t = debitNoteTotals(dn); return t.tax + t.cess; });
  return out;
}

// v1.10.88 (#214) - clients' opening balances with this business as on the
// date, less the receipts on no invoice up to it that pay them off:
// { owed, advance, received, opening (signed: + they owed you) }.
function clientOpenings(clients, bills, receipts, profile, upTo) {
  const out = { owed: 0, advance: 0, received: 0, opening: 0 };
  const paidBy = receipts.filter((r) => upTo(r.date));
  for (const c of clients) {
    if (!openingOf(c, profile) || !upTo(c.openingBalanceDate)) continue;
    const d = openingDue(c, bills, paidBy, profile);
    out.opening += d.opening;
    out.received += d.received;
    if (d.due > 0) out.owed += d.due; else out.advance -= d.due;
  }
  return out;
}

// v1.10.88 (#238) - suppliers' opening balances as on the date, less what
// was paid against them up to it: { owed, refunds } like supplierSide, and
// `opening`, the balances themselves (signed: + you owed them).
function supplierOpenings(suppliers, upTo) {
  const out = { owed: 0, refunds: 0, opening: 0 };
  for (const s of suppliers) {
    const opening = supplierOpeningOf(s);
    // v1.10.90 (#320) - payments on no bill count with no opening balance too
    // (paid on account: what the supplier has of yours, until set against bills).
    const paid = (Array.isArray(s.openingPayments) ? s.openingPayments : []).filter((x) => upTo(x.date)).reduce((t, x) => t + (Number(x.amount) || 0), 0);
    if (opening ? !upTo(s.openingBalanceDate) : !paid) continue;
    const bal = opening - paid;
    if (bal > 0) out.owed += bal; else out.refunds -= bal;
    out.opening += opening;
  }
  return out;
}

// Expenses by what they are: running costs (before GST), GST paid to the
// government, drawings, asset purchases, the GST on them, and what is unpaid.
function expenseSide(expenses) {
  const out = { running: 0, gstPaid: 0, drawings: 0, assets: 0, itc: 0, unpaid: 0 };
  for (const e of expenses) {
    const gst = Number(e.gstAmount) || 0;
    const net = (Number(e.amount) || 0) - gst;
    const cat = String(e.category || '').trim();
    if (cat === GST_PAID_CATEGORY) out.gstPaid += net;
    else if (cat === DRAWINGS_CATEGORY) out.drawings += net;
    else if (cat === ASSET_CATEGORY) out.assets += net;
    else out.running += net;
    out.itc += gst;
    out.unpaid += expenseDue(e);
  }
  return out;
}

// The money lines up to the date, by what they mean for the owner's capital.
// Every line counts here, also those before an opening balance (their money
// is inside that balance, so an opening adds only what it differs by).
function ownerSide(lines, upTo) {
  const upToDate = lines.filter((l) => upTo(l.date));
  const kindSum = (pick) => sum(upToDate.filter(pick), signed);
  return {
    capitalIn: kindSum((l) => l.source === 'transfer' && l.kind === 'capital'),
    drawings: -kindSum((l) => l.kind === 'drawings'),
    openings: r2(kindSum((l) => l.source === 'own' && l.kind === 'opening')
      + sum(upToDate.filter((l) => l.source === 'transfer' && l.kind === 'opening' && !l.dropped), (l) => signed(l) - (l.before || 0))),
    otherCash: kindSum((l) => l.source === 'own' && l.kind === 'cashbook'),
  };
}

const line = (label, amount, extra = {}) => ({ label, amount: r2(amount), ...extra });
const shown = (rows) => rows.filter((r) => r.always || Math.abs(r.amount) >= 0.005);

// The balance sheet as on `asOn` (YYYY-MM-DD). Records are every business's
// (filtered to `profile` here, stock too: each business has its own products);
// `lines` and `accounts` from utils/accounts.js for this business.
export function balanceSheet({ bills = [], purchases = [], expenses = [], receipts = [], suppliers = [], clients = [], products = [], debitNotes = [], productions = [], adjustments = [], lines = [], accounts = [], profile = null, asOn }) {
  const upTo = (d) => !!day(d) && day(d) <= asOn;
  const prep = prepare({ bills, purchases, expenses, receipts, products, debitNotes, profile });
  const sales = prep.sales.filter((b) => upTo(b.invoiceDate));
  const c = clientSide(sales, upTo);
  const s = supplierSide(prep.purchases.filter((p) => upTo(p.date) && p.status !== 'cancelled'), prep.debitNotes, upTo);
  const e = expenseSide(prep.expenses.filter((x) => upTo(x.date)));
  const so = supplierOpenings(suppliers, upTo); // pass this business's suppliers
  const co = clientOpenings(clients, prep.sales, (receipts || []).filter((r) => belongsToProfile(r, profile)), profile, upTo);
  const o = ownerSide(lines, upTo);
  const cogs = costOfGoodsSold(sales, products);
  const stockData = { products, ...businessMoves({ bills, purchases, productions, debitNotes, adjustments }, profile) };
  const stock = stockValueOn(stockData, asOn);
  const startStock = stockValueOn(stockData, '0000-00-00');
  // Receipts on no invoice: an advance, unless they paid off an opening balance.
  const advances = Math.max(0, sum(prep.receipts.filter((r) => upTo(r.date)), (r) => r.amount) - co.received);
  // Output GST (and reverse charge) less input credit, less what was paid.
  const gst = r2(c.gst + s.rcm - s.itc + s.returnsItc - e.itc - e.gstPaid);
  const profit = r2(c.netSales - cogs.cost - e.running);

  const accountRows = balancesOn(lines, accounts, asOn)
    .filter((a) => a.active || Math.abs(a.balance) >= 0.005)
    .map((a) => line(a.name, a.balance, { always: true, account: a.id }));
  const assets = shown([
    ...accountRows,
    line('What clients owe you', c.owedToYou + co.owed, { always: true }),
    line('Closing stock (at purchase price)', stock, { always: true }),
    line('What suppliers owe you (returns, opening balances)', s.refunds + so.refunds),
    line('Things bought for the business (Asset Purchase expenses, at cost)', e.assets),
    line('TDS your clients deducted (claim it in your income tax return)', c.clientTds),
    line('GST input credit to carry forward', gst < 0 ? -gst : 0),
  ]);
  const liabilities = shown([
    line('What you owe suppliers', s.owed + so.owed, { always: true }),
    line('Expenses not paid yet', e.unpaid),
    line('Client advances and credit notes not refunded', c.owedBack + advances + co.advance),
    line('GST to pay (sales GST less input credit and GST paid)', gst > 0 ? gst : 0),
    line('TDS and TCS to deposit with the government', s.tds + c.tcs),
  ]);
  const totalAssets = sum(assets, (r) => r.amount);
  const totalLiabilities = sum(liabilities, (r) => r.amount);
  const capital = r2(totalAssets - totalLiabilities);
  const fromRecords = shown([
    line('Money the owner put in', o.capitalIn),
    line('Opening balances of cash and bank', o.openings),
    line('Stock you started with (before your first bill)', startStock),
    line('Less: what you owed suppliers when you started (their opening balances)', -so.opening),
    line('Client balances you started with', co.opening),
    line('Less: money the owner took out (drawings)', -(o.drawings + e.drawings)),
    line('Profit so far (sales less cost of goods and expenses)', profit, { always: true }),
    line('Other cash book entries (money in less money out)', o.otherCash),
  ]);
  const recordsTotal = sum(fromRecords, (r) => r.amount);
  return {
    asOn, assets, liabilities, totalAssets, totalLiabilities, capital,
    fromRecords, recordsTotal, difference: r2(capital - recordsTotal),
    profit, cogsMissing: cogs.missing, noRate: prep.noRate,
  };
}
