// v1.10.90 (#288 counter) - the Counter screen's pure parts (src/utils/counter.js):
// the cart (add, scan again, quantity, remove), the change to give back, the
// search order, the one-time switch, and the saved bill matching one built the
// way New Invoice builds it (InvoiceGenerator.jsx saveInvoiceToDBNow).
//
// Run: `node scripts/counter-test.mjs`

import {
  CASH_SALE_CLIENT, counterMatches, blankCartLine, cartAdd, stepQty, setQty, removeLine, saleLines, itemCount,
  changeDue, cashShort, quickCash, counterInvoiceType, counterOptions, counterTotals, counterBillItems,
  buildCounterBill, renumberBill, counterSwitchPatch, isCounterType, sellerTaxRates, upiLink,
} from '../src/utils/counter.js';
import { buildProductLine } from '../src/utils/productLine.js';
import {
  computeInvoiceTotals, GST_SPLIT_EXACT, spreadBillDiscount, stockEffect, paymentStatusFor, amountDue,
  receivedNowPayment, stockDelta, getAccountById,
} from '../src/utils.js';
import { withLineFields } from '../src/utils/lineFields.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed++; console.log(`  ok ${label}`); }
  else { failed++; console.log(`  FAIL ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}

const products = [
  { id: 'p1', name: 'Parle-G 100g', hsn: '1905', barcode: '8901719110016', sellingPrice: 10, taxPercent: 18, unit: 'Pcs', stock: 50 },
  { id: 'p2', name: 'Tata Salt 1kg', hsn: '2501', barcode: '8904043901015', sellingPrice: 28, taxPercent: 5, unit: 'Pcs', stock: 3 },
  { id: 'p3', name: 'Salted peanuts', hsn: '2008', sellingPrice: 40, taxPercent: 5, unit: 'Pcs', defaultDiscount: 10, defaultDiscountType: 'percent' },
  { id: 'p4', name: 'Chai', sellingPrice: 15, unit: 'Cup', kind: 'service' }, // no GST % of its own
];
const byId = (id) => products.find((p) => p.id === id);
const fill = (product) => (line) => buildProductLine(line, product, { defaultTaxRate: 18 });
const blank = (list) => blankCartLine(list, { invoiceMode: 'goods', showGST: true, taxRate: 18 });
const add = (cart, id) => cartAdd(cart, byId(id), fill(byId(id)), blank);

console.log('Finding a product');
eq(counterMatches(products, '8904043901015').map((p) => p.id), ['p2'], 'a scanned barcode finds its product');
eq(counterMatches(products, 'salt').map((p) => p.id), ['p3', 'p2'], 'names containing it; the one starting with it first');
eq(counterMatches(products, 'sal').map((p) => p.id)[0], 'p3', 'a name starting with what was typed comes first');
eq(counterMatches(products, '2501').map((p) => p.id), ['p2'], 'HSN finds it too');
eq(counterMatches(products, '8901719', { barcodesOn: true }).map((p) => p.id), ['p1'], 'part of a barcode, with Barcodes on');
eq(counterMatches(products, '8901719', { barcodesOn: false }).map((p) => p.id), [], 'not with Barcodes off');
eq(counterMatches(products, '  '), [], 'nothing typed: nothing');
eq(counterMatches(products, 'a', { max: 2 }).length, 2, 'at most `max`');

console.log('The cart');
let cart = add([], 'p1');
eq([cart.length, cart[0].productId, cart[0].quantity, cart[0].rate, cart[0].taxPercent, cart[0].hsn], [1, 'p1', 1, 10, 18, '1905'], 'a scan adds the product line (price, GST %, HSN from the product)');
cart = add(cart, 'p1');
eq([cart.length, cart[0].quantity], [1, 2], 'the same item scanned again adds 1');
cart = add(cart, 'p2');
eq(cart.map((i) => i.productId), ['p1', 'p2'], 'another item: a new line at the end');
eq(new Set(cart.map((i) => i.id)).size, 2, 'every line has its own id (even within one millisecond)');
cart = stepQty(cart, cart[1].id, 1);
eq(cart[1].quantity, 2, '+ adds 1');
cart = stepQty(cart, cart[1].id, -1);
eq(cart[1].quantity, 1, '− takes 1');
eq(stepQty(cart, cart[1].id, -1).map((i) => i.productId), ['p1'], '− at 1 takes the line out');
cart = setQty(cart, cart[0].id, '2.5');
eq(cart[0].quantity, 2.5, 'a typed quantity (loose goods: 2.5 kg)');
eq(setQty(cart, cart[0].id, '-3')[0].quantity, 0, 'never below 0');
const typing = setQty(cart, cart[0].id, '');
eq([typing[0].quantity, saleLines(typing).map((i) => i.productId)], ['', ['p2']], 'an empty quantity while typing: the line is not sold');
eq(itemCount(cart), 3.5, 'items: the quantities added up');
eq(removeLine(cart, cart[0].id).map((i) => i.productId), ['p2'], 'remove a line');
const kept = add([], 'p1');
add(kept, 'p1');
eq(kept[0].quantity, 1, 'the cart is never changed in place');
const peanuts = add([], 'p3');
eq([peanuts[0].discount, peanuts[0].discountType], [10, 'percent'], "the product's default discount comes along");
eq(add([], 'p4')[0].taxPercent, 18, 'a product with no GST % takes the starting rate');

console.log('Cash and change');
eq(changeDue(470, 500), 30, 'Return ₹30 from ₹500 on ₹470');
eq(changeDue(470, ''), 0, 'nothing typed: no change');
eq(changeDue(470, 400), 0, 'short: no change');
eq(cashShort(470, 400), 70, '...and ₹70 short');
eq(changeDue(99.5, 100), 0.5, 'paise');
eq(quickCash(470), [470, 500, 2000], 'Exact, then the next 100 / 500 / 2000 above (500 once)');
eq(quickCash(1200), [1200, 1500, 2000], 'larger totals');
eq(quickCash(0), [], 'no total: no buttons');

console.log('Type, options, the one-time switch');
eq(counterInvoiceType({ type: 'bill-of-supply' }), 'bill-of-supply', 'a sales type from Settings is kept');
eq(counterInvoiceType({ type: 'quotation' }), 'tax-invoice', 'never a quotation');
eq(counterInvoiceType(undefined), 'tax-invoice', 'default: tax invoice');
eq(counterOptions({ paperSize: 'a4' }, 'tax-invoice', '', 'retail_shop').paperSize, 'thermal80', 'A4 defaults print on an 80 mm roll');
eq(counterOptions({ paperSize: 'thermal58' }, 'tax-invoice', '', 'retail_shop').paperSize, 'thermal58', 'a 58 mm roll stays');
eq('paymentAccountSnapshot' in counterOptions({ paymentAccountSnapshot: { id: 'x' }, isLUT: true }, 'tax-invoice', '', ''), false, "another bill's bank snapshot is never taken");
eq(counterOptions({ isLUT: true }, 'tax-invoice', '', '').isLUT, undefined, 'nor its LUT');
eq(counterOptions({}, 'bill-of-supply', '', '').showGST, false, 'bill of supply: no GST');
eq(counterOptions({ recurring: { enabled: true } }, 'tax-invoice', '', '').recurring, null, 'a counter sale never repeats');
eq(counterSwitchPatch({ reports: true }, 'retail_shop'), { reports: true, counter: true }, 'a retail shop from before gets the Counter once');
eq(counterSwitchPatch({ counter: false }, 'retail_shop'), null, 'switched off by hand: left off');
eq(counterSwitchPatch({}, 'freelancer'), null, 'other types: nothing');
eq([isCounterType('restaurant'), isCounterType('wholesale')], [true, false], 'restaurant yes, wholesale no');
eq(sellerTaxRates({ country: 'India' }, [3]).includes(3) && sellerTaxRates({ country: 'India' }).includes(18), true, 'GST rates with the custom ones');

console.log('The saved bill = one built the New Invoice way');
const profile = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW', state: 'Karnataka', country: 'India', upiId: 'dicecodes@upi' };
const options = { ...counterOptions({ showRoundOff: true, currency: 'INR' }, 'tax-invoice', '', 'retail_shop'), newInvoiceStart: { type: 'tax-invoice' } };
const details = { invoiceNumber: '', invoiceDate: '2026-12-26', dueDate: '', placeOfSupply: '', originalInvoiceRef: '', shipToSameAsBilling: true, shippingAddress: '', shippingCity: '', shippingPin: '', shippingState: '' };
const items = saleLines(add(add(add(add([], 'p1'), 'p1'), 'p2'), 'p3'));
const totals = counterTotals({ items, profile, details, options });
// New Invoice: computeInvoiceTotals with gstSplit and the client's sales this year.
const igTotals = computeInvoiceTotals({ items, profile, client: CASH_SALE_CLIENT, details, showGST: options.showGST, taxInclusive: false,
  invoiceOptions: { ...options, gstSplit: GST_SPLIT_EXACT, tcsCumulativeThisYear: 0, tdsCumulativeThisYear: 0, tdsRecorded: undefined } });
eq(totals, igTotals, 'totals: the same helper, the same inputs');
eq(totals.total > 0 && Math.abs(totals.total - Math.round(totals.total)) < 0.001, true, 'rounded off to whole rupees');
const due = amountDue({ totalAmount: totals.total, data: { totals } });
const payment = { ...receivedNowPayment({ id: 'pay_1', amount: due, mode: 'cash', date: details.invoiceDate, recordedAt: '2026-12-26T10:00:00.000Z' }), receiptNo: 'RCP-1' };
const status = paymentStatusFor({ totalAmount: totals.total, data: { totals } }, payment.amount);
eq(status, 'paid', 'paid in full');
const now = '2026-12-26T10:00:00.000Z';
const bill = buildCounterBill({ number: 'INV-7', profile, details, items, options, totals, payments: [payment], status, invoiceType: 'tax-invoice', terms: { text: 'Goods once sold', presetId: '', templateId: 'default' }, pdfTemplate: 'modern', now });
eq([bill.id, bill.invoiceNumber, bill.data.details.invoiceNumber, bill.clientName, bill.data.client.name], ['INV-7', 'INV-7', 'INV-7', 'Cash Sale', 'Cash Sale'], 'number and Cash Sale everywhere');
eq([bill.totalAmount, bill.totalTaxAmount, bill.paidAmount, bill.status, bill.currency], [totals.total, totals.totalTaxAmount, due, 'paid', 'INR'], 'money fields as New Invoice stores them');
eq(bill.data.items, withLineFields(spreadBillDiscount(items, { invoiceDiscountBeforeGst: !!options.invoiceDiscountBeforeGst && options.showGST, invoiceDiscountValue: options.invoiceDiscountValue, invoiceDiscountType: options.invoiceDiscountType }, !options.showGST), []), 'lines = New Invoice billItems');
eq(bill.data.items, counterBillItems(items, options, []), '...the counter helper says the same');
eq(bill.data.stockApplied, stockEffect(items, 'tax-invoice', 'paid'), 'stock record = stockEffect');
eq(stockDelta({}, bill.data.stockApplied), { p1: -2, p2: -1, p3: -1 }, 'stock: 2 biscuits, 1 salt, 1 peanuts go out');
eq([bill.data.invoiceOptions.gstSplit, bill.data.invoiceOptions.pdfStyle, 'newInvoiceStart' in bill.data.invoiceOptions, 'tdsRecorded' in bill.data.invoiceOptions], [GST_SPLIT_EXACT, 'modern', false, false], 'options saved as New Invoice saves them');
eq(bill.data.invoiceOptions.paymentAccountSnapshot, getAccountById(profile, undefined) || null, 'the bank details are frozen on the bill');
eq([bill.data.taxInclusive, bill.data.customTerms, bill.data.termsTemplateId, bill.data.customNotes, bill.data.extraSections], [false, 'Goods once sold', 'default', '', []], 'terms and the rest');
eq([bill.printedCount, bill.lastPrintedAt, bill.createdAt], [1, now, now], 'Save and print counts as printed once');
const quiet = buildCounterBill({ number: 'INV-8', profile, details, items, options, totals, payments: [payment], status, invoiceType: 'tax-invoice', now, printed: false });
eq([quiet.printedCount, quiet.lastPrintedAt], [0, null], 'Save only: not printed');
eq(Object.keys(bill).sort(), ['clientName', 'createdAt', 'currency', 'data', 'id', 'invoiceDate', 'invoiceNumber', 'invoiceType', 'lastPrintedAt', 'paidAmount', 'payments', 'printedCount', 'status', 'totalAmount', 'totalTaxAmount'], 'the fields of a new invoice saved from New Invoice');
eq(Object.keys(bill.data).sort(), ['client', 'customNotes', 'customTerms', 'details', 'extraSections', 'internalNote', 'invoiceOptions', 'invoiceType', 'items', 'profile', 'stockApplied', 'taxInclusive', 'termsPresetId', 'termsTemplateId', 'totals'], '...and of its data');
const moved = renumberBill(bill, 'INV-9');
eq([moved.id, moved.invoiceNumber, moved.data.details.invoiceNumber, bill.id], ['INV-9', 'INV-9', 'INV-9', 'INV-7'], 'a taken number: saved under the next one (the first copy unchanged)');

console.log('UPI QR');
eq(upiLink({ profile, options: {}, amount: 470 }), 'upi://pay?pa=dicecodes%40upi&pn=DiceCodes&am=470.00&cu=INR&tn=Counter%20sale', 'the exact amount, as invoices build it');
eq(upiLink({ profile: { businessName: 'X' }, options: {}, amount: 470 }), '', 'no UPI ID: no QR');
eq(upiLink({ profile, options: {}, amount: 0 }), '', 'nothing to pay: no QR');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
