// v1.10.90 (speed) - speed check with large books: builds a DiceCodes demo in
// memory (3 companies, 10,000 invoices, 3,000 purchase bills, 800 clients,
// 300 suppliers, 1,500 products, 5,000 receipts, 2,000 expenses, credit and
// debit notes, staff, job work, Your fields) and times the pure functions the
// screens call, at the way they are called. Nothing is read from or written
// to data/; the server's folder read is timed in a scratch folder in the
// system temp folder, which is removed afterwards.
//
// Run: `node scripts/scale-check.mjs`
//   --save <file>   write a digest of every function's output
//   --check <file>  compare with a saved digest (same output for the same data)
// Flags: over 150 ms for a screen load, over 16 ms for a per-keystroke call.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';

import { stockEffect, billMatchesSearch, appliedStock } from '../src/utils.js';
import { serialStock, serialIndex, serialChoicesFor, serialWarning, serialCountsOn, serialCounts } from '../src/utils/serialStock.js';
import { productHistory } from '../src/utils/productHistory.js';
import { dayBook } from '../src/utils/dayBook.js';
import { agentSales } from '../src/utils/agents.js';
import { closingStock, invoiceProfits, costOfGoodsSold, costOfGoodsSoldIn } from '../src/utils/products.js';
import { lastBilledRate, salePriceHistory, recentPrices, lineStock } from '../src/utils/lineHints.js';
import { billsInGroup, groupByClientKey, groupOptions } from '../src/utils/clientGroups.js';
import { gstCreditRows } from '../src/utils/gstTdsCredit.js';
import { withReturns, pendingCredits } from '../src/utils/debitNotes.js';
import * as ss from '../src/utils/supplierStatement.js';
const { supplierStatement, supplierList } = ss;
import { partyOutstanding, supplierOutstanding, periodMonths } from '../src/utils/partyOutstanding.js';
import * as ov from '../src/utils/overview.js';
import { balanceSheet } from '../src/utils/balanceSheet.js';
import { onAccountReceipts, clientPaymentHistory, clientAccount, openingAndAdvance, openingDue, openingOf, clientTotalDue, unpaidInvoices, remindersByClient } from '../src/utils/clientLedger.js';
import { salaryFor, attendanceId } from '../src/utils/staffSalary.js';
import { vendorLedger, materialBalances } from '../src/utils/jobWork.js';
import { addSet, searchText, fieldsFor } from '../src/utils/customFields.js';
import { withLineFields } from '../src/utils/lineFields.js';
import { productSales, serialTrail } from '../src/utils/stock.js';
import { buildGstr1Json } from '../src/utils/gstr1Build.js';
import { hsnSummary } from '../src/utils/gstr1Json.js';
import { batchMoves, productBatches } from '../src/utils/batches.js';
import { bookLines, moneyAccounts } from '../src/utils/accounts.js';
import { linkedCashLines } from '../src/utils/cashBook.js';
import * as so from '../src/utils/salesOrders.js';
import { sortRows } from '../src/utils/listPrefs.js';
import { findScannedInvoice } from '../src/utils/scanReturn.js';
import { billRate } from '../src/utils/fx.js';
import { clientKey } from '../src/utils.js';

// A browser's localStorage, empty (Node's own warns and throws on each read,
// which would be timed as if the app were that slow).
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
} });

// ---- Demo data (same every run) ---------------------------------------------
let seed = 20261226;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (list) => list[Math.floor(rnd() * list.length)];
const chance = (p) => rnd() < p;
const r2 = (n) => Math.round(n * 100) / 100;
const pad = (n, w = 5) => String(n).padStart(w, '0');
const START = Date.UTC(2025, 3, 1);
const DAYS = 629; // 1 Apr 2025 .. 20 Dec 2026
const dateOf = (d) => new Date(START + d * 86400000).toISOString().slice(0, 10);
const randDate = () => dateOf(int(0, DAYS));
const TODAY = '2026-12-22';

const COMPANIES = [
  { gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes Bengaluru', country: 'India', state: 'Karnataka' },
  { gstin: '27ABCDE1234F1ZX', businessName: 'DiceCodes Pune', country: 'India', state: 'Maharashtra' },
  { gstin: '33ABCDE1234F1ZY', businessName: 'DiceCodes Chennai', country: 'India', state: 'Tamil Nadu' },
];
const profile = COMPANIES[0];
const owner = (c) => ({ ownerGstin: c.gstin, ownerName: c.businessName });
const company = () => (chance(0.6) ? COMPANIES[0] : pick(COMPANIES.slice(1)));

let defs = [];
for (const set of ['mobile', 'garments', 'pharma']) defs = addSet(defs, set);
const lineDefs = fieldsFor(defs, 'line');
const clientDefs = fieldsFor(defs, 'client');

const UNITS = ['Nos', 'Pcs', 'Kg', 'Box', 'Mtr'];
const products = Array.from({ length: 1500 }, (_, i) => {
  const mobile = i < 60;
  const p = {
    id: `p${pad(i)}`, name: mobile ? `DiceCodes Phone ${i}` : `DiceCodes Item ${i}`, hsn: pick(['8517', '4820', '6109', '3004', '9403']),
    unit: pick(UNITS), taxPercent: pick([5, 12, 18, 28]), purchasePrice: chance(0.92) ? int(10, 20000) : 0, sellingPrice: int(20, 30000),
    stock: int(0, 500), category: pick(['Phones', 'Paper', 'Shirts', 'Medicines', 'Furniture']), brand: pick(['DiceCodes', 'DC Pro', 'DC Lite']),
  };
  if (i % 25 === 3) p.trackBatches = true;
  if (i % 50 === 7) { p.kind = 'service'; delete p.stock; }
  return p;
});
const goods = products.filter((p) => p.kind !== 'service');
const mobiles = products.slice(0, 60);
const tracked = products.filter((p) => p.trackBatches);

const clients = Array.from({ length: 800 }, (_, i) => ({
  id: `c${pad(i)}`, name: `DiceCodes Client ${i}`, phone: `98${pad(i, 8)}`, gstin: chance(0.5) ? `29ABCDE${pad(i % 10000, 4)}F1ZW` : '',
  group: chance(0.7) ? pick(['Dealer', 'Retail', 'Route A', 'Route B']) : '',
  ...(chance(0.1) ? { openingBalance: int(1000, 50000), openingBalanceDate: '2025-04-01', openingBalanceType: chance(0.8) ? 'receivable' : 'advance' } : {}),
  custom: Object.fromEntries(clientDefs.slice(0, 3).map((f) => [f.id, `${f.label} ${i}`])),
}));
const suppliers = Array.from({ length: 300 }, (_, i) => ({
  id: `s${pad(i)}`, name: `DiceCodes Supplier ${i}`, gstin: `29ABCDS${pad(i, 4)}F1ZW`, ...owner(COMPANIES[i % 3]),
  ...(chance(0.1) ? { openingBalance: int(1000, 90000), openingBalanceDate: '2025-04-01', openingPayments: [{ id: `sop${i}`, date: '2025-06-01', amount: 500, mode: 'cash' }] } : {}),
}));

// Purchases first: serials and batches are bought before they are sold.
const serialsOf = new Map(); // product id -> serials bought
const batchesOf = new Map();
const purchases = Array.from({ length: 3000 }, (_, i) => {
  const c = company();
  const sup = pick(suppliers);
  const date = randDate();
  const items = Array.from({ length: int(1, 6) }, () => {
    const p = chance(0.15) ? pick(mobiles) : chance(0.1) ? pick(tracked) : pick(goods);
    const quantity = p.id < 'p00060' && mobiles.includes(p) ? int(1, 4) : int(1, 50);
    const it = { name: p.name, quantity, rate: Math.max(1, p.purchasePrice || 100), taxPercent: p.taxPercent, unit: p.unit, hsn: p.hsn };
    if (chance(0.85)) it.productId = p.id;
    if (mobiles.includes(p)) {
      const list = Array.from({ length: quantity }, (_, k) => `35${pad(i, 6)}${pad(k, 3)}${int(10, 99)}`);
      it.serialNo = list.join(', ');
      serialsOf.set(p.id, [...(serialsOf.get(p.id) || []), ...list]);
    }
    if (p.trackBatches) {
      it.batch = `B${int(100, 140)}`; it.expiry = `2027-${pad(int(1, 12), 2)}`; it.mrp = p.sellingPrice;
      batchesOf.set(p.id, [...new Set([...(batchesOf.get(p.id) || []), it.batch])]);
    }
    if (chance(0.05)) it.freeQty = 1;
    return it;
  });
  const total = r2(items.reduce((s, it) => s + it.quantity * it.rate * (1 + it.taxPercent / 100), 0));
  const paid = chance(0.6);
  return {
    id: `pur${pad(i)}`, date, createdAt: `${date}T10:${pad(int(0, 59), 2)}:00.000Z`, invoiceNumber: `SUP/${pad(i)}`,
    supplierName: sup.name, supplierGstin: sup.gstin, items, interstate: chance(0.2), reverseCharge: chance(0.02),
    totalAmount: total, totalTax: r2(total * 0.15), paymentStatus: paid ? 'Paid' : 'Unpaid',
    payments: paid && chance(0.7) ? [{ id: `pp${i}`, date, amount: total, mode: pick(['cash', 'bank-transfer', 'upi']) }] : [],
    ...owner(c),
  };
});

const TYPES = [['tax-invoice', 0.78], ['credit-note', 0.05], ['proforma', 0.05], ['delivery-challan', 0.04], ['bill-of-supply', 0.03], ['sales-order', 0.03], ['composition', 0.02]];
const typeOf = () => { let x = rnd(); for (const [t, p] of TYPES) { if ((x -= p) < 0) return t; } return 'tax-invoice'; };
const bills = Array.from({ length: 10000 }, (_, i) => {
  const c = company();
  const cl = pick(clients);
  const invoiceType = typeOf();
  const date = randDate();
  const items = Array.from({ length: int(1, 8) }, (_, k) => {
    const p = chance(0.1) ? pick(mobiles) : chance(0.08) ? pick(tracked) : pick(products);
    const it = { id: `l${i}_${k}`, name: p.name, quantity: int(1, 10), rate: p.sellingPrice, taxPercent: p.taxPercent, unit: p.unit, hsn: p.hsn, discount: 0, discountType: 'percent' };
    if (chance(0.9)) it.productId = p.id;
    if (mobiles.includes(p) && serialsOf.get(p.id)?.length) { it.quantity = 1; it.serialNo = pick(serialsOf.get(p.id)); }
    if (p.trackBatches && batchesOf.get(p.id)) it.batch = pick(batchesOf.get(p.id));
    if (chance(0.05)) it.freeQty = 1;
    if (chance(0.1) && lineDefs.length) { it.custom = { [lineDefs[0].id]: 'M' }; it.printFields = [{ label: lineDefs[0].label, value: 'M' }]; }
    if (invoiceType === 'credit-note' && chance(0.3)) it.returnCondition = 'Damaged';
    return it;
  });
  const taxable = r2(items.reduce((s, it) => s + it.quantity * it.rate, 0));
  const tax = r2(items.reduce((s, it) => s + it.quantity * it.rate * it.taxPercent / 100, 0));
  const total = r2(taxable + tax);
  const usd = chance(0.01);
  const status = chance(0.02) ? 'cancelled' : chance(0.5) ? 'paid' : chance(0.3) ? 'partial' : chance(0.5) ? 'overdue' : 'unpaid';
  const paidAmt = status === 'paid' ? total : status === 'partial' ? r2(total / 2) : 0;
  const payments = paidAmt ? [{ id: `pay${i}`, date, amount: paidAmt, mode: pick(['cash', 'upi', 'bank-transfer']), receiptNo: chance(0.5) ? `RCP/${pad(i)}` : '' }] : [];
  const no = `${({ 'credit-note': 'CN', proforma: 'QUO', 'sales-order': 'SO' })[invoiceType] || 'INV'}/${pad(i)}`;
  return {
    id: no.replace(/\//g, '-'), invoiceNumber: no, invoiceDate: date, invoiceType, createdAt: `${date}T09:${pad(int(0, 59), 2)}:00.000Z`,
    clientName: cl.name, status, totalAmount: total, totalTaxAmount: tax, paidAmount: paidAmt, payments,
    ...(usd ? { currency: 'USD' } : {}),
    ...(chance(0.01) ? { gstCredits: [{ kind: 'tds', amount: r2(taxable * 0.02), date, receiptId: `rcp${i}`, receiptNo: `RCP/${pad(i)}` }] } : {}),
    data: {
      profile: { gstin: c.gstin, businessName: c.businessName, country: 'India' },
      client: { name: cl.name, gstin: cl.gstin, phone: cl.phone, state: chance(0.8) ? c.state : 'Kerala' },
      items,
      details: { invoiceDate: date, dueDate: date, placeOfSupply: c.state, ...(chance(0.1) ? { buyerOrderNo: `PO-${i}`, buyerOrderDate: date } : {}), ...(chance(0.3) ? { agentName: pick(['Ravi', 'Asha', 'Imran', 'Meera']), agentCommission: '2' } : {}),
        ...(chance(0.2) ? { printFields: [{ label: 'Order no.', value: `ORD-${i}` }] } : {}),
        ...(['tax-invoice', 'delivery-challan'].includes(invoiceType) && chance(0.05) ? { salesOrderNo: `SO/${pad(int(0, 9999))}` } : {}) },
      totals: { total, taxableAmount: taxable, cgst: r2(tax / 2), sgst: r2(tax / 2), igst: 0, totalTaxAmount: tax, taxInclusive: false },
      invoiceOptions: usd ? { currency: 'USD', exchangeRate: chance(0.8) ? 83 : 0 } : {},
      stockApplied: stockEffect(items, invoiceType, status),
    },
  };
});
const ownBills = bills.filter((b) => b.data.profile.gstin === profile.gstin);

const receipts = Array.from({ length: 5000 }, (_, i) => {
  const c = company();
  const date = randDate();
  const linked = chance(0.7) ? pick(bills) : null;
  return {
    id: `rcp${i}`, receiptNo: `RCP/${pad(i)}`, date, amount: int(100, 50000), paymentMode: pick(['Cash', 'UPI', 'Bank Transfer']),
    clientName: linked ? linked.clientName : pick(clients).name,
    ...(linked ? { billId: linked.id, againstInvoice: linked.invoiceNumber } : {}),
    ...(!linked && chance(0.1) ? { allocations: [{ invoiceNo: pick(bills).invoiceNumber, amount: 100 }] } : {}),
    ...owner(c),
  };
});
// Some invoice payments made from those receipts.
for (const r of receipts.slice(0, 1500)) {
  if (!r.billId) continue;
  const b = bills.find((x) => x.id === r.billId);
  b.payments = [...b.payments, { id: chance(0.5) ? r.id : `x${r.id}`, receiptId: r.allocations ? r.id : undefined, receiptNo: r.receiptNo, date: r.date, amount: r.amount, mode: 'upi' }];
}
const staff = Array.from({ length: 40 }, (_, i) => ({ id: `st${i}`, name: `DiceCodes Staff ${i}`, salary: int(10000, 40000), ...owner(profile) }));
const expenses = Array.from({ length: 2000 }, (_, i) => {
  const date = randDate();
  const s = chance(0.1) ? pick(staff) : null;
  return {
    id: `exp${i}`, date, amount: int(100, 20000), gstAmount: chance(0.4) ? int(10, 1000) : 0, category: s ? 'Salary & Wages' : pick(['Rent', 'Travel', 'Tea & snacks', 'Job work']),
    description: 'DiceCodes expense', vendorName: pick(suppliers).name, paymentMode: pick(['Cash', 'UPI']), paymentStatus: 'paid', paidAmount: undefined,
    ...(s ? { staffId: s.id, staffPay: chance(0.5) ? 'advance' : 'salary', salaryMonth: date.slice(0, 7) } : {}),
    ...(chance(0.05) ? { jobWorkId: `job${int(0, 299)}` } : {}),
    ...owner(company()),
  };
});
const debitNotes = Array.from({ length: 400 }, (_, i) => {
  const bill = chance(0.7) ? pick(purchases) : null;
  const items = (bill ? bill.items.slice(0, 1) : [{ name: pick(goods).name, quantity: 2, rate: 100, taxPercent: 18 }]).map((it) => ({ ...it, quantity: 1, line: 0 }));
  const sup = bill ? bill.supplierName : pick(suppliers).name;
  return {
    id: `dn${i}`, dnNumber: `DN/${pad(i)}`, date: randDate(), supplierName: sup, items, interstate: false,
    ...(bill ? { purchaseId: bill.id } : chance(0.4) ? { adjustedOn: pick(purchases).id } : {}),
    stockApplied: Object.fromEntries(items.filter((it) => it.productId).map((it) => [it.productId, -1])),
    ...(i % 37 === 0 ? { cancelled: true } : {}),
    ...owner(bill ? COMPANIES.find((x) => x.gstin === bill.ownerGstin) : company()),
  };
});
const productions = Array.from({ length: 200 }, (_, i) => { const p = pick(goods); return { id: `pr${i}`, date: randDate(), productId: p.id, productName: p.name, qty: 5, cost: 500, stockApplied: { [p.id]: 5, [pick(goods).id]: -3 } }; });
const adjustments = Array.from({ length: 300 }, (_, i) => ({ id: `adj${i}`, date: randDate(), reason: 'damaged', note: '', stockApplied: { [pick(goods).id]: -1 } }));
const MONTH = '2026-11';
const attendance = Object.fromEntries(staff.map((s) => [attendanceId(s.id, MONTH), { days: Object.fromEntries(Array.from({ length: 30 }, (_, d) => [String(d + 1).padStart(2, '0'), pick(['P', 'P', 'P', 'H', 'L', 'O'])])) }]));
const jobs = Array.from({ length: 300 }, (_, i) => ({ id: `job${i}`, vendorName: `DiceCodes Vendor ${i % 30}`, material: pick(['Cloth', 'Thread', 'Buttons']), unit: 'Kg', qty: int(1, 100), returnQty: int(0, 50), status: chance(0.5) ? 'returned' : 'at-vendor', jobCost: int(100, 9000), date: randDate() }));
const materials = Array.from({ length: 500 }, () => ({ clientName: pick(clients).name, material: pick(['Gold', 'Cloth', 'Steel']), unit: 'Kg', qty: int(1, 20), direction: chance(0.6) ? 'in' : 'out', date: randDate() }));

const own = (list) => list.filter((r) => (r.ownerGstin || r.data?.profile?.gstin) === profile.gstin);
const ownPurchases = own(purchases);
const ownReceipts = own(receipts);
const ownExpenses = own(expenses);
const ownNotes = own(debitNotes);
const ownSuppliers = own(suppliers);
const accounts = moneyAccounts(profile);
const allRecords = { products, bills, purchases, productions, debitNotes, adjustments };

// ---- Timing ---------------------------------------------------------------
const results = [];
const digests = {};
const stable = (v) => JSON.stringify(v, (k, x) => (x instanceof Map ? { map: [...x] } : x instanceof Set ? { set: [...x] } : x));
// ms: the best of `runs` (a cold first run is noisy); limit: 150 screen load / 16 per keystroke or row.
// ONLY=text: time only the functions whose name has it (the others run once, untimed).
const ONLY = (process.env.ONLY || '').toLowerCase();
function time(name, fn, { limit = 150, runs = 3 } = {}) {
  if (ONLY && !name.toLowerCase().includes(ONLY)) return fn();
  let best = Infinity; let out;
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    out = fn();
    best = Math.min(best, performance.now() - t);
    if (best > 1000) break; // slow enough to see; once is enough
  }
  console.log(`  ${name}: ${best.toFixed(1)} ms`);
  digests[name] = crypto.createHash('sha1').update(stable(out) ?? 'undefined').digest('hex').slice(0, 16);
  results.push({ name, ms: best, limit });
  return out;
}

const range = { from: '2026-04-01', to: '2027-03-31' };
time('serialStock (IMEI report, all)', () => serialStock({ purchases, bills, debitNotes }));
time('serialCounts (IMEI report counts)', () => serialCounts(serialStock({ purchases, bills, debitNotes })));
time('useSerialStock: serialIndex(serialStock)', () => serialIndex(serialStock({ purchases, bills: ownBills, debitNotes })));
const idx = serialIndex(serialStock({ purchases, bills: ownBills, debitNotes }));
const invoiceItems = Array.from({ length: 8 }, (_, k) => ({ id: `n${k}`, name: mobiles[k].name, productId: mobiles[k].id, quantity: 1, serialNo: k % 2 ? '35' : '' }));
time('serial choices + warnings, 8 lines (per keystroke)', () => {
  const counts = serialCountsOn(invoiceItems);
  return invoiceItems.map((it) => [serialChoicesFor(idx, it, counts).length, serialWarning(idx, it, counts)]);
}, { limit: 16 });
time('productHistory (1 product, this FY)', () => productHistory(allRecords, products[5].id, { ...range, base: 'INR' }));
time('productHistory (1 product, all time)', () => productHistory(allRecords, products[5].id, { base: 'INR' }));
time('productHistory x 50 products', () => products.slice(0, 50).map((p) => productHistory(allRecords, p.id, { ...range, base: 'INR' })?.closing), { limit: 150 * 50 });
time('closingStock (Stock report)', () => closingStock(products, bills, purchases, '2026-03-31', productions, debitNotes, adjustments));
const lines = time('bookLines (Cash & bank, money lines)', () => bookLines({ bills: ownBills, receipts: ownReceipts, expenses: ownExpenses, purchases: ownPurchases, suppliers: ownSuppliers }, accounts));
time('linkedCashLines (Cash book)', () => linkedCashLines({ bills: ownBills, receipts: ownReceipts, expenses: ownExpenses, purchases: ownPurchases, suppliers: ownSuppliers }));
time('dayBook (one month)', () => dayBook({ bills: ownBills, purchases: ownPurchases, debitNotes: ownNotes, expenses: ownExpenses, lines, accounts }, { from: '2026-11-01', to: '2026-11-30' }));
time('dayBook (whole range)', () => dayBook({ bills: ownBills, purchases: ownPurchases, debitNotes: ownNotes, expenses: ownExpenses, lines, accounts }, { from: '2025-04-01', to: '2026-12-31' }));
time('agentSales (By agent)', () => agentSales(ownBills, range));
time('invoiceProfits (Profit column)', () => invoiceProfits(ownBills, products, 'INR'));
time('costOfGoodsSold (P&L)', () => costOfGoodsSold(ownBills, products));
time('costOfGoodsSoldIn (P&L in USD)', () => costOfGoodsSoldIn(ownBills, products, 'USD', billRate));
const client = clients[3].name;
time('lastBilledRate x 8 lines (product picked)', () => invoiceItems.map((it) => lastBilledRate({ bills: ownBills, clientName: client, productId: it.productId, unit: '', currency: 'INR', taxInclusive: false, profile })), { limit: 16 * 8 });
const ph = time('salePriceHistory, 8 products (product picked)', () => salePriceHistory({ bills: ownBills, keys: products.slice(100, 108).map((p) => `${p.id}|${p.unit}`), currency: 'INR', taxInclusive: false, profile }));
time('recentPrices, 8 products (per client change)', () => [...ph].map(([k, s]) => [k, recentPrices(s, client)]), { limit: 16 });
time('lineStock x 8 lines (per keystroke)', () => invoiceItems.map((item) => lineStock({ item, product: products.find((p) => p.id === item.productId), products, invoiceType: 'tax-invoice' })), { limit: 16 });
time('groupOptions + groupByClientKey', () => [groupOptions(clients), groupByClientKey(clients)]);
time('billsInGroup (report filter)', () => billsInGroup(ownBills, clients, 'Dealer'));
time('gstCreditRows (TDS/TCS report)', () => gstCreditRows(ownBills, range));
time('withReturns (Purchases list)', () => withReturns(ownPurchases, ownNotes));
time('pendingCredits', () => pendingCredits(ownNotes, ownPurchases));
time('supplierList', () => supplierList(ownPurchases, ownSuppliers));
time('supplierStatement (1 supplier)', () => supplierStatement(ownPurchases, ownNotes, ownPurchases[0].supplierName, range));
// supplierBalances (v1.10.90 speed) or, before it, one statement per supplier as the Suppliers tab did.
time('SuppliersTab balances (all suppliers)', () => (ss.supplierBalances ? ss.supplierBalances(ownPurchases, ownNotes, ownSuppliers)
  : new Map(ownSuppliers.map((s) => [s.id, supplierStatement(ownPurchases, ownNotes, s.name, { saved: s }).closing]))));
time('partyOutstanding (clients)', () => partyOutstanding(ownBills, periodMonths('fy', 2026)));
time('supplierOutstanding', () => supplierOutstanding(withReturns(ownPurchases, ownNotes), periodMonths('fy', 2026), ownSuppliers, pendingCredits(ownNotes, ownPurchases)));
const prep = time('overview.prepare', () => ov.prepare({ bills, purchases, expenses, receipts, products, debitNotes, profile }));
time('Reports Overview (all blocks)', () => {
  const months = ov.monthsOf(range); const prev = ov.lastYear(range);
  const h = ov.headline(prep, range, TODAY);
  return {
    h, ly: ov.headline(prep, prev, TODAY), owed: ov.owedByAge(prep, new Date(`${TODAY}T00:00:00`)), suppliers: ov.owedToSuppliers(prep),
    pay: ov.daysToPay(prep, range), cash: ov.cashByMonth(prep, months), trend: ov.salesByMonth(prep, months), gst: ov.gstByMonth(prep, months),
    clients: ov.topClients(prep, range), top: ov.topProducts(prep, range), idle: ov.notSelling(prep, TODAY), modes: ov.paymentModes(prep, range),
    cats: ov.expensesByCategory(prep, range), days: ov.weekdayShares(prep, range), states: ov.salesByState(prep, range), sup: ov.purchasesBySupplier(prep, range),
  };
});
time('balanceSheet', () => balanceSheet({ bills, purchases, expenses, receipts, suppliers: ownSuppliers, clients, products, debitNotes, productions, adjustments, lines, accounts, profile, asOn: '2026-12-20' }));
// ClientsView: one account per client (its own bills, every receipt).
const billsByClient = new Map();
for (const b of ownBills) { const k = clientKey(b.clientName); billsByClient.set(k, [...(billsByClient.get(k) || []), b]); }
const savedByKey = new Map(clients.map((c) => [clientKey(c.name), c]));
time('Clients list accounts (all clients)', () => [...billsByClient].map(([key, cBills]) => {
  const o = openingAndAdvance(savedByKey.get(key) || { name: key }, cBills, receipts, profile);
  return [key, clientAccount(key, cBills, profile, null, o.balance).owed];
}));
time('Dashboard openingOwed (all clients)', () => clients.reduce((s, c) => (openingOf(c, profile) > 0 ? s + openingDue(c, ownBills, receipts, profile).due : s), 0));
time('Client dues (1 client: account + unpaid + history)', () => {
  const name = clients[7].name; const saved = clients[7];
  const d = openingAndAdvance(saved, ownBills, receipts, profile);
  return [clientAccount(name, ownBills, profile, null, d.balance), unpaidInvoices(name, ownBills, profile), clientPaymentHistory(name, ownBills, receipts)];
});
time('share message total due (1 bill)', () => clientTotalDue(ownBills[10], ownBills, profile, openingDue(clients[0], ownBills, receipts, profile).due), { limit: 16 });
time('onAccountReceipts (1 client)', () => onAccountReceipts(clients[9].name, ownBills, receipts), { limit: 16 });
time('remindersByClient (Remind all overdue)', () => remindersByClient(ownBills.filter((b) => b.status === 'overdue'), () => ''));
time('salaryFor (all staff, one month)', () => staff.map((s) => salaryFor(s, attendance[attendanceId(s.id, MONTH)]?.days || {}, MONTH, expenses)));
time('vendorLedger (job work)', () => vendorLedger(jobs, expenses));
time('materialBalances', () => materialBalances(materials));
time('Clients search with Your fields (per keystroke)', () => clients.filter((c) => c.name.toLowerCase().includes('7') || searchText(clientDefs, c.custom).toLowerCase().includes('7')), { limit: 16 });
time('withLineFields, 8 lines (per keystroke)', () => withLineFields(invoiceItems, lineDefs), { limit: 16 });
time('productSales (Product performance)', () => productSales(ownBills, products, {}));
time('serialTrail (serial search)', () => serialTrail('3500001', purchases, bills));
const monthBills = ownBills.filter((b) => b.invoiceDate.startsWith(MONTH));
time('GSTR-1 build (one month)', () => buildGstr1Json({ gstin: profile.gstin, fp: '112026', bills: monthBills.filter((b) => ['tax-invoice', 'credit-note'].includes(b.invoiceType) && b.status !== 'cancelled'), supplyBills: monthBills.filter((b) => b.invoiceType === 'bill-of-supply'), docBills: monthBills }));
time('hsnSummary (one year)', () => hsnSummary(ownBills.filter((b) => b.invoiceDate >= range.from && ['tax-invoice', 'credit-note'].includes(b.invoiceType) && b.status !== 'cancelled')));
time('batchMoves (batch stock)', () => batchMoves({ products, bills, purchases, debitNotes }));
const moves = batchMoves({ products, bills, purchases, debitNotes });
time('productBatches (all tracked)', () => tracked.map((p) => productBatches(p, moves)));
time('Dashboard search, all bills (per keystroke)', () => ownBills.filter((b) => billMatchesSearch(b, 'dicecodes client 12')).length, { limit: 50 });
// Each part of what the search reads: client, Your fields on the order, phone, serial, agent, an order date, nothing.
time('Dashboard search, 7 kinds of text', () => ['dicecodes client 12', 'ord-77', '9800000', '3500', 'ravi', 'nov-26', 'zzz'].map((q) => ownBills.filter((b) => billMatchesSearch(b, q)).length), { limit: 350 });
time('findScannedInvoice (per keystroke)', () => findScannedInvoice(ownBills, 'INV/00042'), { limit: 16 });
// orderSummaries (v1.10.90 speed) or, before it, orderSummary for each order as the Dashboard did.
time('Dashboard orderInfo (orderSummary each order)', () => (so.orderSummaries ? [...so.orderSummaries(ownBills).values()] : ownBills.filter(so.isSalesOrder).map((o) => so.orderSummary(o, ownBills))).map((x) => x.status));
time('sortRows: invoices by client name (Dashboard)', () => sortRows(ownBills, { key: 'client', dir: 'asc' }, { client: (b) => b.clientName }).map((b) => b.id));
time('appliedStock all bills', () => ownBills.reduce((s, b) => s + Object.keys(appliedStock(b)).length, 0));

// ---- The server's list read, in a scratch folder ----------------------------
// FILES=0 leaves the folder read out (writing 10,000 files is slow on a PC with a virus scanner).
const scratch = process.env.FILES !== '0' && (!ONLY || ONLY.startsWith('server')) ? fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-scale-')) : '';
if (scratch) try {
  const dir = path.join(scratch, 'bills');
  fs.mkdirSync(dir);
  for (const b of bills) fs.writeFileSync(path.join(dir, `${b.id}.json`), JSON.stringify(b, null, 2));
  // As server.js readAllFromDir and GET /api/bills (copied: server.js starts a server when imported).
  const readAll = () => fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    try { const v = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8').replace(/^\uFEFF/, '')); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch { /* damaged */ }
    return null;
  }).filter(Boolean);
  const read = time('server: read 10,000 bill files', readAll, { runs: 2, limit: 1500 });
  time('server: /api/bills sort (new Date per compare)', () => [...read].sort((a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate)).length, { limit: 50 });
  time('server: /api/bills stringify each', () => read.reduce((s, b) => s + JSON.stringify(b).length, 0), { limit: 300 });
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}

// ---- Report ---------------------------------------------------------------
const w = Math.max(...results.map((r) => r.name.length));
console.log(`\n${'Function'.padEnd(w)}  ${'ms'.padStart(8)}  limit`);
for (const r of results) console.log(`${r.name.padEnd(w)}  ${r.ms.toFixed(1).padStart(8)}  ${r.ms > r.limit ? `SLOW (>${r.limit})` : ''}`);
const slow = results.filter((r) => r.ms > r.limit);
console.log(`\n${results.length} timed, ${slow.length} over the limit.`);

const arg = (flag) => { const i = process.argv.indexOf(flag); return i > 0 ? process.argv[i + 1] : ''; };
if (arg('--save')) { fs.writeFileSync(arg('--save'), JSON.stringify(digests, null, 1)); console.log(`Digest saved to ${arg('--save')}`); }
if (arg('--check')) {
  const before = JSON.parse(fs.readFileSync(arg('--check'), 'utf-8'));
  const diff = Object.keys(before).filter((k) => before[k] !== digests[k]);
  if (diff.length) { console.error(`Different output: ${diff.join('; ')}`); process.exitCode = 1; } else console.log(`Same output as ${arg('--check')} for all ${Object.keys(before).length}.`);
}
