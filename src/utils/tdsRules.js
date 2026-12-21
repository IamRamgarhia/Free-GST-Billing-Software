// v1.10.88 (#180 part 2) - TDS on a purchase bill worked out from what the
// payment is for and who is paid: the section and rate, the limits for the
// tax year, and the higher rate without a PAN. Pure functions, tested in
// scripts/tds-rules-test.mjs. The rates, limits and their sources are in
// TDS_SECTIONS_2025 (utils.js); this file only reads them.
//
// Assumes you (the payer) must deduct: a company, firm or other non-individual,
// or an individual / HUF whose turnover last year was above Rs 1 crore
// (Rs 50 lakh for a profession) - "specified person" s.402(37), "designated
// person" s.402(11). Smaller individuals deduct only under Sl. 6(ii) / 2(i).
// ponytail: payer type is not checked; add it if smaller payers ask.

import { TDS_SECTIONS, TDS_SECTIONS_2025, NEW_ACT_FROM } from '../utils.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const rowOf = (code) => TDS_SECTIONS_2025.find((s) => s.code === code) || TDS_SECTIONS.find((s) => s.code === code) || null;
const isNewAct = (date) => String(date || '').slice(0, 10) >= NEW_ACT_FROM;

// "Payment for" on the purchase bill, in shop words. `codes` is the 2025 Act
// section for an individual / HUF payee and for any other payee.
export const TDS_KINDS = [
  { kind: 'contractor', label: 'Contractor work (job work, labour or manpower supply, transport, advertising, catering)', codes: { ind: '393-6i-ind', other: '393-6i-oth' } },
  { kind: 'professional', label: 'Professional fees (CA, lawyer, doctor, architect, consultant)', codes: { ind: '393-6iii-prof', other: '393-6iii-prof' } },
  { kind: 'technical', label: 'Technical services or call centre', codes: { ind: '393-6iii-tech', other: '393-6iii-tech' } },
  { kind: 'rent-machinery', label: 'Rent of machinery or equipment', codes: { ind: '393-2ii-pm', other: '393-2ii-pm' } },
  { kind: 'rent-building', label: 'Rent of land, building or furniture', codes: { ind: '393-2ii-lb', other: '393-2ii-lb' } },
  { kind: 'commission', label: 'Commission or brokerage', codes: { ind: '393-1ii', other: '393-1ii' } },
  { kind: 'goods', label: 'Purchase of goods (only if your turnover last year was above ₹10 crore)', codes: { ind: '393-8ii', other: '393-8ii' } },
  { kind: 'non-resident', label: 'Payment to a non-resident (ask your CA for the rate)', codes: { ind: '393-2-17', other: '393-2-17' } },
];

// The kind an older bill was saved with, read from its section (either Act).
export const kindOfSection = (code) => {
  if (!code) return '';
  const now = TDS_SECTIONS_2025.find((s) => s.code === code) || TDS_SECTIONS_2025.find((s) => s.old === code);
  const c = now?.code;
  return TDS_KINDS.find((k) => k.codes.ind === c || k.codes.other === c)?.kind || '';
};

// A PAN's 4th letter says who holds it: P a person, H a HUF; C, F, A, T, B,
// L, J, G a company, firm or other body.
export const validPan = (pan) => /^[A-Z]{5}\d{4}[A-Z]$/.test(String(pan || '').trim().toUpperCase());
export const payeeTypeOf = (pan) => {
  const p = String(pan || '').trim().toUpperCase();
  if (!validPan(p)) return '';
  return p[3] === 'P' || p[3] === 'H' ? 'ind' : 'other';
};

// No valid PAN: the higher of the section's rate and 5% (purchase of goods,
// e-commerce) or 20% (everything else). 2025 Act s.397(2)(b)(i); 1961 Act
// s.206AA (5% for 194Q / 194O), checked on the CBDT site, 28 Nov 2026.
export const noPanRate = (code, rate) => {
  const floor = ['393-8ii', '393-8v', '194Q', '194O'].includes(code) ? 5 : 20;
  return Math.max(Number(rate) || 0, floor);
};

// v1.10.88 (#180) - TCS on a sales invoice when the buyer has no valid PAN:
// "the higher of ... twice the rate specified ... or ... 5%", "not exceeding
// 20%" - 2025 Act s.397(2)(b)(ii) (1961 Act s.206CC), not changed by the
// Finance Act 2026; checked on the CBDT site (.../w/section-397-6), 1 Dec 2026.
// Only the Income-tax Act's TCS (section 394 rows): GST's TCS (CGST 52) and a
// custom rate are left as typed. s.397(2)(d): not for a non-resident without
// a permanent establishment in India, so only buyers in India get it.
export const noPanTcsRate = (rate) => Math.min(20, Math.max(2 * (Number(rate) || 0), 5));
export const tcsNoPanApplies = (code) => /^394-/.test(String(code || ''));
// The buyer's PAN: typed on the client, else read from their GSTIN.
export const clientPan = (client = {}) => panOfForm({ supplierPan: client?.pan, supplierGstin: client?.gstin });
// { noPan, rate } for an invoice's TCS: the higher rate when the section is
// one s.397(2) covers and the buyer (in India) has no valid PAN.
export const tcsRateFor = ({ section, usualRate, client } = {}) => {
  const noPan = tcsNoPanApplies(section) && (client?.country || 'India') === 'India' && !validPan(clientPan(client));
  return { noPan, rate: noPan ? noPanTcsRate(usualRate) : Number(usualRate) || 0 };
};

// Section and rate for a payment: { section, rate, usualRate, noPan }, or
// null for an unknown kind. Before 1 April 2026 the 1961 Act's section for
// the same payment (its `old` code) and that list's rate.
export const pickTds = ({ kind, payeeType, pan, date } = {}) => {
  const k = TDS_KINDS.find((x) => x.kind === kind);
  if (!k) return null;
  const type = payeeType || payeeTypeOf(pan) || 'other';
  const now = k.codes[type === 'ind' ? 'ind' : 'other'];
  const section = isNewAct(date) ? now : (rowOf(now)?.old || now);
  const usualRate = rowOf(section)?.rate ?? 0;
  const noPan = !validPan(pan) && section !== '393-2-17' && section !== '195';
  return { section, rate: noPan ? noPanRate(section, usualRate) : usualRate, usualRate, noPan };
};

// Tax-year start (1 April) of a YYYY-MM-DD date.
const fyStart = (date) => {
  const y = Number(String(date).slice(0, 4)); const m = Number(String(date).slice(5, 7));
  return m >= 4 ? `${y}-04-01` : `${y - 1}-04-01`;
};
// Who a bill is to: the PAN when known, else the GSTIN, else the name.
export const payeeKey = ({ pan, gstin, name } = {}) => {
  const p = String(pan || '').trim().toUpperCase();
  if (validPan(p)) return p;
  const g = String(gstin || '').trim().toUpperCase();
  if (/^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(g)) return g.slice(2, 12);
  return String(name || '').trim().toLowerCase();
};
const groupOf = (code) => rowOf(code)?.group || rowOf(TDS_SECTIONS_2025.find((s) => s.old === code)?.code)?.group || code;

// This tax year's earlier bills to the same payee under the same limit,
// dated up to `date`: { total, untaxed, count }. `untaxed` is what had no TDS
// and was not taken into a later bill's TDS yet (that bill's tdsBase is more
// than its own value).
export const yearSoFar = (purchases, { key, section, date, excludeId } = {}) => {
  const from = fyStart(date); const to = String(date).slice(0, 10); const group = groupOf(section);
  let total = 0; let untaxed = 0; let covered = 0; let count = 0;
  for (const p of purchases || []) {
    if (!p || p.id === excludeId || (p.kind || 'bill') !== 'bill') continue;
    const d = String(p.date || '').slice(0, 10);
    if (d < from || d > to) continue;
    const sec = p.tdsSection || (p.tdsKind ? pickTds({ kind: p.tdsKind, date: p.date })?.section : '');
    if (!sec || groupOf(sec) !== group) continue;
    if (payeeKey({ pan: p.supplierPan, gstin: p.supplierGstin, name: p.supplierName }) !== key) continue;
    const t = r2(p.taxableAmount);
    total = r2(total + t); count += 1;
    if (!(Number(p.tdsAmount) > 0)) untaxed = r2(untaxed + t);
    else if (Number(p.tdsBase) > t) covered = r2(covered + Number(p.tdsBase) - t);
  }
  return { total, untaxed: Math.max(0, r2(untaxed - covered)), count };
};

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

// Is TDS due on this bill, and on how much? `taxable` is this bill's value
// before GST; `soFar` comes from yearSoFar. Returns { due, base, amount, note }.
// When the year's total first passes a yearly limit, TDS is due on the whole
// total (s.393(1)(a) "on the entire amount"), so `base` also takes the earlier
// bills that had none. Only the 2025 Act's limits are applied; earlier bills
// are worked out from the first rupee as before.
export const tdsDue = ({ section, rate, taxable, soFar = { total: 0, untaxed: 0 }, date } = {}) => {
  const t = r2(taxable); const row = rowOf(section) || {};
  const at = (base, note) => ({ due: base > 0, base: r2(base), amount: r2(base * (Number(rate) || 0) / 100), note });
  if (!isNewAct(date) || !TDS_SECTIONS_2025.some((s) => s.code === section)) return at(t, '');
  const year = r2(soFar.total + t);
  if (row.above) {
    const over = Math.max(0, Math.min(t, year - row.above));
    return over > 0
      ? at(over, soFar.total >= row.above ? '' : `This year's purchases from this supplier pass ${inr(row.above)} with this bill: TDS is on the ${inr(over)} above it.`)
      : at(0, `No TDS yet: ${inr(year)} bought from this supplier this year, TDS starts above ${inr(row.above)}.`);
  }
  if (row.monthly) {
    return t > row.monthly ? at(t, '') : at(0, `No TDS: rent up to ${inr(row.monthly)} a month is below the limit.`);
  }
  if (row.yearly && year > row.yearly && soFar.untaxed > 0) {
    return at(t + soFar.untaxed, `This year's total to this supplier is ${inr(year)}, past the ${inr(row.yearly)} limit: TDS is due on the whole amount, so this bill takes ${inr(soFar.untaxed)} of earlier bills that had no TDS.`);
  }
  if (row.single && t > row.single) return at(t, '');
  if (row.yearly && year <= row.yearly) {
    const single = row.single ? ` and ${inr(row.single)} on one bill` : '';
    return at(0, `No TDS yet: ${inr(year)} paid to this supplier this year for this kind of payment (limit ${inr(row.yearly)} a year${single}).`);
  }
  return at(t, '');
};

// The quarterly summary for the CA: one row per purchase bill with TDS, with
// the section under both Acts, sorted by quarter, section, supplier, date.
// `rows` come from purchaseTdsRows (utils/tdsTcs.js).
export const caSummaryRows = (rows, purchases = []) => {
  const byId = new Map((purchases || []).map((p) => [p.id, p]));
  return (rows || []).map((r) => {
    const p = byId.get(r.id) || {};
    const code = p.tdsSection || '';
    const now = TDS_SECTIONS_2025.find((s) => s.code === code);
    const oldCode = now ? now.old : code;
    return {
      ...r,
      section2025: now ? now.short : '',
      section1961: String(oldCode || '').replace(/-(co|tech|pm)$/, ''),
      payment: TDS_KINDS.find((k) => k.kind === (p.tdsKind || kindOfSection(code)))?.label.replace(/ \(.*\)$/, '') || '',
      base: r2(p.tdsBase ?? r.taxable),
      noPan: !validPan(r.pan),
    };
  }).sort((a, b) => a.quarter.localeCompare(b.quarter) || (a.section2025 || a.section1961).localeCompare(b.section2025 || b.section1961)
    || a.party.localeCompare(b.party) || a.date.localeCompare(b.date));
};

// The supplier's PAN on a purchase form: typed in, else read from the GSTIN.
export const panOfForm = (form = {}) => {
  const typed = String(form.supplierPan || '').trim().toUpperCase();
  if (typed) return typed;
  const g = String(form.supplierGstin || '').trim().toUpperCase();
  return /^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(g) ? g.slice(2, 12) : '';
};

// TDS on a purchase form: { amount, base, manual, note }. An amount typed in
// wins. The limits apply once "Payment for" is chosen (tdsKind); an older bill
// without it is worked out from the first rupee, as it was saved.
export const purchaseTdsFor = (form = {}, taxable, purchases = [], excludeId = null) => {
  const manual = String(form.tdsAmountManual ?? '').trim();
  const rate = Number(form.tdsRate) || 0;
  if (manual !== '' && isFinite(Number(manual))) return { amount: Math.max(0, r2(manual)), base: r2(taxable), manual: true, note: '' };
  if (!form.tdsKind) return { amount: Math.max(0, r2((Number(taxable) || 0) * rate / 100)), base: r2(taxable), manual: false, note: '' };
  const key = payeeKey({ pan: panOfForm(form), gstin: form.supplierGstin, name: form.supplierName });
  const soFar = yearSoFar(purchases, { key, section: form.tdsSection, date: form.date, excludeId });
  const d = tdsDue({ section: form.tdsSection, rate, taxable, soFar, date: form.date });
  return { amount: d.amount, base: d.base, manual: false, note: d.note };
};
