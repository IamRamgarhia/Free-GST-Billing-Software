// v1.10.85 (#157, #148) - a client's account: payment history, the latest
// payment on an invoice, the items of an invoice for the statement, the
// client's outstanding against a credit limit, and the WhatsApp / email text
// sent with the Statement and Aging PDFs.
// Pure functions (no fetch / React), so scripts/client-ledger-test.mjs can
// run them in Node.
import { amountDue, paymentStatusFor, salesSign, belongsToProfile, calculateLineItemTax, formatCurrency, isCancelledBill, clientKey, businessKeyOf } from '../utils.js';
import { billInInr, billRate, billCurrency, baseCurrencyOf } from './fx.js';
import { allocatedByReceipt, onAccountPart, isSplitReceipt } from './receiptAlloc.js';
import { creditNoteUsed, creditNotesOn, isCreditNoteEntry } from './creditNoteApply.js';

const PAYMENT_MODES = {
  'bank-transfer': 'Bank Transfer', upi: 'UPI', cash: 'Cash', cheque: 'Cheque', card: 'Card', other: 'Other',
};
export const paymentModeName = (mode) => PAYMENT_MODES[mode] || mode || '';

// v1.10.86 (#202) - one name key everywhere (utils.clientKey): case and
// spaces do not split a client's ledger.
export { clientKey };
const sameName = (a, b) => clientKey(a) === clientKey(b);

// Money actually received. Moving a client's credit from one invoice to
// another (credit-applied / credit-transferred-out) is no new money, so it is
// not listed as a payment.
const isReceived = (p) => (Number(p?.amount) || 0) > 0
  && p.mode !== 'credit-applied' && p.mode !== 'credit-transferred-out';

// v1.10.89 (#271) - how an invoice was paid, for the thermal receipt: "Cash",
// or with the amounts when there is more than one mode ("Cash 200.00, UPI
// 300.00"). '' when nothing was received.
export function paidByText(payments) {
  const byMode = new Map();
  for (const p of (payments || []).filter(isReceived)) {
    const name = paymentModeName(p.mode) || 'Other';
    byMode.set(name, (byMode.get(name) || 0) + Number(p.amount));
  }
  if (byMode.size < 2) return [...byMode.keys()].join('');
  return [...byMode].map(([name, amount]) => `${name} ${amount.toFixed(2)}`).join(', ');
}

// v1.10.90 (#318) - what an invoice prints under its total once money is
// received (a cash sale printed "Total Due" as if nothing was paid):
// { paid, by: 'Cash' or 'Cash 200.00, UPI 300.00', balance } - balance is the
// amount due (less TDS) still to pay. null when nothing was received.
// v1.10.90 (#304) - credit notes used on it print as their own lines
// ("Credit note CN-12 applied"): `credits` [{ no, amount }], left out of paid.
export function invoicePaidLine(payments, totals) {
  const credits = creditNotesOn(payments);
  const all = r2((payments || []).reduce((s, p) => s + (Number(p?.amount) || 0), 0));
  const paid = r2(all - credits.reduce((s, c) => s + c.amount, 0));
  if (!(all > 0.005)) return null;
  const due = amountDue({ totalAmount: totals?.total, data: { totals } });
  return { paid, by: paidByText(payments), balance: r2(Math.max(0, due - all)), ...(credits.length ? { credits } : {}) };
}

// Every payment the client made, newest first: the payments recorded on their
// invoices (bill.payments), plus receipts made on the Receipts page that are
// on no invoice (an advance, a deposit). A receipt made against an invoice is
// already one of that invoice's payments (same id, or same receipt number),
// so it is not listed twice.
// v1.10.86 (#214) - the client's receipts that are on no invoice (an
// advance, a payment on their opening balance): not one of the payments on
// their invoices (same id, or same receipt number).
// v1.10.90 (speed) - worked out once per list and kept while the screen
// passes the same array (the lists are replaced, never changed in place, when
// they reload): the Clients list asks this for every client, the balance
// sheet and Dashboard for every opening balance, and each used to read every
// bill and receipt again (23 s with 800 clients, scripts/scale-check.mjs).
const onceFor = (cache, list, build) => {
  if (!Array.isArray(list)) return build(list || []);
  if (!cache.has(list)) cache.set(list, build(list));
  return cache.get(list);
};
const RECEIPTS_BY_CLIENT = new WeakMap();
const PAID_BY_CLIENT = new WeakMap();
const PARTS = new WeakMap();
// Map(client key -> receipts, in their order).
const receiptsByClient = (receipts) => onceFor(RECEIPTS_BY_CLIENT, receipts, (list) => {
  const by = new Map();
  for (const r of list) {
    const k = clientKey(r.clientName);
    if (by.has(k)) by.get(k).push(r); else by.set(k, [r]);
  }
  return by;
});
// Map(client key -> { ids, receiptNos }) of the payments on their invoices.
const paidByClient = (bills) => onceFor(PAID_BY_CLIENT, bills, (list) => {
  const by = new Map();
  for (const b of list) {
    const k = clientKey(b.clientName);
    if (!by.has(k)) by.set(k, { ids: new Set(), receiptNos: new Set() });
    const { ids, receiptNos } = by.get(k);
    for (const p of b.payments || []) {
      if (p.id) ids.add(p.id);
      if (p.receiptNo) receiptNos.add(p.receiptNo);
    }
  }
  return by;
});
const NO_PAYMENTS = { ids: new Set(), receiptNos: new Set() };

export function onAccountReceipts(clientName, bills, receipts = []) {
  const who = clientKey(clientName);
  const { ids, receiptNos } = paidByClient(bills).get(who) || NO_PAYMENTS;
  // v1.10.88 - a split receipt (Settle oldest first): only what is on no invoice.
  return (receiptsByClient(receipts).get(who) || []).flatMap((r) => {
    if (isSplitReceipt(r)) { const rest = onAccountPart(r, onceFor(PARTS, bills, allocatedByReceipt)); return rest ? [rest] : []; }
    return !ids.has(r.id) && !(r.receiptNo && receiptNos.has(r.receiptNo)) && (Number(r.amount) || 0) > 0 ? [r] : [];
  });
}

export function clientPaymentHistory(clientName, bills, receipts = []) {
  const rows = [];
  const who = clientKey(clientName);
  for (const b of bills || []) {
    if (clientKey(b.clientName) !== who) continue;
    for (const p of b.payments || []) {
      if (!isReceived(p)) continue;
      rows.push({
        key: `${b.id}:${p.id || rows.length}`, date: p.date || '', invoiceNumber: b.invoiceNumber || '',
        amount: Number(p.amount) || 0, mode: paymentModeName(p.mode), note: p.note || '',
        currency: b.currency || b.data?.invoiceOptions?.currency || 'INR',
      });
    }
  }
  for (const r of onAccountReceipts(clientName, bills, receipts)) {
    rows.push({
      key: `rcp:${r.id || r.receiptNo}`, date: r.date || '', invoiceNumber: r.againstInvoice || '',
      amount: Number(r.amount) || 0, mode: paymentModeName(r.paymentMode), note: r.note || r.referenceNo || '',
      currency: r.currency || 'INR', receiptNo: r.receiptNo || '',
    });
  }
  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

// The date of the latest money received on an invoice (YYYY-MM-DD), or ''.
export const latestPaymentDate = (bill) => (bill?.payments || [])
  .filter(isReceived).map((p) => String(p.date || '')).sort().pop() || '';

// What has been paid on a bill: its payments, else the older paidAmount field.
// An old bill marked Paid with neither counts as paid in full.
const paidOn = (bill) => {
  const fromPayments = (bill.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  if (fromPayments || Number(bill.paidAmount)) return fromPayments || Number(bill.paidAmount);
  return bill.status === 'paid' ? amountDue(bill) : 0;
};
const r2 = (n) => Math.round(n * 100) / 100;
// v1.10.90 (#304) - what of a credit note is used on invoices (it is then no
// longer owed back), in the bill's currency as counted (`shown`, at its rate).
const usedOf = (raw, bills, shown = raw) => (raw?.invoiceType === 'credit-note'
  ? creditNoteUsed(raw, bills) * (Number(shown?.fxFrom?.rate) || 1) : 0);

// A client's account with the active business, in its own currency
// (baseCurrencyOf): `owed` - each sale's amount due less what was paid on it,
// less credit notes not yet refunded (a paid or overpaid invoice counts 0);
// `credit` - what they overpaid (as clientCredit.js counts it: payments
// beyond what a bill owes, credit already moved to another bill left out);
// `missing` - the currencies of invoices in another currency with no saved
// exchange rate, which are left out. Quotations, challans and cancelled
// invoices owe nothing. Other businesses' invoices are left out.
// `excludeId`: the invoice being edited, which is counted as "this invoice".
// v1.10.86 (#214) - `opening`: what is left of their opening balance
// (openingDue().due): owed when above 0, their advance (credit) when below.
export function clientAccount(clientName, bills, profile, excludeId = null, opening = 0) {
  const open = Number(opening) || 0;
  const out = { owed: Math.max(0, open), credit: Math.max(0, -open), missing: [] };
  if (!String(clientName || '').trim()) return { ...out, owed: r2(out.owed), credit: r2(out.credit) };
  const base = baseCurrencyOf(profile);
  const who = clientKey(clientName);
  for (const raw of bills || []) {
    if (raw.id === excludeId || clientKey(raw.clientName) !== who || !belongsToProfile(raw, profile)) continue;
    const b = billInInr(raw, base);
    if (!b) { if (salesSign(raw)) out.missing.push(billCurrency(raw)); continue; }
    const sign = salesSign(b);
    const owes = sign ? amountDue(b) : 0;
    const cash = (b.payments || []).reduce((s, p) => s + (p.mode === 'credit-applied' ? 0 : Number(p.amount) || 0), 0);
    if (cash - owes > 0.005 && sign >= 0 && !isCancelledBill(b)) out.credit += cash - owes;
    if (!sign) continue;
    const paid = paidOn(b) + usedOf(raw, bills, b);
    if (paymentStatusFor(b, paid) === 'paid') continue;
    out.owed += sign * Math.max(0, owes - paid);
  }
  return { ...out, owed: r2(out.owed), credit: r2(out.credit) };
}

// What a client owes the active business (clientAccount().owed).
export const clientOutstanding = (clientName, bills, profile, excludeId = null, opening = 0) => clientAccount(clientName, bills, profile, excludeId, opening).owed;

// v1.10.88 - the client's sales with this business that still have a balance,
// oldest first: { id, invoiceNumber, invoiceDate, dueDate, balance, currency }
// (balance in the invoice's own currency). Paid, cancelled, quotations,
// challans and credit notes are left out. `excludeId`: the invoice being edited.
export function unpaidInvoices(clientName, bills, profile, excludeId = null) {
  if (!String(clientName || '').trim()) return [];
  const out = [];
  const who = clientKey(clientName);
  for (const b of bills || []) {
    if (b.id === excludeId || salesSign(b) !== 1 || clientKey(b.clientName) !== who || !belongsToProfile(b, profile)) continue;
    const paid = paidOn(b);
    if (paymentStatusFor(b, paid) === 'paid') continue;
    const balance = r2(amountDue(b) - paid);
    if (balance <= 0.005) continue;
    out.push({ id: b.id, invoiceNumber: b.invoiceNumber || b.id || '', invoiceDate: b.invoiceDate || '', dueDate: b.data?.details?.dueDate || '', balance, currency: billCurrency(b) });
  }
  return out.sort((a, b) => String(a.invoiceDate).localeCompare(String(b.invoiceDate)));
}

// v1.10.87 (#226) - what the client owes in all when this invoice is sent:
// this invoice's balance, plus what is still due on their other invoices with
// this business in the same currency (less credit notes not refunded, as on
// their account; paid and cancelled ones count 0; another currency is left
// out, no rate is guessed), plus `opening` - their opening balance still owed
// (openingDue().due), counted on base-currency invoices only.
// The invoice itself is matched by id or number (the invoice screen's copy
// has no id). { thisDue, earlier, total }.
export function clientTotalDue(bill, bills, profile, opening = 0) {
  // Only a sale is owed: a quotation, challan, credit note or cancelled one gives 0.
  if (salesSign(bill) <= 0) return { thisDue: 0, earlier: 0, total: 0 };
  const cur = billCurrency(bill);
  const thisDue = r2(Math.max(0, amountDue(bill) - paidOn(bill)));
  let earlier = cur === baseCurrencyOf(profile) ? Math.max(0, Number(opening) || 0) : 0;
  const who = clientKey(bill.clientName);
  for (const b of bills || []) {
    if ((bill.id && b.id === bill.id) || (bill.invoiceNumber && b.invoiceNumber === bill.invoiceNumber)) continue;
    if (clientKey(b.clientName) !== who || !belongsToProfile(b, profile) || billCurrency(b) !== cur) continue;
    const sign = salesSign(b);
    if (!sign) continue;
    const paid = paidOn(b) + usedOf(b, bills);
    if (paymentStatusFor(b, paid) === 'paid') continue;
    earlier += sign * Math.max(0, amountDue(b) - paid);
  }
  earlier = r2(earlier);
  return { thisDue, earlier, total: r2(thisDue + earlier) };
}

// ---- v1.10.86 (#214) opening balance ----
// What a client owed you (or had paid in advance) when you started with this
// app, on the "as on" date: saved on the client as openingBalance (amount),
// openingBalanceDate (YYYY-MM-DD), openingBalanceType ('receivable', the
// default, or 'advance') and openingBalanceBusiness (the business it is with;
// blank counts in every business).

// The start of the financial year `today` is in (1 April): the "as on" date
// an opening balance gets when none is typed.
export const fyStartDate = (today) => {
  const [y, m] = String(today || '').split('-').map(Number);
  return `${m >= 4 ? y : y - 1}-04-01`;
};

// The client's opening balance with this business: owed to you (+) or their
// advance (-); 0 when none, or when it is with another business.
export function openingOf(client, profile) {
  const amount = r2(Number(client?.openingBalance) || 0);
  if (!(amount > 0)) return 0;
  const biz = client.openingBalanceBusiness;
  if (biz && profile && biz !== businessKeyOf(profile)) return 0;
  return client.openingBalanceType === 'advance' ? -amount : amount;
}

// What is left of it. Money owed is paid off by the client's receipts that
// are on no invoice (Receipts page, Against Invoice left blank), dated on or
// after the "as on" date, oldest money first; never below 0 (more than that
// stays an advance receipt, as before). An advance stays as it is.
// { opening, received, due, date }: due is signed like openingOf.
export function openingDue(client, bills, receipts, profile) {
  const opening = openingOf(client, profile);
  const date = client?.openingBalanceDate || '';
  if (opening <= 0) return { opening, received: 0, due: opening, date };
  const paid = onAccountReceipts(client.name, bills, receipts)
    .filter((r) => (!profile || belongsToProfile(r, profile)) && String(r.date || '') >= date)
    .reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const received = r2(Math.min(opening, paid));
  return { opening, received, due: r2(opening - received), date };
}

// v1.10.90 (#318, #320) - a receipt on no invoice ("on account") counts in
// the client's account, with or without an opening balance: what is not
// used on the opening balance is their advance, as the Balance sheet counts
// it. Before, only the part paying off an opening balance counted, so such a
// receipt left Outstanding as it was. openingDue() plus { advance, balance }:
// balance = what is left of the opening balance less the advance, signed like
// openingOf (below 0: money of theirs with you). Pass `balance` as
// clientAccount's `opening`. `client` may be { name } for an unsaved client.
export function openingAndAdvance(client, bills, receipts, profile) {
  const d = openingDue(client, bills, receipts, profile);
  if (!String(client?.name || '').trim()) return { ...d, advance: 0, balance: d.due };
  const onAccount = onAccountReceipts(client.name, bills, receipts)
    .filter((r) => !profile || belongsToProfile(r, profile))
    .reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const advance = r2(Math.max(0, onAccount - d.received));
  return { ...d, advance, balance: r2(d.due - advance) };
}

// The client form's opening balance as saved: a positive amount with its
// date and kind, or the fields cleared. `businessKey`: the business it is
// with, kept once set.
export function openingFields(form, businessKey = '', today = '') {
  const amount = r2(Number(form?.openingBalance) || 0);
  if (!(amount > 0)) return { openingBalance: '', openingBalanceDate: '', openingBalanceType: '', openingBalanceBusiness: '' };
  return {
    openingBalance: amount,
    openingBalanceDate: /^\d{4}-\d{2}-\d{2}$/.test(String(form.openingBalanceDate || '')) ? form.openingBalanceDate : fyStartDate(today),
    openingBalanceType: form.openingBalanceType === 'advance' ? 'advance' : 'receivable',
    openingBalanceBusiness: form.openingBalanceBusiness || businessKey || '',
  };
}

// "1 invoice in USD without an exchange rate left out" - bills not counted.
export const missingRateNote = (missing) => {
  if (!missing?.length) return '';
  const cur = [...new Set(missing)];
  return `${missing.length} invoice${missing.length === 1 ? '' : 's'} in ${cur.join(' and ')} without an exchange rate left out`;
};

// This invoice as it adds to what the client owes: its amount due (less TDS)
// less what was already paid on it and the client credit being applied, never
// below 0, in the business's currency. { amount, missing } - missing is the
// invoice's currency when it has no exchange rate (it then counts 0).
export function thisInvoiceDue({ totals, currency, exchangeRate, paid = 0, creditApplied = 0 }, profile) {
  const base = baseCurrencyOf(profile);
  const cur = currency || base;
  const rate = billRate({ currency: cur, data: { invoiceOptions: { currency: cur, exchangeRate } } }, base);
  if (!rate) return { amount: 0, missing: cur };
  const due = amountDue({ totalAmount: totals?.total, data: { totals } }) - (Number(paid) || 0) - (Number(creditApplied) || 0);
  return { amount: r2(Math.max(0, due) * rate), missing: '' };
}

// What was paid on a saved invoice towards it: its payments, but not credit
// moved from it to another invoice (credit-transferred-out).
export const paidTowards = (bill) => r2((bill?.payments || [])
  .reduce((s, p) => s + (p.mode === 'credit-transferred-out' ? 0 : Number(p.amount) || 0), 0));

// Outstanding plus this invoice against the client's credit limit.
// No limit (blank or 0) never warns.
export function creditLimitCheck(limit, outstanding, thisInvoice = 0) {
  const cap = Number(limit) || 0;
  const after = Math.round(((Number(outstanding) || 0) + (Number(thisInvoice) || 0)) * 100) / 100;
  if (cap <= 0) return { over: false, limit: 0, after, by: 0 };
  return { over: after > cap + 0.005, limit: cap, after, by: Math.round((after - cap) * 100) / 100 };
}

// The saved client an invoice is for: the one picked, else the same name.
export const findSavedClient = (savedClients, id, name) => (savedClients || []).find((c) => id && c.id === id)
  || (String(name || '').trim() ? (savedClients || []).find((c) => sameName(c.name, name)) : undefined);

// #148 item 6 - an invoice's items for the statement: name, quantity, unit
// and the line amount as typed (quantity x rate less the line discount).
export function statementItems(bill) {
  const inclusive = !!bill?.data?.taxInclusive;
  return (bill?.data?.items || [])
    .filter((it) => String(it.name || '').trim())
    .map((it) => {
      const { amount, discount } = calculateLineItemTax(it, inclusive);
      return {
        name: String(it.name).trim(), qty: Number(it.quantity) || 0, unit: it.unit || '',
        amount: Math.round(Math.max(0, amount - discount) * 100) / 100,
      };
    });
}
// v1.10.90 (#320) - the Statement PDF's rows, oldest first: each sale and
// credit note on its date; each payment on its own date, with how it was paid
// (it was one "Payment recd against above" line under the invoice, with no
// date or mode); TDS the client kept back; and receipts on no invoice
// (`onAccount`, from onAccountReceipts), the first ones paying off
// `opening` = { owed, date } (what they owed when you started).
// Quotations, challans and cancelled invoices are left out; a payment on a
// credit note (a refund) is not listed, as before. An old invoice marked Paid
// with no amounts counts as paid on its date, as Outstanding counts it.
// -> [{ date, kind: 'bill' | 'payment' | 'tds' | 'receipt', bill?, particulars, debit, credit }]
export function statementRows(bills, onAccount = [], opening = { owed: 0, date: '' }) {
  const rows = [];
  const by = (mode) => (paymentModeName(mode) ? ` by ${paymentModeName(mode)}` : '');
  (bills || []).filter((b) => salesSign(b) !== 0).forEach((b, bi) => {
    const isCreditNote = b.invoiceType === 'credit-note';
    const amount = Number(b.totalAmount) || 0;
    const date = b.invoiceDate || '';
    const no = b.invoiceNumber || '';
    rows.push({ date, order: [bi, 0], kind: 'bill', bill: b, particulars: no, debit: isCreditNote ? 0 : amount, credit: isCreditNote ? amount : 0 });
    if (isCreditNote) return;
    const pays = (b.payments || []).filter((p) => Math.abs(Number(p.amount) || 0) > 0.005);
    pays.forEach((p, i) => {
      const n = Number(p.amount);
      // v1.10.90 (#304) - the credit note's own row already took it off: no money here.
      if (isCreditNoteEntry(p)) {
        rows.push({ date: p.date || date, order: [bi, 1 + i], kind: 'payment', particulars: `Credit note ${p.creditNoteNo || ''} applied to ${no}`, debit: 0, credit: 0 });
        return;
      }
      const particulars = p.mode === 'credit-applied' ? `Credit from an earlier payment used on ${no}`
        : p.mode === 'credit-transferred-out' ? `Extra paid on ${no} moved to another invoice`
          : `Received${by(p.mode)} for ${no}`;
      rows.push({ date: p.date || date, order: [bi, 1 + i], kind: 'payment', particulars, debit: n < 0 ? -n : 0, credit: n > 0 ? n : 0 });
    });
    if (!pays.length) {
      const paid = Number(b.paidAmount) || (b.status === 'paid' ? amountDue(b) : 0);
      if (paid > 0.005) rows.push({ date, order: [bi, 1], kind: 'payment', particulars: `Received for ${no}`, debit: 0, credit: paid });
    }
    const tds = Number(b.data?.totals?.tdsAmount) || 0;
    if (tds > 0.005) rows.push({ date, order: [bi, 9999], kind: 'tds', particulars: `TDS deducted by client on ${no}`, debit: 0, credit: tds });
  });
  let openingLeft = Math.max(0, Number(opening?.owed) || 0);
  [...(onAccount || [])].sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))).forEach((r, i) => {
    const amount = Number(r.amount) || 0;
    const onOpening = openingLeft > 0.005 && String(r.date || '') >= String(opening?.date || '');
    if (onOpening) openingLeft -= amount;
    rows.push({ date: r.date || '', order: [1e9, i], kind: 'receipt', particulars: `Received${by(r.paymentMode)} ${onOpening ? 'against opening balance' : 'on account'}${r.receiptNo ? ` (${r.receiptNo})` : ''}`, debit: 0, credit: amount });
  });
  return rows.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map((r) => { const { order: _order, ...row } = r; return row; });
}

// "Steel chair x 4 Nos"
export const itemLabel = (it) => `${it.name} x ${it.qty}${it.unit ? ` ${it.unit}` : ''}`;

// The text sent with the Statement PDF (*bold* is WhatsApp markup).
export function statementShareMessage(clientName, stats, profile) {
  const fmt = (n) => formatCurrency(Number(n) || 0, baseCurrencyOf(profile));
  const due = Number(stats?.unpaid) || 0;
  return [
    profile?.businessName && `*${profile.businessName}*`,
    `Statement of account: ${clientName}`,
    `Total billed: ${fmt(stats?.total)}`,
    `Paid: ${fmt(stats?.paid)}`,
    due > 0.005 ? `*Outstanding: ${fmt(due)}*` : due < -0.005 ? `Advance with us: ${fmt(-due)}` : 'Nothing outstanding',
    'The statement PDF is attached.',
  ].filter(Boolean).join('\n');
}

// The text sent with the Aging PDF.
export function agingShareMessage(clientName, buckets, profile) {
  const fmt = (n) => formatCurrency(Number(n) || 0, baseCurrencyOf(profile));
  return [
    profile?.businessName && `*${profile.businessName}*`,
    `Outstanding invoices: ${clientName}`,
    `*Total outstanding: ${fmt(buckets?.total)}*`,
    (Number(buckets?.d90plus) || 0) > 0.005 && `Over 90 days: ${fmt(buckets.d90plus)}`,
    'The ageing report PDF is attached.',
  ].filter(Boolean).join('\n');
}

// v1.10.86 - "Send reminder" on a client's account: a short WhatsApp message
// with what they owe in all and the unpaid invoices, oldest first (five at
// most), saying which are past their due date. `unpaid`: [{ number,
// outstanding, dueDate }]; today is a 'YYYY-MM-DD' date (passed in for tests).
// v1.10.88 - `currency`: the invoices' own (Remind All on the Dashboard groups
// a client's invoices by currency); else the business's.
export function balanceReminderMessage(clientName, unpaid, profile, today, currency = '') {
  const fmt = (n) => formatCurrency(Number(n) || 0, currency || baseCurrencyOf(profile));
  const list = (unpaid || []).filter((u) => Number(u.outstanding) > 0.005);
  const total = r2(list.reduce((s, u) => s + Number(u.outstanding), 0));
  const daysLate = (due) => (due && today ? Math.round((Date.parse(today) - Date.parse(due)) / 86400000) : 0);
  const oldestFirst = [...list].sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
  return [
    `Hi ${clientName || 'Sir/Madam'}, this is a gentle reminder that a balance of ${fmt(total)} is pending with us:`,
    ...oldestFirst.slice(0, 5).map((u) => {
      const late = daysLate(u.dueDate);
      // v1.10.86 (#214) - the opening balance is no invoice.
      if (u.opening) return `- Opening balance: ${fmt(u.outstanding)}`;
      return `- Invoice ${u.number}: ${fmt(u.outstanding)}${late > 0 ? ` (due ${late} day${late === 1 ? '' : 's'} ago)` : ''}`;
    }),
    list.length > 5 && `- and ${list.length - 5} more`,
    'Kindly arrange the payment at your earliest convenience. Thank you!',
    profile?.businessName && `- ${profile.businessName}`,
  ].filter(Boolean).join('\n');
}

// v1.10.88 - Remind All (Dashboard): the invoices still owed money, one
// reminder per client and currency, in the order the clients first appear.
// phoneOf(bill): the number to send to. -> [{ clientName, currency, phone,
// unpaid: [{ number, outstanding, dueDate }] }] for balanceReminderMessage.
export function remindersByClient(bills, phoneOf = () => '') {
  const groups = new Map();
  for (const b of bills || []) {
    const outstanding = r2(amountDue(b) - (Number(b.paidAmount) || 0));
    if (salesSign(b) <= 0 || outstanding <= 0.005) continue;
    const currency = billCurrency(b);
    const key = `${clientKey(b.clientName)}|${currency}`;
    const g = groups.get(key) || { clientName: b.clientName || '', currency, phone: '', unpaid: [] };
    groups.set(key, { ...g, phone: g.phone || phoneOf(b) || '', unpaid: [...g.unpaid, { number: b.invoiceNumber || '', outstanding, dueDate: b.data?.details?.dueDate || '' }] });
  }
  return [...groups.values()];
}
