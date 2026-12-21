// v1.10.88 - PIN code to state, as the e-invoice portal (IRP) checks it: the
// first 3 digits of a PIN code must fall in its state's range.
// Source: einvoice1.gst.gov.in -> Others -> Master Codes -> "Pincode State
// Mapping Pattern" (saved 28 Nov 2026). Some ranges overlap (160 is Punjab or
// Chandigarh, 244-263 Uttar Pradesh or Uttarakhand), so a PIN can fit more than
// one state. 25 and 26 (Daman and Diu, Dadra and Nagar Haveli) share 362 / 396.
import { stateNameForCode } from '../utils.js';

// [state code, first 3 digits from, to]
const RANGES = [
  ['01', 180, 194], ['02', 171, 177], ['03', 140, 160], ['04', 160, 160], ['05', 244, 263],
  ['06', 121, 136], ['07', 110, 110], ['08', 301, 345], ['09', 201, 285], ['10', 800, 855],
  ['11', 737, 737], ['12', 790, 792], ['13', 797, 798], ['14', 795, 795], ['15', 796, 796],
  ['16', 799, 799], ['17', 793, 794], ['18', 781, 788], ['19', 700, 743], ['20', 813, 835],
  ['21', 751, 770], ['22', 490, 497], ['23', 450, 488], ['24', 360, 396],
  ['25', 362, 362], ['25', 396, 396], ['26', 396, 396], ['26', 362, 362],
  ['27', 400, 445], ['29', 560, 591], ['30', 403, 403], ['31', 682, 682], ['32', 670, 695],
  ['33', 600, 643], ['34', 533, 533], ['34', 605, 605], ['34', 607, 607], ['34', 609, 609],
  ['35', 744, 744], ['36', 500, 509], ['37', 500, 535], ['38', 194, 194],
];

// The state codes a PIN code can belong to ([] when none or not a PIN code).
export const statesForPin = (pin) => {
  const p = String(pin || '').trim();
  if (!/^[1-9]\d{5}$/.test(p)) return [];
  const first3 = Number(p.slice(0, 3));
  return [...new Set(RANGES.filter(([, from, to]) => first3 >= from && first3 <= to).map(([c]) => c))];
};

// A warning when the PIN code is not in the state ('' when it fits, or when
// either is missing or the state has no PIN range, e.g. 96 abroad, 97).
export const pinStateNote = (pin, stateCode, who = '') => {
  const code = String(stateCode || '').padStart(2, '0');
  if (!/^[1-9]\d{5}$/.test(String(pin || '').trim()) || !RANGES.some(([c]) => c === code)) return '';
  const fits = statesForPin(pin);
  if (fits.includes(code)) return '';
  const state = stateNameForCode(code) || `state ${code}`;
  const lead = who ? `${who}: ` : '';
  if (!fits.length) return `${lead}PIN code ${pin} does not belong to ${state}. Check the PIN code.`;
  const names = fits.map((c) => stateNameForCode(c) || c).join(' or ');
  return `${lead}PIN code ${pin} is in ${names}, but the state is ${state}. Check the PIN code or the state.`;
};
