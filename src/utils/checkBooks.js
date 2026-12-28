// v1.10.88 - Reports -> Check my books: the things in the books to fix, each
// with a count and the screen that fixes it (components/CheckBooks.jsx).
// Pure: no React, no storage (tested in scripts/check-books-test.mjs).
//
// Pass this business's invoices, purchase bills, money lines and accounts;
// clients and products too: each business keeps its own (with 2+ businesses
// the server lists only the open one's).
import { countsAsSales, belongsToProfile, trackedStock } from '../utils.js';
import { liveLines, NO_BANK } from './accounts.js';
import { purchaseTotals } from './purchaseOrders.js';

const hasText = (v) => !!String(v ?? '').trim();
const noHsn = (v) => !hasText(v) || String(v).trim().toUpperCase() === 'N/A';
const isIndia = (country) => !hasText(country) || /^(in|ind|india)$/i.test(String(country).trim());

// Tax invoices (not bills of supply, quotations or cancelled ones) with a line
// that has no HSN / SAC code: GSTR-1's HSN table leaves that line out.
export const invoicesMissingHsn = (bills, profile) => (bills || []).filter((b) => belongsToProfile(b, profile)
  && countsAsSales(b) && (b.invoiceType || 'tax-invoice') === 'tax-invoice'
  && (b.data?.items || []).some((i) => hasText(i.name) && noHsn(i.hsn)));

// Clients in India with no state: the state decides the place of supply
// (CGST + SGST or IGST). "Cash Sale" walk-ins are left out.
export const clientsMissingState = (clients) => (clients || []).filter((c) => c && !hasText(c.state)
  && isIndia(c.country) && !/^cash sale$/i.test(String(c.name || '').trim()));

// Products whose stock count went below zero (sold more than was entered).
export const negativeStock = (products) => (products || []).filter((p) => (trackedStock(p) ?? 0) < 0);

// Cash in hand and each bank account in use with no opening balance (Cash &
// bank -> Accounts). The stand-in "Bank" of a business with no bank account
// in Settings, and archived accounts, are left out.
export const accountsWithoutOpening = (lines, accounts) => (accounts || []).filter((a) => a.active !== false && a.id !== NO_BANK
  && !liveLines(lines || [], a.id).some((l) => l.kind === 'opening'));

// GST on a purchase bill (not reverse charge: then you pay the tax yourself).
const billGst = (p) => {
  if (p.reverseCharge) return 0;
  if (Array.isArray(p.items) && p.items.length) { const t = purchaseTotals(p.items); return t.tax + t.cess; }
  return (Number(p.totalTax) || 0) + (Number(p.totalCess) || 0);
};
// Purchase bills with GST to claim as input credit but no supplier bill no.
// or no supplier GSTIN: GSTR-2B matching and the credit need both.
export const purchasesMissingItcDetails = (purchases, profile) => (purchases || []).filter((p) => belongsToProfile(p, profile)
  && p.status !== 'cancelled' && billGst(p) > 0.005 && (!hasText(p.invoiceNumber) || !hasText(p.supplierGstin)));

const names = (rows, pick) => rows.slice(0, 3).map(pick).filter(Boolean);

// The list on screen: [{ id, title, count, examples, fix, go: { view, click } }],
// problems first, in the order to fix them. `difference` is the balance
// sheet's "Not explained by the records" (null when not worked out);
// `india` false leaves out the GST-only checks.
export function checkBooks({ bills = [], clients = [], products = [], purchases = [], lines = [], accounts = [], profile = null, difference = null, india = true } = {}) {
  const hsn = india ? invoicesMissingHsn(bills, profile) : [];
  const state = india ? clientsMissingState(clients) : [];
  const stock = negativeStock(products);
  const opening = accountsWithoutOpening(lines, accounts);
  const itc = india ? purchasesMissingItcDetails(purchases, profile) : [];
  const diff = Number(difference) || 0;
  const rows = [
    india && { id: 'hsn', count: hsn.length, title: 'Invoices with an item that has no HSN code',
      fix: 'Open each invoice and type the HSN (goods) or SAC (services) code. GSTR-1 needs it.',
      examples: names(hsn, (b) => b.invoiceNumber), go: { view: 'dashboard' }, cta: 'Open invoices' },
    india && { id: 'state', count: state.length, title: 'Clients with no state',
      fix: 'The state decides CGST + SGST or IGST. Edit the client and pick the state.',
      examples: names(state, (c) => c.name), go: { view: 'clients' }, cta: 'Open clients' },
    { id: 'stock', count: stock.length, title: 'Products with stock below zero',
      fix: 'More was sold than was entered. Enter the missing purchase bill, or correct the stock.',
      examples: names(stock, (p) => p.name), go: { view: 'inventory' }, cta: 'Open products' },
    { id: 'opening', count: opening.length, title: 'Cash or bank accounts with no opening balance',
      fix: 'Enter what was in cash and in each bank account on the day you started.',
      examples: names(opening, (a) => a.name), go: { view: 'cashbook', click: 'Accounts' }, cta: 'Open accounts' },
    { id: 'difference', count: Math.abs(diff) >= 0.005 ? 1 : 0, amount: diff, title: 'Balance sheet: an amount not explained by the records',
      fix: 'Usually a missing opening balance, or a purchase or expense never entered.',
      examples: [], go: { view: 'reports', click: 'Balance sheet' }, cta: 'Open balance sheet' },
    india && { id: 'itc', count: itc.length, title: "Purchase bills with GST but no supplier's bill no. or GSTIN",
      fix: 'Input tax credit needs both. Edit the bill and fill them in.',
      examples: names(itc, (p) => p.supplierName || p.invoiceNumber), go: { view: 'purchases' }, cta: 'Open purchases' },
  ].filter(Boolean);
  return [...rows.filter((r) => r.count > 0), ...rows.filter((r) => r.count === 0)];
}
