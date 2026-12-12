// v1.10.89 (#279) - puts a business's own settings in place when it opens
// (see bizKeys.js). Called with every profile the app is about to show.
import { businessKeyOf } from '../utils';
import { getMeta, setMeta, getTermsTemplates, menuChanged } from '../store';
import { PRINT_SETTINGS_EVENT } from './printSettings';
import { BIZ_PREFS, BIZ_META, BIZ_MARK, copyKey, liveBusiness, planSwitch } from './bizKeys';
import { flushPrefs, isMirroring, readPrefs, writePrefs } from './prefsMirror';

export const BUSINESS_SETTINGS_EVENT = 'fgsb:business-settings';

// What a new invoice starts with, and the terms it starts with, are in meta.json.
async function switchMeta(from, to, { keep, fresh }) {
  const first = (await getTermsTemplates().catch(() => []))[0]?.id ?? null;
  const shared = { invoiceDisplayOptions: await getMeta('invoiceDisplayOptions'), defaultTermsId: first };
  for (const k of BIZ_META) {
    const was = (from ? await getMeta(copyKey(k, from)) : null) ?? shared[k];
    if (from && was != null) await setMeta(copyKey(k, from), was);
    // One that was already there starts as they all were (the shared setting,
    // never written since), one just added as the business on screen.
    const start = keep || fresh ? was : shared[k];
    if (start != null && (keep || await getMeta(copyKey(k, to)) == null)) await setMeta(copyKey(k, to), start);
  }
  const options = await getMeta(copyKey('invoiceDisplayOptions', to));
  if (options) localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify(options));
  else if (from) localStorage.removeItem('freegstbill_invoiceOptions'); // none yet: not the last one's
}

const announce = () => {
  menuChanged();
  window.dispatchEvent(new Event(PRINT_SETTINGS_EVENT));
  window.dispatchEvent(new Event(BUSINESS_SETTINGS_EVENT));
};

// Another window or tab of this browser opened another business: the settings
// here changed with it, so this one moves along (`reload` shows the business).
export const onSwitchElsewhere = (reload) => {
  const take = (e) => {
    if (e.key !== BIZ_MARK || !e.newValue) return;
    setTimeout(() => { Promise.resolve(reload()).then(announce).catch(() => {}); }, 400); // after its settings are written too
  };
  window.addEventListener('storage', take);
  return () => window.removeEventListener('storage', take);
};

async function changeOver(to, { keep, fresh }) {
  const from = liveBusiness();
  if (!to || to === from) return false;
  await flushPrefs(); // a setting changed a moment ago still belongs to `from`
  const saved = await readPrefs();
  const live = Object.fromEntries(BIZ_PREFS.map((k) => [k, localStorage.getItem(k)]));
  const plan = planSwitch({ from, to, live, saved, keep, fresh, stale: !isMirroring() });
  await writePrefs(plan.set, plan.remove);
  await switchMeta(from, to, { keep, fresh });
  localStorage.setItem(BIZ_MARK, to); // first: what is written below is this business's
  for (const [k, v] of Object.entries(plan.load || {})) {
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  }
  announce();
  return true;
}

// One at a time: two quick switches must not mix two businesses' settings.
// Never throws: if the app's server cannot be reached the settings on screen
// stay as they are, and the next open tries again.
let queue = Promise.resolve();
export const takeSettingsOf = (profile, { keep = false, fresh = false } = {}) => {
  queue = queue.then(() => changeOver(businessKeyOf(profile), { keep, fresh })).catch((err) => {
    console.warn('[business settings] could not change over:', err?.message || err);
    return false;
  });
  return queue;
};
