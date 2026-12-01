// v1.10.88 - "Settle oldest first": one receipt from a client split over what
// they owe, the opening balance first, then their unpaid invoices oldest
// first. What is left over stays the client's credit, as a receipt on no
// invoice always has.
//
// A split receipt keeps `allocations: [{ billId, invoiceNo, amount }]` and no
// `againstInvoice` (a receipt against one invoice keeps `againstInvoice`, as
// before). Each part is also a payment on its invoice, carrying the
// receipt's id as `receiptId` and its number as `receiptNo`. The part of the
// receipt on no invoice (opening balance, credit) is its amount less those
// payments (onAccountAmount).
//
// Pure: no React, no storage. Tested by scripts/receipt-alloc-test.mjs.

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Said by the receipt form after a save or delete: Receipts, Clients and the
// Dashboard read their lists again.
export const RECEIPTS_CHANGED_EVENT = 'fgsb:receipts-changed';

export const isSplitReceipt = (r) => Array.isArray(r?.allocations) && r.allocations.length > 0;

// invoices: [{ id, invoiceNumber, invoiceDate, due }] - what is still due on
// each. -> { opening, allocations: [{ billId, invoiceNo, amount }], credit }.
export function settleOldestFirst(amount, invoices = [], openingDue = 0) {
  let left = Math.max(0, r2(amount));
  const opening = r2(Math.min(left, Math.max(0, r2(openingDue))));
  left = r2(left - opening);
  const oldestFirst = (invoices || []).filter((i) => r2(i.due) > 0.005).sort((a, b) =>
    String(a.invoiceDate || '').localeCompare(String(b.invoiceDate || ''))
    || String(a.invoiceNumber || '').localeCompare(String(b.invoiceNumber || ''), undefined, { numeric: true }));
  const allocations = [];
  for (const inv of oldestFirst) {
    if (left <= 0.005) break;
    const take = r2(Math.min(left, r2(inv.due)));
    allocations.push({ billId: inv.id, invoiceNo: inv.invoiceNumber || '', amount: take });
    left = r2(left - take);
  }
  return { opening, allocations, credit: left };
}

// The payment a split receipt puts on one invoice.
export const allocationPayment = (receipt, alloc, fields = {}) => ({
  ...fields,
  id: `${receipt.id}_${alloc.billId}`,
  receiptId: receipt.id,
  receiptNo: receipt.receiptNo,
  amount: r2(alloc.amount),
});

// receipt id -> the total of its parts on these bills.
export function allocatedByReceipt(bills) {
  const out = new Map();
  for (const b of bills || []) {
    for (const p of b?.payments || []) {
      if (p?.receiptId) out.set(p.receiptId, r2((out.get(p.receiptId) || 0) + (Number(p.amount) || 0)));
    }
  }
  return out;
}

// What of a split receipt is on no invoice (`parts` from allocatedByReceipt).
export const onAccountAmount = (receipt, parts) => r2((Number(receipt?.amount) || 0) - (parts.get(receipt?.id) || 0));

// The money of a split receipt on no invoice, as a receipt of that amount
// (null when all of it is on invoices); any other receipt as it is.
export const onAccountPart = (receipt, parts) => {
  if (!isSplitReceipt(receipt)) return receipt;
  const rest = onAccountAmount(receipt, parts);
  return rest > 0.005 ? { ...receipt, amount: rest } : null;
};

// "INV-1, INV-2" - the invoices a receipt is against.
export const receiptInvoices = (r) => (isSplitReceipt(r)
  ? r.allocations.map((a) => a.invoiceNo).filter(Boolean).join(', ')
  : r?.againstInvoice || '');
