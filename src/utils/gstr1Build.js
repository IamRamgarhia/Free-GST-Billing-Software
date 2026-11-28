// v1.10.88 - the GSTR-1 JSON builder, moved out of GSTReturns.jsx
// (exportGSTR1JSON) so the file the portal takes can be built and checked
// without the screen: scripts/gst-json-validate.mjs builds sample bills for
// every table and checks the output against the portal's format. The screen,
// its CSV files and this builder share the grouping below (gstr1Groups,
// nilRowsOf), so they always put a bill in the same table.

import { getStateCode, formatDateGST, b2clThreshold } from '../utils.js';
import {
  hsnTable, stripEmpty, lineTreatment, nilTable, expTable, exportNote, b2bInvType,
  docIssueSummary, docIssueDetails, hsnSummary, billIsInterstate, billSplit, isExportBill, hsnSign, ecoSummary,
} from './gstr1Json.js';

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
  const isLarge = (b) => billIsInterstate(b) && (b.totalAmount || 0) > b2clThreshold(b.invoiceDate);
  return {
    creditNotes, regularBills, exportBills, b2bRegular, b2cRegular,
    b2cLarge: b2cRegular.filter(isLarge),
    b2cSmall: b2cRegular.filter(b => !isLarge(b)),
  };
}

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
export function buildGstr1Json({ gstin, fp, bills = [], supplyBills = [], docBills = [] }) {
  const { creditNotes, exportBills, b2bRegular, b2cLarge, b2cSmall } = gstr1Groups(bills);

  const b2bMap = {};
  b2bRegular.forEach(bill => {
    const { client, totals, items, details } = bill.data;
    const ctin = client.gstin;
    const isInter = billIsInterstate(bill);
    const isIntraUT = billIsIntraUT(bill);
    const isRcm = !!bill.data?.invoiceOptions?.reverseCharge;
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
    const rchrg = isRcm ? 'Y' : 'N';
    const isSEZ = !!client?.isSEZ;
    // v1.10.31 — GST-M3 + L5: `isLUT` uses the explicit flag first, term-
    // scanning fallback for legacy bills. GST-M9: GSTN rejects SEWP/SEWOP
    // with rchrg='Y', so reverse charge is filed as R.
    const isLUT = billIsLut(bill);
    // v1.10.84 - deemed exports (the client's tick) are DE.
    const invType = b2bInvType({ deemedExport: !!client?.isDeemedExport, rcm: isRcm, sez: isSEZ, lut: isLUT });
    // An invoice whose lines are all nil-rated / exempt is only in Table 8.
    if (!Object.keys(rateMap).length) return;
    if (!b2bMap[ctin]) b2bMap[ctin] = { ctin, inv: [] };
    // v1.10.31 — GST-C1: `val` per-invoice for RCM must reconcile with
    // per-rate iamt/camt/samt/csamt. When RCM, computeInvoiceTotals excludes
    // tax from `total`, but the per-rate map STILL emits the notional tax.
    // For RCM, we emit val inclusive of notional tax so both sides balance.
    // Also GST-H5: subtract round-off from val so per-rate sum matches.
    const rateTotal = Object.values(rateMap).reduce((s, d) => s + d.txval + d.iamt + d.camt + d.samt + d.csamt, 0);
    const val = isRcm ? round2(rateTotal) : round2((totals?.total || 0) - (totals?.roundOff || 0));
    b2bMap[ctin].inv.push({
      inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val, pos, rchrg, inv_typ: invType,
      itms: Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) } })),
    });
  });

  // v1.10.83 (#133) - credit notes to buyers without a GSTIN (not exports):
  // a large inter-state one goes in Table 9B (cdnur, as B2CL); the rest
  // reduce their B2CS row, as the portal expects (and as GSTR-3B and the HSN
  // summary already do). typ "OE" (not e-commerce) on every B2CS row.
  const unregNotes = creditNotes.filter(b => !b.data?.client?.gstin && !isExportBill(b));
  const isLargeNote = (b) => billIsInterstate(b) && (b.totalAmount || 0) > b2clThreshold(b.invoiceDate);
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
  unregNotes.filter(b => !isLargeNote(b)).forEach(bill => addB2cs(bill, -1));
  const cdnurArr = unregNotes.filter(isLargeNote).map(bill => {
    const { client, totals, items, details } = bill.data;
    const rateMap = {};
    (items || []).filter(taxableLine(bill)).forEach(item => {
      const rate = Number(item.taxPercent) || 0; if (!rateMap[rate]) rateMap[rate] = { txval: 0, iamt: 0, csamt: 0 };
      const split = billSplit(bill, item, true, !!bill.data?.taxInclusive);
      rateMap[rate].txval += split.taxable; rateMap[rate].iamt += split.igst; rateMap[rate].csamt += split.cess;
    });
    if (!Object.keys(rateMap).length) return null;
    return { typ: 'B2CL', ntty: 'C', nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: round2(totals?.total || 0),
      pos: getStateCode(details?.placeOfSupply || client?.state || ''),
      itms: Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), csamt: round2(d.csamt) } })) };
  }).filter(Boolean);
  // v1.10.84 - Table 6A: export invoices; their credit notes go in cdnur as
  // EXPWP / EXPWOP.
  const exportLines = (bill) => (bill.data?.items || []).map(item => {
    const split = billSplit(bill, item, true, !!bill.data?.taxInclusive);
    return { rt: Number(item.taxPercent) || 0, txval: split.taxable, iamt: split.igst, csamt: split.cess };
  });
  const expArr = expTable(exportBills.map(bill => ({
    inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val: bill.data?.totals?.total || 0,
    wopay: exportWopay(bill), lines: exportLines(bill),
  })));
  creditNotes.filter(isExportBill).forEach(bill => cdnurArr.push(exportNote({
    nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: bill.data?.totals?.total || 0,
    wopay: exportWopay(bill), lines: exportLines(bill),
  })));
  const b2csArr = Object.values(b2csMap).map(d => ({ ...d, txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) }));

  const b2clMap = {};
  b2cLarge.forEach(bill => {
    const { client, totals, items, details } = bill.data;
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
    b2clMap[pos].inv.push({ inum: bill.invoiceNumber, idt: formatDateGST(bill.invoiceDate), val: round2(totals?.total || 0), itms: Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), csamt: round2(d.csamt) } })) });
  });

  const cdnrMap = {};
  creditNotes.filter(b => b.data?.client?.gstin && !isExportBill(b)).forEach(bill => {
    const { client, totals, items, details } = bill.data;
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
    // Same rchrg / inv_typ derivation as B2B — credit notes carry the same
    // classification as the original supply (P1 #11, #12, #13).
    const rchrg = bill.data?.invoiceOptions?.reverseCharge ? 'Y' : 'N';
    const isSEZ = !!client?.isSEZ;
    const isLUT = billIsLut(bill);
    const invType = b2bInvType({ deemedExport: !!client?.isDeemedExport, rcm: rchrg === 'Y', sez: isSEZ, lut: isLUT });
    if (!Object.keys(rateMap).length) return;
    if (!cdnrMap[ctin]) cdnrMap[ctin] = { ctin, nt: [] };
    cdnrMap[ctin].nt.push({ ntty: 'C', nt_num: bill.invoiceNumber, nt_dt: formatDateGST(bill.invoiceDate), val: round2(totals?.total || 0), pos, rchrg, inv_typ: invType,
      itms: Object.entries(rateMap).map(([rt, d], i) => ({ num: i + 1, itm_det: { rt: Number(rt), txval: round2(d.txval), iamt: round2(d.iamt), camt: round2(d.camt), samt: round2(d.samt), csamt: round2(d.csamt) } })) });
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
