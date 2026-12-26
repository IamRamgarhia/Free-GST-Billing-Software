// v1.10.90 (#284) - a split payment at billing and the UPI QR amount.
// Run: `node scripts/split-payment-test.mjs`
import assert from 'node:assert/strict';
import { amountStillDue, restAfter } from '../src/utils/splitPayment.js';
import { receivedNowPayment, withReceivedNow, paymentStatusFor } from '../src/utils.js';
import { paidByText } from '../src/utils/clientLedger.js';

let n = 0;
const ok = (fn, label) => { fn(); n++; console.log(`  ✓ ${label}`); };
const totals = { total: 100 };

console.log('\n[#284] UPI QR asks for what is still due');
ok(() => assert.equal(amountStillDue(totals, null), 100), 'Nothing paid: the whole 100');
ok(() => assert.equal(amountStillDue(totals, [{ amount: '50', mode: 'cash' }]), 50), 'Rs 50 cash received now (typed as text): the QR asks for 50');
ok(() => assert.equal(amountStillDue(totals, [{ amount: 50, mode: 'cash' }, { amount: 50, mode: 'upi' }]), 0), 'Split 50 cash + 50 UPI: nothing due, no QR');
ok(() => assert.equal(amountStillDue({ total: 1000, netReceivable: 900 }, [{ amount: 400 }]), 500), 'Less TDS the client deducts, then the part paid');
ok(() => assert.equal(amountStillDue(totals, [{ amount: 120 }]), 0), 'Paid more than the total: 0, never below');
ok(() => assert.equal(amountStillDue(totals, [{ amount: 30, mode: 'credit-applied' }]), 70), 'Client credit applied counts as paid');
ok(() => assert.equal(amountStillDue(totals, [{ amount: '' }]), 100), 'A blank amount pays nothing');

console.log('\n[#284] Two payments at billing');
ok(() => assert.equal(restAfter(100, '50'), 50), 'The rest after 50 of 100 is 50');
ok(() => assert.equal(restAfter(100, 150), 0), 'Never below 0');
const cash = receivedNowPayment({ amount: '50', mode: 'cash', date: '2026-12-22' });
const upi = receivedNowPayment({ amount: 50, mode: 'upi', date: '2026-12-22' });
ok(() => assert.notEqual(cash.id, upi.id), 'Each part is its own payment (own id, so its own receipt)');
const payments = [cash, upi];
ok(() => assert.equal(paymentStatusFor({ totalAmount: 100, data: { totals } }, 100), 'paid'), 'Both together pay the bill');
ok(() => assert.equal(paidByText(payments), 'Cash 50.00, UPI 50.00'), 'The receipt says Paid by Cash 50.00, UPI 50.00');
const resaved = withReceivedNow(withReceivedNow(payments, cash.id, null), upi.id, null);
ok(() => assert.deepEqual(resaved, []), 'A re-save takes both out before adding them back: never a second copy');
ok(() => assert.equal(receivedNowPayment({ amount: '', mode: 'upi' }), null), 'A cleared second part is no payment');

console.log(`\nsplit-payment-test: ${n} passed`);
