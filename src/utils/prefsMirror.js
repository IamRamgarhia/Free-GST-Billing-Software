import { BIZ_PREFS, BIZ_MARK, copyKey, hasCopy, liveBusiness } from './bizKeys.js';
import { csrfHeaders } from './authSession.js';

// v1.10.77 (#84) - settings that lived ONLY in this browser's storage are now
// also kept in the app's data folder, and put back if the browser loses them.
//
// Reported: "Welcome to Free GST Billing pops up repeatedly" and "Region
// Preference saved as India is back to Both/Auto after a restart". Print &
// PDF settings (including "setup finished"), Region, Features, custom units,
// GST "filed" marks and the income-tax inputs were stored only in the
// browser. A browser that clears site data on exit (Brave can), a cleared
// cache, or the app starting on another port (a new origin, so an empty
// storage) lost them all: the wizard came back and everything reset.
//
// Kept local AND mirrored: reads stay instant and offline; the copy in the
// data folder (data/local-prefs.json, server.js /api/local-prefs) is restored
// before the app first renders, for keys the browser no longer has.

//
// v1.10.84 - the Windows Setup's own window (WebView2) has a storage of its
// own, empty after moving from Edge or a browser: custom field names, text
// size, preview open/closed, the last bank account used, dismissed notices
// and update reminders are mirrored too, so they come along.
// v1.10.86 - and gst_menuClosed: the sidebar groups that are closed.
// v1.10.86 - Customise Dashboard, the remembered and saved Dashboard filters,
// the screen the app opens on and each list's sort (utils/listPrefs.js).
// v1.10.86 - and Settings -> Appearance (App colour, Text size, Compact
// lists) and the last version whose "What's new" slides were seen.
// v1.10.86 - and gst_menuHidden: the items taken out of the menu (Customise menu).
// v1.10.86 - and gst_menuDots (the red dots switch) and gst_newScreensSeen ("New" dots seen).
// v1.10.86 - and fgsb_invoiceCards: New Invoice's card order and the cards closed.
// v1.10.88 - and freegstbill_happyMoments: the one-time thank-you cards already seen.
// v1.10.88 - and freegstbill_weeklyAsk: the weekly star / support window (first day, last shown, starred).
// v1.10.88 - and freegstbill_backupCopy: the last backup ZIP / export, for the bell's backup reminder.
// v1.10.88 - and gst_reminders: Settings -> Features -> Reminders, the switch of each kind.
// v1.10.88 - and freegstbill_screenNews: "New on this screen" seen per version, and its switch.
// v1.10.89 (#279) - and gst_settingsBusiness: whose settings these are. Each
// business's own copy (bizKeys.js) is written here too, never into the browser.
const MIRRORED = /^(gst_settingsBusiness|freegstbill_appColour|freegstbill_textSize|freegstbill_compactLists|freegstbill_highContrast|freegstbill_biggerTargets|freegstbill_reduceMotion|freegstbill_showFocus|freegstbill_lastSeenVersion|gst_printSettings|gst_regionMode|gst_enabledModules|gst_priceLevels|gst_businessType|gst_offlineMode|gst_menuOrder|gst_menuClosed|gst_menuHidden|gst_menuDots|gst_reminders|gst_newScreensSeen|gst_customUnits|gst_dashboardColumns|gst_dashboardBlocks|gst_dashboardFilters|gst_savedFilters|gst_startView|gst_listSort_.*|gst_filing_status(_.*)?|gst_itr[A-Za-z]*|freegstbill_onboarded|freegstbill_theme|freegstbill_startedDismissed|freegstbill_openingStepSkipped|freegstbill_supportNudge|freegstbill_welcomeCard|freegstbill_starBanner|freegstbill_happyMoments|freegstbill_weeklyAsk|freegstbill_screenNews|freegstbill_backupCopy|freegstbill_sidebarAutoHide|fgsb_customFieldLabels|fgsb_sizeStep|fgsb_previewCollapsed|fgsb_invoiceCards|fgsb_dismissedNotifs|gst_lastUsedAccountId_.*|gst_settingsTab|freegstbill_dismissedUpdate|freegstbill_notifiedUpdate|freegstbill_notifyAsked)$/;
const ENDPOINT = '/api/local-prefs';
const BIZ = new Set(BIZ_PREFS);
const BEHIND = 'fgsb_settingsBehind';

export const isMirrored = (key) => MIRRORED.test(String(key));

// Missing keys come back from the data folder; keys the browser has win.
// Returns true only when the data-folder copy was read.
export async function restorePrefs() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500); // never hold up start-up
    const res = await fetch(ENDPOINT, { signal: ctrl.signal, credentials: 'include' });
    clearTimeout(timer);
    if (!res.ok) return false;
    const { value } = await res.json();
    // v1.10.89 (#279) - the copy can hold another business's settings (a phone
    // was the last to save): then this browser keeps its own, whole.
    const theirs = value?.[BIZ_MARK];
    const mine = localStorage.getItem(BIZ_MARK);
    const hasOwn = mine !== null || BIZ_PREFS.some((k) => localStorage.getItem(k) !== null);
    const other = !!theirs && hasOwn && mine !== theirs;
    const own = !!theirs && hasCopy(value, theirs); // that business's copy is surer than the plain key
    for (const [k, plain] of Object.entries(value || {})) {
      const v = own && BIZ.has(k) ? value[copyKey(k, theirs)] : plain;
      if (other && (k === BIZ_MARK || BIZ.has(k))) continue;
      if (isMirrored(k) && typeof v === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, v);
    }
    return true;
  } catch {
    return false; // server not reachable yet: the browser copy is used as is
  }
}

// Changed keys since the last write; only these are sent, and the server
// merges them, so nothing this browser did not touch is ever replaced.
const dirty = new Set();
// v1.10.89 (#279) - the same for the business's own copy, with the value taken
// at once: by the time it is sent another business may be on screen.
const dirtyCopies = new Map();
let timer = null;
let mirroring = false;
export const isMirroring = () => mirroring;
export const readPrefs = async () => {
  const res = await fetch(ENDPOINT, { cache: 'no-store', credentials: 'include' });
  if (!res.ok) throw new Error(`settings copy: ${res.status}`);
  return (await res.json()).value || {};
};
export const writePrefs = async (set, remove = []) => {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders('POST', { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ set, remove }),
  });
  if (!res.ok) throw new Error(`settings copy: ${res.status}`);
};
const push = async () => {
  clearTimeout(timer);
  const set = {};
  const remove = [];
  try {
    for (const k of dirty) {
      const v = localStorage.getItem(k);
      if (v === null) remove.push(k); else set[k] = v;
    }
  } catch { return; }
  for (const [k, v] of dirtyCopies) { if (v === null) remove.push(k); else set[k] = v; }
  dirty.clear();
  dirtyCopies.clear();
  if (remove.length || Object.keys(set).length) await writePrefs(set, remove);
};
export const flushPrefs = () => push().catch(() => {});
const touch = (k) => { dirty.add(k); clearTimeout(timer); timer = setTimeout(flushPrefs, 600); };
// A setting saved or removed (v null) in this browser.
const changed = (k, v) => {
  touch(k);
  const biz = BIZ.has(k) ? liveBusiness() : '';
  if (biz) dirtyCopies.set(copyKey(k, biz), v);
};

// Every write or removal of a mirrored key, from anywhere in the app, updates
// the copy in the data folder (one write per burst of changes). Only after a
// successful restore: had the server been unreachable at start, this browser
// may hold first-run defaults, which must never replace the saved copy.
export function startMirroring(restored) {
  // Not mirroring: what is changed now reaches the business's own copy at the next start.
  if (!restored) { try { localStorage.setItem(BEHIND, '1'); } catch { /* storage blocked */ } return; }
  try {
    const proto = Object.getPrototypeOf(localStorage);
    const set = proto.setItem;
    const remove = proto.removeItem;
    proto.setItem = function setItem(k, v) { set.call(this, k, v); if (this === window.localStorage && isMirrored(k)) changed(String(k), String(v)); };
    proto.removeItem = function removeItem(k) { remove.call(this, k); if (this === window.localStorage && isMirrored(k)) changed(String(k), null); };
    mirroring = true;
    // Seed the data-folder copy with what this browser has now (after the
    // restore it holds everything the copy had, plus its own newer values).
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (isMirrored(k)) touch(k);
    }
    if (localStorage.getItem(BEHIND)) {
      BIZ_PREFS.forEach((k) => changed(k, localStorage.getItem(k)));
      localStorage.removeItem(BEHIND);
    }
  } catch { /* storage blocked: nothing to mirror */ }
}
