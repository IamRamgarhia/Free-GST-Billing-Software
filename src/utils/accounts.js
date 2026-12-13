/*
 * v1.10.88 (#245, #148, #189) - Cash & bank: cash in hand and one account per
 * bank account in Settings, each with its ledger and balance, and the cash
 * flow of a period.
 *
 * Every money line of the app lands in one account:
 *   - money recorded on invoices, receipts, purchase bills, expenses and
 *     (#238) payments against a supplier's opening balance
 *     (linkedMoneyLines): Cash when paid in cash; else the account chosen on
 *     it, else the account printed on its invoice, else (UPI) the only
 *     account with a UPI ID, else the default bank account. Old records are
 *     read this way, never rewritten;
 *   - the cash book's own entries: Cash;
 *   - transfers, owner's money in / out and opening balances (utils/transfers.js).
 * An opening balance as on a date starts its account: lines of that account
 * dated before it are marked `dropped` (their money is inside the balance).
 *
 * Pure: no React, no storage (tested in scripts/accounts-test.mjs).
 */
import { getPaymentAccounts } from '../utils.js';
import { linkedMoneyLines, ownCashLines, isCash, cashBookView, cashTotals } from './cashBook.js';
import { hasPurchasePayments, purchaseOwed } from './purchasePayments.js';
import { CASH } from './transfers.js';

export { CASH };
// Where bank money goes when the business has no bank account in Settings.
export const NO_BANK = 'bank';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Cash in hand first, then each payment account in Settings (archived ones
// too: their money stays in the books; `active` says if forms offer it).
export function moneyAccounts(profile) {
  const banks = getPaymentAccounts(profile).map((a) => ({
    id: a.id, name: String(a.label || a.bankName || 'Bank account').trim(), kind: 'bank',
    isDefault: !!a.isDefault, active: a.isActive !== false, upiId: a.upiId || '', bankName: a.bankName || '',
  }));
  return [
    { id: CASH, name: 'Cash in hand', kind: 'cash', isDefault: false, active: true },
    ...(banks.length ? banks : [{ id: NO_BANK, name: 'Bank', kind: 'bank', isDefault: true, active: true }]),
  ];
}

const isBank = (accounts, id) => !!id && accounts.some((a) => a.kind === 'bank' && a.id === id);
export const defaultBankId = (accounts) => (accounts.find((a) => a.kind === 'bank' && a.isDefault) || accounts.find((a) => a.kind === 'bank'))?.id || NO_BANK;

// The account a money line lands in.
export function accountFor(line, accounts) {
  if (isCash(line.mode)) return CASH;
  if (isBank(accounts, line.accountId)) return line.accountId;
  if (isBank(accounts, line.billAccount)) return line.billAccount;
  if (String(line.mode || '').trim().toLowerCase() === 'upi') {
    const upi = accounts.filter((a) => a.kind === 'bank' && a.upiId);
    if (upi.length === 1) return upi[0].id;
  }
  return defaultBankId(accounts);
}

// An account id saved on a transfer: cash, a known bank, else the default bank.
const known = (accounts, id) => (id === CASH || isBank(accounts, id) ? id : defaultBankId(accounts));
export const accountName = (accounts, id) => accounts.find((a) => a.id === id)?.name || 'Bank account';

// Transfers as lines; a move between two accounts is two lines.
export function transferLines(transfers, accounts) {
  return (transfers || []).flatMap((t) => {
    const base = {
      source: 'transfer', view: '', date: t.date || '', amount: r2(Math.abs(Number(t.amount) || 0)),
      name: '', note: t.note || '', category: '', at: t.createdAt || '', mode: '', transfer: t,
    };
    if (t.kind === 'opening') {
      // `at` '' puts it first on its day.
      return [{ ...base, at: '', key: `opening:${t.id}`, kind: 'opening', label: 'Opening balance', type: Number(t.amount) < 0 ? 'out' : 'in', accountId: known(accounts, t.to) }];
    }
    if (t.kind === 'capital') return [{ ...base, key: `capital:${t.id}`, kind: 'capital', label: 'Owner put money in', type: 'in', accountId: known(accounts, t.to) }];
    if (t.kind === 'drawings') return [{ ...base, key: `drawings:${t.id}`, kind: 'drawings', label: 'Owner took money out', type: 'out', accountId: known(accounts, t.from) }];
    const from = known(accounts, t.from), to = known(accounts, t.to);
    if (from === to) return [];
    return [
      { ...base, key: `transfer:${t.id}:out`, kind: 'transfer', label: `Moved to ${accountName(accounts, to)}`, type: 'out', accountId: from },
      { ...base, key: `transfer:${t.id}:in`, kind: 'transfer', label: `Moved from ${accountName(accounts, from)}`, type: 'in', accountId: to },
    ];
  });
}

const signed = (l) => (l.type === 'out' ? -l.amount : l.amount);

// Marks the lines before each account's opening balance `dropped` (the
// latest opening of an account counts; an older one is dropped too). Each
// opening line gets `before`: what the dropped lines of its account came to.
export function applyOpenings(lines) {
  const isOpening = (l) => l.source === 'transfer' && l.kind === 'opening';
  const openings = new Map();
  for (const l of lines) {
    if (!isOpening(l)) continue;
    const o = openings.get(l.accountId);
    if (!o || l.date > o.date || (l.date === o.date && String(l.transfer?.createdAt) > String(o.transfer?.createdAt))) openings.set(l.accountId, l);
  }
  const isDropped = (l) => {
    const o = openings.get(l.accountId);
    return !!o && l !== o && (isOpening(l) || l.date < o.date);
  };
  const before = new Map();
  for (const l of lines) if (isDropped(l) && !isOpening(l)) before.set(l.accountId, (before.get(l.accountId) || 0) + signed(l));
  return lines.map((l) => {
    if (isDropped(l)) return { ...l, dropped: true };
    return openings.get(l.accountId) === l ? { ...l, before: r2(before.get(l.accountId)) } : l;
  });
}

// v1.10.89 (#273) - the opening balance that leaves this money out, because it
// is dated after it: { account, date }, or null when the money counts.
export function openingAfter(line, transfers, accounts) {
  const id = accountFor(line, accounts);
  const date = (transfers || []).filter((t) => t.kind === 'opening' && known(accounts, t.to) === id)
    .reduce((d, t) => (String(t.date) > d ? String(t.date) : d), '');
  return date && line.date < date ? { account: accountName(accounts, id), date } : null;
}

// Every money line of the business, each with its account. Pass this
// business's records; `accounts` from moneyAccounts.
export function bookLines({ bills = [], receipts = [], expenses = [], purchases = [], suppliers = [], cashEntries = [], transfers = [] } = {}, accounts) {
  // A foreign-currency invoice's cash stays out, as in the cash book.
  const linked = linkedMoneyLines({ bills, receipts, expenses, purchases, suppliers }).filter((l) => !(l.foreign && isCash(l.mode)));
  // A purchase bill marked Paid before payments were recorded (no payment):
  // its amount, on its date, in the default bank account.
  const markedPaid = purchases.filter((p) => !hasPurchasePayments(p) && p.paymentStatus === 'Paid' && p.status !== 'cancelled' && purchaseOwed(p) > 0)
    .map((p) => ({
      key: `purchase:${p.id}:marked-paid`, source: 'purchase', view: 'purchases', label: `Purchase bill ${p.invoiceNumber || p.id} (marked paid)`,
      type: 'out', kind: 'supplier', date: p.date || '', amount: r2(purchaseOwed(p)), name: p.supplierName || '', note: '', category: '', at: '', mode: '', accountId: '',
    }));
  const own = ownCashLines(cashEntries).map((l) => ({
    ...l, mode: 'cash', kind: l.category === 'Owner drawing' ? 'drawings' : l.category === 'Opening balance' ? 'opening' : 'cashbook',
  }));
  const placed = [...linked, ...markedPaid, ...own].map((l) => ({ ...l, accountId: accountFor(l, accounts) }));
  return applyOpenings([...placed, ...transferLines(transfers, accounts)]);
}

// The lines that count for one account (or every account with no id).
export const liveLines = (lines, accountId = '') => lines.filter((l) => !l.dropped && (!accountId || l.accountId === accountId));

// One account's ledger for a period: { opening, rows (with balance), totals, closing }.
export const accountLedger = (lines, accountId, opts = {}) => cashBookView(liveLines(lines, accountId), opts);

// Each account with its balance at the end of `date` ('' = every date).
export const balancesOn = (lines, accounts, date = '') => accounts.map((a) => ({
  ...a, balance: cashTotals(liveLines(lines, a.id).filter((l) => !date || l.date <= date)).net,
}));

// ---- Cash flow ------------------------------------------------------------
// What each row of the cash flow is, by kind and direction.
export const FLOW_ROWS = [
  ['opening', 'in', 'Opening balance entered'],
  ['opening', 'out', 'Opening balance entered (overdrawn)'],
  ['sale', 'in', 'Received from clients'],
  ['capital', 'in', 'Owner put money in'],
  ['cashbook', 'in', 'Other money in (cash book)'],
  ['transfer', 'in', 'Moved in from your other accounts'],
  ['supplier', 'out', 'Paid to suppliers'],
  ['expense', 'out', 'Expenses paid'],
  ['refund', 'out', 'Refunds to clients (credit notes)'],
  ['drawings', 'out', 'Owner took money out'],
  ['cashbook', 'out', 'Other money out (cash book)'],
  ['transfer', 'out', 'Moved out to your other accounts'],
];

// The cash flow of a period, account by account and in total:
// { accounts, opening, rows: [{ kind, type, label, amounts, total }], in, out, closing }
// (amounts in the order of `accounts`; each total is the sum across them).
// An account shows when it is in use (active, or has money lines).
export function cashFlow(lines, accounts, { from = '', to = '' } = {}) {
  const live = liveLines(lines);
  const cols = accounts.filter((a) => a.active || live.some((l) => l.accountId === a.id));
  const inPeriod = (l) => (!from || l.date >= from) && (!to || l.date <= to);
  const total = (amounts) => r2(amounts.reduce((s, x) => s + x, 0));
  const per = (pick) => cols.map((a) => r2(live.filter((l) => l.accountId === a.id && pick(l)).reduce((s, l) => s + l.amount, 0)));
  const opening = cols.map((a) => (from ? cashTotals(live.filter((l) => l.accountId === a.id && l.date < from)).net : 0));
  const rows = FLOW_ROWS.map(([kind, type, label]) => {
    const amounts = per((l) => inPeriod(l) && l.type === type && l.kind === kind);
    return { kind, type, label, amounts, total: total(amounts) };
  }).filter((r) => r.amounts.some((x) => Math.abs(x) >= 0.005));
  const ins = per((l) => inPeriod(l) && l.type === 'in');
  const outs = per((l) => inPeriod(l) && l.type === 'out');
  const closing = cols.map((_, i) => r2(opening[i] + ins[i] - outs[i]));
  return {
    accounts: cols,
    opening: { amounts: opening, total: total(opening) },
    rows,
    in: { amounts: ins, total: total(ins) },
    out: { amounts: outs, total: total(outs) },
    closing: { amounts: closing, total: total(closing) },
  };
}

// v1.10.88 - Bank matching, per bank account: the lines of the statements
// whose bank name matches the account's bank, matched (or ignored / added
// as an expense) and still open. null when no statement matches.
export function statementCounts(statements, account) {
  const bank = String(account?.bankName || account?.name || '').trim().toLowerCase();
  if (!bank) return null;
  const mine = (statements || []).filter((s) => {
    const name = String(s?.bankName || '').trim().toLowerCase();
    return name && (name.includes(bank) || bank.includes(name));
  });
  if (!mine.length) return null;
  const lines = mine.flatMap((s) => s.lines || []);
  const open = lines.filter((l) => l.status === 'open').length;
  return { done: lines.length - open, open };
}
