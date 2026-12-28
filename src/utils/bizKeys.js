// v1.10.89 (#279) - the settings each business keeps for itself: business type,
// features, print style, what a new invoice starts with, its terms and (v1.10.90)
// the low-stock alert.
//
// Every screen still reads the same browser keys as before: they hold the
// settings of the business on screen (BIZ_MARK says which one). Each business's
// own copy is in the data folder - BIZ_PREFS in local-prefs.json (Print & PDF
// can carry a letterhead picture, too big for the browser once per business),
// BIZ_META in meta.json - under `<key>@@<business>`. businessSwitch.js changes
// them over; prefsMirror.js keeps the copy up to date as settings are saved.
// Pure apart from liveBusiness. Tested in scripts/business-settings-test.mjs.

export const BIZ_PREFS = ['gst_businessType', 'gst_enabledModules', 'gst_printSettings'];
export const BIZ_META = ['invoiceDisplayOptions', 'defaultTermsId', 'lastTermsPreset', 'stockAlertSettings'];
export const BIZ_MARK = 'gst_settingsBusiness';

export const copyKey = (key, biz) => `${key}@@${biz}`;
// Says a business has its own copy, even when every setting is still unset.
const HAS = 'gst_bizSettings';
// The settings all businesses shared when each began to keep its own: what a
// business that was already there opens with the first time.
export const BASE = 'base';
export const hasCopy = (saved, biz) => !!saved?.[copyKey(HAS, biz)];
export const isBizCopy = (key) => [HAS, ...BIZ_PREFS].some((k) => String(key).startsWith(`${k}@@`));

// The business whose settings the browser holds now ('' = not known yet).
export const liveBusiness = () => { try { return localStorage.getItem(BIZ_MARK) || ''; } catch { return ''; } };

// Changing over from one business to another.
//   saved: the data folder's copies; live: { key: string | null } in the browser.
//   keep: the same business under a new GSTIN or name, so its settings stay.
//   fresh: a business just added: it starts with the settings in use now.
//   stale: the copies may be behind the browser, so `from` is saved again.
// -> { set, remove } for the data folder, and load: { key: string | null } for
// the browser (null = leave the browser as it is).
export function planSwitch({ from, to, live, saved, keep = false, fresh = false, stale = false }) {
  const set = {};
  const remove = [];
  const store = (biz, values = live) => {
    set[copyKey(HAS, biz)] = '1';
    for (const k of BIZ_PREFS) {
      if (typeof values[k] === 'string') set[copyKey(k, biz)] = values[k];
      else remove.push(copyKey(k, biz));
    }
  };
  const copyOf = (biz) => Object.fromEntries(BIZ_PREFS.map((k) => [k, saved[copyKey(k, biz)] ?? null]));
  if (!from && !hasCopy(saved, BASE)) store(BASE);
  if (from && (stale || !hasCopy(saved, from))) store(from);
  if (!keep && hasCopy(saved, to)) return { set, remove, load: copyOf(to) };
  if (!keep && !fresh && from && hasCopy(saved, BASE)) {
    store(to, copyOf(BASE));
    return { set, remove, load: copyOf(BASE) };
  }
  store(to);
  return { set, remove, load: null };
}
