// v1.10.88 - "happy moments": right after something good happens (the first
// GSTR-1 file, 100 invoices, a backup restored, the books closed) the
// Dashboard's support card shows once with a short thank-you line instead of
// the weekly one. Each moment at most once per browser. State in localStorage
// (mirrored by utils/prefsMirror.js): { [moment]: 'pending' | 'done' }.
export const HAPPY_KEY = 'freegstbill_happyMoments';
export const HAPPY_EVENT = 'freegstbill:happy-moment';

export const MOMENTS = {
  gstr1: { title: 'Your first GSTR-1 file is ready', line: 'That was a whole return prepared with the app. If it saved you money, any amount by UPI keeps it free for everyone.' },
  invoices100: { title: "You've made 100 invoices with the app", line: 'If it saved you money, any amount by UPI keeps it free for everyone.' },
  restore: { title: 'Your backup is back', line: 'Glad nothing was lost. If the app has saved you time and money, any amount by UPI keeps it free for everyone.' },
  booksClosed: { title: 'The books are closed for the period', line: 'Another period done with the app. If it saved you money, any amount by UPI keeps it free for everyone.' },
};

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(HAPPY_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
};
const write = (v) => { try { localStorage.setItem(HAPPY_KEY, JSON.stringify(v)); } catch { /* private mode */ } };

// Marks a moment as waiting to be shown; a moment already seen is never shown again.
export const record = (moment) => {
  const state = read();
  if (!MOMENTS[moment] || state[moment]) return false;
  write({ ...state, [moment]: 'pending' });
  try { window.dispatchEvent(new Event(HAPPY_EVENT)); } catch { /* not in a browser */ }
  return true;
};

// The first moment waiting to be shown, or null.
export const pending = () => {
  const state = read();
  return Object.keys(MOMENTS).find((m) => state[m] === 'pending') || null;
};

export const dismiss = (moment) => {
  const state = read();
  if (state[moment] === 'pending') write({ ...state, [moment]: 'done' });
};
