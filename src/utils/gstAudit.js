// Pre-filing GST & Audit Readiness checks (TallyPrime-style)

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;

/**
 * Run comprehensive pre-filing GST & Audit checks on a list of invoices.
 * Returns an array of { type: 'error'|'warning', bill, msg, hsn?: boolean }.
 */
export function runGstAudit(bills = [], profile = {}) {
  const problems = [];
  const seenNumbers = new Map();
  const sellerState = (profile?.state || '').trim().toLowerCase();

  for (const bill of bills) {
    if (!bill || bill.cancelled) continue;
    const invNo = (bill.invoiceNumber || '').trim();

    // 1. Duplicate invoice number check
    if (invNo) {
      if (seenNumbers.has(invNo)) {
        problems.push({
          type: 'error',
          bill,
          msg: `Duplicate invoice number "${invNo}" detected.`,
        });
      } else {
        seenNumbers.set(invNo, bill.id);
      }
    }

    // 2. Zero or negative total on tax-invoice
    const total = Number(bill.totals?.grandTotal ?? bill.grandTotal ?? 0);
    if ((bill.invoiceType || 'tax-invoice') === 'tax-invoice' && total <= 0) {
      problems.push({
        type: 'warning',
        bill,
        msg: `Tax invoice ${invNo || '(no number)'} has zero or negative total (${total}).`,
      });
    }

    // 3. B2B GSTIN format check
    const buyerGstin = (bill.client?.gstin || bill.buyerGstin || '').trim();
    if (buyerGstin && !GSTIN_RE.test(buyerGstin)) {
      problems.push({
        type: 'error',
        bill,
        msg: `Invalid buyer GSTIN "${buyerGstin}" on invoice ${invNo || '(no number)'}.`,
      });
    }

    // 4. Place of Supply vs CGST+SGST / IGST mismatch
    const pos = (bill.placeOfSupply || bill.client?.state || '').trim().toLowerCase();
    const cgst = Number(bill.totals?.cgst ?? 0);
    const sgst = Number(bill.totals?.sgst ?? 0);
    const igst = Number(bill.totals?.igst ?? 0);
    if (sellerState && pos) {
      const intra = sellerState === pos;
      if (intra && igst > 0) {
        problems.push({
          type: 'error',
          bill,
          msg: `Intra-state supply (${pos}) on ${invNo} has IGST (${igst}) instead of CGST+SGST.`,
        });
      } else if (!intra && (cgst > 0 || sgst > 0)) {
        problems.push({
          type: 'error',
          bill,
          msg: `Inter-state supply (${pos}) on ${invNo} has CGST/SGST instead of IGST.`,
        });
      }
    }

    // 5. Missing HSN/SAC on taxable items
    const items = Array.isArray(bill.items) ? bill.items : [];
    const missingHsn = items.some((it) => {
      const taxRate = Number(it.gstRate ?? it.taxRate ?? 0);
      const hsn = (it.hsn || it.hsnCode || it.sac || '').trim();
      return taxRate > 0 && !hsn;
    });
    if (missingHsn) {
      problems.push({
        type: 'warning',
        bill,
        hsn: true,
        msg: `Missing HSN/SAC code on taxable item(s) in invoice ${invNo || '(no number)'}.`,
      });
    }
  }

  return problems;
}
