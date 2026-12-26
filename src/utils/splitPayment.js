// v1.10.90 (#284) - part payments: "Received now" can be split two ways at
// billing (e.g. Rs 50 cash + Rs 50 UPI), each its own payment and receipt,
// and the UPI QR asks only for what is still due, never the whole total.
// Pure: no React, no storage (tested in scripts/split-payment-test.mjs).
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// What the client still has to pay: the total less TDS they deduct (Net
// Receivable) less every payment on it (part payments, credit applied).
export const amountStillDue = (totals, payments) => Math.max(0, r2(
  (Number(totals?.netReceivable ?? totals?.total) || 0)
  - (Array.isArray(payments) ? payments : []).reduce((s, p) => s + (Number(p?.amount) || 0), 0)));

// The second part: what is left after the first part (never below 0).
export const restAfter = (due, first) => Math.max(0, r2((Number(due) || 0) - (Number(first) || 0)));
