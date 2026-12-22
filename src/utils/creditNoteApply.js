// v1.10.90 (#304) - a credit note used on a sales invoice, as a debit note is
// adjusted on a purchase bill (#274, utils/debitNotes.js).
//
// A credit note the client has not been refunded is their credit. Its value
// is free for any of their invoices when it is on no invoice (no Original
// Invoice Reference), or when the invoice it is against is settled; while
// that invoice still has a balance, it can go only on that invoice.
//
// Using it puts one payment on the invoice: { mode: 'credit-applied',
// creditNoteId, creditNoteNo, amount } (the mode client credit already uses,
// so cash book, receipts, "Paid by" and every money-received figure leave it
// out). Nothing is written on the credit note: what is used of it is read
// from the invoices not cancelled, so deleting or cancelling the invoice frees
// it. Deleting or cancelling the credit note takes its entries off the
// invoices (withoutCreditNote). It is only a settlement: the credit note's
// GST is reported once, in GSTR-1 9B / CDNR, and no tax moves here.
// Pure: no React, no storage (scripts/credit-note-apply-test.mjs).
import { amountDue, isCreditNote, isCancelledBill, SALES_INVOICE_TYPES, clientKey, localToday, paymentStatusFor, belongsToProfile } from '../utils.js';
import { billCurrency } from './fx.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const norm = (v) => String(v || '').trim().toLowerCase();
const liveSale = (b) => !!b && !isCancelledBill(b) && SALES_INVOICE_TYPES.includes(b.invoiceType || 'tax-invoice');
const sum = (list) => (list || []).reduce((s, p) => s + (Number(p?.amount) || 0), 0);

export const isCreditNoteEntry = (p) => p?.mode === 'credit-applied' && !!p.creditNoteId;
const entryOf = (p, id) => isCreditNoteEntry(p) && p.creditNoteId === id;

// What has been paid on a bill: its payments, else the older paidAmount; an
// old bill marked Paid with neither counts as paid in full (clientLedger).
const paidOn = (b) => {
  const s = sum(b?.payments);
  if (s || Number(b?.paidAmount)) return s || Number(b.paidAmount);
  return b?.status === 'paid' ? amountDue(b) : 0;
};
export const invoiceBalance = (b) => r2(amountDue(b) - paidOn(b));

// Where a credit note is used: [{ billId, invoiceNumber, paymentId, amount, date }].
export function creditNoteUses(cn, bills) {
  if (!cn?.id) return [];
  return (bills || []).filter(liveSale).flatMap((b) => (b.payments || []).filter((p) => entryOf(p, cn.id))
    .map((p) => ({ billId: b.id, invoiceNumber: b.invoiceNumber || b.id, paymentId: p.id || '', amount: r2(p.amount), date: p.date || '' })));
}
export const creditNoteUsed = (cn, bills) => r2(creditNoteUses(cn, bills).reduce((s, u) => s + u.amount, 0));
// Its value not refunded (its own payments are refunds) and not used; 0 once cancelled.
export const creditNoteLeft = (cn, bills) => (isCreditNote(cn)
  ? r2(Math.max(0, amountDue(cn) - paidOn(cn) - creditNoteUsed(cn, bills))) : 0);

// The live invoice of the same client its Original Invoice Reference names, or null.
export function linkedInvoice(cn, bills) {
  const ref = norm(cn?.data?.details?.originalInvoiceRef);
  if (!ref) return null;
  return (bills || []).find((b) => liveSale(b) && norm(b.invoiceNumber) === ref && clientKey(b.clientName) === clientKey(cn.clientName)) || null;
}
const isFree = (cn, bills) => { const inv = linkedInvoice(cn, bills); return !inv || invoiceBalance(inv) <= 0.005; };

// The client's credit notes with free value with this business (`profile`;
// null: any), oldest first, for a new invoice: [{ billId, invoiceNumber, invoiceDate, left }].
export function freeCreditNotes(clientName, bills, profile = null) {
  const key = clientKey(clientName);
  if (!key) return [];
  return (bills || []).filter((b) => isCreditNote(b) && clientKey(b.clientName) === key && belongsToProfile(b, profile) && isFree(b, bills))
    .map((b) => ({ billId: b.id, invoiceNumber: b.invoiceNumber || b.id, invoiceDate: b.invoiceDate || '', left: creditNoteLeft(b, bills) }))
    .filter((c) => c.left > 0.005)
    .sort((a, b) => String(a.invoiceDate).localeCompare(String(b.invoiceDate)));
}

// The invoices a credit note can go on ("Use on an invoice"): the client's
// sales with this business in its currency that still have a balance, oldest
// first; only its own invoice while that one has a balance.
export function invoicesToApply(cn, bills, profile = null) {
  const own = linkedInvoice(cn, bills);
  if (own && invoiceBalance(own) > 0.005) return [own];
  return (bills || []).filter((b) => liveSale(b) && clientKey(b.clientName) === clientKey(cn?.clientName)
    && billCurrency(b) === billCurrency(cn) && belongsToProfile(b, profile) && invoiceBalance(b) > 0.005)
    .sort((a, b) => String(a.invoiceDate || '').localeCompare(String(b.invoiceDate || '')));
}

// The payment entry for `amount` of credit note `cn` ({ id, invoiceNumber }).
export const creditNoteEntry = (cn, amount, date = localToday()) => {
  const no = cn.invoiceNumber || cn.id;
  return {
    id: `cn_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, amount: r2(amount), date, mode: 'credit-applied',
    creditNoteId: cn.id, creditNoteNo: no, note: `Credit note ${no} applied`, recordedAt: new Date().toISOString(),
  };
};
const withPayments = (b, payments) => {
  const paid = r2(sum(payments));
  return { ...b, payments, paidAmount: paid, status: isCancelledBill(b) ? 'cancelled' : paymentStatusFor(b, paid) };
};

// '' when `amount` of the credit note can go on the invoice, else what to fix.
export function applyProblem(cn, invoice, amount, bills) {
  const amt = r2(amount);
  if (!(amt > 0)) return 'Enter the amount to use';
  const left = creditNoteLeft(cn, bills);
  if (amt > left + 0.005) return `Only ${left.toFixed(2)} of ${cn.invoiceNumber || 'the credit note'} is left`;
  const due = invoiceBalance(invoice);
  if (amt > due + 0.005) return `${invoice.invoiceNumber || 'The invoice'} has only ${due.toFixed(2)} to pay`;
  return '';
}

// The invoice with `amount` of the credit note used on it, ready to save.
export const withCreditNote = (invoice, cn, amount, date = localToday()) => withPayments(invoice, [...(invoice.payments || []), creditNoteEntry(cn, amount, date)]);

// The invoices that change when a credit note's uses are taken off (Remove,
// or the credit note deleted or cancelled), ready to save.
export const withoutCreditNote = (cnId, bills) => (bills || [])
  .filter((b) => (b.payments || []).some((p) => entryOf(p, cnId)))
  .map((b) => withPayments(b, b.payments.filter((p) => !entryOf(p, cnId))));

// The credit note entries on an invoice, for its print: [{ no, amount }].
export const creditNotesOn = (payments) => (payments || []).filter(isCreditNoteEntry).map((p) => ({ no: p.creditNoteNo || p.creditNoteId, amount: r2(p.amount) }));
