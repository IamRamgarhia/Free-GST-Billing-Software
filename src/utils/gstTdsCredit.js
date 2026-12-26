// v1.10.90 (#303) - GST TDS and GST TCS taken off a payment. A government
// department deducts 2% GST TDS (CGST Act s.51) from a payment over the
// contract limit; an e-commerce operator collects GST TCS (s.52) from what it
// pays out. Either way the client pays less and the rest is credited to your
// electronic cash ledger on the GST portal, where you claim it.
//
// Kept apart from income-tax TDS (utils/tdsTcs.js, totals.tdsAmount): it is
// recorded on the receipt and put on the invoice as
//   bill.gstCredits: [{ kind: 'tds' | 'tcs', amount, date, receiptId, receiptNo }]
// one entry per receipt, so the invoice is owed less (amountDue in utils.js)
// and can become Paid. Editing or deleting the receipt changes or removes it.
// Pure: no React, no storage. Tested by scripts/gst-tds-credit-test.mjs.

import { SALES_INVOICE_TYPES } from '../utils.js';
import { taxableOf, inRange, quarterOf } from './tdsTcs.js';
import { billInInr } from './fx.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const GST_CREDIT_KINDS = {
  tds: { label: 'GST TDS', by: 'Government department or public body', rate: 2 },
  tcs: { label: 'GST TCS', by: 'E-commerce operator', rate: 0.5 },
};

// The GST TDS / TCS already on a bill (all receipts).
export const gstCreditTotal = (bill) => r2((bill?.gstCredits || []).reduce((s, c) => s + (Number(c?.amount) || 0), 0));

// Can be recorded on a receipt for an Indian sales invoice to a client in India.
export const gstCreditAllowed = (bill) => !!bill && SALES_INVOICE_TYPES.includes(bill.invoiceType || 'tax-invoice')
  && (bill.data?.profile?.country || 'India') === 'India'
  && ['', 'India'].includes(String(bill.data?.client?.country || '').trim());

// What is usually taken: 2% (TDS) or 0.5% (TCS) of the value before GST.
export const suggestedGstCredit = (bill, kind = 'tds') => r2(taxableOf(bill) * (GST_CREDIT_KINDS[kind]?.rate || 0) / 100);

const ofReceipt = (receipt) => (c) => (receipt?.id && c?.receiptId === receipt.id) || (!!receipt?.receiptNo && c?.receiptNo === receipt.receiptNo);

// The bill without this receipt's entry (the same bill when it had none).
export function withoutGstCredit(bill, receipt) {
  const list = bill?.gstCredits || [];
  const kept = list.filter((c) => !ofReceipt(receipt)(c));
  if (kept.length === list.length) return bill;
  const { gstCredits: _old, ...rest } = bill;
  return kept.length ? { ...rest, gstCredits: kept } : rest;
}

// The bill with this receipt's entry set (replacing the one it had). An
// amount of 0 or less takes it off.
export function withGstCredit(bill, receipt, { kind = 'tds', amount = 0, date = '' } = {}) {
  const base = withoutGstCredit(bill, receipt);
  const amt = r2(amount);
  if (!(amt > 0)) return base;
  const entry = { kind: kind === 'tcs' ? 'tcs' : 'tds', amount: amt, date: date || receipt?.date || '', receiptId: receipt?.id || '', receiptNo: receipt?.receiptNo || '' };
  return { ...base, gstCredits: [...(base.gstCredits || []), entry] };
}

// One row per entry in the period (by the receipt's date), for the report:
// claim them in the electronic cash ledger once they show on the portal.
export const gstCreditRows = (bills, range = {}) => (bills || []).flatMap((orig) => {
  if (!orig?.gstCredits?.length) return [];
  const b = billInInr(orig) || orig;
  const client = b.data?.client || {};
  return orig.gstCredits.filter((c) => Number(c?.amount) > 0 && inRange(c.date, range)).map((c, i) => ({
    id: `${orig.id}-${i}`,
    date: c.date,
    quarter: quarterOf(c.date),
    kind: GST_CREDIT_KINDS[c.kind]?.label || 'GST TDS',
    party: client.name || orig.clientName || '',
    gstin: client.gstin || '',
    invoiceNumber: orig.invoiceNumber || '',
    receiptNo: c.receiptNo || '',
    taxable: taxableOf(b),
    amount: r2(c.amount),
  }));
}).sort((a, b) => a.date.localeCompare(b.date) || a.invoiceNumber.localeCompare(b.invoiceNumber));
