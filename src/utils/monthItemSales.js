// v1.10.88 (#223) - one month's sales, one row per invoice line, for Excel:
// date, invoice, customer (mobile, GSTIN), item, qty, taxable value and GST.
// The tax of each line comes from the same split the GST returns use
// (gstr1Json billSplit), so the totals match GSTR-1 for that month. Credit
// notes go in with minus amounts; quotes, challans and cancelled bills are out.
import { salesSign } from '../utils.js';
import { billSplit, billIsInterstate } from './gstr1Json.js';
import { billCurrency } from './fx.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const TYPE = { 'credit-note': 'Credit note', 'bill-of-supply': 'Bill of supply', composition: 'Bill of supply (composition)' };
const ddmmyyyy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return d ? `${d}-${m}-${y}` : String(iso || ''); };

const HEADERS = ['Date', 'Invoice no.', 'Type', 'Customer', 'Mobile', 'GSTIN', 'Item', 'HSN/SAC', 'Qty', 'Unit', 'Rate',
  'Taxable value', 'GST %', 'CGST', 'SGST / UTGST', 'IGST', 'Cess', 'Line total'];
const MONEY_FROM = HEADERS.indexOf('Taxable value');

// A client's mobile from the invoice, else from the saved client of that name or GSTIN.
function phoneOf(c, clients) {
  if (c?.phone) return c.phone;
  const name = String(c?.name || '').trim().toLowerCase();
  const hit = (clients || []).find((k) => (c?.gstin && k.gstin === c.gstin) || (name && String(k.name || '').trim().toLowerCase() === name));
  return hit?.phone || '';
}

// bills: the business's bills; month: 'YYYY-MM'. Returns rows for buildXlsx:
// the header, one row per line, then a Total row. A Currency column is added
// only when some invoice of the month is not in rupees.
export function monthItemRows(bills, month, clients = []) {
  const list = (bills || [])
    .filter((b) => salesSign(b) !== 0 && String(b.invoiceDate || '').slice(0, 7) === month)
    .sort((a, b) => String(a.invoiceDate).localeCompare(String(b.invoiceDate)) || String(a.invoiceNumber).localeCompare(String(b.invoiceNumber), undefined, { numeric: true }));
  const foreign = list.some((b) => billCurrency(b) !== 'INR');
  const head = foreign ? [...HEADERS, 'Currency'] : HEADERS;
  const rows = [];
  for (const bill of list) {
    const sign = salesSign(bill);
    const d = bill.data || {};
    const c = d.client || {};
    const inter = billIsInterstate(bill);
    for (const it of d.items || []) {
      const s = billSplit(bill, it, inter, !!d.taxInclusive, !!d.totals?.isIntraUT);
      const tax = [s.cgst, s.sgst + s.utgst, s.igst, s.cess].map((v) => r2(sign * v));
      const taxable = r2(sign * s.taxable);
      const row = [ddmmyyyy(bill.invoiceDate), bill.invoiceNumber || '', TYPE[bill.invoiceType] || 'Tax invoice',
        c.name || bill.clientName || '', phoneOf(c, clients), c.gstin || '', it.name || '', it.hsn || '',
        sign * (Number(it.quantity) || 0), it.unit || '', Number(it.rate) || 0,
        taxable, Number(it.taxPercent) || 0, ...tax, r2(taxable + tax.reduce((a, v) => a + v, 0))];
      rows.push(foreign ? [...row, billCurrency(bill)] : row);
    }
  }
  const total = head.map((h, i) => {
    if (i === 0) return 'Total';
    if (i < MONEY_FROM || h === 'GST %' || h === 'Currency') return '';
    return r2(rows.reduce((a, r) => a + (Number(r[i]) || 0), 0));
  });
  return [head, ...rows, ...(rows.length ? [total] : [])];
}
