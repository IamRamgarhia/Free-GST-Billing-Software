// v1.10.88 - checks the JSON files the app writes for the GST portals against
// the official formats, on throwaway sample bills that cover every table.
// Run: node scripts/gst-json-validate.mjs        (exit code 1 on any error)
//
// GSTR-1: GSTN publishes no JSON schema file for download (the offline tool is
// an installer; the API spec is behind the developer portal login), so the
// rules below are written from the official material, each tagged with where it
// comes from:
//   [TPL]  GSTR1_Excel_Workbook_Template_V2.2.xlsx, "master" sheet, in the
//          Returns Offline Tool V3.2.4 zip (tutorial.gst.gov.in/offlineutilities/
//          returns/gst_offline_tool.zip): rates, place-of-supply codes, UQC,
//          document natures, invoice / note / export types.
//   [MAN]  "FAQs and User Manual Returns Offline Tool.pdf" in the same zip:
//          invoice number 16 characters (letters, digits, / and -), two decimals.
//   [REL]  ReleaseNotes.txt in the same zip: B2CL limit, 40% rate, HSN B2B/B2C.
//   [ADV12] GSTN advisory on Table 12 / Table 13, May 2025 (tutorial.gst.gov.in/
//          downloads/news/updated_advisory_hsn_table12_25042025.pdf).
//   [ADVRSP] GSTN advisory on RSP valuation, Jan 2026 (tutorial.gst.gov.in/
//          downloads/news/advisory_on_rsp_based_valuation_gstr-1_final_version.pdf):
//          "taxable value + tax amount <= total invoice value" in GSTR-1/1A/IFF.
//   [KEYS] JSON key names and nesting as the portal takes them (the format the
//          app's file follows, ERR-071).
// E-invoice: the IRP's own JSON schema (einv-apisandbox.nic.in/version1.03/
// generate-irn.html#JSONSchema, schema version 1.1), made strict for ajv in
// scripts/einvoice-schema-1.1.json, plus the IRP master codes
// (einvoice1.gst.gov.in/Others/MasterCodes).

import { createRequire } from 'node:module';
import { computeInvoiceTotals, gstinChecksumOk, GST_SPLIT_EXACT } from '../src/utils.js';
import { buildGstr1Json, shortValueDocs } from '../src/utils/gstr1Build.js';
import { buildEInvoice } from '../src/utils/einvoice.js';

const require = createRequire(import.meta.url);
const Ajv = require('ajv');
const einvSchema = require('./einvoice-schema-1.1.json');

// ---------------------------------------------------------------- masters --
const RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40]; // [TPL] Tax Rate
const POS = new Set([...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, '0')).filter((c) => c !== '28'), '97']); // [TPL] POS
const UQC = new Set('BAG BAL BDL BKL BOU BOX BTL BUN CAN CBM CCM CMS CTN DOZ DRM GGK GMS GRS GYD KGS KLR KME LTR MLT MTR MTS NOS PAC PCS PRS QTL ROL SET SQF SQM SQY TBS TGM THD TON TUB UGS UNT YDS OTH NA'.split(' ')); // [TPL] UQC; NA = service (no quantity)
const INV_TYP = ['R', 'SEWP', 'SEWOP', 'DE', 'CBW']; // [TPL] Invoice Type (CBW = intra-state supply attracting IGST)
const DOC_NATURES = 12; // [TPL] Nature of Document, 1..12
const ROOT_KEYS = new Set(['gstin', 'fp', 'version', 'hash', 'gt', 'cur_gt', 'b2b', 'b2ba', 'b2cl', 'b2cla', 'b2cs', 'b2csa', 'cdnr', 'cdnra', 'cdnur', 'cdnura', 'exp', 'expa', 'at', 'ata', 'txpd', 'txpda', 'nil', 'hsn', 'doc_issue', 'supeco', 'supecoa', 'ecom', 'ecoma']);
const IRP_STATES = new Set([...POS, '96', '99']); // einvoice1 MasterCodes: State Codes

// -------------------------------------------------------------- checker ----
export function validateGstr1(f) {
  const errs = [];
  const err = (path, msg) => errs.push(`${path}: ${msg}`);
  const isGstin = (g) => typeof g === 'string' && /^[0-9]{2}[0-9A-Z]{13}$/.test(g) && gstinChecksumOk(g);
  const money = (path, v, { neg = false, req = true } = {}) => {
    if (v === undefined) { if (req) err(path, 'missing'); return; }
    if (typeof v !== 'number' || !Number.isFinite(v)) return err(path, `not a number (${JSON.stringify(v)})`);
    if (Math.round(v * 100) / 100 !== v) err(path, `more than 2 decimals (${v})`); // [MAN]
    if (!neg && v < 0) err(path, `negative (${v})`);
  };
  const fpOk = /^(0[1-9]|1[0-2])20\d\d$/.test(f.fp || '');
  const fpEnd = fpOk ? new Date(Number(f.fp.slice(2)), Number(f.fp.slice(0, 2)), 0) : null;
  const date = (path, v) => {
    const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v || '');
    if (!m) return err(path, `date must be dd-mm-yyyy (${JSON.stringify(v)})`);
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    if (d.getDate() !== +m[1] || d.getMonth() !== +m[2] - 1) return err(path, `not a real date (${v})`);
    if (fpEnd && d > fpEnd) err(path, `after the return period ${f.fp} (${v})`);
  };
  const docNo = (path, v) => {
    if (typeof v !== 'string' || !/^[A-Za-z0-9/-]{1,16}$/.test(v)) err(path, `number must be 1-16 letters, digits, / or - (${JSON.stringify(v)})`); // [MAN]
    else if (/^0+$/.test(v)) err(path, 'number cannot be 0'); // [REL] 2.2.8
  };
  const rate = (path, v) => { if (!RATES.includes(v)) err(path, `rate ${v} is not in the portal's list`); }; // [TPL]
  const pos = (path, v) => { if (!POS.has(v)) err(path, `place of supply ${JSON.stringify(v)} is not a portal state code`); }; // [TPL]
  const yn = (path, v) => { if (v !== 'Y' && v !== 'N') err(path, `must be Y or N (${JSON.stringify(v)})`); };
  const list = (path, v) => { if (!Array.isArray(v) || !v.length) { err(path, 'must be a non-empty list'); return []; } return v; };
  const noBlank = (path, v) => { // the portal refuses blank values
    if (v === '' || v === null) err(path, 'blank value');
    else if (Array.isArray(v)) { if (!v.length) err(path, 'empty list'); v.forEach((x, i) => noBlank(`${path}[${i}]`, x)); }
    else if (v && typeof v === 'object') { if (!Object.keys(v).length) err(path, 'empty object'); Object.entries(v).forEach(([k, x]) => noBlank(`${path}.${k}`, x)); }
  };
  const supState = String(f.gstin || '').slice(0, 2);
  // [ADVRSP] the sum of taxable value and tax cannot be more than the invoice value.
  const valCover = (path, val, itms, no) => {
    const sum = itms.reduce((s, d) => s + (d.txval || 0) + (d.iamt || 0) + (d.camt || 0) + (d.samt || 0) + (d.csamt || 0), 0);
    if (typeof val === 'number' && Math.round(sum * 100) > Math.round(val * 100)) err(`${path}.val`, `taxable value + tax (${Math.round(sum * 100) / 100}) is more than the invoice value (${val}) [${no}]`);
  };
  // Tax heads must follow the supply: inter-state IGST only, intra-state CGST = SGST.
  const heads = (path, d, inter) => {
    if (inter && ((d.camt || 0) || (d.samt || 0))) err(path, 'inter-state row with CGST/SGST');
    if (!inter && (d.iamt || 0)) err(path, 'intra-state row with IGST');
    if (!inter && Math.abs((d.camt || 0) - (d.samt || 0)) > 0.011) err(path, `CGST ${d.camt} and SGST ${d.samt} differ`);
  };
  const items = (path, itms, { flat = false, fields }) => list(path, itms).map((it, i) => {
    const p = `${path}[${i}]`;
    const d = flat ? it : it.itm_det;
    if (!flat) {
      if (it.num !== i + 1) err(`${p}.num`, `must be ${i + 1} (${it.num})`);
      if (!d || typeof d !== 'object') { err(`${p}.itm_det`, 'missing'); return {}; }
    }
    const dp = flat ? p : `${p}.itm_det`;
    rate(`${dp}.rt`, d.rt);
    money(`${dp}.txval`, d.txval, { neg: true });
    for (const k of fields) money(`${dp}.${k}`, d[k], { neg: true, req: false });
    for (const k of Object.keys(d)) if (!['rt', 'txval', ...fields].includes(k)) err(`${dp}.${k}`, 'not a field of this table');
    return d;
  });
  const uniqRates = (path, ds) => { const r = ds.map((d) => d.rt); if (new Set(r).size !== r.length) err(path, 'the same rate twice in one document'); };

  noBlank('$', f);
  for (const k of Object.keys(f)) if (!ROOT_KEYS.has(k)) err(`$.${k}`, 'not a GSTR-1 section');
  if (!isGstin(f.gstin)) err('$.gstin', `not a valid GSTIN (${f.gstin})`);
  if (!fpOk) err('$.fp', `return period must be MMYYYY (${f.fp})`);
  if (typeof f.version !== 'string' || !/^GST\d+\.\d+\.\d+$/.test(f.version)) err('$.version', `not GSTn.n.n (${f.version})`);
  if (typeof f.hash !== 'string') err('$.hash', 'missing');
  const seen = new Map();
  const once = (path, no) => { const k = String(no).toUpperCase(); if (seen.has(k)) err(path, `number ${no} used again (also ${seen.get(k)})`); else seen.set(k, path); };

  (f.b2b || []).forEach((r, i) => {
    const p = `$.b2b[${i}]`;
    if (!isGstin(r.ctin)) err(`${p}.ctin`, `not a valid GSTIN (${r.ctin})`);
    if (r.ctin === f.gstin) err(`${p}.ctin`, 'your own GSTIN');
    list(`${p}.inv`, r.inv).forEach((v, j) => {
      const q = `${p}.inv[${j}]`;
      docNo(`${q}.inum`, v.inum); once(`${q}.inum`, v.inum); date(`${q}.idt`, v.idt);
      money(`${q}.val`, v.val); pos(`${q}.pos`, v.pos); yn(`${q}.rchrg`, v.rchrg);
      if (!INV_TYP.includes(v.inv_typ)) err(`${q}.inv_typ`, `not one of ${INV_TYP.join(', ')} (${v.inv_typ})`);
      if (/^SEW/.test(v.inv_typ) && v.rchrg === 'Y') err(`${q}.inv_typ`, 'SEZ supply with reverse charge');
      const ds = items(`${q}.itms`, v.itms, { fields: ['iamt', 'camt', 'samt', 'csamt'] });
      uniqRates(`${q}.itms`, ds);
      const inter = /^SEW/.test(v.inv_typ) || v.inv_typ === 'CBW' || v.pos !== supState;
      ds.forEach((d, k) => heads(`${q}.itms[${k}]`, d, inter));
      if (v.inv_typ === 'SEWOP') ds.forEach((d, k) => { if (d.iamt) err(`${q}.itms[${k}].iamt`, 'SEZ without payment with IGST'); });
      valCover(q, v.val, ds, v.inum);
    });
  });
  (f.b2cl || []).forEach((r, i) => {
    const p = `$.b2cl[${i}]`;
    pos(`${p}.pos`, r.pos);
    if (r.pos === supState) err(`${p}.pos`, 'B2C Large is for inter-state supplies only');
    list(`${p}.inv`, r.inv).forEach((v, j) => {
      const q = `${p}.inv[${j}]`;
      docNo(`${q}.inum`, v.inum); once(`${q}.inum`, v.inum); date(`${q}.idt`, v.idt); money(`${q}.val`, v.val);
      if (v.val <= 100000) err(`${q}.val`, `B2C Large needs an invoice value above 1,00,000 from Aug 2024 (${v.val})`); // [REL] 3.2.1
      const ds = items(`${q}.itms`, v.itms, { fields: ['iamt', 'csamt'] });
      uniqRates(`${q}.itms`, ds); valCover(q, v.val, ds, v.inum);
    });
  });
  const b2csKeys = new Set();
  (f.b2cs || []).forEach((r, i) => {
    const p = `$.b2cs[${i}]`;
    if (!['INTRA', 'INTER'].includes(r.sply_ty)) err(`${p}.sply_ty`, `must be INTRA or INTER (${r.sply_ty})`);
    if (!['OE', 'E'].includes(r.typ)) err(`${p}.typ`, `must be OE or E (${r.typ})`); // [TPL] Type
    if (r.typ === 'E' && !isGstin(r.etin)) err(`${p}.etin`, 'type E needs the e-commerce operator GSTIN');
    pos(`${p}.pos`, r.pos); rate(`${p}.rt`, r.rt);
    if (r.sply_ty === 'INTRA' && r.pos !== supState) err(`${p}.pos`, `intra-state row for another state (${r.pos})`);
    if (r.sply_ty === 'INTER' && r.pos === supState) err(`${p}.pos`, 'inter-state row for your own state');
    for (const k of ['txval', 'iamt', 'camt', 'samt', 'csamt']) money(`${p}.${k}`, r[k], { neg: true, req: k === 'txval' });
    heads(p, r, r.sply_ty === 'INTER');
    const key = `${r.sply_ty}|${r.pos}|${r.rt}|${r.typ}|${r.etin || ''}`;
    if (b2csKeys.has(key)) err(p, 'the same supply type, state and rate twice'); b2csKeys.add(key);
  });
  (f.cdnr || []).forEach((r, i) => {
    const p = `$.cdnr[${i}]`;
    if (!isGstin(r.ctin)) err(`${p}.ctin`, `not a valid GSTIN (${r.ctin})`);
    list(`${p}.nt`, r.nt).forEach((n, j) => {
      const q = `${p}.nt[${j}]`;
      if (!['C', 'D'].includes(n.ntty)) err(`${q}.ntty`, `must be C or D (${n.ntty})`); // [TPL] Note Type
      docNo(`${q}.nt_num`, n.nt_num); date(`${q}.nt_dt`, n.nt_dt); money(`${q}.val`, n.val);
      pos(`${q}.pos`, n.pos); yn(`${q}.rchrg`, n.rchrg);
      if (!INV_TYP.includes(n.inv_typ)) err(`${q}.inv_typ`, `not one of ${INV_TYP.join(', ')} (${n.inv_typ})`);
      const ds = items(`${q}.itms`, n.itms, { fields: ['iamt', 'camt', 'samt', 'csamt'] });
      uniqRates(`${q}.itms`, ds);
      const inter = /^SEW/.test(n.inv_typ) || n.pos !== supState;
      ds.forEach((d, k) => heads(`${q}.itms[${k}]`, d, inter));
      valCover(q, n.val, ds, n.nt_num);
    });
  });
  (f.cdnur || []).forEach((n, i) => {
    const q = `$.cdnur[${i}]`;
    if (!['B2CL', 'EXPWP', 'EXPWOP'].includes(n.typ)) err(`${q}.typ`, `must be B2CL, EXPWP or EXPWOP (${n.typ})`); // [TPL] UR Type
    if (!['C', 'D'].includes(n.ntty)) err(`${q}.ntty`, `must be C or D (${n.ntty})`);
    docNo(`${q}.nt_num`, n.nt_num); date(`${q}.nt_dt`, n.nt_dt); money(`${q}.val`, n.val);
    if (n.typ === 'B2CL') { pos(`${q}.pos`, n.pos); if (n.pos === supState) err(`${q}.pos`, 'B2CL note for your own state'); }
    else if (n.pos !== undefined) err(`${q}.pos`, 'an export note has no place of supply');
    const ds = items(`${q}.itms`, n.itms, { fields: ['iamt', 'csamt'] });
    if (n.typ === 'EXPWOP') ds.forEach((d, k) => { if (d.iamt) err(`${q}.itms[${k}].iamt`, 'export without payment with IGST'); });
    uniqRates(`${q}.itms`, ds); valCover(q, n.val, ds, n.nt_num);
  });
  (f.exp || []).forEach((g, i) => {
    const p = `$.exp[${i}]`;
    if (!['WPAY', 'WOPAY'].includes(g.exp_typ)) err(`${p}.exp_typ`, `must be WPAY or WOPAY (${g.exp_typ})`); // [TPL] Export Type
    list(`${p}.inv`, g.inv).forEach((v, j) => {
      const q = `${p}.inv[${j}]`;
      docNo(`${q}.inum`, v.inum); once(`${q}.inum`, v.inum); date(`${q}.idt`, v.idt); money(`${q}.val`, v.val);
      if (v.pos !== undefined) err(`${q}.pos`, 'an export has no place of supply');
      if (v.sbpcode !== undefined && !/^[A-Z0-9]{6}$/.test(v.sbpcode)) err(`${q}.sbpcode`, 'port code is 6 characters');
      if (v.sbnum !== undefined && !/^\d{3,7}$/.test(String(v.sbnum))) err(`${q}.sbnum`, 'shipping bill number is up to 7 digits'); // [REL] 2.2.3
      const ds = items(`${q}.itms`, v.itms, { flat: true, fields: ['iamt', 'csamt'] });
      if (g.exp_typ === 'WOPAY') ds.forEach((d, k) => { if (d.iamt) err(`${q}.itms[${k}].iamt`, 'export without payment with IGST'); });
      uniqRates(`${q}.itms`, ds); valCover(q, v.val, ds, v.inum);
    });
  });
  if (f.nil) {
    const tys = new Set();
    list('$.nil.inv', f.nil.inv).forEach((r, i) => {
      const p = `$.nil.inv[${i}]`;
      if (!['INTRB2B', 'INTRAB2B', 'INTRB2C', 'INTRAB2C'].includes(r.sply_ty)) err(`${p}.sply_ty`, `unknown (${r.sply_ty})`);
      if (tys.has(r.sply_ty)) err(`${p}.sply_ty`, 'twice'); tys.add(r.sply_ty);
      for (const k of ['nil_amt', 'expt_amt', 'ngsup_amt']) money(`${p}.${k}`, r[k], { neg: true });
    });
  }
  const hasB2B = !!(f.b2b || f.cdnr);
  if (f.hsn) {
    const split = fpOk && Number(f.fp.slice(2)) * 100 + Number(f.fp.slice(0, 2)) >= 202505; // [ADV12] / [REL] 3.2.2
    const lists = split ? ['hsn_b2b', 'hsn_b2c'] : ['data'];
    for (const k of Object.keys(f.hsn)) if (!lists.includes(k)) err(`$.hsn.${k}`, `this period's Table 12 has ${lists.join(' and ')} only`);
    if (split && hasB2B && !f.hsn.hsn_b2b) err('$.hsn.hsn_b2b', 'B2B supplies are reported, so the B2B HSN list cannot be empty'); // [ADV12]
    for (const k of lists) {
      const seenRow = new Set();
      (f.hsn[k] || []).forEach((r, i) => {
        const p = `$.hsn.${k}[${i}]`;
        if (r.num !== i + 1) err(`${p}.num`, `must be ${i + 1} (${r.num})`);
        if (!/^(\d{4}|\d{6}|\d{8})$/.test(r.hsn_sc || '')) err(`${p}.hsn_sc`, `HSN must be 4, 6 or 8 digits (${r.hsn_sc})`); // [ADV12]
        if (r.desc !== undefined && String(r.desc).length > 30) err(`${p}.desc`, 'more than 30 characters');
        if (!UQC.has(r.uqc)) err(`${p}.uqc`, `not a portal UQC (${r.uqc})`);
        if (/^99/.test(r.hsn_sc || '') && r.uqc !== 'NA') err(`${p}.uqc`, 'a service (SAC 99) has UQC NA');
        if (r.uqc === 'NA' && r.qty !== 0) err(`${p}.qty`, 'UQC NA has quantity 0');
        if (typeof r.qty !== 'number' || Math.round(r.qty * 100) / 100 !== r.qty) err(`${p}.qty`, `quantity must be a number with up to 2 decimals (${r.qty})`);
        rate(`${p}.rt`, r.rt);
        for (const m of ['txval', 'iamt', 'camt', 'samt', 'csamt']) money(`${p}.${m}`, r[m], { neg: true });
        const key = `${r.hsn_sc}|${r.rt}|${r.uqc}`;
        if (seenRow.has(key)) err(p, 'the same HSN, rate and UQC twice'); seenRow.add(key);
      });
    }
  }
  const anySupply = !!(f.b2b || f.b2cl || f.b2cs || f.exp || f.cdnr || f.cdnur || f.nil);
  if (anySupply && !f.doc_issue) err('$.doc_issue', 'Table 13 is mandatory when supplies are reported (May 2025 return onwards)'); // [ADV12]
  if (f.doc_issue) {
    list('$.doc_issue.doc_det', f.doc_issue.doc_det).forEach((d, i) => {
      const p = `$.doc_issue.doc_det[${i}]`;
      if (!Number.isInteger(d.doc_num) || d.doc_num < 1 || d.doc_num > DOC_NATURES) err(`${p}.doc_num`, `nature of document must be 1-${DOC_NATURES} (${d.doc_num})`);
      list(`${p}.docs`, d.docs).forEach((x, j) => {
        const q = `${p}.docs[${j}]`;
        if (x.num !== j + 1) err(`${q}.num`, `must be ${j + 1}`);
        for (const k of ['from', 'to']) if (typeof x[k] !== 'string' || x[k].length > 16) err(`${q}.${k}`, `serial number must be text of up to 16 characters (${x[k]})`);
        for (const k of ['totnum', 'cancel', 'net_issue']) if (!Number.isInteger(x[k]) || x[k] < 0) err(`${q}.${k}`, `must be a whole number (${x[k]})`);
        if (x.net_issue !== x.totnum - x.cancel) err(`${q}.net_issue`, 'must be total - cancelled');
      });
    });
  }
  if (f.supeco) {
    for (const k of Object.keys(f.supeco)) if (!['clttx', 'paytx'].includes(k)) err(`$.supeco.${k}`, 'not a Table 14 list');
    (f.supeco.clttx || []).forEach((r, i) => {
      const p = `$.supeco.clttx[${i}]`;
      if (!isGstin(r.etin)) err(`${p}.etin`, `not a valid GSTIN (${r.etin})`);
      for (const k of ['suppval', 'igst', 'cgst', 'sgst', 'cess']) money(`${p}.${k}`, r[k], { neg: true });
    });
  }
  return errs;
}

// E-invoice: the IRP schema, then the master codes and sums the IRP checks.
const ajv = new Ajv({ allErrors: true });
const einvCheck = ajv.compile(einvSchema);
export function validateEInvoice(doc) {
  const errs = [];
  if (!einvCheck(doc)) for (const e of einvCheck.errors) errs.push(`${e.dataPath || '$'}: ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues})` : ''}`);
  const st = (p, v) => { if (v !== undefined && !IRP_STATES.has(v)) errs.push(`${p}: ${v} is not an IRP state code`); };
  st('.SellerDtls.Stcd', doc.SellerDtls?.Stcd); st('.BuyerDtls.Stcd', doc.BuyerDtls?.Stcd); st('.BuyerDtls.Pos', doc.BuyerDtls?.Pos);
  (doc.ItemList || []).forEach((it, i) => {
    if (!RATES.includes(it.GstRt)) errs.push(`.ItemList[${i}].GstRt: ${it.GstRt} is not a GST rate`);
    if (!UQC.has(it.Unit) || it.Unit === 'NA') errs.push(`.ItemList[${i}].Unit: ${it.Unit} is not an IRP UQC`);
  });
  const t = doc.SupTyp || doc.TranDtls?.SupTyp;
  if (/WOP$/.test(t || '') && (doc.ItemList || []).some((it) => it.IgstAmt || it.CgstAmt || it.SgstAmt)) errs.push('.ItemList: without payment, but tax is charged');
  return errs;
}

// ------------------------------------------------------------ samples ------
const gstin = (first14) => first14 + '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => gstinChecksumOk(first14 + c));
const SELLER = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW', address: '12 MG Road', city: 'Bengaluru', pin: '560001', state: 'Karnataka', country: 'India' };
const KA = { name: 'Lotus Traders', gstin: gstin('29AAACL1234K1Z'), address: '4 Brigade Road', city: 'Bengaluru', pin: '560025', state: 'Karnataka', country: 'India' };
const MH = { name: 'Sahyadri Books', gstin: gstin('27AAFCS5678M1Z'), address: '9 FC Road', city: 'Pune', pin: '411004', state: 'Maharashtra', country: 'India' };
const SEZ = { name: 'Infra SEZ Unit', gstin: gstin('27AABCI4321Q1Z'), address: 'Plot 7, SEZ', city: 'Pune', pin: '411057', state: 'Maharashtra', country: 'India', isSEZ: true };
const DEEMED = { name: 'EOU Textiles', gstin: gstin('33AACCE7777R1Z'), address: '3 Mill Road', city: 'Tiruppur', pin: '641601', state: 'Tamil Nadu', country: 'India', isDeemedExport: true };
const WALKIN = { name: 'Walk-in', state: 'Karnataka', country: 'India' };
const MH_URP = { name: 'Asha Test', state: 'Maharashtra', country: 'India' };
const ABROAD = { name: 'Globex Inc', address: '1 Main St, Austin TX', city: 'Austin', country: 'United States' };
const ECO = gstin('29AABCF1234X1C');

let seq = 0;
const bill = ({ no, type = 'tax-invoice', client, items, opts = {}, taxInclusive = false, details = {}, status = 'unpaid', date = '2026-10-15' }) => {
  const showGST = type !== 'bill-of-supply' && type !== 'delivery-challan';
  // v1.10.88 - made as a new invoice is: CGST + SGST add up to the tax exactly.
  const invoiceOptions = { showGST, gstSplit: GST_SPLIT_EXACT, ...opts };
  const det = { placeOfSupply: client.state || '', ...details };
  const totals = computeInvoiceTotals({ items, profile: SELLER, client, details: det, showGST, taxInclusive, invoiceOptions });
  seq += 1;
  return { id: `s${seq}`, invoiceNumber: no, invoiceDate: date, invoiceType: type, status, currency: 'INR', totalAmount: totals.total,
    data: { profile: SELLER, client, details: { invoiceNumber: no, invoiceDate: date, ...det }, items, totals, invoiceType: type, invoiceOptions, taxInclusive } };
};
const L = (name, hsn, quantity, rate, taxPercent, extra = {}) => ({ name, hsn, quantity, rate, taxPercent, unit: 'Pcs', ...extra });

const sales = [
  bill({ no: 'INV/001', client: KA, items: [L('Steel tiffin', '7323', 1, 1000.3, 18), L('Notebook', '4820', 10, 40, 5)], opts: { showRoundOff: true } }),
  bill({ no: 'INV/002', client: MH, items: [L('Premium car', '87032391', 1, 500000, 40, { unit: 'Nos' })] }),
  bill({ no: 'INV/003', client: KA, items: [L('Goods transport', '996511', 1, 20000, 5, { unit: 'Nos' })], opts: { reverseCharge: true } }),
  bill({ no: 'INV/004', client: SEZ, items: [L('Server rack', '8471', 2, 25000, 18)] }),
  bill({ no: 'INV/005', client: SEZ, items: [L('Server rack', '8471', 1, 25000, 18)], opts: { isLUT: true } }),
  bill({ no: 'INV/006', client: DEEMED, items: [L('Yarn', '5205', 100, 300, 5, { unit: 'Kg' })] }),
  bill({ no: 'INV/007', client: MH_URP, items: [L('Laptop', '84713010', 2, 63559.62, 18)], opts: { showRoundOff: true } }),
  bill({ no: 'INV/008', client: WALKIN, items: [L('Biscuits', '1905', 10, 20, 5), L('Fresh milk', '0401', 5, 30, 0), L('Book', '4901', 1, 250, 0, { gstTreatment: 'exempt' })] }),
  bill({ no: 'INV/009', client: MH_URP, items: [L('Pen drive', '8523', 4, 450, 18)] }),
  // v1.10.90 (#321) - goods with their shipping bill (sbpcode / sbnum / sbdt in Table 6A).
  bill({ no: 'EXP/001', client: ABROAD, items: [L('Handicraft', '4602', 50, 800, 5)], details: { shippingBillNo: '1234567', shippingBillDate: '2026-10-16', portCode: 'innsa1' } }),
  bill({ no: 'EXP/002', client: ABROAD, items: [L('Software service', '998314', 1, 150000, 18, { unit: 'Hrs' })], opts: { isLUT: true } }),
  bill({ no: 'INV/010', client: WALKIN, items: [L('Steel tiffin', '7323', 3, 500, 18)], details: { ecoGstin: ECO } }),
  bill({ no: 'INV/011', client: KA, items: [L('Steel tiffin', '7323', 2, 500, 18)], details: { ecoGstin: ECO } }),
  bill({ no: 'INV/012', client: KA, items: [L('Office chair', '9401', 2, 5000, 18)], opts: { invoiceDiscountValue: 500 } }),
  bill({ no: 'INV/013', client: WALKIN, items: [L('School bag', '42029200', 3, 999, 18, { unit: 'Nos' })], taxInclusive: true, opts: { showRoundOff: true } }),
  bill({ no: 'INV/015', client: MH, items: [L('Website design', '998314', 1, 12000, 18, { unit: 'Hrs' }), L('Copier paper', '4802', 5, 300, 18, { unit: 'Ream' })] }),
  bill({ no: 'CN/001', type: 'credit-note', client: KA, items: [L('Steel tiffin', '7323', 1, 200, 18)], details: { originalInvoiceRef: 'INV/001' } }),
  bill({ no: 'CN/002', type: 'credit-note', client: WALKIN, items: [L('Biscuits', '1905', 2, 20, 5)] }),
  bill({ no: 'CN/003', type: 'credit-note', client: MH_URP, items: [L('Laptop', '84713010', 2, 63559.62, 18)], opts: { showRoundOff: true } }),
  bill({ no: 'CN/004', type: 'credit-note', client: ABROAD, items: [L('Handicraft', '4602', 5, 800, 5)] }),
  bill({ no: 'CN/005', type: 'credit-note', client: KA, items: [L('Goods transport', '996511', 1, 2000, 5, { unit: 'Nos' })], opts: { reverseCharge: true } }),
];
const supply = [bill({ no: 'BOS/001', type: 'bill-of-supply', client: WALKIN, items: [L('Rice (loose)', '1006', 10, 50, 0, { unit: 'Kg' })] })];
const cancelled = [bill({ no: 'INV/014', client: KA, items: [L('Steel tiffin', '7323', 1, 500, 18)], status: 'cancelled' })];
const challans = [bill({ no: 'DC/001', type: 'delivery-challan', client: KA, items: [L('Sample tiffin', '7323', 1, 0, 18)] })];

// ---------------------------------------------------------------- run ------
let failures = 0;
const report = (label, errs) => {
  console.log(`\n${label}: ${errs.length ? `${errs.length} error(s)` : 'no errors'}`);
  errs.forEach((e) => console.log(`  ✗ ${e}`));
  failures += errs.length;
};

const file = buildGstr1Json({ gstin: SELLER.gstin, fp: '102026', bills: sales, supplyBills: supply, docBills: [...sales, ...supply, ...cancelled, ...challans] });
const tables = Object.keys(file).filter((k) => !['gstin', 'fp', 'version', 'hash'].includes(k));
console.log(`GSTR-1 JSON (Oct 2026), tables written: ${tables.join(', ')}`);
const want = ['b2b', 'b2cs', 'b2cl', 'cdnr', 'cdnur', 'exp', 'nil', 'hsn', 'doc_issue', 'supeco'];
const missing = want.filter((k) => !tables.includes(k));
// INV/012 takes its whole-bill discount after GST: it really is worth less
// than its taxable value + GST, the portal refuses it, and the app says so
// when it writes the file (shortValueDocs). Anything else is an error.
const warned = shortValueDocs(file);
const all = validateGstr1(file);
const isWarned = (e) => warned.some((no) => e.endsWith(`[${no}]`));
report('GSTR-1 JSON against the portal format', [
  ...all.filter((e) => !isWarned(e)),
  ...missing.map((k) => `$.${k}: the samples should fill this table`),
  ...(JSON.stringify(warned) === JSON.stringify(['INV/012']) ? [] : [`shortValueDocs: expected [INV/012], got ${JSON.stringify(warned)}`]),
]);
all.filter(isWarned).forEach((e) => console.log(`  ! told to the user when the file is written: ${e}`));
if (process.argv.includes('--print')) console.log(JSON.stringify(file, null, 1));

// v1.10.88 - each B2B invoice's CGST, SGST and IGST in the file are the ones it
// prints, to the paisa (INV/001 has an odd-paisa tax).
{
  const printed = new Map(sales.map((b) => [b.invoiceNumber, b.data.totals]));
  const p = (n) => Math.round((Number(n) || 0) * 100);
  const errs = [];
  for (const r of file.b2b || []) for (const v of r.inv) {
    const t = printed.get(v.inum);
    if (!t) continue;
    const got = (k) => p(v.itms.reduce((s, i) => s + (i.itm_det[k] || 0), 0));
    const rc = v.rchrg === 'Y';
    const want = { camt: rc ? t.rcmTaxCgst : t.cgst, samt: (rc ? (t.rcmTaxSgst || 0) + (t.rcmTaxUtgst || 0) : (t.sgst || 0) + (t.utgst || 0)), iamt: rc ? t.rcmTaxIgst : t.igst };
    for (const k of ['camt', 'samt', 'iamt']) if (got(k) !== p(want[k])) errs.push(`${v.inum} ${k}: ${got(k) / 100} in the file, ${want[k]} printed`);
  }
  report('GSTR-1 B2B tax heads = the printed invoice', errs);
}

// The checker itself must catch a broken file: a wrong rate, a retired state
// code, a date in the wrong format, a 5-digit HSN, a blank value.
{
  const bad = JSON.parse(JSON.stringify(file));
  bad.b2b[0].inv[0].itms[0].itm_det.rt = 13;
  bad.b2b[0].inv[0].pos = '28';
  bad.b2b[0].inv[0].idt = '2026-10-15';
  bad.hsn.hsn_b2b[0].hsn_sc = '48029';
  bad.b2cs[0].etin = '';
  const caught = validateGstr1(bad);
  const want = ['rate 13', 'place of supply "28"', 'dd-mm-yyyy', '4, 6 or 8 digits', 'blank value'];
  report('Checker self-test (a broken copy must fail)', want.filter((w) => !caught.some((e) => e.includes(w))).map((w) => `not caught: ${w}`));
}

const einv = sales.filter((b) => b.data.client.gstin || b.data.client.country !== 'India');
const errs = [];
for (const b of einv) {
  const { doc, errors } = buildEInvoice(b, { bills: sales });
  if (!doc) { errs.push(`${b.invoiceNumber}: not built - ${errors.join(' ')}`); continue; }
  validateEInvoice(doc).forEach((e) => errs.push(`${b.invoiceNumber} ${e}`));
  if (b.data.client.isDeemedExport && doc.TranDtls.SupTyp !== 'DEXP') errs.push(`${b.invoiceNumber} .TranDtls.SupTyp: a deemed export is DEXP (${doc.TranDtls.SupTyp})`);
}
console.log(`\nE-invoice JSON: ${einv.length} documents (B2B, reverse charge, SEZ with / without payment, deemed export, exports, credit notes)`);
report('E-invoice JSON against IRP schema v1.1', errs);

console.log(`\n${failures ? `FAILED: ${failures} error(s)` : 'All JSON files match the official formats.'}`);
if (failures) process.exit(1);
