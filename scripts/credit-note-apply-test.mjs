// v1.10.90 (#304, #311) - a credit note used on a sales invoice: what is
// left of it, which invoices it can go on, the invoice's balance, the client's
// account, statement, Party Outstanding, balance sheet and money received
// (no double counting), GSTR-1 unchanged, freeing it, and New Invoice's credit.
// Also the serials of a part return and of a return to the supplier.
//
// Run: `node scripts/credit-note-apply-test.mjs`
import assert from 'node:assert/strict';
import {
  creditNoteLeft, creditNoteUses, creditNoteUsed, freeCreditNotes, invoicesToApply, invoiceBalance,
  applyProblem, withCreditNote, withoutCreditNote, linkedInvoice,
} from '../src/utils/creditNoteApply.js';
import { getClientCredit, planCreditApplication } from '../src/utils/clientCredit.js';
import { clientAccount, clientTotalDue, statementRows, invoicePaidLine, clientPaymentHistory } from '../src/utils/clientLedger.js';
import { partyOutstanding, periodMonths } from '../src/utils/partyOutstanding.js';
import { prepare, moneyIn } from '../src/utils/overview.js';
import { balanceSheet } from '../src/utils/balanceSheet.js';
import { buildGstr1Json } from '../src/utils/gstr1Build.js';
import { serialsForQty, returnSerialChoices, returnSerialWarning, serialStock, serialCounts, SERIAL_STATUS } from '../src/utils/serialStock.js';
import { returnDraft } from '../src/utils/returns.js';
import { debitNoteFromBill, debitNoteWithoutBill, returnableLines } from '../src/utils/debitNotes.js';

let n = 0;
const ok = (fn, label) => { fn(); n++; console.log(`  ✓ ${label}`); };

const line = (qty, rate) => ({ id: `l${qty}${rate}`, name: 'Steel chair', quantity: qty, rate, taxPercent: 18 });
const doc = (id, type, date, total, extra = {}) => ({
  id, invoiceNumber: id, invoiceType: type, invoiceDate: date, clientName: 'Mehta Traders', totalAmount: total, totalTaxAmount: Math.round(total * 18 / 118 * 100) / 100,
  status: type === 'credit-note' ? '' : 'unpaid', payments: [], paidAmount: 0,
  data: { invoiceType: type, items: [line(1, Math.round(total / 1.18 * 100) / 100)], totals: { total }, details: {}, client: { name: 'Mehta Traders', gstin: '29AAACM1234A1Z5', state: 'Karnataka' } },
  ...extra,
});
const inv1 = doc('INV-1', 'tax-invoice', '2026-12-01', 1180);
const inv2 = doc('INV-2', 'tax-invoice', '2026-12-10', 590);
const cnFree = doc('CN-12', 'credit-note', '2026-12-05', 236); // on no invoice
const cnOnInv1 = doc('CN-13', 'credit-note', '2026-12-06', 118, { data: { ...doc('x', 'credit-note', '', 118).data, details: { originalInvoiceRef: 'INV-1' } } });
const base = [inv1, inv2, cnFree, cnOnInv1];

console.log('\n[#304] What is left, and where it can go');
ok(() => assert.equal(creditNoteLeft(cnFree, base), 236), 'An unused credit note has all of its value left');
ok(() => assert.equal(linkedInvoice(cnOnInv1, base).id, 'INV-1'), 'Its Original Invoice Reference links it to INV-1');
ok(() => assert.deepEqual(freeCreditNotes('mehta  traders', base).map((c) => c.invoiceNumber), ['CN-12']),
  'Free for a new invoice: the one on no invoice; the one against unpaid INV-1 is kept for INV-1');
ok(() => assert.deepEqual(invoicesToApply(cnOnInv1, base).map((b) => b.id), ['INV-1']), 'While INV-1 has a balance, CN-13 goes only on INV-1');
ok(() => assert.deepEqual(invoicesToApply(cnFree, base).map((b) => b.id), ['INV-1', 'INV-2']), 'CN-12 can go on any unpaid invoice of the client, oldest first');
const paidInv1 = { ...inv1, payments: [{ id: 'p', amount: 1180, mode: 'cash', date: '2026-12-02' }], paidAmount: 1180, status: 'paid' };
ok(() => assert.deepEqual(freeCreditNotes('Mehta Traders', [paidInv1, inv2, cnFree, cnOnInv1]).map((c) => c.invoiceNumber), ['CN-12', 'CN-13']),
  'Once INV-1 is paid, what is left of CN-13 is free credit too');
ok(() => assert.equal(creditNoteLeft({ ...cnFree, payments: [{ amount: 36, mode: 'cash' }] }, base), 200), 'A refund paid on it comes off what is left');
ok(() => assert.equal(creditNoteLeft({ ...cnFree, status: 'cancelled' }, base), 0), 'A cancelled credit note has nothing left');

console.log('\n[#304] Using it on an invoice');
ok(() => assert.match(applyProblem(cnFree, inv2, 300, base), /Only 236.00/), 'Not more than is left of the credit note');
ok(() => assert.match(applyProblem(cnFree, { ...inv2, totalAmount: 100 }, 200, base), /only 100.00 to pay/), 'Not more than the invoice has to pay');
ok(() => assert.equal(applyProblem(cnFree, inv2, 236, base), ''), 'All of it fits on INV-2');
const inv2Used = withCreditNote(inv2, cnFree, 236, '2026-12-11');
const after = [inv1, inv2Used, cnFree, cnOnInv1];
ok(() => assert.deepEqual([inv2Used.paidAmount, inv2Used.status, invoiceBalance(inv2Used)], [236, 'partial', 354]), 'INV-2: 236 paid by the credit note, 354 still due, Partial');
ok(() => assert.deepEqual(inv2Used.payments[0], { ...inv2Used.payments[0], mode: 'credit-applied', creditNoteId: 'CN-12', creditNoteNo: 'CN-12', note: 'Credit note CN-12 applied' }),
  'The payment says which credit note it is');
ok(() => assert.deepEqual([creditNoteUsed(cnFree, after), creditNoteLeft(cnFree, after)], [236, 0]), 'CN-12 is used up');
ok(() => assert.deepEqual(freeCreditNotes('Mehta Traders', after), []), 'Nothing left to offer on a new invoice');
const part = withCreditNote(inv1, cnOnInv1, 100, '2026-12-11');
ok(() => assert.equal(creditNoteLeft(cnOnInv1, [part, inv2, cnFree, cnOnInv1]), 18), 'A part used leaves the rest');
const full = withCreditNote(inv2, { id: 'x', invoiceNumber: 'x' }, 590);
ok(() => assert.equal(full.status, 'paid'), 'An invoice paid off in full by credit notes is Paid');

console.log('\n[#304] The client\'s account counts it once');
const owedBefore = clientAccount('Mehta Traders', base, null).owed;
ok(() => assert.equal(owedBefore, 1180 + 590 - 236 - 118), 'Before: invoices less the credit notes');
ok(() => assert.equal(clientAccount('Mehta Traders', after, null).owed, owedBefore), 'After using CN-12 on INV-2: the same (not taken off twice)');
ok(() => assert.equal(clientTotalDue(inv1, after, null).total, owedBefore), 'Total due on a new invoice: the same');
ok(() => assert.equal(clientPaymentHistory('Mehta Traders', after).length, 0), 'It is not listed as a payment received');

console.log('\n[#304] Statement, print, Party Outstanding, balance sheet, money received');
const rows = statementRows(after);
const cnRow = rows.find((r) => /Credit note CN-12 applied to INV-2/.test(r.particulars));
ok(() => assert.deepEqual([cnRow.debit, cnRow.credit, cnRow.date], [0, 0, '2026-12-11']), 'The statement shows it on its date, with no amount (CN-12\'s own row took it off)');
const balance = rows.reduce((s, r) => s + r.debit - r.credit, 0);
ok(() => assert.equal(Math.round(balance * 100) / 100, owedBefore), 'The statement balance is unchanged');
ok(() => assert.deepEqual(invoicePaidLine(inv2Used.payments, { total: 590 }), { paid: 0, by: '', balance: 354, credits: [{ no: 'CN-12', amount: 236 }] }),
  'The invoice prints "Credit note CN-12 applied" and the balance due');
ok(() => assert.deepEqual(invoicePaidLine([...inv2Used.payments, { amount: 54, mode: 'cash' }], { total: 590 }), { paid: 54, by: 'Cash', balance: 300, credits: [{ no: 'CN-12', amount: 236 }] }),
  'With cash too: Paid is the cash only');
ok(() => assert.deepEqual(invoicePaidLine([{ amount: 590, mode: 'cash' }], { total: 590 }), { paid: 590, by: 'Cash', balance: 0 }), 'No credit note: as before');
const months = periodMonths('fy', 2026);
const po = (bills) => partyOutstanding(bills, months).find((r) => r.name === 'Mehta Traders')?.total;
ok(() => assert.equal(po(base), owedBefore), 'Party Outstanding: unused credit notes come off the client');
ok(() => assert.equal(po(after), owedBefore), 'Party Outstanding after using CN-12: the same');
const bs = (bills) => {
  const r = balanceSheet({ bills, asOn: '2026-12-31' });
  const all = [...(r.assets || []), ...(r.liabilities || []), ...(r.rows || [])].flatMap((x) => (x.rows ? x.rows : [x]));
  const get = (label) => all.find((x) => x.label === label)?.amount || 0;
  return [get('What clients owe you'), get('Client advances and credit notes not refunded')];
};
ok(() => assert.deepEqual(bs(base), [1180 + 590, 236 + 118]), 'Balance sheet before: both credit notes owed back');
ok(() => assert.deepEqual(bs(after), [1180 + 354, 118]), 'Balance sheet after: INV-2 owes 354, CN-12 is no longer owed back (net the same)');
ok(() => assert.equal(moneyIn(prepare({ bills: after })).reduce((s, m) => s + m.amount, 0), 0), 'Money received: none');

console.log('\n[#304] GSTR-1 is not touched');
const g = (bills) => JSON.stringify(buildGstr1Json({ gstin: '29ABCDE1234F1ZW', fp: '122026', bills }));
ok(() => assert.ok(JSON.parse(g(base)).cdnr?.length > 0), 'The credit notes are in CDNR');
ok(() => assert.equal(g(after), g(base)), 'The same GSTR-1 file before and after using the credit note');

console.log('\n[#304] Freeing it');
ok(() => assert.equal(creditNoteLeft(cnFree, [inv1, { ...inv2Used, status: 'cancelled' }, cnFree]), 236), 'INV-2 cancelled: CN-12 is free again');
ok(() => assert.equal(creditNoteLeft(cnFree, [inv1, cnFree]), 236), 'INV-2 deleted: CN-12 is free again');
const freed = withoutCreditNote('CN-12', after);
ok(() => assert.deepEqual(freed.map((b) => [b.id, b.paidAmount, b.status, b.payments.length]), [['INV-2', 0, 'unpaid', 0]]),
  'CN-12 deleted, cancelled or Remove: only INV-2 changes, back to unpaid');
ok(() => assert.deepEqual(creditNoteUses(cnFree, after).map((u) => [u.invoiceNumber, u.amount]), [['INV-2', 236]]), 'Where it is used, for the Invoices list');

console.log('\n[#304] New Invoice: the client\'s credit includes free credit notes');
const over = { ...inv1, id: 'INV-0', invoiceNumber: 'INV-0', invoiceDate: '2026-11-01', payments: [{ id: 'c', amount: 1280, mode: 'cash', date: '2026-11-01' }], paidAmount: 1280, status: 'paid' };
const credit = getClientCredit('Mehta Traders', [over, ...base]);
ok(() => assert.deepEqual([credit.available, credit.sources.map((s) => s.invoiceNumber)], [336, ['INV-0', 'CN-12']]), '100 overpaid on INV-0 plus CN-12, oldest first');
const plan = planCreditApplication('Mehta Traders', [over, ...base], 300, 'INV-3');
ok(() => assert.deepEqual(plan.targetEntries.map((e) => [e.amount, e.creditNoteId || null]), [[100, null], [200, 'CN-12']]),
  'Using 300: 100 from the overpayment, 200 from CN-12, each its own entry');
ok(() => assert.deepEqual(plan.sourcePatches.map((p) => p.billId), ['INV-0']), 'Only the overpaid invoice is patched; the credit note is not');

console.log('\n[#311] Serials of a part return');
ok(() => assert.equal(serialsForQty('A1, A2\nA3', 2), 'A1, A2'), 'Two going back: the first two serials');
ok(() => assert.equal(serialsForQty('A1, A2', 3), 'A1, A2'), 'Enough serials: unchanged');
ok(() => assert.equal(serialsForQty('A1, A2', ''), 'A1, A2'), 'A quantity being typed (blank): unchanged');
ok(() => assert.deepEqual(returnSerialChoices('A1, A2, A3', { serialNo: 'a2' }), ['A1', 'A3']), 'The others on the invoice line are offered to swap in');
ok(() => assert.match(returnSerialWarning({ serialNo: 'A1, A2', quantity: 1 }), /2 serial numbers for 1/), 'More serials than going back: a warning');
ok(() => assert.equal(returnSerialWarning({ serialNo: 'A1', quantity: 1 }), ''), 'One each: no warning');
const phoneInv = { ...inv1, data: { ...inv1.data, items: [{ id: 'ph', name: 'DiceCodes Phone', productId: 'px', quantity: 3, rate: 10000, taxPercent: 18, serialNo: 'IM1, IM2, IM3' }] } };
ok(() => assert.equal(returnDraft(phoneInv, 'customer', [{ qty: 1 }]).data.items[0].serialNo, 'IM1'), 'A return of 1 of 3 keeps one serial');

console.log('\n[#311] Serials returned to the supplier');
const pb = { id: 'pb1', invoiceNumber: 'DC-101', date: '2026-12-01', supplierName: 'DiceCodes Mobiles', items: [{ name: 'DiceCodes Phone', productId: 'px', quantity: 3, rate: 9000, taxPercent: 18, serialNo: 'IM1, IM2, IM3' }] };
const dn1 = { id: 'd1', dnNumber: 'DN/26-27/0001', ...debitNoteFromBill(pb, [], { 0: 2 }, { date: '2026-12-20' }) };
ok(() => assert.equal(dn1.items[0].serialNo, 'IM1, IM2'), 'From the bill: the first two serials go back by default');
ok(() => assert.equal(debitNoteFromBill(pb, [], { 0: 1 }, { serials: { 0: ['IM3'] } }).items[0].serialNo, 'IM3'), 'The ones ticked go back');
ok(() => assert.deepEqual(returnableLines(pb, [dn1])[0].serials, ['IM3']), 'A later return offers only IM3');
ok(() => assert.equal(debitNoteWithoutBill({ supplier: { name: 'S' }, items: [{ name: 'DiceCodes Phone', quantity: 1, rate: 1, serialNo: ' IM3 ,' }] }).items[0].serialNo, 'IM3'),
  'Without a bill: the serials typed, tidied');
const st = serialStock({ purchases: [pb], bills: [], debitNotes: [dn1] });
const im1 = st.find((r) => r.key === 'im1');
ok(() => assert.deepEqual([im1.status, SERIAL_STATUS[im1.status]], ['supplier', 'Returned to supplier']), 'IM1 shows Returned to supplier');
ok(() => assert.match(im1.notes.join(), /DiceCodes Mobiles on DN\/26-27\/0001, 20-Dec-26/), 'With the supplier, debit note and date');
ok(() => assert.deepEqual(serialCounts(st)[0], { product: 'DiceCodes Phone', in: 1, sold: 0, returned: 0, supplier: 2, total: 3 }), 'Counted apart from client returns');

console.log(`\ncredit-note-apply-test: ${n} passed`);
