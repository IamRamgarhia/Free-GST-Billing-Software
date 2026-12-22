/*
 * v1.10.75 - Party outstanding, the Tally way: parties down the side, months
 * across, a total for each party and each month.
 *
 * Requested: "party outstanding report in Tally format - party names on the
 * left, months Jan to Dec across, and a total column." Indian books run April
 * to March, so that is the default; January to December is a switch.
 *
 * "Outstanding" means what the Outstanding & Aging tab means: the unpaid part
 * of each real sale (countsAsSales - no quotes, challans or cancelled bills),
 * as of today, placed in the month of the invoice. A bill from before the
 * period that is still unpaid is money still owed, so it goes in an "Earlier"
 * column instead of disappearing.
 */
import { countsAsSales, amountDue, clientKey, isCreditNote } from '../utils.js';
import { creditNoteLeft } from './creditNoteApply.js';
import { purchaseBalance, supplierOpeningDue } from './purchasePayments.js';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The 12 months of a financial year ('fy', April of startYear to March of the
// next) or a calendar year ('calendar', January to December of startYear).
export function periodMonths(mode, startYear) {
  const first = mode === 'fy' ? 3 : 0;
  return Array.from({ length: 12 }, (_, i) => {
    const m = (first + i) % 12;
    const y = startYear + Math.floor((first + i) / 12);
    return { key: `${y}-${String(m + 1).padStart(2, '0')}`, label: `${MONTH_SHORT[m]} ${String(y).slice(-2)}` };
  });
}

export const billCurrency = (b) => b.currency || b.data?.invoiceOptions?.currency || 'INR';

// One row per party (same name, ignoring case and spaces), sorted by name:
// { name, earlier, months: { 'YYYY-MM': amount }, total }. `entries` are
// { name, date, due }: what is still owed and the date of its bill.
function byParty(entries, months) {
  const first = months[0].key;
  const last = months[months.length - 1].key;
  const rows = new Map();
  for (const { name: rawName, date, due } of entries) {
    const ym = String(date || '').slice(0, 7);
    if (!(due > 0) || !ym || ym > last) continue;
    const name = String(rawName || '').trim() || 'Unknown';
    const id = clientKey(name); // v1.10.86 (#202) - extra spaces do not split a party
    const row = rows.get(id) || { name, earlier: 0, months: {}, total: 0 };
    if (ym < first) row.earlier += due;
    else row.months[ym] = (row.months[ym] || 0) + due;
    row.total += due;
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// What clients owe you.
// v1.10.90 (#304) - less their credit notes not refunded or used on an
// invoice (creditNoteLeft), off their oldest amounts first, as debit notes
// come off what you owe a supplier. One used on an invoice is in its paidAmount.
export function partyOutstanding(bills, months, currency = 'INR') {
  const credits = bills.filter((b) => isCreditNote(b) && billCurrency(b) === currency)
    .map((b) => ({ name: b.clientName, amount: creditNoteLeft(b, bills) }));
  return lessCredits(byParty(bills
    .filter((b) => countsAsSales(b) && b.status !== 'paid' && billCurrency(b) === currency)
    // Less TDS the client deducts (they pay Net Receivable), as everywhere else.
    .map((b) => ({ name: b.clientName, date: b.invoiceDate, due: Math.round((amountDue(b) - (Number(b.paidAmount) || 0)) * 100) / 100 })), months), credits, months);
}

// v1.10.83 (#123) - what you owe suppliers: the balance of each purchase bill
// (total less TDS less payments), in the month of the bill. Rupees only.
// v1.10.88 (#238) - and what is left of a saved supplier's opening balance
// (`saved`), in the month of its "as on" date.
// v1.10.90 (#274, #304) - less `credits` ([{ name, amount }]: debit notes on
// no bill not adjusted yet, pendingCredits in utils/debitNotes.js), taken off
// that supplier's oldest amounts first; a supplier left owing nothing drops out.
export const supplierOutstanding = (purchases, months, saved = [], credits = []) =>
  lessCredits(byParty([
    ...purchases.map((p) => ({ name: p.supplierName, date: p.date, due: purchaseBalance(p) })),
    ...saved.map((s) => ({ name: s.name, date: s.openingBalanceDate, due: supplierOpeningDue(s) })),
  ], months), credits, months);

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function lessCredits(rows, credits, months) {
  const left = new Map();
  for (const c of credits || []) left.set(clientKey(c.name), (left.get(clientKey(c.name)) || 0) + (Number(c.amount) || 0));
  if (!left.size) return rows;
  return rows.map((row) => {
    let rest = left.get(clientKey(row.name)) || 0;
    if (!(rest > 0)) return row;
    const take = (v) => { const t = Math.min(v || 0, rest); rest -= t; return r2((v || 0) - t); };
    const earlier = take(row.earlier);
    const monthsLeft = Object.fromEntries(months.map((m) => [m.key, take(row.months[m.key])]).filter(([, v]) => v > 0.005));
    return { ...row, earlier, months: monthsLeft, total: r2(earlier + Object.values(monthsLeft).reduce((s, v) => s + v, 0)) };
  }).filter((row) => row.total > 0.005);
}
