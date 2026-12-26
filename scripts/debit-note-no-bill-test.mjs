// v1.10.90 (#274, #304) - a debit note on no bill: its totals, stock, GSTR-3B
// ITC, what the supplier owes back until it is adjusted, and adjusting it on a bill.
//
// Run: `node scripts/debit-note-no-bill-test.mjs`
import assert from 'node:assert/strict';
import {
  debitNoteWithoutBill, withoutBillProblem, debitNoteTotals, debitNoteStock, purchaseReturnsTax, netItc,
  withReturns, pendingDebitNotes, pendingCredits, billsToAdjust, returnableLines, isWithoutBill,
} from '../src/utils/debitNotes.js';
import { purchaseBalance, purchaseStatus } from '../src/utils/purchasePayments.js';
import { supplierStatement } from '../src/utils/supplierStatement.js';
import { supplierOutstanding, periodMonths } from '../src/utils/partyOutstanding.js';
import { prepare, owedToSuppliers } from '../src/utils/overview.js';
import { balanceSheet } from '../src/utils/balanceSheet.js';
import { moneyAccounts, bookLines } from '../src/utils/accounts.js';

let n = 0;
const ok = (fn, label) => { fn(); n++; console.log(`  ✓ ${label}`); };

const owner = { gstin: '29ABCDE1234F1ZW', name: 'DiceCodes' };
const supplier = { name: 'DiceCodes Paper Mart', gstin: '29AAAAA0000A1Z5', address: 'Bengaluru' };
// 4 damaged reams @ 250 + 12% and 10 expired pens @ 10 + 18%: taxable 1100, GST 138, total 1238.
const draft = debitNoteWithoutBill({
  supplier, date: '2026-12-10', reason: 'Damaged goods', owner,
  items: [
    { name: 'A4 Paper', hsn: '4802', quantity: '4', rate: '250', taxPercent: '12', productId: 'p_paper' },
    { name: 'Gel Pen', hsn: '9608', quantity: 10, rate: 10, taxPercent: 18 },
    { name: '', quantity: 3, rate: 5 }, { name: 'Blank qty', quantity: '', rate: 5 },
  ],
});
const dn = { id: 'dn_9', dnNumber: 'DN/26-27/0009', ...draft };

console.log('\n[#274] The debit note on no bill');
ok(() => assert.equal(isWithoutBill(dn), true), 'No purchaseId: on no bill');
ok(() => assert.deepEqual(dn.items.map((i) => [i.name, i.quantity, i.rate, i.taxPercent]), [['A4 Paper', 4, 250, 12], ['Gel Pen', 10, 10, 18]]), 'Blank lines and lines with no quantity are left out; numbers typed as text become numbers');
ok(() => assert.deepEqual([dn.supplierName, dn.supplierGstin, dn.ownerGstin, dn.interstate, dn.reverseCharge], ['DiceCodes Paper Mart', '29AAAAA0000A1Z5', '29ABCDE1234F1ZW', false, false]), 'Supplier and business kept');
ok(() => assert.deepEqual(debitNoteTotals(dn), { taxable: 1100, cgst: 69, sgst: 69, igst: 0, tax: 138, cess: 0, total: 1238 }), 'Taxable 1100, GST 138 as CGST + SGST, total 1238');
ok(() => assert.equal(debitNoteTotals({ ...dn, interstate: true }).igst, 138), 'Supplier in another state: all IGST');
ok(() => assert.equal(withoutBillProblem(dn), ''), 'Can be saved');
ok(() => assert.equal(withoutBillProblem({ ...dn, supplierName: '' }), 'Enter the supplier'), 'No supplier: refused');
ok(() => assert.equal(withoutBillProblem({ ...dn, items: [] }), 'Add at least one item with a quantity'), 'No items: refused');
ok(() => assert.equal(withoutBillProblem({ ...dn, items: [{ name: 'X', quantity: 1, rate: -1, taxPercent: 0 }] }), 'X: the rate and GST cannot be less than 0'), 'A negative rate: refused');

console.log('\n[#274] Stock and GST');
const products = [{ id: 'p_paper', name: 'A4 Paper', stock: 20 }, { id: 'p_pen', name: 'gel pen', stock: 50 }];
ok(() => assert.deepEqual(debitNoteStock(dn, products), { p_paper: -4, p_pen: -10 }), 'The goods go out of stock');
const inDec = (d) => String(d || '').startsWith('2026-12');
ok(() => assert.deepEqual(purchaseReturnsTax([dn], inDec), { taxable: 1100, igst: 0, cgst: 69, sgst: 69, cess: 0 }), 'GSTR-3B: its GST is taken back in the month of the note');
ok(() => assert.deepEqual(netItc({ igst: 0, cgst: 500, sgst: 500, cess: 0 }, purchaseReturnsTax([dn], inDec)).avl, { igst: 0, cgst: 431, sgst: 431, cess: 0 }), '4(A)(5) is net of it: 500 - 69 = 431');
ok(() => assert.deepEqual(purchaseReturnsTax([{ ...dn, cancelled: true }], inDec).taxable, 0), 'Cancelled: no ITC change');

console.log('\n[#274] What you owe the supplier');
const bill = { id: 'pur_7', invoiceNumber: 'DCP/140', date: '2026-12-15', supplierName: 'DiceCodes Paper Mart',
  items: [{ name: 'A4 Paper', quantity: 20, rate: 250, taxPercent: 12 }], paymentStatus: 'Unpaid' }; // 5600
const other = { ...bill, id: 'pur_8', invoiceNumber: 'XY/1', supplierName: 'Another Supplier' };
const small = { ...bill, id: 'pur_6', invoiceNumber: 'DCP/120', items: [{ name: 'A4 Paper', quantity: 1, rate: 100, taxPercent: 0 }] };
ok(() => assert.equal(returnableLines(bill, [dn]).every((l) => l.returned === 0), true), 'It is not a return against any bill line');
ok(() => assert.deepEqual(pendingDebitNotes([dn], [bill]).map((d) => d.id), ['dn_9']), 'Not adjusted: pending');
ok(() => assert.deepEqual(pendingCredits([dn], [bill]), [{ name: 'DiceCodes Paper Mart', amount: 1238 }]), 'The supplier owes 1238 back');
ok(() => assert.deepEqual(billsToAdjust(dn, withReturns([bill, other, small], [dn])).map((b) => b.id), ['pur_7']), 'Can be adjusted on the same supplier\'s bills with at least 1238 to pay');
const adjusted = { ...dn, adjustedOn: 'pur_7' };
const [b] = withReturns([bill], [adjusted]);
ok(() => assert.deepEqual([b._returned, purchaseBalance(b), purchaseStatus(b)], [1238, 4362, 'Unpaid']), 'Adjusted on DCP/140: 5600 - 1238 = 4362 to pay');
ok(() => assert.deepEqual(pendingDebitNotes([adjusted], [bill]), []), 'Adjusted: no longer pending');
ok(() => assert.deepEqual(pendingDebitNotes([adjusted], []).length, 1), 'Its bill deleted: pending again');
ok(() => assert.equal(withReturns([bill], [{ ...adjusted, cancelled: true }])[0]._returned, undefined), 'Cancelled: nothing off the bill');

console.log('\n[#274] Statement, Party Outstanding, Overview');
const st = supplierStatement([bill], [dn], 'DiceCodes Paper Mart');
ok(() => assert.deepEqual([st.totals.billed, st.totals.returned, st.closing], [5600, 1238, 4362]), 'Statement: billed 5600, returned 1238, you owe 4362');
ok(() => assert.match(st.rows.find((r) => r.kind === 'return').particulars, /DN\/26-27\/0009 \(no bill\)/), 'The row says no bill');
const st2 = supplierStatement([bill], [adjusted], 'DiceCodes Paper Mart');
ok(() => assert.deepEqual([st2.closing, /adjusted on DCP\/140/.test(st2.rows.find((r) => r.kind === 'return').particulars)], [4362, true]), 'Adjusted: same closing, says which bill');
const months = periodMonths('fy', 2026);
ok(() => assert.equal(supplierOutstanding([bill], months, [], pendingCredits([dn], [bill]))[0].total, 4362), 'Party Outstanding: 5600 less the pending 1238');
ok(() => assert.equal(supplierOutstanding(withReturns([bill], [adjusted]), months, [], pendingCredits([adjusted], [bill]))[0].total, 4362), 'Adjusted: the same 4362, taken off the bill instead');
ok(() => assert.deepEqual(supplierOutstanding([small], months, [], pendingCredits([dn], [small])), []), 'Credit more than what is owed: the supplier drops out');
const prep = prepare({ purchases: [bill], debitNotes: [dn] });
ok(() => assert.equal(owedToSuppliers(prep).amount, 4362), 'Overview: owed to suppliers 4362');

const bsOf = (purchases, debitNotes) => {
  const recs = { products: [], purchases, debitNotes, bills: [], expenses: [], receipts: [], cashEntries: [], transfers: [] };
  const accounts = moneyAccounts({ businessName: 'DiceCodes' });
  const bs = balanceSheet({ ...recs, profile: { businessName: 'DiceCodes' }, accounts, asOn: '2026-12-31', lines: bookLines(recs, accounts) });
  return Object.fromEntries([...bs.liabilities, ...bs.assets].map((r) => [r.label, r.amount]));
};
ok(() => assert.equal(bsOf([bill], [dn])['What you owe suppliers'], 4362), 'Balance sheet: what you owe the supplier is 4362');
ok(() => assert.equal(bsOf([bill], [adjusted])['What you owe suppliers'], 4362), 'Balance sheet, adjusted: still 4362');
ok(() => assert.equal(bsOf([small], [dn])['What suppliers owe you (returns, opening balances)'], 1138), 'Balance sheet: 1238 back on a supplier owed 100: they owe you 1138');

console.log(`\ndebit-note-no-bill-test: ${n} passed`);
