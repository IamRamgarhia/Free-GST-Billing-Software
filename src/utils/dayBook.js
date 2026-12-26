// v1.10.90 (#275) - Day book, like Tally's: everything entered for a day (or
// a range of days), in time order: invoices and other sales documents,
// credit notes, purchase bills, debit notes (purchase returns), expenses,
// and every money line of Cash & bank (receipts, invoice payments, supplier
// payments, cash book entries, money moved between accounts).
//
// Documents show their value ("Amount"); money shows as "Money in" or
// "Money out". Money moved between your own accounts, and opening balances,
// show their amount but are neither in nor out. An expense is one row: its
// value, and what was paid of it as money out.
// Pure (tested in scripts/day-book-test.mjs). Pass this business's records
// and the money lines of utils/accounts.js bookLines.
import { INVOICE_TYPES, isCancelledBill, salesSign } from '../utils.js';
import { billRate } from './fx.js';
import { purchaseTotal } from './purchasePayments.js';
import { debitNoteTotals, isActiveDebitNote } from './debitNotes.js';
import { expensePaid } from './expensePayment.js';
import { accountName } from './accounts.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const NO_MONEY = new Set(['transfer', 'opening']);

// The kinds the totals add up, in this order.
const KINDS = [
  ['sale', 'Sales'], ['creditNote', 'Credit notes'], ['other', 'Quotes, orders and challans'],
  ['purchase', 'Purchase bills'], ['debitNote', 'Debit notes'], ['expense', 'Expenses'],
];

export function dayBook({ bills = [], purchases = [], debitNotes = [], expenses = [], lines = [], accounts = [] } = {}, { from = '', to = '', base = 'INR' } = {}) {
  const inRange = (d) => !!d && (!from || d >= from) && (!to || d <= to);
  const rows = [];
  const add = (r) => rows.push({ amount: null, in: 0, out: 0, number: '', party: '', note: '', at: '', ...r });
  for (const b of bills) {
    if (!inRange(b.invoiceDate) || isCancelledBill(b)) continue;
    const sign = salesSign(b);
    const rate = billRate(b, base) || 1; // ponytail: a foreign invoice with no rate shows its own amount
    add({
      key: `bill:${b.id}`, date: b.invoiceDate, at: b.createdAt || '', view: 'dashboard',
      kind: sign > 0 ? 'sale' : sign < 0 ? 'creditNote' : 'other',
      label: INVOICE_TYPES[b.invoiceType || 'tax-invoice']?.label || 'Invoice',
      number: b.invoiceNumber || b.id || '', party: b.clientName || b.data?.client?.name || '',
      amount: r2((Number(b.totalAmount) || 0) * rate),
    });
  }
  for (const p of purchases) {
    if (!inRange(p.date) || p.status === 'cancelled') continue;
    add({ key: `purchase:${p.id}`, date: p.date, at: p.createdAt || '', view: 'purchases', kind: 'purchase', label: 'Purchase bill', number: p.invoiceNumber || '', party: p.supplierName || '', amount: r2(purchaseTotal(p)) });
  }
  for (const dn of debitNotes) {
    if (!inRange(dn.date) || !isActiveDebitNote(dn)) continue;
    add({ key: `debit-note:${dn.id}`, date: dn.date, at: dn.createdAt || '', view: 'purchases', kind: 'debitNote', label: 'Debit note', number: dn.dnNumber || '', party: dn.supplierName || '', amount: debitNoteTotals(dn).total });
  }
  for (const e of expenses) {
    if (!inRange(e.date)) continue;
    const rupees = !e.currency || e.currency === base;
    add({
      key: `expense:${e.id}`, date: e.date, at: e.createdAt || '', view: 'expenses', kind: 'expense', label: 'Expense',
      party: e.vendorName || '', note: [e.category, e.description].filter(Boolean).join(' · '),
      amount: r2(e.amount), out: rupees ? r2(expensePaid(e)) : 0,
    });
  }
  for (const l of lines) {
    // Expenses are their own rows above; a move between two accounts is shown once (its "out" half).
    if (l.dropped || !inRange(l.date) || l.source === 'expense' || (l.kind === 'transfer' && l.type === 'in')) continue;
    const moved = l.kind === 'transfer';
    add({
      key: `money:${l.key}`, date: l.date, at: l.at || '', view: l.view || 'cashbook', kind: 'money',
      label: moved ? `Money moved: ${accountName(accounts, l.accountId)} to ${String(l.label).replace(/^Moved to /, '')}`
        : (l.label || (l.type === 'in' ? 'Cash in' : 'Cash out')),
      party: l.name || '', note: [l.category, l.note].filter(Boolean).join(' · '),
      ...(NO_MONEY.has(l.kind) ? { amount: r2(l.amount) } : { [l.type === 'out' ? 'out' : 'in']: r2(l.amount) }),
    });
  }
  // Same day: in the order entered; rows with no time saved last.
  rows.sort((a, b) => a.date.localeCompare(b.date) || (a.at ? 0 : 1) - (b.at ? 0 : 1) || String(a.at).localeCompare(String(b.at)) || a.key.localeCompare(b.key));
  const sum = (list, f) => r2(list.reduce((s, r) => s + (Number(r[f]) || 0), 0));
  // v1.10.90 (speed) - the rows of each day in one pass (sorted, so in date order).
  const byDay = new Map();
  for (const r of rows) { if (byDay.has(r.date)) byDay.get(r.date).push(r); else byDay.set(r.date, [r]); }
  const days = [...byDay].map(([date, list]) => ({ date, rows: list, in: sum(list, 'in'), out: sum(list, 'out') }));
  const totals = {
    in: sum(rows, 'in'),
    out: sum(rows, 'out'),
    kinds: KINDS.map(([kind, label]) => {
      const list = rows.filter((r) => r.kind === kind);
      return { kind, label, count: list.length, amount: sum(list, 'amount') };
    }).filter((k) => k.count),
  };
  totals.net = r2(totals.in - totals.out);
  return { rows, days, totals };
}
