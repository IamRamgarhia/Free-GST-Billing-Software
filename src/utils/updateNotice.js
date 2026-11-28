// v1.10.84 - a Windows notification when an update comes out, once per
// version, besides the "Update to vX" button in the menu. The browser's
// Notification API (allowed on http://localhost). Permission is asked once,
// only when the person clicks the offer in the update window - never by itself.
const SHOWN_KEY = 'freegstbill_notifiedUpdate';
const ASKED_KEY = 'freegstbill_notifyAsked';

const supported = () => typeof window !== 'undefined' && 'Notification' in window;
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

export const canAskToNotify = () => supported() && Notification.permission === 'default' && get(ASKED_KEY) !== '1';

export function notifyUpdate(latest) {
  if (!supported() || !latest || Notification.permission !== 'granted' || get(SHOWN_KEY) === latest) return;
  try {
    const n = new Notification(`Free GST Billing ${latest} is available`, {
      body: 'Open the app and click "Update to v' + latest + '". Your books are kept.',
      icon: '/icons/icon-192.png',
      tag: 'freegstbill-update',
    });
    n.onclick = () => { window.focus(); n.close(); };
    set(SHOWN_KEY, latest);
  } catch { /* notifications blocked by Windows: the menu button still shows it */ }
}

export async function askToNotify(latest) {
  if (!supported()) return;
  set(ASKED_KEY, '1');
  try {
    if (await Notification.requestPermission() === 'granted') notifyUpdate(latest);
  } catch { /* the browser refused to ask */ }
}

// v1.10.86 - the update's progress window (components/UpdateOverlay.jsx).
// runUpdateNow (store.js) sends { step, pct } while it runs, { error } when it
// failed, and null to close it. pct null = a moving bar (no real percent).
let progressListener = null;
export const onUpdateProgress = (fn) => { progressListener = fn; return () => { progressListener = null; }; };
export const setUpdateProgress = (state) => { if (progressListener) progressListener(state); };

// v1.10.87 (maintainer) - open the Update window by itself? Once per opening
// of the app (askedThisSession), never for a version the person skipped, and
// never over New Invoice (they may be typing; the menu button still shows it).
export function shouldAskToUpdate(info, { skipped, askedThisSession, view } = {}) {
  if (!info?.updateAvailable || !info.latest) return false;
  if (skipped === info.latest || askedThisSession === info.latest) return false;
  return view !== 'new';
}
