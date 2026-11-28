// v1.10.88 - Reports -> Overview (src/utils/overview.js).
// Run: `node scripts/overview-test.mjs`
//
// A small DiceCodes book: two businesses, a credit note, a cancelled invoice,
// a quotation, an invoice in dollars (with a rate) and one in euros (without).
import {
  periodFor, lastYear, monthsOf, changePct, shortMoney, prepare, headline, cashByMonth, salesByMonth,
  owedByAge, owedToSuppliers, daysToPay, topClients, topProducts, notSelling, lowStock, paymentModes,
  gstByMonth, weekdayShares, salesByState, expensesByCategory, purchasesBySupplier, agingRows,
} from '../src/utils/overview.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label}\n     expected: ${e}\n     actual:   ${a}`); }
}

const A = { businessName: 'DiceCodes', gstin: '07ABCDE1234F1Z5', country: 'India', state: 'Delhi' };
const B = { businessName: 'DiceCodes Labs', gstin: '29ABCDE1234F1Z5', country: 'India', state: 'Karnataka' };
const TODAY = '2026-11-28';
const NOW = new Date(2026, 10, 28);
const FY = { from: '2026-04-01', to: '2027-03-31' };

const bill = (o) => ({
  invoiceType: 'tax-invoice', status: 'unpaid', payments: [], paidAmount: 0, totalTaxAmount: 0,
  ...o,
  data: { profile: o.owner || A, client: { name: o.clientName, ...(o.client || {}) }, details: o.details || {}, totals: o.totals || {}, items: o.items || [], invoiceOptions: o.invoiceOptions || {} },
});
const bills = [
  bill({ id: 'b1', invoiceNumber: 'INV-1', invoiceDate: '2026-10-05', clientName: 'Asha Traders', totalAmount: 1180, totalTaxAmount: 180,
    totals: { cgst: 90, sgst: 90, taxableAmount: 1000 }, details: { placeOfSupply: 'Delhi', dueDate: '2026-10-20' },
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 10, rate: 100, taxPercent: 18 }],
    status: 'paid', paidAmount: 1180, payments: [{ amount: 1180, date: '2026-10-15', mode: 'upi' }] }),
  bill({ id: 'b2', invoiceNumber: 'INV-2', invoiceDate: '2026-11-02', clientName: 'Bharat Stores', totalAmount: 2360, totalTaxAmount: 360,
    totals: { igst: 360, taxableAmount: 2000 }, details: { placeOfSupply: 'Karnataka', dueDate: '2026-11-02' },
    items: [{ productId: 'p2', name: 'Keyboard', quantity: 4, rate: 500, taxPercent: 18 }] }),
  bill({ id: 'b3', invoiceType: 'credit-note', invoiceNumber: 'CN-1', invoiceDate: '2026-11-10', clientName: 'Asha Traders', totalAmount: 236, totalTaxAmount: 36,
    totals: { cgst: 18, sgst: 18, taxableAmount: 200 }, details: { placeOfSupply: 'Delhi' },
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 2, rate: 100, taxPercent: 18 }] }),
  bill({ id: 'b4', invoiceNumber: 'INV-3', invoiceDate: '2026-11-05', clientName: 'Asha Traders', totalAmount: 5000, status: 'cancelled',
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 50, rate: 100 }] }),
  bill({ id: 'b5', invoiceType: 'quotation', invoiceNumber: 'QUO-1', invoiceDate: '2026-11-06', clientName: 'Asha Traders', totalAmount: 9999,
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 99, rate: 101 }] }),
  bill({ id: 'b6', invoiceNumber: 'EXP-1', invoiceDate: '2026-11-12', clientName: 'Globex LLC', client: { country: 'USA' }, currency: 'USD',
    invoiceOptions: { currency: 'USD', exchangeRate: 80 }, totalAmount: 100, totals: { igst: 0, taxableAmount: 100, total: 100 },
    items: [{ name: 'Consulting', hsn: '998311', quantity: 1, rate: 100, taxPercent: 0 }],
    status: 'partial', paidAmount: 50, payments: [{ amount: 50, date: '2026-11-20', mode: 'bank-transfer' }] }),
  bill({ id: 'b7', invoiceNumber: 'EU-1', invoiceDate: '2026-11-14', clientName: 'Euro GmbH', currency: 'EUR', invoiceOptions: { currency: 'EUR' }, totalAmount: 50,
    items: [{ name: 'Consulting', hsn: '998311', quantity: 1, rate: 50 }] }),
  bill({ id: 'b8', invoiceNumber: 'INV-0', invoiceDate: '2025-11-03', clientName: 'Asha Traders', totalAmount: 590, totalTaxAmount: 90,
    totals: { cgst: 45, sgst: 45, taxableAmount: 500 },
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 3, rate: 100 }, { productId: 'p4', name: 'Pen Drive', quantity: 2, rate: 100 }],
    status: 'paid', paidAmount: 590, payments: [{ amount: 590, date: '2025-11-10', mode: 'cash' }] }),
  bill({ id: 'b9', invoiceNumber: 'INV-4', invoiceDate: '2026-06-01', clientName: 'Chetan Co', client: { state: 'Delhi' }, totalAmount: 1000,
    details: { dueDate: '2026-07-01' }, items: [{ name: 'Service visit', hsn: '998719', quantity: 1, rate: 1000, taxPercent: 0 }] }),
  bill({ id: 'b10', owner: B, invoiceNumber: 'INV-1', invoiceDate: '2026-11-03', clientName: 'Asha Traders', totalAmount: 100000,
    items: [{ productId: 'p1', name: 'USB Cable', quantity: 1, rate: 100000 }] }),
];
const products = [
  { id: 'p1', name: 'USB Cable', purchasePrice: 60, stock: 50 },
  { id: 'p2', name: 'Keyboard', purchasePrice: 300, stock: 3 },
  { id: 'p3', name: 'Old Mouse', purchasePrice: 100, stock: 7 },
  { id: 'p4', name: 'Pen Drive', purchasePrice: 50, stock: 20 },
  { id: 'p5', name: 'Repair', kind: 'service', purchasePrice: 0 },
];
const ownA = { ownerGstin: A.gstin, ownerName: A.businessName };
const ownB = { ownerGstin: B.gstin, ownerName: B.businessName };
const expenses = [
  { id: 'e1', ...ownA, date: '2026-11-15', amount: 1180, gstAmount: 180, category: 'Rent' },
  { id: 'e2', ...ownA, date: '2026-10-01', amount: 500, gstAmount: 0, category: 'Tea', paymentStatus: 'unpaid' },
  { id: 'e3', ...ownA, date: '2025-11-20', amount: 300, gstAmount: 0, category: 'Rent' },
  { id: 'e4', ...ownB, date: '2026-11-15', amount: 9999, gstAmount: 0, category: 'Rent' },
];
const purchases = [
  { id: 'pb1', ...ownA, date: '2026-11-08', supplierName: 'Delta Supplies', items: [{ name: 'Keyboard', quantity: 5, rate: 300, taxPercent: 18 }],
    payments: [{ amount: 1000, date: '2026-11-18', mode: 'upi' }] },
  { id: 'pb2', ...ownA, date: '2026-10-10', supplierName: 'Echo Metals', interstate: true, totalAmount: 1100, totalTax: 100, paymentStatus: 'Paid' },
  { id: 'pb3', ...ownB, date: '2026-11-08', supplierName: 'Delta Supplies', totalAmount: 50000, totalTax: 0 },
];
const debitNotes = [{ id: 'dn1', ...ownA, purchaseId: 'pb1', date: '2026-11-25', items: [{ name: 'Keyboard', quantity: 1, rate: 300, taxPercent: 18 }] }];
const receipts = [
  { id: 'r1', ...ownA, date: '2026-11-21', amount: 500, paymentMode: 'Cash' },
  { id: 'r2', ...ownA, date: '2026-10-15', amount: 1180, paymentMode: 'UPI', billId: 'b1' },
  { id: 'r3', ...ownB, date: '2026-11-21', amount: 7000, paymentMode: 'Cash' },
];

const prep = prepare({ bills, purchases, expenses, receipts, products, debitNotes, profile: A });

console.log('\n[periods]');
eq(periodFor('fy', TODAY), FY, 'financial year 2026-27');
eq(periodFor('fy', '2027-02-10'), FY, 'February is still in FY 2026-27');
eq(periodFor('month', TODAY), { from: '2026-11-01', to: '2026-11-30' }, 'this month');
eq(periodFor('quarter', TODAY), { from: '2026-10-01', to: '2026-12-31' }, 'this quarter: October-December');
eq(periodFor('quarter', '2027-02-10'), { from: '2027-01-01', to: '2027-03-31' }, 'January-March quarter');
eq(periodFor('quarter', '2026-05-03'), { from: '2026-04-01', to: '2026-06-30' }, 'April-June quarter');
eq(periodFor('custom', TODAY, { from: '2026-11-30', to: '2026-10-01' }), { from: '2026-10-01', to: '2026-11-30' }, 'custom dates the wrong way round are turned round');
eq(lastYear({ from: '2028-02-01', to: '2028-02-29' }), { from: '2027-02-01', to: '2027-02-28' }, 'last year: 29 February becomes the 28th');
eq([monthsOf(FY).length, monthsOf(FY)[0], monthsOf(FY)[11]], [12, '2026-04', '2027-03'], 'twelve months of the financial year');
eq(monthsOf({ from: '2025-01-01', to: '2026-06-30' })[0], '2025-07', 'a longer range shows its last 12 months');

console.log('\n[compare and labels]');
eq([changePct(110, 100), changePct(-50, -100), changePct(5, 0)], [10, 50, null], '% change; none when last year was 0');
eq([shortMoney(950), shortMoney(-12500), shortMoney(1250000), shortMoney(2.5e7)], ['₹950', '-₹12.5k', '₹12.5 L', '₹2.5 Cr'], 'short amounts under bars');

console.log('\n[what counts]');
eq(prep.sales.map((b) => b.id), ['b1', 'b2', 'b3', 'b6', 'b8', 'b9'], 'this business only; cancelled, quotation and the euro invoice without a rate left out');
eq(prep.noRate, 1, 'the invoice with no exchange rate is counted apart');
eq(prep.receipts.map((r) => r.id), ['r1'], 'only the receipt against no invoice counts on its own');

console.log('\n[headline cards]');
const h = headline(prep, FY, TODAY);
eq(h.sales, 11800, 'sales before tax: 1000 + 2000 - 200 credit note + 8000 (USD 100 at 80) + 1000');
eq(h.cogs, 1680, 'cost of goods sold: 600 + 1200 - 120 returned');
eq(h.expenses, 1500, 'expenses before GST');
eq(h.profit, 8620, 'profit as in Profit & Loss: sales - cost of goods - expenses');
eq(h.purchases, 2500, 'purchases before GST');
eq(h.received, 5680, 'received: invoice payments (USD in rupees) + receipt against no invoice');
eq(h.paidOut, 3280, 'paid out: supplier payments + an old bill marked Paid + paid expenses (an unpaid one left out)');
eq([h.gstMonth, h.gst], ['2026-11', 0], 'GST to pay for the latest month that has started');
const ly = headline(prep, lastYear(FY), TODAY);
eq([ly.sales, ly.cogs, ly.expenses, ly.profit, ly.received], [500, 280, 300, -80, 590], 'same months last year');
eq(changePct(h.sales, ly.sales), 2260, 'sales up 2260% on last year');
eq(headline(prep, { from: '2026-10-01', to: '2026-10-31' }, TODAY).gst, 80, 'October GST to pay after input credit');

console.log('\n[month by month]');
const cash = cashByMonth(prep, monthsOf(FY));
eq(cash.find((m) => m.month === '2026-10'), { month: '2026-10', received: 1180, paidOut: 1100, left: 80 }, 'October money in and out');
eq(cash.find((m) => m.month === '2026-11'), { month: '2026-11', received: 4500, paidOut: 2180, left: 2320 }, 'November money in and out');
eq(salesByMonth(prep, ['2026-11'])[0].sales, 9800, 'November sales: 2000 - 200 + 8000');
eq(salesByMonth(prep, ['2025-11'])[0].sales, 500, 'November last year');
const gst = gstByMonth(prep, ['2026-10', '2026-11']);
eq(gst[0], { month: '2026-10', output: 180, itc: 100, payable: 80 }, 'October GST: collected 180, input credit 100 (IGST), 80 to pay');
eq(gst[1], { month: '2026-11', output: 360, itc: 396, payable: 0 }, 'November GST: credit note takes off; ITC less the purchase return');

console.log('\n[what clients owe]');
const owed = owedByAge(prep, NOW);
eq([owed.total, owed.count, owed.overdue], [7360, 3, 3], 'to receive: 2360 + 4000 (USD left) + 1000; all three past due');
eq(owed.buckets.map((x) => [x.id, x.amount, x.count]), [['current', 6360, 2], ['31to60', 0, 0], ['61to90', 0, 0], ['90plus', 1000, 1]], 'by age, as the Aging tab');
eq(owed.mostOwed, { name: 'Globex LLC', amount: 4000 }, 'most owed');
eq(agingRows(bills.filter((b) => b.data.profile === A && b.status !== 'cancelled'), NOW).filter((r) => r.currency === 'USD').map((r) => r.outstanding), [50], 'the Aging tab keeps each invoice in its own currency');
eq(daysToPay(prep, FY), { days: 10, count: 1 }, 'clients pay in 10 days on average (fully paid invoices only)');
eq(owedToSuppliers(prep), { amount: 416, count: 1 }, 'to pay suppliers: 1770 - 1000 paid - 354 returned');

console.log('\n[top lists]');
eq(topClients(prep, FY).map((c) => [c.name, c.amount, c.count]),
  [['Globex LLC', 8000, 1], ['Bharat Stores', 2000, 1], ['Chetan Co', 1000, 1], ['Asha Traders', 800, 1]], 'top clients by sales before tax, credit note taken off');
eq(topProducts(prep, FY).map((p) => [p.name, p.sales, p.profit, p.margin]),
  [['Consulting', 8000, 8000, 100], ['Keyboard', 2000, 800, 40], ['Service visit', 1000, 1000, 100], ['USB Cable', 800, 320, 40]], 'top products: sales, profit, margin');
eq(notSelling(prep, TODAY).map((p) => [p.name, p.stock, p.days]), [['Old Mouse', 7, null], ['Pen Drive', 20, 390]], 'not selling: in stock, no sale in 90 days (never sold first); a service left out');
eq(lowStock(prep, 5), [{ name: 'Keyboard', stock: 3 }], 'low stock at the alert level');

console.log('\n[shares]');
eq(paymentModes(prep, FY).map((m) => [m.id, m.amount, m.share]), [['upi', 1180, 20.8], ['bank', 4000, 70.4], ['cash', 500, 8.8]], 'how you were paid');
eq(weekdayShares(prep, FY).filter((d) => d.count).map((d) => [d.day, d.count, d.share]), [['Mon', 3, 75], ['Thu', 1, 25]], 'busiest days (invoices only)');
eq(salesByState(prep, FY).map((s) => [s.name, s.amount]), [['USA', 8000], ['29-Karnataka', 2000], ['07-Delhi', 1800]], 'sales by place of supply');
eq(expensesByCategory(prep, FY).map((e) => [e.name, e.amount]), [['Rent', 1000], ['Tea', 500]], 'expenses by category, before GST');
eq(purchasesBySupplier(prep, FY).map((s) => [s.name, s.amount]), [['Delta Supplies', 1500], ['Echo Metals', 1000]], 'purchases by supplier, this business only');

console.log('\n[a new business]');
const empty = prepare({ profile: A });
eq([empty.sales.length, headline(empty, FY, TODAY).sales, owedByAge(empty, NOW).total, paymentModes(empty, FY).length], [0, 0, 0, 0], 'no records: zeros, no errors');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
