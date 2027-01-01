// v1.10.83 (#133) - the parts of the GSTR-1 JSON the GST portal is strict
// about. Reported: "File could not be uploaded! Download the latest version of
// Offline tool..." for an August 2026 file. From the May 2025 return the HSN
// summary (Table 12) must come in two lists, B2B and B2C; we still sent one.
// Checked against India Compliance (resilient-tech/india-compliance), whose
// GSTR-1 JSON the portal accepts: hsn_b2b / hsn_b2c from 2025-05-01, registered
// and SEZ buyers in B2B, unregistered and overseas in B2C, descriptions cut to
// 30 characters, blanks removed before the file is written.

import { getStateCode, splitLineTax, splitRowsGst, hsnUqc, roundQty, stockQty, formatDateGST } from '../utils.js';

export const HSN_DESC_MAX = 30;

// fp is the return period, MMYYYY.
export const hsnSplitFrom = (fp) => {
  const m = Number(String(fp).slice(0, 2));
  const y = Number(String(fp).slice(2));
  return y * 100 + m >= 202505;
};

// rows: [{ b2b: true|false, hsn_sc, desc, uqc, qty, rt, txval, iamt, camt, samt, csamt }]
// Each list is numbered from 1.
export function hsnTable(rows, fp) {
  const clean = (r, i) => {
    const { b2b, ...row } = r; // eslint-disable-line no-unused-vars
    return { num: i + 1, ...row, desc: String(row.desc || '').trim().slice(0, HSN_DESC_MAX).trim() };
  };
  // v1.10.88 - a row that nets to nothing (sold and fully returned in the
  // month: no quantity, value or tax) says nothing and is not written.
  const some = (r) => r.qty || r.txval || r.iamt || r.camt || r.samt || r.csamt;
  if (!hsnSplitFrom(fp)) return { data: mergeHsnRows(rows).filter(some).map(clean) };
  return {
    hsn_b2b: rows.filter((r) => r.b2b && some(r)).map(clean),
    hsn_b2c: rows.filter((r) => !r.b2b && some(r)).map(clean),
  };
}

// v1.10.88 - an HSN typed with spaces or dots ("4802 90", "4802.90.10") is
// sent as its digits: the portal takes digits only (4, 6 or 8 of them).
export const cleanHsn = (value) => {
  const raw = String(value ?? '').trim();
  return /^[\d\s.]+$/.test(raw) ? raw.replace(/[\s.]/g, '') : raw;
};
// The portal's HSN / SAC: 4, 6 or 8 digits.
export const hsnFormatOk = (hsn) => /^(\d{4}|\d{6}|\d{8})$/.test(cleanHsn(hsn));

// #141 - a GSTIN pasted with a space or an invisible character looked right
// on screen but failed the format check (and the portal). Keep only 0-9 A-Z
// when that leaves the 15 characters of a GSTIN; anything else stays as typed,
// so the check still points at it.
export const cleanGstin = (value) => {
  const raw = String(value ?? '');
  const tight = raw.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return tight.length === 15 ? tight : raw.trim();
};

// State code, PAN (5 letters, 4 digits, 1 letter), registration number (1-9,
// then A-Z after the ninth in a state), Z/D/C, check character.
export const gstinFormatOk = (gstin) => /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d][A-Z][A-Z\d]$/.test(String(gstin ?? ''));

// The portal rejects blank values: drop '', null, undefined, empty lists and
// empty objects, at every level. 0 stays.
export function stripEmpty(value) {
  if (Array.isArray(value)) {
    const list = value.map(stripEmpty).filter((v) => v !== undefined);
    return list.length ? list : undefined;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const s = stripEmpty(v);
      if (s !== undefined) out[k] = s;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return value === '' || value === null || value === undefined ? undefined : value;
}

// ---------------------------------------------------------------------------
// v1.10.84 - the tables the file was still missing (they had to be typed into
// the portal by hand): exports (Table 6A, exp), nil-rated / exempt / non-GST
// supplies (Table 8, nil) and deemed exports (inv_typ DE in b2b and cdnr).
// Shapes as India Compliance writes them (sections/exports.py, nil_rated.py,
// b2b.py to_gov), whose files the portal accepts. Tested by
// scripts/gstr1-json-test.mjs.

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const GST_TREATMENTS = ['taxable', 'nil', 'exempt', 'nongst'];

// What a line is for the return. A line on an export is zero-rated (Table 6A),
// never nil. A bill of supply's lines are exempt unless the product says
// nil-rated or non-GST (the maintainer's choice, 30 Oct 2026). On a tax
// invoice only a 0% line can leave the taxable tables: nil-rated, or what its
// product says; a line that charged tax is always taxable.
export function lineTreatment({ invoiceType, isExport, taxPercent, gstTreatment }) {
  if (isExport) return 'taxable';
  const own = ['nil', 'exempt', 'nongst'].includes(gstTreatment) ? gstTreatment : '';
  if (invoiceType === 'bill-of-supply') return own || 'exempt';
  if ((Number(taxPercent) || 0) !== 0) return 'taxable';
  return own === 'exempt' || own === 'nongst' ? own : 'nil';
}

// Table 8. rows: [{ interstate, b2b, treatment, txval }], credit notes with a
// negative txval. One row per supply type; a row of zeros is left out.
const NIL_FIELD = { nil: 'nil_amt', exempt: 'expt_amt', nongst: 'ngsup_amt' };
const NIL_ORDER = ['INTRB2B', 'INTRAB2B', 'INTRB2C', 'INTRAB2C'];
export function nilTable(rows) {
  const by = {};
  for (const r of rows || []) {
    const field = NIL_FIELD[r.treatment];
    if (!field) continue;
    const ty = `${r.interstate ? 'INTR' : 'INTRA'}${r.b2b ? 'B2B' : 'B2C'}`;
    by[ty] = by[ty] || { sply_ty: ty, nil_amt: 0, expt_amt: 0, ngsup_amt: 0 };
    by[ty][field] += Number(r.txval) || 0;
  }
  const inv = NIL_ORDER.filter((ty) => by[ty])
    .map((ty) => ({ ...by[ty], nil_amt: r2(by[ty].nil_amt), expt_amt: r2(by[ty].expt_amt), ngsup_amt: r2(by[ty].ngsup_amt) }))
    .filter((r) => r.nil_amt || r.expt_amt || r.ngsup_amt);
  return inv.length ? { inv } : undefined;
}

// Lines of one export invoice or note -> its items. With payment: one item per
// rate. Without payment (under a LUT): one item at rate 0 and no tax, as India
// Compliance files it.
const exportItems = (lines, wopay) => {
  const by = {};
  for (const l of lines || []) {
    const rt = wopay ? 0 : Number(l.rt) || 0;
    by[rt] = by[rt] || { txval: 0, rt, iamt: 0, csamt: 0 };
    by[rt].txval += Number(l.txval) || 0;
    if (!wopay) by[rt].iamt += Number(l.iamt) || 0;
    by[rt].csamt += Number(l.csamt) || 0;
  }
  return Object.values(by).map((d) => ({ txval: r2(d.txval), rt: d.rt, iamt: r2(d.iamt), csamt: r2(d.csamt) }));
};

// v1.10.90 (#321) - the shipping bill on an export invoice (New Invoice ->
// Export details) as GSTR-1 writes it: sbpcode (port code, 6 letters and
// digits), sbnum (up to 7 digits) and sbdt (dd-mm-yyyy). All three or none:
// a part or a mistyped value is left for the portal, never a rejected file
// (the same checks as scripts/gst-json-validate.mjs). Services have none.
export function shippingBillFields(details = {}) {
  const sbpcode = String(details?.portCode || '').toUpperCase().replace(/\s/g, '');
  const sbnum = String(details?.shippingBillNo || '').trim();
  const sbdt = formatDateGST(details?.shippingBillDate);
  return /^[A-Z0-9]{6}$/.test(sbpcode) && /^\d{3,7}$/.test(sbnum) && sbdt ? { sbpcode, sbnum, sbdt } : {};
}

// Table 6A. invoices: [{ inum, idt, val, wopay, sbpcode?, sbnum?, sbdt?, lines: [{ rt, txval, iamt, csamt }] }]
// Items are flat (no num / itm_det) and there is no place of supply.
export function expTable(invoices) {
  const out = [];
  for (const exp_typ of ['WPAY', 'WOPAY']) {
    const inv = (invoices || []).filter((i) => (exp_typ === 'WOPAY') === !!i.wopay)
      .map((i) => ({
        inum: i.inum, idt: i.idt, val: r2(i.val),
        ...(i.sbnum ? { sbpcode: i.sbpcode, sbnum: i.sbnum, sbdt: i.sbdt } : {}), // v1.10.90 (#321)
        itms: exportItems(i.lines, i.wopay),
      }));
    if (inv.length) out.push({ exp_typ, inv });
  }
  return out;
}

// A credit note on an export goes in cdnur as EXPWP / EXPWOP, with no place of
// supply and its items wrapped like the other note tables.
export function exportNote({ nt_num, nt_dt, val, wopay, lines }) {
  return {
    typ: wopay ? 'EXPWOP' : 'EXPWP', ntty: 'C', nt_num, nt_dt, val: r2(val),
    itms: exportItems(lines, wopay).map(({ rt, txval, iamt, csamt }, i) => ({ num: i + 1, itm_det: { rt, txval, iamt, csamt } })),
  };
}

// inv_typ of a b2b invoice or cdnr note. Deemed exports are DE whatever else
// applies (checked first, as India Compliance does); reverse charge is R; SEZ
// is SEWOP under a LUT with no tax charged, else SEWP.
export function b2bInvType({ deemedExport, rcm, sez, lut }) {
  if (deemedExport) return 'DE';
  if (rcm) return 'R';
  if (sez) return lut ? 'SEWOP' : 'SEWP';
  return 'R';
}

// The same types in the words of the GST portal's Returns Offline Tool (the
// Invoice Type column of its b2b,sez,de sheet), for the B2B CSV and Excel.
export const INV_TYPE_WORDS = { R: 'Regular B2B', SEWP: 'SEZ supplies with payment', SEWOP: 'SEZ supplies without payment', DE: 'Deemed Exp' };

// ---------------------------------------------------------------------------
// Table 13, documents issued (moved here from GSTReturns.jsx in v1.10.84 so it
// is tested; ERR-056). One row per number series under the portal's nature
// codes (1 invoices, 5 credit notes, 12 delivery challans); quotations and
// proformas are not reported; from / to by the number's value, not as text.
export const DOC_ISSUE_NATURE = { 'tax-invoice': 1, 'bill-of-supply': 1, composition: 1, 'credit-note': 5, 'delivery-challan': 12 };
export const DOC_NATURE_LABEL = { 1: 'Invoices for outward supply', 5: 'Credit notes', 12: 'Delivery challans' };
const trailingNo = (n) => Number((String(n).match(/(\d+)\s*$/) || [])[1] || 0);

export function docIssueSummary(bills) {
  const out = {};
  for (const bill of bills || []) {
    const nature = DOC_ISSUE_NATURE[bill.invoiceType || 'tax-invoice'];
    if (!nature || !bill.invoiceNumber) continue;
    const series = String(bill.invoiceNumber).replace(/\d+\s*$/, '');
    const key = `${nature}|${series}`;
    if (!out[key]) out[key] = { nature, type: DOC_NATURE_LABEL[nature], series, from: bill.invoiceNumber, to: bill.invoiceNumber, total: 0, cancelled: 0 };
    const d = out[key];
    d.total++;
    if ((bill.status || '') === 'cancelled') d.cancelled++;
    if (trailingNo(bill.invoiceNumber) < trailingNo(d.from)) d.from = bill.invoiceNumber;
    if (trailingNo(bill.invoiceNumber) > trailingNo(d.to)) d.to = bill.invoiceNumber;
  }
  return out;
}

// The doc_issue block of the JSON.
export function docIssueDetails(summary) {
  const byNature = {};
  Object.values(summary || {}).forEach((d) => { (byNature[d.nature] = byNature[d.nature] || []).push(d); });
  return Object.entries(byNature).map(([nature, list]) => ({
    doc_num: Number(nature),
    docs: list.map((d, i) => ({ num: i + 1, from: d.from, to: d.to, totnum: d.total, cancel: d.cancelled, net_issue: d.total - d.cancelled })),
  }));
}
// ---- Shared by the GST Returns screen, the CSV files and the JSON ----------

// Inter-state status of a bill - follows place of supply when set explicitly,
// SEZ supplies always interstate, else compares seller and client state.
//
// v1.10.66 (#61) - the invoice's own saved decision comes first. Every bill
// keeps the totals the tax engine produced, `isInterstate` included, and a
// return has to report the tax the way the invoice actually charged it.
// Re-deriving it here from state NAMES disagreed with the engine where the
// engine works from codes - a client known only by GSTIN, or a client abroad -
// and filed IGST for an invoice that charged CGST + SGST. The name comparison
// below remains only for bills saved before the flag existed.
export function billIsInterstate(bill) {
  const saved = bill.data?.totals?.isInterstate;
  if (typeof saved === 'boolean') return saved;
  const prof = bill.data?.profile;
  const client = bill.data?.client;
  const details = bill.data?.details;
  if (client?.isSEZ) return true;
  const sellerState = (prof?.state || '').trim().toLowerCase();
  const placeOfSupply = (details?.placeOfSupply || client?.state || '').trim().toLowerCase();
  if (!sellerState || !placeOfSupply) return false;
  return sellerState !== placeOfSupply;
}

// The per-line split lives in utils.js (splitLineTax) so it can be tested;
// see v1.10.77 (#89) there.
// v1.10.83 - an export / SEZ invoice under a LUT charged no IGST
// (totals.lutZeroRated): its lines report their value and rate with zero tax,
// as the invoice printed them. Tax-inclusive prices had no tax in them.
// v1.10.90 (#302) - every line in whole paise, as the invoice shows it: its
// taxable value rounded to the paisa (computeInvoiceTotals adds up rounded
// lines) and its CGST / SGST as the invoice prints its rows (splitRowsGst: an
// odd paisa goes to CGST and SGST in turn, so a bill's CGST is its printed
// CGST). Half paise and unrounded values used to be rounded per report row,
// so Table 7 and the HSN summary of the same sales differed by a few paise.
// The rows are worked out once per bill (cached on its items list).
const billRows = new WeakMap();
const printedRow = (bill, item, taxInclusive) => {
  const items = bill?.data?.items;
  if (!Array.isArray(items)) return null;
  let rows = billRows.get(items);
  if (!rows) {
    const split = splitRowsGst(items.map((it) => splitLineTax(it, true, taxInclusive).igst));
    rows = new Map(items.map((it, i) => [it, split[i]]));
    billRows.set(items, rows);
  }
  return rows.get(item) || null;
};
export const billSplit = (bill, item, isInter, taxInclusive, isIntraUT) => {
  if (bill?.data?.totals?.lutZeroRated) {
    const s = splitLineTax(item, isInter, false, isIntraUT);
    return { ...s, taxable: r2(s.taxable), cgst: 0, sgst: 0, utgst: 0, igst: 0, cess: 0 };
  }
  const s = splitLineTax(item, isInter, taxInclusive, isIntraUT);
  const taxable = r2(s.taxable);
  if (isInter) return { ...s, taxable };
  const row = printedRow(bill, item, taxInclusive) || { cgst: r2(s.cgst), sgst: r2(s.sgst + s.utgst) };
  return { ...s, taxable, cgst: row.cgst, sgst: isIntraUT ? 0 : row.sgst, utgst: isIntraUT ? row.sgst : 0 };
};

// v1.10.66 (#61) - exports. The tax engine now charges a client outside India
// IGST, so such an invoice can no longer sit in B2C with your own state as
// place of supply: the portal rejects an inter-state row for the home state.
// Exports belong in GSTR-1 Table 6A (v1.10.90 (#321): with the shipping bill
// and port code when the invoice has them) and in GSTR-3B 3.1(b). They are kept
// out of B2B / B2C and 3.1(a), counted in 3.1(b), and flagged so they are
// entered in Table 6A on the portal. The HSN and document summaries still
// include them. An older invoice whose saved totals charged CGST + SGST stays
// exactly where it was, so tax it collected can never drop out of 3.1(a).
export const isExportBill = (bill) => {
  const country = String(bill.data?.client?.country || '').trim();
  return (bill.data?.profile?.country || 'India') === 'India'
    && !!country && country !== 'India'
    && !getStateCode(String(bill.data?.details?.placeOfSupply || '').trim())
    && bill.data?.totals?.isInterstate !== false;
};

// v1.10.83 (#133) - Table 12 has a B2B list (buyers with a GSTIN, SEZ too) and
// a B2C list (no GSTIN, and exports).
export const hsnIsB2B = (bill) => !!bill.data?.client?.gstin && !isExportBill(bill);

// v1.10.74 - Table 12 is net of credit notes: a credit note's quantity, value
// and tax reduce its HSN row instead of adding to it.
export const hsnSign = (bill) => ((bill.invoiceType || 'tax-invoice') === 'credit-note' ? -1 : 1);

// v1.10.84 (#166) - the Table 12 rows, worked out in ONE place. The screen, the
// HSN CSV and the JSON were three separate loops and drifted apart (the screen
// showed one combined table, its own units and an "N/A" row). One row per list
// (B2B / B2C), HSN, rate and unit. A line with no HSN is left out - the portal
// rejects it - and counted so the screen can say so. UTGST goes in samt: the
// portal has no separate field for it.
// Returns { rows: [{ b2b, hsn_sc, desc, uqc, qty, rt, txval, iamt, camt, samt,
// csamt }], missingHsn, customUnit }.
export function hsnSummary(bills) {
  const map = {};
  let missingHsn = 0, customUnit = 0;
  for (const bill of bills || []) {
    const isInter = billIsInterstate(bill);
    const b2b = hsnIsB2B(bill);
    const sign = hsnSign(bill);
    for (const item of bill.data?.items || []) {
      const hsn = cleanHsn(item.hsn);
      if (!hsn || hsn === 'N/A') { missingHsn += 1; continue; }
      const uqc = hsnUqc(item);
      if (uqc === 'OTH' && item.unit) customUnit += 1;
      const rt = Number(item.taxPercent) || 0;
      const key = `${b2b ? 'B2B' : 'B2C'}_${hsn}_${rt}_${uqc}`;
      if (!map[key]) map[key] = { b2b, hsn_sc: hsn, desc: item.name || '', uqc, qty: 0, rt, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      const r = map[key];
      const s = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, !!bill.data?.totals?.isIntraUT);
      // #148 - boxes counted in the base unit. v1.10.90 (#276, #277) - free units
      // too: a "10 + 1" scheme supplies 11 for the price of 10 (CBIC Circular
      // 92/11/2019: not a free supply, the price covers all 11), so the HSN
      // summary reports the 11 that left, as the e-way bill does.
      if (uqc !== 'NA') r.qty += sign * stockQty(item);
      r.txval += sign * s.taxable; r.iamt += sign * s.igst; r.camt += sign * s.cgst;
      r.samt += sign * (s.sgst + s.utgst); r.csamt += sign * s.cess;
    }
  }
  const rows = Object.values(map)
    .map((r) => ({ ...r, qty: roundQty(r.qty, 2), txval: r2(r.txval), iamt: r2(r.iamt), camt: r2(r.camt), samt: r2(r.samt), csamt: r2(r.csamt) }))
    .sort((a, b) => a.hsn_sc.localeCompare(b.hsn_sc) || a.rt - b.rt);
  return { rows, missingHsn, customUnit };
}

// Before the May 2025 return Table 12 is one list: the B2B and B2C rows of the
// same HSN, rate and unit are added together (they would repeat otherwise).
export function mergeHsnRows(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const k = `${r.hsn_sc}|${r.rt}|${r.uqc}`;
    const m = map.get(k);
    if (!m) { map.set(k, { ...r, b2b: false }); continue; }
    m.qty += r.qty; m.txval += r.txval; m.iamt += r.iamt; m.camt += r.camt; m.samt += r.samt; m.csamt += r.csamt;
  }
  return [...map.values()].map((r) => ({ ...r, qty: roundQty(r.qty, 2), txval: r2(r.txval), iamt: r2(r.iamt), camt: r2(r.camt), samt: r2(r.samt), csamt: r2(r.csamt) }));
}

// Total value of a row: taxable value plus every tax.
export const hsnRowValue = (r) => r2(r.txval + r.iamt + r.camt + r.samt + r.csamt);

// v1.10.31 - the HSN CSV in the GSTR-1 offline utility's Table 12 column order
// (v3.1.6+). "Total Value" last or "Rate %" made the importer refuse the file.
export const HSN_CSV_HEADERS = ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value', 'Rate', 'Taxable Value', 'Integrated Tax Amount', 'Central Tax Amount', 'State/UT Tax Amount', 'Cess Amount'];
export const hsnCsvRow = (r) => [r.hsn_sc, r.desc, r.uqc, r.qty, hsnRowValue(r).toFixed(2), r.rt, r.txval.toFixed(2), r.iamt.toFixed(2), r.camt.toFixed(2), r.samt.toFixed(2), r.csamt.toFixed(2)];

// v1.10.87 (#227) - the GSTR-1 tables as one Excel workbook: a Summary sheet
// (GSTIN, period, rows and totals per table), then one sheet per table with
// the same headers and cells as its CSV. tables: [{ sheet, headers, rows }].
// Money and count columns go in as numbers so Excel can total them; the
// Summary only adds up those cells, it does no tax maths of its own.
const NUM_COL = /value|amount|igst|cgst|sgst|cess|quantity|total number|cancelled|exchange rate/i;
const SUMMARY_COLS = [
  ['Invoice / Note Value', /^(invoice|note|total) value/i],
  ['Taxable Value', /^taxable value/i],
  ['IGST', /igst|integrated tax/i],
  ['CGST', /cgst|central tax/i],
  ['SGST / UTGST', /sgst|state\/ut tax/i],
  ['Cess', /cess/i],
];
export function gstr1Workbook(tables, { gstin = '', fp = '', business = '' } = {}) {
  const cell = (h, v) => (NUM_COL.test(h) && v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : v);
  const sheets = tables.map((t) => ({ name: t.sheet, rows: [t.headers, ...t.rows.map((r) => r.map((v, i) => cell(t.headers[i] || '', v)))] }));
  const totals = sheets.map(({ name, rows }) => {
    const [head, ...body] = rows;
    return [name, body.length, ...SUMMARY_COLS.map(([, re]) => {
      const c = head.findIndex((h) => re.test(h));
      return c < 0 ? '' : Math.round(body.reduce((s, r) => s + (typeof r[c] === 'number' ? r[c] : 0), 0) * 100) / 100;
    })];
  });
  const summary = [
    ['GSTR-1 summary'],
    ['GSTIN', gstin],
    ['Business', business],
    ['Return period (MMYYYY)', String(fp)],
    [],
    ['Table', 'Rows', ...SUMMARY_COLS.map(([label]) => label)],
    ...totals,
    // v1.10.87 (review) - credit / debit notes are positive here, as on the
    // portal: each table is its own total, not net sales.
    ...(sheets.some((s) => /^CDN/.test(s.name)) ? [[], ['CDNR and CDNUR are credit and debit notes, shown as positive values as on the GST portal: each row is the total of that table alone, not net sales.']] : []),
  ];
  return [{ name: 'Summary', rows: summary }, ...sheets];
}

// v1.10.86 (#209) - Table 14(a): supplies made through an e-commerce operator
// that collects TCS on them (section 52), one row per operator GSTIN
// (details.ecoGstin on the invoice / credit note). Net of credit notes; taxable
// lines only (nil-rated / exempt lines carry no TCS). The same invoices stay in
// B2B / B2C as before: Table 14 is an extra summary, not a move. Rows as India
// Compliance writes supeco.clttx (sections/supecom.py to_gov): etin, suppval,
// igst, cgst, sgst, cess. UTGST goes in sgst. Sorted by GSTIN.
export function ecoSummary(bills) {
  const map = {};
  for (const bill of bills || []) {
    const etin = String(bill.data?.details?.ecoGstin || '').trim().toUpperCase();
    if (!etin) continue;
    const isInter = billIsInterstate(bill);
    const sign = hsnSign(bill);
    const r = map[etin] || (map[etin] = { etin, suppval: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
    for (const item of bill.data?.items || []) {
      const treatment = lineTreatment({ invoiceType: bill.invoiceType || 'tax-invoice', isExport: isExportBill(bill), taxPercent: item.taxPercent, gstTreatment: item.gstTreatment });
      if (treatment !== 'taxable') continue;
      const s = billSplit(bill, item, isInter, !!bill.data?.taxInclusive, !!bill.data?.totals?.isIntraUT);
      r.suppval += sign * s.taxable; r.igst += sign * s.igst; r.cgst += sign * s.cgst;
      r.sgst += sign * (s.sgst + s.utgst); r.cess += sign * s.cess;
    }
  }
  return Object.values(map)
    .map((r) => ({ etin: r.etin, suppval: r2(r.suppval), igst: r2(r.igst), cgst: r2(r.cgst), sgst: r2(r.sgst), cess: r2(r.cess) }))
    .filter((r) => r.suppval || r.igst || r.cgst || r.sgst || r.cess) // nets to nothing: nothing to report
    .sort((a, b) => a.etin.localeCompare(b.etin));
}
