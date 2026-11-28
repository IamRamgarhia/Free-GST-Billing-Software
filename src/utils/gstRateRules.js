// v1.10.88 - GST rates and cess that changed with GST 2.0. Gentle warnings
// only: nothing here changes a rate already on a saved product or invoice.
//   - From 22 Sep 2025 the slabs are 5% / 18% / 40% (12% gone for goods).
//   - From 1 Feb 2026 no item is at 28% (Notification 19/2025-CT(R)) and
//     compensation cess is nil on all goods (Notification 03/2025-Comp. Cess (Rate)).
// Some services may still be at 12%, so a 12% line with a SAC (99...) is not warned.

export const OLD_GST_RATES = {
  12: { from: '2025-09-22', label: '12% (old)', title: '12% was removed for goods from 22 Sep 2025. Use it only for older bills.' },
  28: { from: '2026-02-01', label: '28% (old)', title: '28% was removed from 1 Feb 2026. Use it only for older bills.' },
};
export const CESS_NIL_FROM = '2026-02-01';
export const CESS_NIL_NOTE = 'Compensation cess is nil on all goods from 1 Feb 2026 (Notification 03/2025).';

const isoDay = (date) => String(date || '').slice(0, 10);

// The quick-pick list: current rates first (in order), the old ones after.
export const orderRates = (rates, isIndia = true) => (isIndia
  ? [...rates.filter((r) => !OLD_GST_RATES[r]), ...rates.filter((r) => OLD_GST_RATES[r])]
  : rates);
export const rateLabel = (r, isIndia = true) => (isIndia && OLD_GST_RATES[r] ? OLD_GST_RATES[r].label : `${r}%`);
export const rateTitle = (r, isIndia = true) => (isIndia && OLD_GST_RATES[r] ? OLD_GST_RATES[r].title : undefined);

// A line's rate is an old one for the document's date ('' when fine).
export const oldRateNote = ({ taxPercent, hsn, date }) => {
  const r = Number(taxPercent);
  const old = OLD_GST_RATES[r];
  const day = isoDay(date);
  if (!old || !day || day < old.from) return '';
  if (r === 12 && /^99/.test(String(hsn || '').trim())) return ''; // a service may still be 12%
  return r === 28
    ? '28% was removed from 1 Feb 2026. Check the rate for this item.'
    : '12% was removed for goods from 22 Sep 2025. Check the rate for this item.';
};

// Cess on a line of a document dated 1 Feb 2026 or later ('' when fine).
export const cessNote = ({ cessPercent, date }) => {
  const day = isoDay(date);
  return Number(cessPercent) > 0 && day && day >= CESS_NIL_FROM ? CESS_NIL_NOTE : '';
};

// Both notes for one invoice line, joined ('' when none).
export const lineRateNote = (item, date) => [oldRateNote({ ...item, date }), cessNote({ ...item, date })]
  .filter(Boolean).join(' ');
