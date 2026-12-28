// v1.10.90 (#326) - every business numbers on its own.
//
// Maintainer: "two business should have all things double no clash with other
// business in any way". Invoices are stored under their number, so two
// businesses on one shared series would share one count. With two or more
// businesses, the one with the most invoices on the shared series keeps it
// (nothing of it changes); every other business on it gets its own series with
// a prefix from its initials (asked for: "Auto prefix from initials"), so
// billing never stops. Past invoices keep their numbers.
import { DEFAULT_NUMBER_SETTINGS, businessKeyOf, ownPrefixProblem, numberFormatProblem, getFinancialYearLabel } from '../utils.js';

const LETTERS = /[A-Z0-9]/;

// "DiceCodes Retail" -> "DR"; "Kaveri" -> "KA". Two characters keep a credit
// note (DR-CN/26-27/0001) inside the GST portal's 16.
export const initialsOf = (name) => {
  const words = String(name || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const first = words.map((w) => w[0]).join('');
  if (first.length >= 2) return first.slice(0, 2);
  const one = (words[0] || 'B').replace(/[^A-Z0-9]/g, '');
  return (one + 'X').slice(0, 2);
};

// The first of the initials, then other two-character choices, that no other
// series uses (ownPrefixProblem is the same rule Settings checks).
export const freePrefix = (name, check) => {
  const base = initialsOf(name);
  const letters = String(name || '').toUpperCase().split('').filter((c) => LETTERS.test(c));
  const tries = [base, ...letters.slice(1).map((c) => base[0] + c), ...'23456789'.split('').map((d) => base[0] + d)];
  return tries.find((p) => !check(p)) || null;
};

// The series a business gets: the shared one's look, its own prefix, short
// year, counting from 1 (same as choosing "Own numbering" in Settings).
const ownSettingsFor = (shared, prefix) => {
  const s = { ...DEFAULT_NUMBER_SETTINGS, ...(shared || {}), format: 'branded', brandPrefix: prefix, startNumber: 1, showFinYear: true, fyStyle: 'short' };
  const fits = (x) => !numberFormatProblem(x, { nextInvoice: 1, own: true, fyLabel: getFinancialYearLabel() });
  if (fits(s)) return s;
  return [4, 3].map((padDigits) => ({ ...s, padDigits })).find(fits) || { ...s, padDigits: 3 };
};

/**
 * Which businesses get their own series now.
 * companies: business profiles; seriesMap: meta.invoiceNumberSeries; shared:
 * meta.invoiceNumberSettings; billsOf(key): how many invoices it has on the
 * shared series; ownerKey: meta.numberSeriesOwner; activeKey: the open business.
 * Returns { owner, add: { key: settings }, notice: { key: prefix } }; add is
 * empty when at most one business is on the shared series.
 */
export function planOwnSeries({ companies = [], seriesMap = {}, shared = {}, billsOf = () => 0, ownerKey = '', activeKey = '' } = {}) {
  const onShared = companies.filter((c) => businessKeyOf(c) && !seriesMap[businessKeyOf(c)]);
  const keys = [...new Set(onShared.map(businessKeyOf))];
  if (keys.length < 2) return { owner: keys[0] || ownerKey || '', add: {}, notice: {} };
  const owner = keys.includes(ownerKey) ? ownerKey
    : [...keys].sort((a, b) => (billsOf(b) - billsOf(a)) || ((b === activeKey) - (a === activeKey)))[0];
  const map = { ...seriesMap };
  const add = {};
  const notice = {};
  for (const company of onShared) {
    const key = businessKeyOf(company);
    if (key === owner || add[key]) continue;
    const prefix = freePrefix(company.businessName || company.gstin, (p) => ownPrefixProblem(p, { shared, seriesMap: map, businessKey: key }));
    if (!prefix) continue;
    add[key] = ownSettingsFor(shared, prefix);
    map[key] = add[key];
    notice[key] = prefix;
  }
  return { owner, add, notice };
}
