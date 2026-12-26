// v1.10.88 (#239 part 1) - customer returns and RTO, for online sellers
// (Settings -> Features -> "Online orders: returns and RTO", off to start).
//
// A return is a credit note made from the sales invoice (scanReturn.js
// creditNoteDraft, so it is linked by Original Invoice Reference and saved,
// numbered, stocked and taxed like any credit note). It also keeps, in its
// order details (data.details, which the invoice editor saves as it is):
//   returnType   'rto' (the courier brought it back undelivered) | 'customer'
//   returnClaim  { status, party, ticketId, amount, received, filedOn,
//                  settledOn, note }  - the claim with the marketplace or
//                courier for what did not come back Good (or was lost).
// Each line keeps its returnCondition (#240): only Good goes back into stock
// (stockEffect in utils.js). Editing the claim later changes neither the
// items nor the totals, so GST and stock never move with it.
// Pure: no React, no storage (tested in scripts/returns-test.mjs).
import { calculateLineItemTax, isCreditNote } from '../utils.js';
import { creditNoteDraft } from './scanReturn.js';
import { inPeriod } from './period.js';
import { serialsForQty } from './serialStock.js';

export const RETURN_CONDITIONS = [['Good', 'Good'], ['Damaged', 'Damaged'], ['Wrong Item', 'Wrong item'], ['Used', 'Used'], ['Missing', 'Missing'], ['Lost', 'Lost']];
export const RETURN_CONDITION_TIP = 'Good items go back into stock. Damaged, wrong, used, missing or lost items are credited without going back into stock.';
export const RETURN_TYPES = { rto: 'RTO', customer: 'Customer return' };
export const CLAIM_STATUSES = [['to-file', 'To be filed'], ['filed', 'Filed'], ['approved', 'Approved'], ['rejected', 'Rejected']];
export const claimStatusLabel = (s) => CLAIM_STATUSES.find(([v]) => v === s)?.[1] || s || '';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const norm = (v) => String(v || '').trim().toLowerCase();
const lineKey = (it) => it?.productId || norm(it?.name);
const isGood = (it) => (it?.returnCondition ?? 'Good') === 'Good';

// A credit note made through Returns (it has a return type), not cancelled.
export const isReturnNote = (b) => isCreditNote(b) && !!RETURN_TYPES[b?.data?.details?.returnType];

// Each line of the invoice with what is left to return: sold, returned on the
// earlier credit notes against it, and left (never below 0). A credit note
// line is matched to the invoice line with the same line id (credit notes made
// from the invoice keep them), else by product, else by item name - so a
// credit note typed by hand counts too.
export const returnLines = (bill, creditNotes = []) => {
  const lines = bill?.data?.items || [];
  const ids = new Set(lines.map((l) => l?.id).filter((v) => v != null));
  const byId = {};
  const byKey = {};
  for (const it of creditNotes.flatMap((cn) => cn?.data?.items || [])) {
    const q = Number(it?.quantity) || 0;
    if (it?.id != null && ids.has(it.id)) byId[it.id] = (byId[it.id] || 0) + q;
    else byKey[lineKey(it)] = (byKey[lineKey(it)] || 0) + q;
  }
  return lines.map((l) => {
    const sold = Number(l?.quantity) || 0;
    const own = l?.id != null ? byId[l.id] || 0 : 0;
    const k = lineKey(l);
    const other = Math.min(Math.max(0, sold - own), byKey[k] || 0);
    if (other) byKey[k] -= other; // used up, so two lines of one product share it
    const returned = r3(own + other);
    return { id: l?.id, name: l?.name || '', sold, returned, left: r3(Math.max(0, sold - returned)), goods: !!l?.productId && !l?.isCharge };
  });
};

// The new credit note for a return: the invoice as a credit note (Duplicate,
// see creditNoteDraft), with only the picked quantities and each line's
// condition, and the return type in its details. picks[i] = { qty, condition }
// for invoice line i; a line with no quantity is left out. A fixed rupee
// discount (on a line, or on the whole bill) is cut down in proportion, so a
// part return is not given the whole discount.
// ponytail: size-billed lines (Sq.ft) are scaled like any line; glass shops
// do not ship by courier.
export const returnDraft = (bill, type, picks = []) => {
  const draft = creditNoteDraft(bill);
  const src = draft.data.items || [];
  const items = src.map((it, i) => {
    const qty = r3(picks[i]?.qty);
    if (!(qty > 0)) return null;
    const sold = Number(it.quantity) || 0;
    const fixedTotal = it.discountType !== 'percent' && (it.discountBase || 'net') !== 'unit' && Number(it.discount) > 0;
    return {
      ...it,
      quantity: qty,
      ...(fixedTotal && sold > 0 && qty !== sold ? { discount: r2((Number(it.discount) * qty) / sold) } : {}),
      // v1.10.90 (#276) - the free units come back only with the whole line;
      // for a part return, type them on the credit note.
      ...(qty < sold ? { freeQty: undefined } : {}),
      // v1.10.90 (#311) - and only as many serials as go back (the editor offers the others to swap in).
      ...(it.serialNo ? { serialNo: serialsForQty(it.serialNo, qty) } : {}),
      returnCondition: picks[i]?.condition || 'Good',
    };
  }).filter(Boolean);
  const gross = (list) => list.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.rate) || 0), 0);
  const opts = draft.data.invoiceOptions || {};
  const ratio = gross(src) > 0 ? gross(items) / gross(src) : 1;
  const scaleBillDisc = opts.invoiceDiscountType !== 'percent' && Number(opts.invoiceDiscountValue) > 0 && ratio !== 1;
  return {
    ...draft,
    data: {
      ...draft.data,
      items,
      ...(scaleBillDisc ? { invoiceOptions: { ...opts, invoiceDiscountValue: r2(Number(opts.invoiceDiscountValue) * ratio) } } : {}),
      details: { ...draft.data.details, returnType: type },
    },
  };
};

// A credit note line's value as credited (GST included when charged).
export const lineValue = (it, cn) => {
  const d = cn?.data || {};
  const t = calculateLineItemTax(it, !!d.taxInclusive);
  return r2(d.invoiceOptions?.showGST === false ? t.amount - t.discount : t.total);
};

// The claim on a return: the saved one, or "To be filed" when a line did not
// come back Good and nothing is saved yet, else null (no claim needed).
export const claimOf = (cn) => {
  const d = cn?.data?.details || {};
  if (d.returnClaim) return d.returnClaim;
  return (cn?.data?.items || []).some((it) => !isGood(it)) ? { status: 'to-file', party: d.dispatchedThrough || '' } : null;
};
// Still waiting: not filed, filed with no answer, or approved but not all paid.
export const claimOpen = (c) => !!c && (c.status === 'to-file' || c.status === 'filed'
  || (c.status === 'approved' && r2(c.received) < r2(c.amount)));

const dayNo = (iso) => Date.parse(String(iso || '').slice(0, 10));
export const daysSince = (from, today) => {
  const a = dayNo(from);
  const b = dayNo(today);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.round((b - a) / 86400000)) : 0;
};

// One row of the Returns list. Days pending count from the day the claim
// was filed, or else from the credit note's date.
export const returnRow = (cn, today) => {
  const d = cn?.data?.details || {};
  const claim = claimOf(cn);
  const notGood = r2((cn?.data?.items || []).filter((it) => !isGood(it)).reduce((s, it) => s + lineValue(it, cn), 0));
  const open = claimOpen(claim);
  return {
    cn, type: d.returnType, date: cn?.invoiceDate || '', number: cn?.invoiceNumber || '', invoiceRef: d.originalInvoiceRef || '',
    orderNo: d.buyerOrderNo || '', awb: d.dispatchDocNo || '', party: String(claim?.party || d.dispatchedThrough || '').trim(),
    value: r2(cn?.totalAmount), notGood, claim, received: r2(claim?.received), open,
    days: open ? daysSince((claim.status !== 'to-file' && claim.filedOn) || cn?.invoiceDate, today) : 0,
  };
};

// The Returns & RTO report for a period (range from utils/period.js, null =
// all time): RTOs and customer returns (count, value), by product and by
// marketplace / courier (the invoice's Dispatched Through), the value of what
// did not come back Good, claim money received, the loss (that value less the
// money received) and the open claims, oldest first.
export const returnsReport = (bills, range = null, today = '') => {
  const rows = (bills || []).filter((b) => isReturnNote(b) && inPeriod(b.invoiceDate, range)).map((cn) => returnRow(cn, today));
  const types = { rto: { count: 0, value: 0 }, customer: { count: 0, value: 0 } };
  const products = new Map();
  const parties = new Map();
  for (const row of rows) {
    types[row.type].count += 1;
    types[row.type].value = r2(types[row.type].value + row.value);
    const name = row.party || 'Not given';
    const p = parties.get(norm(name)) || { name, rto: 0, customer: 0, value: 0, notGood: 0, received: 0 };
    parties.set(norm(name), { ...p, [row.type]: p[row.type] + 1, value: r2(p.value + row.value), notGood: r2(p.notGood + row.notGood), received: r2(p.received + row.received) });
    for (const it of row.cn.data?.items || []) {
      if (it?.isCharge || !String(it?.name || '').trim()) continue;
      const k = lineKey(it);
      const q = Number(it.quantity) || 0;
      const v = lineValue(it, row.cn);
      const prev = products.get(k) || { name: it.name, rto: 0, customer: 0, value: 0, notGood: 0 };
      products.set(k, { ...prev, [row.type]: r3(prev[row.type] + q), value: r2(prev.value + v), notGood: r2(prev.notGood + (isGood(it) ? 0 : v)) });
    }
  }
  const notGood = r2(rows.reduce((s, x) => s + x.notGood, 0));
  const received = r2(rows.reduce((s, x) => s + x.received, 0));
  return {
    rows, types, notGood, received, loss: r2(notGood - received),
    byProduct: [...products.values()].sort((a, b) => b.value - a.value),
    byParty: [...parties.values()].map((p) => ({ ...p, loss: r2(p.notGood - p.received) })).sort((a, b) => (b.rto + b.customer) - (a.rto + a.customer)),
    openClaims: rows.filter((x) => x.open).sort((a, b) => b.days - a.days),
  };
};

// A claim as typed in the claim window, made safe to save: a known status,
// trimmed text of sensible length, amounts as numbers of 0 or more, dates as
// YYYY-MM-DD or blank.
export const cleanClaim = (c = {}) => {
  const text = (v, n) => String(v ?? '').trim().slice(0, n);
  const amount = (v) => Math.max(0, r2(v));
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
  return {
    status: CLAIM_STATUSES.some(([v]) => v === c.status) ? c.status : 'to-file',
    party: text(c.party, 80), ticketId: text(c.ticketId, 80),
    amount: amount(c.amount), received: amount(c.received),
    filedOn: date(c.filedOn), settledOn: date(c.settledOn), note: text(c.note, 1000),
  };
};
