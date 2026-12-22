// v1.10.90 (#288 counter) - saving a counter sale, step for step as New
// Invoice saves a new paid invoice (InvoiceGenerator.jsx saveInvoiceToDBNow):
// reserve the number, the payment with the next receipt number, save the bill
// (a taken number moves on to the next one), then its receipt, then the stock.
import { saveBill, saveReceipt, reserveReceiptNo, getNextInvoiceNumber, applyStockChanges } from '../store';
import { INVOICE_TYPES, businessKeyOf, amountDue, paymentStatusFor, receivedNowPayment, stockDelta, GST_DOC_NUMBER } from '../utils';
import { receiptForPayment, withNextReceiptNo } from '../utils/bankMatch';
import { getPrintSettings } from '../utils/printSettings';
import { buildCounterBill, renumberBill } from '../utils/counter';
import { toast } from './Toast';

let warnedLongNumber = false;

// sale: { profile, client, details, items, options, totals, invoiceType, mode,
// terms, fields, printed }. Returns the saved bill. Throws when the bill was
// not saved (books closed for the date, server down): nothing else is done then.
export async function saveCounterSale(sale) {
  const { profile, details, totals, invoiceType, mode, printed } = sale;
  const print = getPrintSettings();
  const override = String(print.customPrefixes?.[invoiceType] || '').trim();
  const prefix = override || INVOICE_TYPES[invoiceType]?.prefix || 'INV';
  const numOpts = { explicitPrefix: !!override, invoiceType, businessKey: businessKeyOf(profile), invoiceDate: details.invoiceDate };
  const first = await getNextInvoiceNumber(prefix, numOpts);

  // Paid in full: the total less any TDS the client deducts (amountDue). The
  // change handed back is not money received, so it is not recorded.
  const due = amountDue({ totalAmount: totals.total, data: { totals } });
  const base = receivedNowPayment({ id: null, amount: due, mode, date: details.invoiceDate });
  const payment = base ? await withNextReceiptNo(base, () => reserveReceiptNo(profile)) : null;
  const payments = payment ? [payment] : [];
  const status = paymentStatusFor({ totalAmount: totals.total, data: { totals } }, payment?.amount || 0);
  const now = new Date().toISOString();

  let bill = buildCounterBill({ ...sale, number: first, payments, status, pdfTemplate: print.pdfTemplate, now, printed });
  // A number already used (a restore, an import) moves on to the next free
  // one, as New Invoice does. ponytail: one request pair per taken number; fine up to ~1000.
  for (let i = 0; ; i++) {
    try { await saveBill(bill, { overwrite: false }); break; } catch (err) {
      if (err?.status !== 409 || i >= 1000) throw err;
      bill = renumberBill(bill, await getNextInvoiceNumber(prefix, numOpts));
    }
  }
  if (bill.id !== first) toast(`Invoice number ${first} was already used — saved as ${bill.id} instead.`, 'info');

  if (payment) {
    try { await saveReceipt(receiptForPayment(bill, payment)); } catch {
      toast(`${bill.id} is saved and paid, but its receipt could not be saved. Add it on the Receipts page.`, 'warning', 8000);
    }
  }

  let moved = [];
  const changes = stockDelta({}, bill.data.stockApplied);
  try { moved = await applyStockChanges(changes); } catch {
    toast(`${bill.id} is saved, but the stock could not be updated. Check the stock in Products.`, 'warning', 8000);
  }
  for (const product of moved) {
    if (!(changes[product.id] < 0)) continue;
    if (product.stock <= 0) toast(`${product.name} is now out of stock!`, 'warning');
    else if (product.stock <= 5) toast(`${product.name} has only ${product.stock} left in stock`, 'warning');
  }
  // GSTR-1 refuses invoice numbers over 16 characters (said once).
  if (invoiceType === 'tax-invoice' && !GST_DOC_NUMBER.test(bill.id) && !warnedLongNumber) {
    warnedLongNumber = true;
    toast(`${bill.id} has ${bill.id.length} characters; GST allows 16, so GSTR-1 will refuse it. Shorten the format in Settings → Invoice Number Format.`, 'warning', 10000);
  }
  return { bill, moved: moved.length > 0 };
}
