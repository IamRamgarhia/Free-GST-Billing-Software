// v1.10.88 - the GSTR-1 JSON builder, moved out of GSTReturns.jsx
// (exportGSTR1JSON) so the file the portal takes can be built and checked
// without the screen: scripts/gst-json-validate.mjs builds sample bills for
// every table and checks the output against the portal's format. The screen,
// its CSV files and this builder share the grouping below (gstr1Groups,
// nilRowsOf), so they always put a bill in the same table.

import { getStateCode, formatDateGST, b2clThreshold, placeOfSupplyLabel } from '../utils.js';
import {
  hsnTable, stripEmpty, lineTreatment, nilTable, expTable, exportNote, b2bInvType, INV_TYPE_WORDS, shippingBillFields,
  docIssueSummary, docIssueDetails, hsnSummary, billIsInterstate, billSplit, isExportBill, hsnSign, ecoSummary,
} from './gstr1Json.js';
import { linkedInvoice } from './creditNoteApply.js';

const round2 = (n) => Math.round(n * 100) / 100;

// v1.10.83 - SEZ "without payment" (SEWOP) only when the invoice charged no
// tax. The LUT tick, or LUT words in the terms (old invoices; the export terms
// preset has them), cannot make an invoice that charged IGST into SEWOP.
// einvoice.js isLut uses the same rule.
const TAX_KEYS = ['igst', 'cgst', 'sgst', 'utgst', 'rcmTaxIgst', 'rcmTaxCgst', 'rcmTaxSgst', 'rcmTaxUtgst'];
export const billIsLut = (bill) => (!!bill?.data?.invoiceOptions?.isLUT || /\bLUT\b|Letter of Undertaking/i.test(bill?.data?.customTerms || ''))
  && !TAX_KEYS.some((k) => Number(bill?.data?.totals?.[k]) > 0);

// v1.10.84 - an export is without payment (WOPAY) when it charged no IGST
// under a LUT: the zero-rated totals, or the LUT tick / LUT words with no tax.
export const exportWopay = (bill) => !!bill.data?.totals?.lutZeroRated || billIsLut(bill);

// v1.10.31 - intra-UT (business and client in the same Union Territory
// without legislature): from computeInvoiceTotals' totals.isIntraUT. Bills
// saved before that flag are treated as SGST, which is safe.
export const billIsIntraUT = (bill) => !!bill?.data?.totals?.isIntraUT;

// v1.10.84 - each line's GST treatment (gstr1Json.lineTreatment): taxable
// lines go in B2B / B2C / exports; nil-rated, exempt and non-GST lines (0%
// lines, and bills of supply) go in Table 8 and GSTR-3B 3.1(c) / 3.1(e).
export const treatmentOf = (bill, item) => lineTreatment({
  invoiceType: bill.invoiceType || 'tax-invoice', isExport: isExportBill(bill),
  taxPercent: item.taxPercent, gstTreatment: item.gstTreatment,
});
const taxableLine = (bill) => (item) => treatmentOf(bill, item) === 'taxable';

// v1.10.88 - the value of an invoice or note in the file. The portal refuses a
// document whose taxable value + tax is more than its value ("the sum of
// taxable value and tax amount cannot be greater than the total invoice
// value", GSTN advisory of Jan 2026 on GSTR-1/1A/IFF). So, in every table:
//   - the value before round-off: a total rounded down is less than the
//     taxable value + tax it was rounded from;
//   - under reverse charge, the taxable value + the tax the buyer pays (the
//     printed total leaves that tax out);
//   - with the paise the CGST and SGST halves of an odd-paisa tax add when
//     each is rounded on its own (at most 1 paisa per rate row). Since the
//     later v1.10.88 change (splitLineTax: SGST takes the half paisa down)
//     they add up exactly, so this is only a safety net.
// rows: the document's rows ({ txval, iamt, camt, samt, csamt }, any present).
// A document worth less than its tax for another reason (a discount after
// GST) keeps its real value; shortValueDocs lists it.
const rowsTotal = (rows) => round2(rows.reduce((s, d) => s + (d.txval || 0) + (d.iamt || 0) + (d.camt || 0) + (d.samt || 0) + (d.csamt || 0), 0));
const rowsOf = (itms) => (itms || []).map((i) => i.itm_det || i);
export const docValue = (bill, rows) => {
  const t = bill.data?.totals || {};
  const reported = rowsTotal(rows);
  if (bill.data?.invoiceOptions?.reverseCharge) return reported;
  const val = round2((t.total || 0) - (t.roundOff || 0));
  return reported > val && reported - val <= 0.01 * rows.length + 1e-9 ? reported : val;
};

// v1.10.88 - the numbers of the documents in a built file whose value is
// still less than their taxable value + tax: the portal refuses each of them.
export function shortValueDocs(file) {
  const out = [];
  const check = (no, val, itms) => { if (rowsTotal(rowsOf(itms)) > val) out.push(no); };
  for (const r of file?.b2b || []) for (const v of r.inv) check(v.inum, v.val, v.itms);
  for (const r of file?.b2cl || []) for (const v of r.inv) check(v.inum, v.val, v.itms);
  for (const r of file?.exp || []) for (const v of r.inv) check(v.inum, v.val, v.itms);
  for (const r of file?.cdnr || []) for (const n of r.nt) check(n.nt_num, n.val, n.itms);
  for (const n of file?.cdnur || []) check(n.nt_num, n.val, n.itms);
  return out;
}

// B2C Large (Table 5): an inter-state sale to a buyer without a GSTIN, above
// the limit on the invoice's date.
const isLarge = (b) => billIsInterstate(b) && (b.totalAmount || 0) > b2clThreshold(b.invoiceDate);

// Which table each bill of the period goes in. `bills` are the period's tax
// invoices and credit notes (not cancelled, in rupees).
// v1.10.66 (#61) - exports stay in regularBills, so the HSN and document
// summaries still include them.
export function gstr1Groups(bills) {
  const creditNotes = bills.filter(b => (b.invoiceType || 'tax-invoice') === 'credit-note');
  const regularBills = bills.filter(b => (b.invoiceType || 'tax-invoice') !== 'credit-note');
  const exportBills = regularBills.filter(isExportBill);
  const b2bRegular = regularBills.filter(b => b.data?.client?.gstin && !isExportBill(b));
  const b2cRegular = regularBills.filter(b => !b.data?.client?.gstin && !isExportBill(b));
  return {
    creditNotes, regularBills, exportBills, b2bRegular, b2cRegular,
    b2cLarge: b2cRegular.filter(isLarge),
    b2cSmall: b2cRegular.filter(b => !isLarge(b)),
  };
}

// Reverse charge and type of an invoice or credit note to a buyer with a GSTIN.
// The JSON (b2b, cdnr) and the CSV / Excel rows below all take them from here.
// v1.10.31 — GST-M3 + L5: billIsLut uses the explicit flag first, term-scanning
// fallback for legacy bills. GST-M9: GSTN rejects SEWP/SEWOP with rchrg='Y', so
// reverse charge is filed as R. v1.10.84 - deemed exports (the client's tick)
// are DE.
export function b2bFlags(bill) {
  const { client, invoiceOptions } = bill.data;
  const rcm = !!invoiceOptions?.reverseCharge;
  return {
    rchrg: rcm ? 'Y' : 'N',
    inv_typ: b2bInvType({ deemedExport: !!client?.isDeemedExport, rcm, sez: !!client?.isSEZ, lut: billIsLut(bill) }),
  };
}

export const getTaxableAmount = (totals) => totals?.taxableAmount ?? ((totals?.subtotal || 0) - (totals?.totalDiscount || 0));

// The B2B and CDNR rows of the screen's CSV files and of its Excel file.
export const b2bCsvTable = (b2bRegular) => ({ sheet: 'B2B', file: 'GSTR1_B2B_Invoices.csv',
  headers: ['GSTIN/UIN', 'Receiver Name', 'Invoice Number', 'Invoice Date', 'Invoice Value', 'Place of Supply', 'Reverse Charge', 'Invoice Type', 'Supply Type', 'Taxable Value', 'CGST Amount', 'SGST Amount', 'IGST Amount'],
  rows: b2bRegular.map(bill => {
    const { client, totals, details } = bill.data;
    const isInter = billIsInterstate(bill);
    const pos = getStateCode(details?.placeOfSupply || client?.state || '');
    const { rchrg, inv_typ } = b2bFlags(bill);
    return [client.gstin, client.name || bill.clientName || '', bill.invoiceNumber || '', formatDateGST(bill.invoiceDate), (totals?.total || 0).toFixed(2), placeOfSupplyLabel(pos), rchrg, INV_TYPE_WORDS[inv_typ], isInter ? 'Inter State' : 'Intra State', getTaxableAmount(totals).toFixed(2), isInter ? 0 : (totals?.cgst || 0).toFixed(2), isInter ? 0 : ((totals?.sgst || 0) + (totals?.utgst || 0)).toFixed(2), isInter ? (totals?.igst || 0).toFixed(2) : 0];
  }) });
export const cdnrCsvTable = (creditNotes) => ({ sheet: 'CDNR', file: 'GSTR1_CDNR.csv',
  headers: ['GSTIN/UIN', 'Receiver Name', 'Note Number', 'Note Date', 'Note Type', 'Place of Supply', 'Reverse Charge', 'Note Value', 'Taxable Value', 'IGST Amount', 'CGST Amount', 'SGST Amount'],
  rows: creditNotes.filter(b => b.data?.client?.gstin).map(bill => { const { client, totals } = bill.data; const isInter = billIsInterstate(bill); const pos = getStateCode(bill.data.details?.placeOfSupply || client?.state || ''); return [client.gstin, client.name || bill.clientName, bill.invoiceNumber, formatDateGST(bill.invoiceDate), 'C', pos, b2bFlags(bill).rchrg, (totals?.total || 0).toFixed(2), getTaxableAmount(totals).toFixed(2), isInter ? (totals?.igst || 0).toFixed(2) : '0.00', isInter ? '0.00' : (totals?.cgst || 0).toFixed(2), isInter ? '0.00' : ((totals?.sgst || 0) + (totals?.utgst || 0)).toFixed(2)]; }) });

// Table 8 / GSTR-3B 3.1(c), 3.1(e): every line that is not taxable, of the
// tax invoices / credit notes and the bills of supply.
export function nilRowsOf(bills, supplyBills = []) {
  return [...bills, ...supplyBills].flatMap(bill => (bill.data?.items || []).map(item => {
    const treatment = treatmentOf(bill, item);
    if (treatment === 'taxable') return null;
    const isInter = billIsInterstate(bill);
    const split = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, billIsIntraUT(bill));
    return {
      interstate: isInter, b2b: !!bill.data?.client?.gstin, treatment,
      txval: hsnSign(bill) * split.taxable, onTaxInvoice: bill.invoiceType !== 'bill-of-supply',
    };
  }).filter(Boolean));
}

// The GSTR-1 JSON for one return period.
//   gstin, fp   - the business GSTIN and the period (MMYYYY)
//   bills       - the period's tax invoices and credit notes (not cancelled, in rupees)
//   supplyBills - the period's bills of supply (Table 8 and Table 12)
//   docBills    - every document of the period, cancelled ones too (Table 13)
//   allBills    - the bills of every period (not cancelled, in rupees), only to
//                 find the invoice a credit note is against
export function buildGstr1Json({ gstin, fp, bills = [], supplyBills = [], docBills = [], allBills = bills }) {
  const { creditNotes, exportBills, b2bRegular, b2cLarge, b2cSmall } = gstr1Groups(bills);

  const b2bMap = {};
  b2bRegular.forEach(bill => {
    const { client, items, details } = bill.data;
    const ctin = client.gstin;
    const isInter = billIsInterstate(bill);
    const isIntraUT = billIsIntraUT(bill);
    const pos = getStateCode(details?.placeOfSupply || client?.state || '');
    const rateMap = {};
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = item.taxPercent || 0;
      if (!rateMap[rate]) rateMap[rate] = { txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      // v1.10.31 — GST-C2/H7: pass isIntraUT so UTGST folds into SGST bucket.
      const split = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, isIntraUT);
      rateMap[rate].txval += split.taxable;
      rateMap[rate].iamt += split.igst;
      rateMap[rate].camt += split.cgst;
      rateMap[rate].samt += split.sgst + split.utgst;
      rateMap[rate].csamt += split.cess;
    });
    // An invoice whose lines are all nil-rated / exempt is only in Table 8.
    if (!Object.keys(rateMap).length) return;
    if (!b2bMap[ctin]) b2bMap[ctin] = { ctin, inv: [] };
    // v1.10.31 — GST-C1 / GST-H5, v1.10.88: valued as docValue gives it
    // (reverse charge with its tax, before round-off).
    const itms = Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) } }));
    b2bMap[ctin].inv.push({
      inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val: docValue(bill, rowsOf(itms)), pos, ...b2bFlags(bill), itms,
    });
  });

  // v1.10.83 (#133) - credit notes to buyers without a GSTIN (not exports):
  // one against a B2C Large invoice goes in Table 9B (cdnur, as B2CL); the rest
  // reduce their B2CS row, as the portal expects (and as GSTR-3B and the HSN
  // summary already do). typ "OE" (not e-commerce) on every B2CS row.
  // The original invoice decides (its value, and the limit on its date), also
  // when it is from an earlier period: a small note on a large invoice is 9B.
  // The note's own value and date decide only when its Original Invoice
  // Reference is blank or names no inter-state B2C tax invoice of that client,
  // or one worth less than the note.
  const unregNotes = creditNotes.filter(b => !b.data?.client?.gstin && !isExportBill(b));
  const interB2c = gstr1Groups(allBills.filter(b => b.data && (b.invoiceType || 'tax-invoice') === 'tax-invoice')).b2cRegular.filter(billIsInterstate);
  const isLargeNote = (note) => {
    if (!billIsInterstate(note)) return false;
    const inv = linkedInvoice(note, interB2c);
    return isLarge(inv && inv.totalAmount >= note.totalAmount ? inv : note);
  };
  const largeNotes = unregNotes.filter(isLargeNote);
  const b2csMap = {};
  const addB2cs = (bill, sign) => {
    const { profile: prof, client, items, details } = bill.data;
    const isInter = billIsInterstate(bill);
    const isIntraUT = billIsIntraUT(bill);
    const pos = getStateCode(details?.placeOfSupply || client?.state || prof?.state || '');
    const splyTy = isInter ? 'INTER' : 'INTRA';
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = Number(item.taxPercent) || 0; const key = `${splyTy}_${pos}_${rate}`;
      if (!b2csMap[key]) b2csMap[key] = { sply_ty: splyTy, pos, typ: 'OE', rt: rate, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      const split = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, isIntraUT);
      b2csMap[key].txval += sign * split.taxable;
      b2csMap[key].iamt += sign * split.igst;
      b2csMap[key].camt += sign * split.cgst;
      b2csMap[key].samt += sign * (split.sgst + split.utgst); // v1.10.31 — UTGST folded
      b2csMap[key].csamt += sign * split.cess; // v1.10.31 — cess from split
    });
  };
  b2cSmall.forEach(bill => addB2cs(bill, 1));
  unregNotes.filter(b => !largeNotes.includes(b)).forEach(bill => addB2cs(bill, -1));
  const cdnurArr = largeNotes.map(bill => {
    const { client, items, details } = bill.data;
    const rateMap = {};
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = Number(item.taxPercent) || 0; if (!rateMap[rate]) rateMap[rate] = { txval: 0, iamt: 0, csamt: 0 };
      const split = billSplit(bill, item, true, !!bill.data?.taxInclusive);
      rateMap[rate].txval += split.taxable; rateMap[rate].iamt += split.igst; rateMap[rate].csamt += split.cess;
    });
    if (!Object.keys(rateMap).length) return null;
    const itms = Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), csamt: round2(d.csamt) } }));
    return { typ: 'B2CL', ntty: 'C', nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: docValue(bill, rowsOf(itms)),
      pos: getStateCode(details?.placeOfSupply || client?.state || ''), itms };
  }).filter(Boolean);
  // v1.10.84 - Table 6A: export invoices; their credit notes go in cdnur as
  // EXPWP / EXPWOP.
  const exportLines = (bill) => (bill.data?.items || []).map(item => {
    const split = billSplit(bill, item, true, !!bill.data?.taxInclusive);
    return { rt: Number(item.taxPercent) || 0, txval: split.taxable, iamt: split.igst, csamt: split.cess };
  });
  // v1.10.88 - valued as docValue gives it (before round-off).
  const expValue = (bill) => docValue(bill, expTable([{ wopay: exportWopay(bill), lines: exportLines(bill) }])[0].inv[0].itms);
  const expArr = expTable(exportBills.map(bill => ({
    inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val: expValue(bill),
    ...shippingBillFields(bill.data?.details), // v1.10.90 (#321)
    wopay: exportWopay(bill), lines: exportLines(bill),
  })));
  creditNotes.filter(isExportBill).forEach(bill => cdnurArr.push(exportNote({
    nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: expValue(bill),
    wopay: exportWopay(bill), lines: exportLines(bill),
  })));
  const b2csArr = Object.values(b2csMap).map(d => ({ ...d, txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) }));

  const b2clMap = {};
  b2cLarge.forEach(bill => {
    const { client, items, details } = bill.data;
    const pos = getStateCode(details?.placeOfSupply || client?.state || '');
    const rateMap = {};
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = item.taxPercent || 0; if (!rateMap[rate]) rateMap[rate] = { txval: 0, iamt: 0, csamt: 0 };
      // P1 #23: taxInclusive passed, so tax-inclusive B2CL bills do not
      // inflate taxable + IGST values.
      const split = billSplit(bill, item, true, !!bill.data?.taxInclusive);
      rateMap[rate].txval += split.taxable; rateMap[rate].iamt += split.igst;
      rateMap[rate].csamt += split.cess; // rounded per line, as on the invoice
    });
    if (!Object.keys(rateMap).length) return;
    if (!b2clMap[pos]) b2clMap[pos] = { pos, inv: [] };
    const itms = Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), csamt: round2(d.csamt) } }));
    b2clMap[pos].inv.push({ inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val: docValue(bill, rowsOf(itms)), itms });
  });

  const cdnrMap = {};
  creditNotes.filter(b => b.data?.client?.gstin && !isExportBill(b)).forEach(bill => {
    const { client, items, details } = bill.data;
    const ctin = client.gstin;
    const isInter = billIsInterstate(bill);
    const pos = getStateCode(details?.placeOfSupply || client?.state || '');
    const rateMap = {};
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = item.taxPercent || 0; if (!rateMap[rate]) rateMap[rate] = { txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      // UTGST goes in samt, as for B2B (it was dropped for intra-UT notes).
      const split = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, billIsIntraUT(bill));
      rateMap[rate].txval += split.taxable; rateMap[rate].iamt += split.igst; rateMap[rate].camt += split.cgst; rateMap[rate].samt += split.sgst + split.utgst;
      rateMap[rate].csamt += split.cess;
    });
    if (!Object.keys(rateMap).length) return;
    if (!cdnrMap[ctin]) cdnrMap[ctin] = { ctin, nt: [] };
    // v1.10.88 - valued like a B2B invoice (docValue): a reverse-charge note
    // was worth its taxable value only, less than its own rows.
    const itms = Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) } }));
    // The same flags as B2B: a note carries the classification of the original
    // supply (P1 #11, #12, #13).
    cdnrMap[ctin].nt.push({ ntty: 'C', nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: docValue(bill, rowsOf(itms)), pos, ...b2bFlags(bill), itms });
  });

  // v1.10.43 - the portal rejects an HSN of 'N/A' or blank, so hsnSummary
  // leaves those lines out; the pre-flight warning tells the user how many.
  const hsnRows = hsnSummary([...bills, ...supplyBills]).rows; // v1.10.84 - bills of supply too

  // v1.10.83 (#133) - as India Compliance writes it (accepted by the portal):
  // gstin, fp, version and hash, then the tables. The turnover fields gt /
  // cur_gt were only for 2017-18 returns and are no longer sent. Blank values
  // and empty tables are removed: the portal rejects them.
  return stripEmpty({
    gstin, fp,
    version: 'GST3.1.6',
    hash: 'hash',
    b2b: Object.values(b2bMap), b2cs: b2csArr,
    b2cl: Object.values(b2clMap),
    cdnr: Object.values(cdnrMap),
    cdnur: cdnurArr,
    exp: expArr,
    nil: nilTable(nilRowsOf(bills, supplyBills)),
    hsn: hsnTable(hsnRows, fp),
    doc_issue: { doc_det: docIssueDetails(docIssueSummary(docBills)) },
    // v1.10.86 (#209) - Table 14(a); left out when no invoice names an operator.
    supeco: { clttx: ecoSummary(bills) },
  });
}
