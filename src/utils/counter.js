// v1.10.90 (#288 counter) - the Counter screen (components/CounterBilling.jsx):
// the cart, the change to give back, and the bill it saves. Pure (no storage,
// no React), so scripts/counter-test.mjs can check it.
//
// The saved bill is a normal invoice, built with the same helpers New Invoice
// (InvoiceGenerator.jsx) uses, so GST, totals, stock, numbering and GSTR-1
// treat it exactly like one made there.
import {
  computeInvoiceTotals, GST_SPLIT_EXACT, SALES_INVOICE_TYPES, spreadBillDiscount, stockEffect,
  getAccountById, getPaperSize, getDefaultUnitForMode, isModuleEnabled, getCountryConfig, COUNTRIES,
} from '../utils.js';
import { orderRates } from './gstRateRules.js';
import { addScannedLine, findByBarcode } from './barcode.js';
import { withLineFields } from './lineFields.js';
import { printSnapshot } from './customFields.js';
import { invoiceFieldsPatch } from './customFieldValues.js';
import { START_KEY, startOptionsPatch } from './invoiceStart.js';
import { DEFAULT_OPTIONS } from './invoiceSample.js';

// The business types the counter is on for (and the Dashboard shows its button).
export const COUNTER_TYPES = ['retail_shop', 'restaurant'];
export const isCounterType = (type) => COUNTER_TYPES.includes(type);

// The ways a counter sale is paid (the app's own payment modes, PAID_MODES).
export const COUNTER_MODES = [['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card']];

// The customer of every counter sale, as "Start with Cash Sale" fills it in.
export const CASH_SALE_CLIENT = { name: 'Cash Sale', address: '', city: '', pin: '', state: '', gstin: '', country: '', email: '', phone: '', isSEZ: false, isDeemedExport: false };

// Switch map for a business that was a retail shop or restaurant before the
// counter existed: the counter comes on once (a switch set by hand, on or off,
// is never touched). null = nothing to change.
export const counterSwitchPatch = (map, type) => (isCounterType(type) && !Object.prototype.hasOwnProperty.call(map || {}, 'counter')
  ? { ...(map || {}), counter: true } : null);

// ---- Finding a product ----
// Up to `max` products for what was typed or scanned: the product with that
// barcode first (Barcodes on, and no product is called exactly that), then
// names, HSN or codes containing it, names starting with it first. Same order
// as New Invoice's suggestions.
export function counterMatches(products, query, { barcodesOn = true, max = 8 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const list = products || [];
  const exactName = list.some((p) => String(p.name || '').trim().toLowerCase() === q);
  const hit = barcodesOn && !exactName ? findByBarcode(list, q) : null;
  const has = (v) => String(v || '').toLowerCase().includes(q);
  const found = list.filter((p) => p !== hit && (has(p.name) || has(p.hsn) || (barcodesOn && has(p.barcode))));
  const starts = (p) => (String(p.name || '').toLowerCase().startsWith(q) ? 0 : 1);
  const sorted = [...found].sort((a, b) => starts(a) - starts(b));
  return (hit ? [hit, ...sorted] : sorted).slice(0, max);
}

// The GST rates a line can have (the seller's country, plus the custom rates
// of Print Settings), in New Invoice's order: for a product with no GST % of its own.
export function sellerTaxRates(profile, customRates = []) {
  const cfg = getCountryConfig(profile?.country);
  const base = cfg.taxRates && cfg.taxRates.length ? cfg.taxRates : COUNTRIES[0].taxRates;
  const custom = (Array.isArray(customRates) ? customRates : []).map(Number).filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
  return orderRates([...new Set([...base, ...custom])].sort((a, b) => a - b), (profile?.country || 'India') === 'India');
}

// ---- The cart ----
let lineSeq = 0;
// An empty line, as New Invoice's blankLine makes one (ids stay unique when
// two items are scanned in the same millisecond).
export const blankCartLine = (cart, { invoiceMode = 'goods', showGST = true, taxRate = 0 } = {}) => {
  lineSeq += 1;
  const last = cart.length ? cart[cart.length - 1] : null;
  return {
    id: `${Date.now()}${lineSeq}`, name: '', hsn: '', quantity: 1, rate: 0, discount: 0,
    unit: last?.unit || getDefaultUnitForMode(invoiceMode),
    taxPercent: showGST ? taxRate : 0, cessPercent: 0,
  };
};

// A product goes in the cart: the same product again adds 1 (utils/barcode.js).
// fill(line) makes the product's line (utils/productLine.js).
export const cartAdd = (cart, product, fill, blank) => addScannedLine(cart, product, fill, blank);

const round3 = (n) => Math.round(n * 1000) / 1000;
// + / − on a line; down to nothing takes the line out.
export const stepQty = (cart, id, delta) => cart.flatMap((i) => {
  if (i.id !== id) return [i];
  const next = round3((Number(i.quantity) || 0) + delta);
  return next > 0 ? [{ ...i, quantity: next }] : [];
});
// A quantity typed in the cart ('' while typing; such a line is not saved).
export const setQty = (cart, id, value) => cart.map((i) => (i.id === id
  ? { ...i, quantity: value === '' ? '' : Math.max(0, Number(value) || 0) } : i));
export const removeLine = (cart, id) => cart.filter((i) => i.id !== id);
// The lines that are sold (a quantity above 0).
export const saleLines = (cart) => cart.filter((i) => Number(i.quantity) > 0);
export const itemCount = (cart) => round3(saleLines(cart).reduce((s, i) => s + (Number(i.quantity) || 0), 0));

// ---- Cash ----
const round2 = (n) => Math.round(n * 100) / 100;
// What to give back from the cash received (0 while it is short).
export const changeDue = (total, received) => Math.max(0, round2((Number(received) || 0) - (Number(total) || 0)));
export const cashShort = (total, received) => Math.max(0, round2((Number(total) || 0) - (Number(received) || 0)));
// Buttons for the notes a customer usually hands over: the exact amount, then
// the next round 100, 500 and 2000 above it.
export function quickCash(total) {
  const t = round2(Number(total) || 0);
  if (!(t > 0)) return [];
  const up = (step) => Math.ceil(t / step) * step;
  return [...new Set([t, up(100), up(500), up(2000)])].filter((v) => v >= t).slice(0, 4);
}

// ---- The bill ----
// The type a counter sale is saved as: the sales type chosen in Settings ->
// "New invoice starts with" (Bill of supply for a composition dealer...),
// else Tax invoice. Never a quotation or a challan.
export const counterInvoiceType = (start) => (SALES_INVOICE_TYPES.includes(start?.type) ? start.type : 'tax-invoice');

// Per-invoice options never taken from the saved defaults (as InvoiceGenerator's LUT_OPTION_KEYS).
const PER_BILL_KEYS = ['paymentAccountSnapshot', 'isLUT', 'lutArn', 'lutFy', 'lutManual', 'tdsRecorded', 'roundOffManual'];

// The options the counter bills with: the invoice defaults, as a new invoice
// starts (startOptionsPatch), on a thermal roll (80 mm unless the default
// paper already is one).
export function counterOptions(saved, type, lastType, businessType) {
  const opts = Object.fromEntries(Object.entries(saved || {}).filter(([k]) => !PER_BILL_KEYS.includes(k)));
  // A counter sale never repeats (no recurring template).
  const merged = { ...DEFAULT_OPTIONS, ...opts, ...startOptionsPatch(opts, type, lastType, businessType), recurring: null };
  return getPaperSize(merged.paperSize, merged).kind === 'thermal' ? merged : { ...merged, paperSize: 'thermal80' };
}

// Totals, exactly as New Invoice works them out for a new bill.
export const counterTotals = ({ items, profile, client = CASH_SALE_CLIENT, details, options, clientYtd = 0 }) => computeInvoiceTotals({
  items, profile, client, details, showGST: options.showGST, taxInclusive: false,
  invoiceOptions: { ...options, gstSplit: GST_SPLIT_EXACT, tcsCumulativeThisYear: clientYtd, tdsCumulativeThisYear: clientYtd, tdsRecorded: undefined },
});

// The lines as saved and printed (a bill discount before GST spread on them,
// Your fields cleaned), as New Invoice's billItems.
export const counterBillItems = (items, options, lineDefs = []) => withLineFields(spreadBillDiscount(items, {
  invoiceDiscountBeforeGst: !!options.invoiceDiscountBeforeGst && options.showGST,
  invoiceDiscountValue: options.invoiceDiscountValue, invoiceDiscountType: options.invoiceDiscountType,
}, !options.showGST), lineDefs);

// The bill to save. `items`: the sold lines; `payments`: the payment received
// (with its receipt number); `status`: from paymentStatusFor. `fields`:
// { invoiceDefs, lineDefs, clientDefs, savedClient } (Your fields).
// `printed`: false for Save only.
export function buildCounterBill({ number, profile, client = CASH_SALE_CLIENT, details, items, options, totals, payments, status, invoiceType, terms = {}, fields = {}, pdfTemplate = '', now, printed = true }) {
  const { invoiceDefs = [], lineDefs = [], clientDefs = [], savedClient = null } = fields;
  const paidAmount = round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const { tdsRecorded: _t, [START_KEY]: _s, ...own } = options;
  const anyDiscount = items.some((i) => Number(i.discount) > 0);
  const invoiceOptions = {
    ...own, ...(anyDiscount && !own.showDiscount ? { showDiscount: true } : {}),
    gstSplit: GST_SPLIT_EXACT, pdfStyle: own.pdfStyle || pdfTemplate || 'classic',
    paymentAccountSnapshot: getAccountById(profile, own.selectedAccountId) || null,
  };
  const printFields = printSnapshot(clientDefs, savedClient?.custom);
  const { printFields: _p, ...plainClient } = client;
  return {
    id: number,
    clientName: client.name,
    createdAt: now,
    invoiceNumber: number,
    invoiceDate: details.invoiceDate,
    invoiceType,
    currency: options.currency || 'INR',
    totalAmount: totals.total,
    totalTaxAmount: totals.totalTaxAmount ?? (totals.cgst + totals.sgst + (totals.utgst || 0) + totals.igst + (totals.cess || 0)),
    status,
    paidAmount,
    payments,
    // Save and print counts as printed once, as Print on New Invoice does.
    printedCount: printed ? 1 : 0,
    lastPrintedAt: printed ? now : null,
    data: {
      profile,
      client: printFields.length ? { ...plainClient, printFields } : plainClient,
      details: { ...details, ...invoiceFieldsPatch(invoiceDefs, details), invoiceNumber: number },
      items: counterBillItems(items, options, lineDefs),
      totals, invoiceType, customTerms: terms.text || '', customNotes: '', internalNote: '', extraSections: [],
      invoiceOptions, taxInclusive: false,
      termsPresetId: terms.presetId || '', termsTemplateId: terms.templateId || '',
      stockApplied: stockEffect(items, invoiceType, status),
    },
  };
}

// The same bill under another number (the 409 retry: the number was taken).
export const renumberBill = (bill, number) => ({
  ...bill, id: number, invoiceNumber: number,
  data: { ...bill.data, details: { ...bill.data.details, invoiceNumber: number } },
});

// The UPI payment link for the QR, as invoices build it (InvoicePreview).
export function upiLink({ profile, options, amount, note = 'Counter sale' }) {
  const account = getAccountById(profile, options?.selectedAccountId);
  const upiId = String(account?.upiId || profile?.upiId || '').trim();
  if (!upiId || !(Number(amount) > 0)) return '';
  const enc = encodeURIComponent;
  return `upi://pay?pa=${enc(upiId)}&pn=${enc(profile?.businessName || '')}&am=${Number(amount).toFixed(2)}&cu=INR&tn=${enc(note)}`;
}
export const upiQrOn = (modules) => isModuleEnabled('upiQr', modules);
