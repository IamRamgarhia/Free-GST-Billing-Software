// Support page (v1.10.80): the payment note in the UPI QR, and the supporters
// tracker the maintainer keeps in supporters.json at the root of the GitHub
// repo. The app and the docs site read that file when online; editing it on
// GitHub updates every copy, no release needed. It comes from the internet, so
// everything in it is checked before it is shown (parseSupporters).

export const REPO_URL = 'https://github.com/IamRamgarhia/Free-GST-Billing-Software';
// v1.10.88 - one share message for every "Share on WhatsApp" / "Tell another
// business" button on the support asks (Support & About, the weekly ask, the
// thank-you cards).
export const SHARE_TEXT = `I make my GST invoices with Free GST Billing Software. It's free, works offline and keeps data on your own computer: ${REPO_URL}`;
export const WHATSAPP_SHARE_URL = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`;

export const SUPPORTERS_URL = 'https://raw.githubusercontent.com/IamRamgarhia/Free-GST-Billing-Software/main/supporters.json';

// The note UPI apps fill in when the QR is scanned, so the maintainer can see
// who paid: "Free GST Billing support - DiceCodes". Kept to letters,
// digits, spaces, "." and "-" (some UPI apps refuse anything else) and to 50
// characters, which every app accepts.
const NOTE_BASE = 'Free GST Billing support';
export const upiNote = (businessName = '') => {
  const name = String(businessName || '').replace(/[^A-Za-z0-9 .-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!name) return NOTE_BASE;
  return `${NOTE_BASE} - ${name}`.slice(0, 50).trim();
};

const num = (v, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};
const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

// The tracker as the page may show it, or null when the file is missing or
// not usable. Anything unexpected is left out rather than shown.
export const parseSupporters = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const total = num(raw.totalReceived, 1e10);
  if (total === null) return null;
  const supporters = num(raw.supporters, 1e7);
  const goalAmount = num(raw.goal?.amount, 1e10);
  const updated = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.updated || '')) ? raw.updated : '';
  return {
    totalReceived: Math.round(total),
    supporters: supporters === null ? null : Math.floor(supporters),
    goal: goalAmount ? { amount: Math.round(goalAmount), label: text(raw.goal.label, 80) } : null,
    thanks: (Array.isArray(raw.thanks) ? raw.thanks : []).map((n) => text(n, 60)).filter(Boolean).slice(-2000), // newest are last
    // v1.10.83 - each supporter with what they gave (scripts/add-supporter.mjs
    // keeps it). Older files have names only; the page then lists those.
    people: (Array.isArray(raw.people) ? raw.people : [])
      .filter((p) => p && typeof p === 'object')
      .map((p) => ({ name: text(p.name, 60), amount: num(p.amount, 1e9), date: /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '')) ? p.date : '' }))
      .filter((p) => p.name && p.amount !== null)
      .map((p) => ({ ...p, amount: Math.round(p.amount) }))
      .slice(-2000),
    updated,
  };
};

// The Dashboard's support card (SupportNudge): shown once a business has made
// a few invoices. v1.10.88 (maintainer) - WEEKLY, was daily: it shows on one
// day, then not again for 7 days. state = { shownOn: 'YYYY-MM-DD' (the day it
// last came up), hiddenOn: 'YYYY-MM-DD' ("Not now"), snoozedUntil: ms ("Hide
// for 30 days"), never } - never was the old "Don't show again" (before
// v1.10.80) and is still honoured. A happy moment (utils/happyMoments.js)
// shows whatever this says.
export const SUPPORT_NUDGE_MIN_INVOICES = 10;
export const SNOOZE_DAYS = 30; // v1.10.88: the card is weekly now, so a 7-day snooze meant nothing
export const NUDGE_EVERY_DAYS = 7;
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
// True when the card may come up today: never shown, shown earlier today, or
// last shown (or hidden, for state saved before v1.10.88) 7 or more days ago.
export const nudgeWeekDue = (state = {}, now = new Date()) => {
  const last = state.shownOn || state.hiddenOn;
  const today = localDay(now);
  if (!last || last === today) return true;
  const gap = daysBetween(last, today);
  return !Number.isFinite(gap) || gap >= NUDGE_EVERY_DAYS || gap < 0;
};
export const shouldShowSupportNudge = (invoiceCount, state = {}, now = new Date()) => {
  if (invoiceCount < SUPPORT_NUDGE_MIN_INVOICES || state.never) return false;
  if (state.hiddenOn === localDay(now)) return false;
  if (Number(state.snoozedUntil) > now.getTime()) return false;
  return nudgeWeekDue(state, now);
};
