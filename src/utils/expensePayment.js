// v1.10.85 (#165) - an expense can be Paid, Unpaid or Partly paid, so a bill
// you owe (rent due, a repair not yet paid) shows as outstanding.
//
// Expenses saved before this have no status: they count as Paid, exactly as
// before (the Cash book and every total are unchanged for them).
// The Cash book counts only what was actually paid in cash.

export const EXPENSE_PAYMENT = [
  ['paid', 'Paid'],
  ['unpaid', 'Unpaid'],
  ['partial', 'Partly paid'],
];

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const expenseStatus = (e) => (e?.paymentStatus === 'unpaid' || e?.paymentStatus === 'partial' ? e.paymentStatus : 'paid');

// What was paid so far.
export function expensePaid(e) {
  const amount = Number(e?.amount) || 0;
  const status = expenseStatus(e);
  if (status === 'unpaid') return 0;
  if (status === 'partial') return r2(Math.min(amount, Math.max(0, Number(e?.paidAmount) || 0)));
  return r2(amount);
}

// What is still owed.
export const expenseDue = (e) => r2((Number(e?.amount) || 0) - expensePaid(e));

// v1.10.88 - the expense form's Payment Mode list uses words ('Bank Transfer');
// "How was it paid?" (components/askPaidMode.js) uses keys ('bank-transfer').
const MODE_WORDS = { cash: 'Cash', upi: 'UPI', 'bank-transfer': 'Bank Transfer', cheque: 'Cheque', card: 'Card', other: 'Other' };
export const expenseModeFor = (key) => MODE_WORDS[key] || 'Bank Transfer';
export const paidModeKeyOf = (word) => {
  const w = String(word || '').trim().toLowerCase();
  return Object.keys(MODE_WORDS).find((k) => MODE_WORDS[k].toLowerCase() === w) || 'other';
};

// v1.10.88 - an expense marked paid in full, paid the way given (a key).
export const expenseMarkedPaid = (e, key) => ({ ...e, paymentStatus: 'paid', paidAmount: Number(e?.amount) || 0, paymentMode: expenseModeFor(key) });

// v1.10.88 - vendors on past expenses, the latest expense's details first:
// name, category, GST % and GSTIN, for the Vendor box's suggestions.
export function pastVendors(expenses) {
  const seen = new Map();
  const newest = [...(expenses || [])].sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));
  for (const e of newest) {
    const name = String(e?.vendorName || '').trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.set(key, { name, category: e.category || '', gstPercent: Number(e.gstPercent) || 0, gstin: String(e.vendorGstin || '').trim() });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}
