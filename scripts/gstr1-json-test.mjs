// v1.10.83 (#133) - GSTR-1 JSON parts the GST portal is strict about.
// Run: `node scripts/gstr1-json-test.mjs`
import { hsnSplitFrom, hsnTable, stripEmpty, lineTreatment, nilTable, expTable, exportNote, b2bInvType, docIssueSummary, docIssueDetails, cleanGstin, gstinFormatOk, hsnSummary, hsnIsB2B, isExportBill, hsnCsvRow, HSN_CSV_HEADERS, mergeHsnRows, ecoSummary, cleanHsn, hsnFormatOk, shippingBillFields, gstr1Workbook } from '../src/utils/gstr1Json.js';
import { buildGstr1Json, docValue, shortValueDocs, gstr1Groups, b2bCsvTable, cdnrCsvTable } from '../src/utils/gstr1Build.js';
import { computeInvoiceTotals, toCsvLine } from '../src/utils.js';
import { buildXlsxMulti } from '../src/utils/xlsx.js';
import { readXlsx } from '../src/utils/xlsxRead.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label}\n     expected: ${e}\n     actual:   ${a}`); }
}

console.log('\n[#133] HSN summary split into B2B and B2C from May 2025');
eq(hsnSplitFrom('082026'), true, 'August 2026 is split');
eq(hsnSplitFrom('052025'), true, 'May 2025 is the first split month');
eq(hsnSplitFrom('042025'), false, 'April 2025 still uses one list');
const rows = [
  { b2b: true, hsn_sc: '4802', desc: 'A4 Copier Paper (500 sheets) premium bright white', uqc: 'PAC', qty: 20, rt: 12, txval: 5600, iamt: 0, camt: 336, samt: 336, csamt: 0 },
  { b2b: false, hsn_sc: '998314', desc: 'Website design', uqc: 'NA', qty: 0, rt: 18, txval: 1000, iamt: 180, camt: 0, samt: 0, csamt: 0 },
  { b2b: true, hsn_sc: '4820', desc: 'Notebook', uqc: 'NOS', qty: 40, rt: 12, txval: 2200, iamt: 0, camt: 132, samt: 132, csamt: 0 },
];
const split = hsnTable(rows, '082026');
eq(Object.keys(split), ['hsn_b2b', 'hsn_b2c'], 'the file has hsn_b2b and hsn_b2c, not data');
eq(split.hsn_b2b.map((r) => `${r.num}:${r.hsn_sc}`), ['1:4802', '2:4820'], 'B2B rows only, numbered from 1');
eq(split.hsn_b2c.map((r) => `${r.num}:${r.hsn_sc}`), ['1:998314'], 'B2C rows numbered from 1 on their own');
eq(split.hsn_b2b[0].desc.length <= 30, true, 'a description is cut to 30 characters');
eq('b2b' in split.hsn_b2b[0], false, 'the sorting flag is not written to the file');
eq(Object.keys(hsnTable(rows, '032025')), ['data'], 'a return before May 2025 keeps one list');

console.log('\n[#133] Blank values are not written');
eq(stripEmpty({ gstin: '03AAA', b2b: [], b2cs: [{ pos: '03', rt: 0, txval: 0, etin: '' }], cdnr: [], hsn: { hsn_b2b: [], hsn_b2c: [{ num: 1 }] }, doc_issue: { doc_det: [] } }),
  { gstin: '03AAA', b2cs: [{ pos: '03', rt: 0, txval: 0 }], hsn: { hsn_b2c: [{ num: 1 }] } },
  'empty lists, empty objects and "" go; 0 stays');

console.log('\n[v1.10.84] Which table a line belongs in');
const lt = (o) => lineTreatment({ invoiceType: 'tax-invoice', isExport: false, taxPercent: 18, gstTreatment: '', ...o });
eq(lt({}), 'taxable', 'a line that charges GST is taxable');
eq(lt({ taxPercent: 0 }), 'nil', 'a 0% line on a tax invoice is nil-rated');
eq(lt({ taxPercent: 0, gstTreatment: 'exempt' }), 'exempt', '...or exempt when its product says so');
eq(lt({ taxPercent: 0, gstTreatment: 'nongst' }), 'nongst', '...or non-GST');
eq(lt({ taxPercent: 18, gstTreatment: 'exempt' }), 'taxable', 'a line that charged tax stays taxable whatever the product says');
eq(lt({ invoiceType: 'bill-of-supply', taxPercent: 0 }), 'exempt', 'a bill of supply is exempt by default');
eq(lt({ invoiceType: 'bill-of-supply', taxPercent: 0, gstTreatment: 'nil' }), 'nil', '...nil-rated when its product says so');
eq(lt({ isExport: true, taxPercent: 0 }), 'taxable', 'an export line is zero-rated (Table 6A), never nil');

console.log('\n[v1.10.84] Table 8 (nil)');
eq(nilTable([
  { interstate: false, b2b: false, treatment: 'exempt', txval: 1000 },
  { interstate: false, b2b: false, treatment: 'nil', txval: 250.005 },
  { interstate: true, b2b: true, treatment: 'nongst', txval: 500 },
  { interstate: false, b2b: false, treatment: 'exempt', txval: -200 },
  { interstate: true, b2b: false, treatment: 'taxable', txval: 9999 },
  { interstate: false, b2b: true, treatment: 'nil', txval: 100 },
  { interstate: false, b2b: true, treatment: 'nil', txval: -100 },
]), { inv: [
  { sply_ty: 'INTRB2B', nil_amt: 0, expt_amt: 0, ngsup_amt: 500 },
  { sply_ty: 'INTRAB2C', nil_amt: 250.01, expt_amt: 800, ngsup_amt: 0 },
] }, 'summed per supply type in portal order; a credit note reduces its row; a row that nets to 0 and taxable lines are left out');
eq(nilTable([]), undefined, 'no nil supplies: no table');

console.log('\n[v1.10.84] Table 6A (exp) and export credit notes');
const exp = expTable([
  { inum: 'EX/1', idt: '05-10-2026', val: 118000, wopay: false, lines: [{ rt: 18, txval: 100000, iamt: 18000, csamt: 0 }] },
  { inum: 'EX/2', idt: '06-10-2026', val: 50000, wopay: true, lines: [{ rt: 18, txval: 30000, iamt: 0, csamt: 0 }, { rt: 12, txval: 20000, iamt: 0, csamt: 0 }] },
  { inum: 'EX/3', idt: '07-10-2026', val: 1120, wopay: false, lines: [{ rt: 12, txval: 500, iamt: 60 }, { rt: 12, txval: 500, iamt: 60 }] },
]);
eq(exp.map((g) => `${g.exp_typ}:${g.inv.map((i) => i.inum).join('+')}`), ['WPAY:EX/1+EX/3', 'WOPAY:EX/2'], 'grouped as WPAY then WOPAY');
eq(exp[0].inv[0], { inum: 'EX/1', idt: '05-10-2026', val: 118000, itms: [{ txval: 100000, rt: 18, iamt: 18000, csamt: 0 }] }, 'flat items with rate and IGST, no place of supply');
eq(exp[0].inv[1].itms, [{ txval: 1000, rt: 12, iamt: 120, csamt: 0 }], 'lines at one rate add up into one item');
eq(exp[1].inv[0].itms, [{ txval: 50000, rt: 0, iamt: 0, csamt: 0 }], 'without payment: one item at rate 0 and no tax');
eq(exportNote({ nt_num: 'CN/1', nt_dt: '09-10-2026', val: 11800, wopay: false, lines: [{ rt: 18, txval: 10000, iamt: 1800 }] }),
  { typ: 'EXPWP', ntty: 'C', nt_num: 'CN/1', nt_dt: '09-10-2026', val: 11800, itms: [{ num: 1, itm_det: { rt: 18, txval: 10000, iamt: 1800, csamt: 0 } }] },
  'an export credit note: cdnur typ EXPWP, no place of supply');
eq(exportNote({ nt_num: 'CN/2', nt_dt: '09-10-2026', val: 100, wopay: true, lines: [{ rt: 18, txval: 100 }] }).typ, 'EXPWOP', '...EXPWOP under a LUT');

console.log('\n[v1.10.90 #321] Shipping bill in Table 6A');
eq(shippingBillFields({ shippingBillNo: ' 1234567 ', shippingBillDate: '2026-10-16', portCode: 'innsa 1' }),
  { sbpcode: 'INNSA1', sbnum: '1234567', sbdt: '16-10-2026' }, 'port code in capitals, number trimmed, date as dd-mm-yyyy');
eq(shippingBillFields({ shippingBillNo: '1234567', portCode: 'INNSA1' }), {}, 'no date: none of the three (never a half-filled row)');
eq(shippingBillFields({ shippingBillNo: '12345678', shippingBillDate: '2026-10-16', portCode: 'INNSA1' }), {}, 'more than 7 digits: left for the portal');
eq(shippingBillFields({ shippingBillNo: 'SB-12', shippingBillDate: '2026-10-16', portCode: 'INNSA1' }), {}, 'letters in the number: left for the portal');
eq(shippingBillFields({ shippingBillNo: '1234567', shippingBillDate: '2026-10-16', portCode: 'NSA1' }), {}, 'a port code that is not 6 characters: left out');
eq(shippingBillFields(undefined), {}, 'a service export without details: nothing');
const expSb = expTable([
  { inum: 'EX/9', idt: '15-10-2026', val: 100, wopay: true, sbpcode: 'INNSA1', sbnum: '1234567', sbdt: '16-10-2026', lines: [{ rt: 0, txval: 100 }] },
  { inum: 'EX/10', idt: '15-10-2026', val: 100, wopay: true, lines: [{ rt: 0, txval: 100 }] },
]);
eq(Object.keys(expSb[0].inv[0]), ['inum', 'idt', 'val', 'sbpcode', 'sbnum', 'sbdt', 'itms'], 'written in the portal order, before the items');
eq(Object.keys(expSb[0].inv[1]), ['inum', 'idt', 'val', 'itms'], 'an invoice without a shipping bill has no shipping bill keys');

console.log('\n[v1.10.84] b2b invoice type');
eq(b2bInvType({}), 'R', 'a regular sale');
eq(b2bInvType({ rcm: true, sez: true }), 'R', 'reverse charge to an SEZ is R');
eq(b2bInvType({ sez: true, lut: true }), 'SEWOP', 'SEZ under a LUT');
eq(b2bInvType({ sez: true }), 'SEWP', 'SEZ with IGST');
eq(b2bInvType({ deemedExport: true, rcm: true }), 'DE', 'a deemed export is DE, before anything else');

console.log('\n[ERR-056] Table 13: one row per number series, by the number\'s value');
{
  const b = (invoiceNumber, invoiceType = 'tax-invoice', status = 'unpaid') => ({ invoiceNumber, invoiceType, status });
  const sum = docIssueSummary([
    b('INV/9'), b('INV/10'), b('INV/11', 'tax-invoice', 'cancelled'),
    b('ACME/1'), b('ACME/2'),
    b('QUO/1', 'quotation'), b('PRO/1', 'proforma'),
    b('CN/1', 'credit-note'), b('DC/7', 'delivery-challan'), b('BOS/3', 'bill-of-supply'),
  ]);
  const rows = Object.values(sum).map((d) => `${d.nature}:${d.series}${d.from}..${d.to}:${d.total}/${d.cancelled}`);
  eq(rows, ['1:INV/INV/9..INV/11:3/1', '1:ACME/ACME/1..ACME/2:2/0', '5:CN/CN/1..CN/1:1/0', '12:DC/DC/7..DC/7:1/0', '1:BOS/BOS/3..BOS/3:1/0'],
    'two prefixes are two rows; INV/9 comes before INV/10; cancelled counted; quotations and proformas left out');
  const det = docIssueDetails(sum);
  eq(det.map((d) => `${d.doc_num}:${d.docs.length}`), ['1:3', '5:1', '12:1'], 'doc_num is the portal\'s nature code (1, 5, 12), not a position');
  eq(det[0].docs[0], { num: 1, from: 'INV/9', to: 'INV/11', totnum: 3, cancel: 1, net_issue: 2 }, 'net issued = total - cancelled');
}

console.log('\n[#141] A GSTIN saved with a space or a hidden character');
eq(cleanGstin('21GLZPP9877E1Z3 '), '21GLZPP9877E1Z3', 'a space after it is dropped');
eq(cleanGstin(' 21glzpp9877e1z3'), '21GLZPP9877E1Z3', 'small letters and a space before it');
eq(cleanGstin('21GLZPP9877E1Z3​'), '21GLZPP9877E1Z3', 'an invisible character (pasted from a web page)');
eq(cleanGstin('21 GLZPP 9877 E1Z3'), '21GLZPP9877E1Z3', 'spaces inside');
eq(cleanGstin('21GLZPP9877E1Z'), '21GLZPP9877E1Z', 'too short: left as typed, so the check still shows it');
eq(gstinFormatOk('21GLZPP9877E1Z3'), true, 'a real GSTIN passes');
eq(gstinFormatOk('27AAACR5055KAZ1'), true, 'the 13th character can be a letter (10th+ registration in a state)');
eq(gstinFormatOk('21GLZPP9877E1Z3 '), false, 'the check itself still wants the clean value');

console.log('\n[#166] One Table 12 builder for the screen, the CSV and the JSON');
{
  const profile = { state: 'Karnataka', country: 'India' };
  const bill = (invoiceNumber, client, items, extra = {}) => ({
    invoiceNumber, invoiceType: 'tax-invoice', ...extra,
    data: { profile, client, details: { placeOfSupply: client.state || '' }, items, totals: { isInterstate: client.state !== 'Karnataka' }, ...extra.data },
  });
  const reg = { name: 'Acme Traders', gstin: '29AAACA1234A1Z5', state: 'Karnataka', country: 'India' };
  const walkIn = { name: 'Walk-in', state: 'Karnataka', country: 'India' };
  // A buyer abroad who gave a tax number: still an export, so B2C.
  const abroad = { name: 'Globex Inc', gstin: 'US123456789', country: 'United States' };
  const paper = { name: 'A4 Paper', hsn: '4802', unit: 'Pcs', quantity: 10, rate: 100, taxPercent: 12 };
  const bills = [
    bill('DC/001', reg, [paper, { name: 'Unlabelled item', hsn: '', unit: 'Pcs', quantity: 1, rate: 50, taxPercent: 18 }]),
    bill('DC/002', walkIn, [{ ...paper, quantity: 5 }, { name: 'Website design', hsn: '998314', unit: 'Nos', quantity: 1, rate: 1000, taxPercent: 18 }]),
    bill('DC/003', abroad, [{ ...paper, quantity: 3 }]),
    bill('CN/001', reg, [{ ...paper, quantity: 2 }], { invoiceType: 'credit-note' }),
  ];
  const { rows, missingHsn } = hsnSummary(bills);
  const b2b = rows.filter((r) => r.b2b), b2c = rows.filter((r) => !r.b2b);
  eq(b2b.map((r) => `${r.hsn_sc}:${r.qty}:${r.txval}`), ['4802:8:800'], 'B2B: 10 sold less 2 credited = 8, value 800 (a credit note reduces the row)');
  eq(b2b[0].camt + b2b[0].samt, 96, 'B2B tax is net of the credit note too (12% of 800)');
  eq(b2c.map((r) => `${r.hsn_sc}:${r.uqc}:${r.qty}:${r.txval}`), ['4802:PCS:8:800', '998314:NA:0:1000'], 'B2C: walk-in and export together (5 + 3), the service as NA with quantity 0');
  eq(b2c.find((r) => r.hsn_sc === '4802').iamt, 36, 'the export line keeps its IGST in B2C');
  eq(missingHsn, 1, 'a line with no HSN is left out and counted');
  eq(hsnIsB2B(bills[2]), false, 'an export bill is never B2B, even with a tax number');
  eq(isExportBill(bills[2]), true, 'a client abroad with no Indian place of supply is an export');

  const json = hsnTable(rows, '082026');
  const sum = (list, k) => Math.round(list.reduce((s, r) => s + r[k], 0) * 100) / 100;
  for (const [label, screen, file] of [['B2B', b2b, json.hsn_b2b], ['B2C', b2c, json.hsn_b2c]]) {
    eq(['txval', 'iamt', 'camt', 'samt', 'qty'].map((k) => sum(file, k)), ['txval', 'iamt', 'camt', 'samt', 'qty'].map((k) => sum(screen, k)), `${label}: the JSON list adds up to the screen table`);
    eq(screen.map((r) => hsnCsvRow(r)[6]), file.map((r) => r.txval.toFixed(2)), `${label}: the CSV taxable values are the JSON ones`);
  }
  eq(HSN_CSV_HEADERS.slice(0, 5), ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value'], 'the CSV keeps the portal column order');
  eq(hsnCsvRow(b2b[0]).slice(0, 5), ['4802', 'A4 Paper', 'PCS', 8, '896.00'], 'a CSV row: HSN, description, UQC, quantity, total value');
}

console.log('\n[#166 review] Before May 2025 Table 12 is one list: B2B and B2C rows of one HSN add up');
{
  const rows = [
    { b2b: true, hsn_sc: '7009', desc: 'Mirror', uqc: 'SQF', qty: 10, rt: 18, txval: 1000, iamt: 0, camt: 90, samt: 90, csamt: 0 },
    { b2b: false, hsn_sc: '7009', desc: 'Mirror', uqc: 'SQF', qty: 2.5, rt: 18, txval: 250, iamt: 0, camt: 22.5, samt: 22.5, csamt: 0 },
    { b2b: false, hsn_sc: '7005', desc: 'Glass', uqc: 'SQF', qty: 4, rt: 18, txval: 400, iamt: 72, camt: 0, samt: 0, csamt: 0 },
  ];
  eq(mergeHsnRows(rows).map((r) => [r.hsn_sc, r.qty, r.txval, r.camt]), [['7009', 12.5, 1250, 112.5], ['7005', 4, 400, 0]], 'one row per HSN, rate and unit');
  const old = hsnTable(rows, '042025');
  eq([old.data.length, old.data[0].txval, old.data.map((r) => r.num)], [2, 1250, [1, 2]], 'the JSON of an April 2025 return has the merged rows, numbered');
  const split = hsnTable(rows, '052025');
  eq(split.hsn_b2b.length + split.hsn_b2c.length, 3, 'from May 2025 the two lists stay apart');
}

console.log('\n[#209] Table 14: supplies through e-commerce operators (supeco.clttx)');
{
  const profile = { state: 'Karnataka', country: 'India' };
  const FK = '29ABCDE1234F1C7', AMZ = '07ABCDE1234F1CD';
  const bill = (invoiceNumber, client, items, extra = {}) => ({
    invoiceNumber, invoiceType: 'tax-invoice', ...extra,
    data: { profile, client, details: { placeOfSupply: client.state, ...(extra.ecoGstin ? { ecoGstin: extra.ecoGstin } : {}) }, items,
      totals: { isInterstate: client.state !== 'Karnataka' } },
  });
  const walkIn = { name: 'Walk-in', state: 'Karnataka', country: 'India' };
  const away = { name: 'Asha Test', state: 'Maharashtra', country: 'India' };
  const reg = { name: 'DiceCodes Traders', gstin: '29ABCDE1234F1ZW', state: 'Karnataka', country: 'India' };
  const tiffin = (quantity) => ({ name: 'Steel Tiffin', hsn: '7323', unit: 'Pcs', quantity, rate: 100, taxPercent: 18 });
  const bills = [
    bill('FK/1', walkIn, [tiffin(10)], { ecoGstin: FK }),
    bill('FK/2', away, [tiffin(5), { name: 'Rice', hsn: '1006', unit: 'Kg', quantity: 4, rate: 50, taxPercent: 0 }], { ecoGstin: FK }),
    bill('FK/3', reg, [tiffin(2)], { ecoGstin: FK }),
    bill('CN/1', walkIn, [tiffin(1)], { ecoGstin: FK, invoiceType: 'credit-note' }),
    bill('AM/1', away, [tiffin(3)], { ecoGstin: AMZ.toLowerCase() }),
    bill('OWN/1', walkIn, [tiffin(7)]),
  ];
  const rows = ecoSummary(bills);
  eq(rows.map((r) => r.etin), [AMZ, FK], 'one row per operator GSTIN, upper-case, sorted; own sales left out');
  eq(rows[1], { etin: FK, suppval: 1600, igst: 90, cgst: 99, sgst: 99, cess: 0 },
    'Flipkart: 1000 + 500 + 200 (B2B too) less the 100 credit note; the 0% rice line left out; IGST for the inter-state sale');
  eq(rows[0], { etin: AMZ, suppval: 300, igst: 54, cgst: 0, sgst: 0, cess: 0 }, 'Amazon on its own row');
  eq(ecoSummary([bills[0], { ...bills[3], data: { ...bills[3].data, items: [tiffin(10)] } }]), [], 'an operator whose sales are all returned: no row');
  eq(ecoSummary([bills[5]]), [], 'no invoice names an operator: no rows');
  const file = (eco) => stripEmpty({ gstin: '29ABCDE1234F1ZW', fp: '102026', b2b: [{ ctin: reg.gstin, inv: [{ inum: 'FK/3' }] }], supeco: { clttx: eco } });
  eq(Object.keys(file(ecoSummary([bills[5]]))), ['gstin', 'fp', 'b2b'], 'no e-commerce sales: no supeco key at all (file unchanged)');
  eq(file(rows).supeco, { clttx: rows }, 'with e-commerce sales: supeco.clttx holds the rows');
  eq(file(rows).b2b[0].inv[0].inum, 'FK/3', 'the B2B e-commerce invoice is still in b2b');
}

console.log('\n[v1.10.88] Document value is never less than taxable value + tax (GSTN advisory, Jan 2026)');
{
  const b = (totals, opts = {}) => ({ data: { totals, invoiceOptions: opts } });
  const rows = [{ txval: 1000.3, camt: 90.03, samt: 90.03 }, { txval: 400, camt: 10, samt: 10 }];
  eq(docValue(b({ total: 1600, roundOff: -0.35 }), rows), 1600.36, 'rounded down to 1600 and an odd paisa split in two halves: the value covers the rows');
  eq(docValue(b({ total: 1181, roundOff: 0.4 }), [{ txval: 1000, iamt: 180.6 }]), 1180.6, 'rounded up: the value before round-off');
  eq(docValue(b({ total: 2000, roundOff: 0 }, { reverseCharge: true }), [{ txval: 2000, camt: 50, samt: 50 }]), 2100, 'reverse charge: taxable value + the tax the buyer pays');
  eq(docValue(b({ total: 11300, roundOff: 0 }), [{ txval: 10000, camt: 900, samt: 900 }]), 11300, 'a discount after GST keeps the real value...');
  const file = { b2b: [{ ctin: 'X', inv: [{ inum: 'INV/12', val: 11300, itms: [{ num: 1, itm_det: { rt: 18, txval: 10000, camt: 900, samt: 900 } }] }, { inum: 'INV/13', val: 1180, itms: [{ num: 1, itm_det: { rt: 18, txval: 1000, camt: 90, samt: 90 } }] }] }],
    exp: [{ exp_typ: 'WPAY', inv: [{ inum: 'EX/1', val: 99, itms: [{ txval: 100, rt: 0, iamt: 0 }] }] }] };
  eq(shortValueDocs(file), ['INV/12', 'EX/1'], '...and is listed, so the user is told before uploading');
}

console.log('\n[v1.10.88] HSN codes: digits only, 4 / 6 / 8 of them; empty Table 12 rows left out');
eq([cleanHsn(' 4802 90 '), cleanHsn('4802.90.10'), cleanHsn('N/A'), cleanHsn('')], ['480290', '48029010', 'N/A', ''], 'spaces and dots go; anything else stays as typed');
eq(['4802', '480290', '48029010', '48', '48029', 'ABCD', '4802 90'].map(hsnFormatOk), [true, true, true, false, false, false, true], '4, 6 or 8 digits only');
{
  const rows = [
    { b2b: false, hsn_sc: '8471', desc: 'Laptop', uqc: 'PCS', qty: 0, rt: 18, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 },
    { b2b: false, hsn_sc: '1905', desc: 'Biscuits', uqc: 'PCS', qty: 8, rt: 5, txval: 160, iamt: 0, camt: 4, samt: 4, csamt: 0 },
  ];
  eq(hsnTable(rows, '102026').hsn_b2c.map((r) => `${r.num}:${r.hsn_sc}`), ['1:1905'], 'a row sold and fully returned in the month (all zeros) is not written');
}

console.log('\nCredit notes to buyers without a GSTIN: the original invoice decides between Table 9B and B2CS');
{
  const SELLER = { country: 'India', state: 'Karnataka', gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes' };
  const AWAY = { name: 'Asha Test', state: 'Maharashtra', country: 'India' };
  const LOCAL = { ...AWAY, state: 'Karnataka' };
  const REG = { ...AWAY, gstin: '27AAAAA0000A1Z5' };
  const ABROAD = { name: 'Asha Test', country: 'United States' };
  // One line at 18%, saved as the invoice screen saves it.
  const doc = (invoiceNumber, invoiceDate, rate, { type = 'tax-invoice', client = AWAY, ref = '' } = {}) => {
    const details = { invoiceNumber, invoiceDate, placeOfSupply: client.state || '', originalInvoiceRef: ref };
    const items = [{ name: 'Laptop', hsn: '84713010', unit: 'Nos', quantity: 1, rate, taxPercent: 18 }];
    const invoiceOptions = { showGST: true };
    const totals = computeInvoiceTotals({ items, profile: SELLER, client, details, showGST: true, taxInclusive: false, invoiceOptions });
    return { id: invoiceNumber, invoiceNumber, invoiceDate, invoiceType: type, clientName: client.name, status: 'unpaid', totalAmount: totals.total,
      data: { profile: SELLER, client, details, items, totals, invoiceType: type, invoiceOptions, taxInclusive: false } };
  };
  const note = (no, date, rate, ref, client = AWAY) => doc(no, date, rate, { type: 'credit-note', client, ref });
  // The file of one month, given every bill in the books (as the screen does).
  const fileOf = (month, all) => {
    const bills = all.filter((b) => b.invoiceDate.startsWith(month) && ['tax-invoice', 'credit-note'].includes(b.invoiceType));
    return buildGstr1Json({ gstin: SELLER.gstin, fp: month.slice(5) + month.slice(0, 4), bills, docBills: bills, allBills: all });
  };
  const b2cs = (f) => (f.b2cs || []).map((r) => [r.sply_ty, r.pos, r.txval, r.iamt, r.camt]);
  const cdnur = (f) => (f.cdnur || []).map((n) => [n.typ, n.nt_num, n.val, n.itms[0].itm_det?.txval, n.itms[0].itm_det?.iamt]);
  const tables = (f) => ({ b2cs: b2cs(f), cdnur: cdnur(f) });

  const large = doc('INV/1', '2026-11-20', 150000); // 1,77,000 with IGST: Table 5 in November
  const small = doc('INV/2', '2026-12-04', 30000); // 35,400: B2CS in December
  const IN_9B = [['B2CL', 'CN/1', 23600, 20000, 3600]];
  const cn = note('CN/1', '2026-12-05', 20000, 'INV/1');
  const dec = fileOf('2026-12', [large, small, cn]);
  eq(tables(dec), { b2cs: [['INTER', '27', 30000, 5400, 0]], cdnur: IN_9B }, 'a 23,600 note on a 1,77,000 invoice of an earlier month: 9B, and B2CS keeps its 30,000');
  eq(dec.b2cl, undefined, 'the earlier invoice itself is not reported again: no Table 5');
  eq([dec.hsn.hsn_b2c[0].txval, dec.doc_issue.doc_det.map((d) => d.docs[0].totnum)], [10000, [1, 1]], '...nor in the HSN summary (30,000 less 20,000) or the document counts');
  const nov = fileOf('2026-11', [large, note('CN/1', '2026-11-28', 20000, ' inv/1 ')]);
  eq([tables(nov), nov.b2cl[0].inv[0].val], [{ b2cs: [], cdnur: IN_9B }, 177000], 'in the same month, the reference typed in small letters: 9B beside its Table 5 invoice');

  eq(tables(fileOf('2026-12', [large, small, note('CN/1', '2026-12-05', 20000, 'INV/2')])), { b2cs: [['INTER', '27', 10000, 1800, 0]], cdnur: [] }, 'a note on a small invoice still reduces B2CS');
  const LESS = { b2cs: [['INTER', '27', 10000, 1800, 0]], cdnur: [] };
  eq(tables(fileOf('2026-12', [large, small, note('CN/1', '2026-12-05', 20000, '')])), LESS, 'no reference: the note\'s own value decides, as before');
  eq(tables(fileOf('2026-12', [large, small, note('CN/1', '2026-12-05', 20000, 'INV/9')])), LESS, 'a reference that is not in the books: the same');
  eq(tables(fileOf('2026-12', [{ ...large, clientName: 'Ravi Test' }, small, cn])), LESS, 'another client\'s invoice of that number: the same');
  for (const [other, label] of [[doc('INV/1', '2026-11-20', 150000, { client: REG }), 'a B2B invoice'], [doc('INV/1', '2026-11-20', 150000, { client: ABROAD }), 'an export'],
    [doc('INV/1', '2026-11-20', 150000, { client: LOCAL }), 'an intra-state invoice'], [doc('INV/1', '2026-11-20', 150000, { type: 'bill-of-supply' }), 'a bill of supply'], [doc('INV/1', '2026-11-20', 150000, { type: 'proforma' }), 'a proforma']]) {
    eq(tables(fileOf('2026-12', [other, small, cn])), LESS, `a reference to ${label}: the same`);
  }
  const BIG = [['B2CL', 'CN/1', 141600, 120000, 21600]];
  eq(cdnur(fileOf('2026-12', [small, note('CN/1', '2026-12-05', 120000, '')])), BIG, 'a note above the limit with no reference: 9B, as before');
  eq(cdnur(fileOf('2026-12', [small, note('CN/1', '2026-12-05', 120000, 'INV/2')])), BIG, 'a note worth more than the invoice it names (a wrong reference): its own value decides');

  eq(cdnur(fileOf('2026-12', [doc('INV/1', '2026-11-20', 150000, { client: LOCAL }), note('CN/1', '2026-12-05', 120000, 'INV/1')])), BIG, 'a large inter-state note naming an intra-state invoice: its own value decides');
  eq(tables(fileOf('2026-12', [large, note('CN/1', '2026-12-05', 20000, 'INV/1', LOCAL)])), { b2cs: [['INTRA', '29', -20000, 0, -1800]], cdnur: [] }, 'an intra-state note naming a large inter-state invoice stays in B2CS: 9B takes inter-state notes only');

  // The limit is the one on the invoice's date: above 2,50,000 before 1 Aug 2024, above 1,00,000 from then.
  const aug = (invoiceDate, rate, noteRate) => tables(fileOf('2024-09', [doc('INV/1', invoiceDate, rate), note('CN/1', '2024-09-05', noteRate, 'INV/1')]));
  const NET = (taxable, igst) => ({ b2cs: [['INTER', '27', -taxable, -igst, 0]], cdnur: [] });
  eq(aug('2024-07-31', 150000, 20000), NET(20000, 3600), '1,77,000 of 31 July 2024 was in B2CS, so its note reduces B2CS');
  eq(aug('2024-07-31', 150000, 120000), NET(120000, 21600), '...also a note of 1,41,600, above the new limit');
  eq(aug('2024-08-01', 150000, 20000), { b2cs: [], cdnur: IN_9B }, 'the same invoice of 1 August 2024 was in Table 5, so its note is in 9B');
  eq(aug('2024-07-31', 250000, 20000), { b2cs: [], cdnur: IN_9B }, '2,95,000 of July 2024 was above the old limit: 9B');
  // 1,00,000 exactly is not above the limit.
  eq([doc('INV/1', '2024-08-02', 84745.76).totalAmount, aug('2024-08-02', 84745.76, 1000).cdnur], [100000, []], 'an invoice of 1,00,000 exactly is small: its note is not in 9B');

  // Every other note is where it was, with or without the reference.
  const same = (client, label) => {
    const inv = doc('INV/1', '2026-12-02', 150000, { client });
    const f = (ref) => fileOf('2026-12', [inv, note('CN/1', '2026-12-05', 20000, ref, client)]);
    eq(f('INV/1'), f(''), `${label}: the reference changes nothing`);
    return f('INV/1');
  };
  eq(tables(same(LOCAL, 'an intra-state note')), { b2cs: [['INTRA', '29', 130000, 0, 11700]], cdnur: [] }, '...it reduces its B2CS row, whatever the invoice was worth');
  eq(same(REG, 'a note to a registered buyer').cdnr[0].nt[0].val, 23600, '...it is in CDNR');
  eq(same(ABROAD, 'a note on an export').cdnur.map((n) => [n.typ, n.val]), [['EXPWP', 23600]], '...it is in 9B as EXPWP');

  // Moving the note between the tables moves no money: B2C less 9B is the same.
  const net = (f) => [3, 4].map((i) => cdnur(f).reduce((s, n) => s - n[i], b2cs(f).reduce((s, r) => s + r[i - 1], 0)));
  const without = fileOf('2026-12', [large, small, note('CN/1', '2026-12-05', 20000, '')]);
  eq([net(dec), net(without)], [[10000, 1800], [10000, 1800]], 'B2CS less 9B: 10,000 and 1,800 either way');
  eq([dec.hsn, dec.doc_issue], [without.hsn, without.doc_issue], 'the HSN summary and the document summary are the same');
}

console.log('\nB2B and CDNR in the CSV and the Excel: reverse charge and invoice type as in the JSON');
{
  const SELLER = { country: 'India', state: 'Karnataka', gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes' };
  const GSTIN = '27AAAAA0000A1Z5';
  // One line of 1,00,000 at 18%, saved as the invoice screen saves it.
  const doc = (invoiceNumber, invoiceType, flags = {}, options = {}, customTerms = '') => {
    const client = { name: 'Asha Traders', state: 'Maharashtra', country: 'India', gstin: GSTIN, ...flags };
    const details = { invoiceNumber, invoiceDate: '2026-12-02', placeOfSupply: client.state };
    const items = [{ name: 'Laptop', hsn: '84713010', unit: 'Nos', quantity: 1, rate: 100000, taxPercent: 18 }];
    const invoiceOptions = { showGST: true, ...options };
    const totals = computeInvoiceTotals({ items, profile: SELLER, client, details, showGST: true, taxInclusive: false, invoiceOptions });
    return { id: invoiceNumber, invoiceNumber, invoiceDate: details.invoiceDate, invoiceType, clientName: client.name, totalAmount: totals.total,
      data: { profile: SELLER, client, details, items, totals, invoiceType, invoiceOptions, customTerms, taxInclusive: false } };
  };
  const SEZ = { isSEZ: true }, DEEMED = { isDeemedExport: true }, RCM = { reverseCharge: true }, LUT = { isLUT: true };
  const kinds = (p, type) => [
    doc(`${p}/1`, type), doc(`${p}/2`, type, {}, RCM), doc(`${p}/3`, type, SEZ), doc(`${p}/4`, type, SEZ, LUT), doc(`${p}/5`, type, DEEMED),
    doc(`${p}/6`, type, SEZ, RCM), doc(`${p}/7`, type, SEZ, {}, 'Supply under LUT'), doc(`${p}/8`, type, DEEMED, RCM),
  ];
  const bills = [...kinds('INV', 'tax-invoice'), ...kinds('CN', 'credit-note')];
  const file = buildGstr1Json({ gstin: SELLER.gstin, fp: '122026', bills });
  const { b2bRegular, creditNotes } = gstr1Groups(bills);
  const tables = [b2bCsvTable(b2bRegular), cdnrCsvTable(creditNotes)];
  // A sheet's cells under the named headers.
  const pick = ([head, ...body], ...names) => body.map((r) => names.map((n) => r[head.indexOf(n)]));
  const csv = tables.map((t) => [t.headers, ...t.rows].map((r) => toCsvLine(r).split(',').map((c) => c.replace(/^"|"$/g, ''))));
  const excel = readXlsx(buildXlsxMulti(gstr1Workbook(tables, { gstin: SELLER.gstin, fp: '122026' }))).slice(1).map((s) => s.rows);

  // Document, what it is, JSON rchrg and inv_typ, and the offline tool's word.
  const EXPECT = [
    ['1', 'a regular sale', 'N', 'R', 'Regular B2B'],
    ['2', 'reverse charge', 'Y', 'R', 'Regular B2B'],
    ['3', 'SEZ with IGST', 'N', 'SEWP', 'SEZ supplies with payment'],
    ['4', 'SEZ under a LUT', 'N', 'SEWOP', 'SEZ supplies without payment'],
    ['5', 'a deemed export', 'N', 'DE', 'Deemed Exp'],
    ['6', 'SEZ under reverse charge', 'Y', 'R', 'Regular B2B'],
    ['7', 'SEZ with LUT only in the terms, IGST charged', 'N', 'SEWP', 'SEZ supplies with payment'],
    ['8', 'a deemed export under reverse charge', 'Y', 'DE', 'Deemed Exp'],
  ];
  const B2B = ['Invoice Number', 'Reverse Charge', 'Invoice Type'], CDNR = ['Note Number', 'Reverse Charge'];
  EXPECT.forEach(([n, label, rchrg, code, word], i) => {
    const inv = file.b2b[0].inv[i], nt = file.cdnr[0].nt[i];
    eq([inv.inum, inv.rchrg, inv.inv_typ], [`INV/${n}`, rchrg, code], `JSON, ${label}: ${rchrg}, ${code}`);
    eq(pick(csv[0], ...B2B)[i], [`INV/${n}`, rchrg, word], '...the B2B CSV says the same');
    eq(pick(excel[0], ...B2B)[i], [`INV/${n}`, rchrg, word], '...and the Excel');
    eq([nt.nt_num, nt.rchrg, nt.inv_typ], [`CN/${n}`, rchrg, code], '...a credit note in the JSON');
    eq([pick(csv[1], ...CDNR)[i], pick(excel[1], ...CDNR)[i]], [[`CN/${n}`, rchrg], [`CN/${n}`, rchrg]], '...in the CDNR CSV and Excel');
  });
  // Nothing else in the row depends on them.
  eq(tables[0].rows[0], [GSTIN, 'Asha Traders', 'INV/1', '02-12-2026', '118000.00', '27-Maharashtra', 'N', 'Regular B2B', 'Inter State', '100000.00', 0, 0, '18000.00'], 'a whole B2B row');
  eq(tables[1].rows[0], [GSTIN, 'Asha Traders', 'CN/1', '02-12-2026', 'C', '27', 'N', '118000.00', '100000.00', '18000.00', '0.00', '0.00'], 'a whole CDNR row');
}

console.log('\n────────────────────────────────────────');
console.log(`Passed: ${passed}   Failed: ${failed}`);
if (failed) process.exit(1);
