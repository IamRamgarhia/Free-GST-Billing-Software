// v1.10.87 (#194) - our own number for a purchase bill (PUR/26-27/0001), kept
// apart from the supplier's bill number (invoiceNumber), and the check for a
// supplier bill entered twice. Pure, so scripts/purchase-numbers-test.mjs can
// run it.
import { formatDocNumber, getFinancialYearLabel, parseLocalDate } from '../utils.js';

// PUR/26-27/0001 - the financial year (April-March) of the bill's date, as PO/26-27/0001.
export const formatVoucherNumber = (n, date) => formatDocNumber({
  settings: { format: 'branded', brandPrefix: '', separator: '/', showFinYear: true, padDigits: 4, fyStyle: 'short' },
  typePrefix: 'PUR',
  next: n,
  fyLabel: getFinancialYearLabel(date ? parseLocalDate(date) : new Date()),
});

// The next free number in the bill date's year: one more than the highest
// PUR/<that year>/<n> on the bills given (this business's), so each year
// starts again at 0001 and a number typed by hand (PUR/26-27/0150) is carried
// on from. Anything else in the box (another series, a supplier's number) is
// left out. `exceptId` - the bill being edited.
// ponytail: worked out from the bills on screen, not a server counter; two
// PCs saving a bill in the same second could get the same number (Save checks
// for that against the bills it has). A counter if several PCs share one book.
export const nextVoucherNumber = (purchases, date, exceptId = null) => {
  const prefix = formatVoucherNumber(1, date).replace(/\d+$/, '').toUpperCase();
  const top = (purchases || []).reduce((max, p) => {
    if (!p || (exceptId && p.id === exceptId)) return max;
    const v = String(p.voucherNumber || '').trim().toUpperCase();
    if (!v.startsWith(prefix)) return max;
    const rest = v.slice(prefix.length);
    return /^\d{1,9}$/.test(rest) ? Math.max(max, Number(rest)) : max;
  }, 0);
  return formatVoucherNumber(top + 1, date);
};

const norm = (s) => String(s ?? '').trim().toLowerCase();

// The same supplier: the GSTIN when both bills have one, else the name.
export const sameSupplier = (a, b) => {
  const ga = norm(a?.supplierGstin), gb = norm(b?.supplierGstin);
  if (ga && gb) return ga === gb;
  const na = norm(a?.supplierName);
  return !!na && na === norm(b?.supplierName);
};

// Another saved bill from the same supplier with the same supplier bill
// number, or null. `exceptId` - the bill being edited.
export const findDuplicateBill = (bill, purchases, exceptId = null) => {
  const no = norm(bill?.invoiceNumber);
  if (!no) return null;
  return (purchases || []).find(p => p && !(exceptId && p.id === exceptId)
    && norm(p.invoiceNumber) === no && sameSupplier(p, bill)) || null;
};

// The Supplier box's list: saved suppliers first, then suppliers from past
// bills not saved (same name, any case, counted once).
export const mergeSuppliers = (saved, past) => {
  const names = new Set((saved || []).map(s => norm(s.name)));
  return [
    ...(saved || []).filter(s => norm(s.name)).map(s => ({ ...s, saved: true })),
    ...(past || []).filter(s => norm(s.name) && !names.has(norm(s.name))),
  ];
};
