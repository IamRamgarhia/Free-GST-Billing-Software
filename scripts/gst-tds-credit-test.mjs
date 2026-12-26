// v1.10.90 (#303) - GST TDS / TCS taken off a payment: on the invoice as
// bill.gstCredits, one entry per receipt, kept apart from income-tax TDS.
// Run: `node scripts/gst-tds-credit-test.mjs`
import { amountDue, paymentStatusFor } from '../src/utils.js';
import { gstCreditTotal, gstCreditAllowed, suggestedGstCredit, withGstCredit, withoutGstCredit, gstCreditRows } from '../src/utils/gstTdsCredit.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label}\n     expected: ${e}\n     actual:   ${a}`); }
}

const bill = {
  id: 'INV/1', invoiceNumber: 'INV/1', invoiceDate: '2026-11-02', invoiceType: 'tax-invoice', currency: 'INR', totalAmount: 354000, clientName: 'Public Works Dept',
  data: { profile: { country: 'India' }, client: { name: 'Public Works Dept', gstin: '29AAAGP0001A1D1', country: 'India' }, totals: { total: 354000, taxableAmount: 300000 } },
};
const rcp = { id: 'r1', receiptNo: 'RCP/1', date: '2026-11-20' };

console.log('\n[#303] On the invoice');
eq(gstCreditAllowed(bill), true, 'an Indian sales invoice to a client in India');
eq(gstCreditAllowed({ ...bill, data: { ...bill.data, client: { country: 'United States' } } }), false, 'not for a client abroad');
eq(suggestedGstCredit(bill, 'tds'), 6000, 'GST TDS: 2% of the value before GST');
eq(suggestedGstCredit(bill, 'tcs'), 1500, 'GST TCS: 0.5% of the value before GST');
const withIt = withGstCredit(bill, rcp, { kind: 'tds', amount: 6000 });
eq(withIt.gstCredits, [{ kind: 'tds', amount: 6000, date: '2026-11-20', receiptId: 'r1', receiptNo: 'RCP/1' }], 'one entry for the receipt, dated as the receipt');
eq(bill.gstCredits, undefined, 'the bill passed in is not changed');
eq(amountDue(withIt), 348000, 'owed less by the GST TDS');
eq(paymentStatusFor(withIt, 348000), 'paid', 'the rest received: paid');
eq(withGstCredit(withIt, rcp, { kind: 'tds', amount: 5000 }).gstCredits.length, 1, 'the receipt saved again replaces its entry');
const two = withGstCredit(withIt, { id: 'r2', receiptNo: 'RCP/2', date: '2026-12-01' }, { kind: 'tds', amount: 1000 });
eq(gstCreditTotal(two), 7000, 'a second receipt adds its own');
eq(withoutGstCredit(two, rcp).gstCredits.map((c) => c.receiptNo), ['RCP/2'], 'deleting a receipt takes off only its entry');
eq('gstCredits' in withoutGstCredit(withIt, rcp), false, 'the last one gone: no gstCredits left');
eq(withGstCredit(withIt, rcp, { amount: 0 }).gstCredits, undefined, 'an amount of 0 takes it off');
eq(amountDue({ ...withIt, data: { ...withIt.data, totals: { ...withIt.data.totals, tdsAmount: 30000 } } }), 318000, 'income-tax TDS and GST TDS both come off, each on its own');

console.log('\n[#303] The report');
const rows = gstCreditRows([two, bill], { from: '2026-11-01', to: '2026-11-30' });
eq(rows.map((r) => [r.date, r.kind, r.gstin, r.invoiceNumber, r.receiptNo, r.amount]), [['2026-11-20', 'GST TDS', '29AAAGP0001A1D1', 'INV/1', 'RCP/1', 6000]], 'in the period by the receipt date, with GSTIN, invoice and receipt');

console.log('\n────────────────────────────────────────');
console.log(`Passed: ${passed}   Failed: ${failed}`);
if (failed) process.exit(1);
