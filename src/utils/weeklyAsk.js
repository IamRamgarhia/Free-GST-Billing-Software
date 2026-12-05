// v1.10.88 - the weekly "star or support" ask (components/WeeklyAsk.jsx), which
// replaced the slim StarBanner line. Maintainer: "do it weekly as a modal when
// user open the app they should see did you give us rating or support with upi
// every week once on morning".
// - At most once a week, on the first opening in the morning (5:00-12:00 local
//   time); a week with no morning opening shows it the next morning it opens.
// - Never on the first day the app is used in this browser.
// - "Already did" stops the star part; the support-only ask then comes monthly.
// - On a day it showed, the Dashboard's support cards wait for the next day.
// state (localStorage, mirrored by utils/prefsMirror.js):
//   { firstDay, shownOn: 'YYYY-MM-DD', starDone: bool }
import { localDay } from './supporters.js';

export const ASK_KEY = 'freegstbill_weeklyAsk';
const OLD_STAR_KEY = 'freegstbill_starBanner'; // the StarBanner's state, before v1.10.88
export const ASK_EVENT = 'freegstbill:weekly-ask';
export const ASK_EVERY_DAYS = 7;
export const ASK_STARRED_EVERY_DAYS = 30;
export const MORNING_FROM = 5;
export const MORNING_TO = 12;

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// Pure: may the ask show now?
export const askDue = (state = {}, now = new Date()) => {
  const today = localDay(now);
  if (!state.firstDay || state.firstDay >= today) return false; // never on day one
  const hour = now.getHours();
  if (hour < MORNING_FROM || hour >= MORNING_TO) return false;
  if (!state.shownOn) return true;
  const gap = daysBetween(state.shownOn, today);
  return !Number.isFinite(gap) || gap < 0 || gap >= (state.starDone ? ASK_STARRED_EVERY_DAYS : ASK_EVERY_DAYS);
};

const readJson = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
};

// The saved state; the first call in a new browser stores today as the first
// day. Someone who had the old StarBanner keeps their first day and "starred".
export const readAsk = (now = new Date()) => {
  const s = readJson(ASK_KEY);
  if (s.firstDay) return s;
  const old = readJson(OLD_STAR_KEY);
  const firstDay = Number(old.firstSeen) > 0 ? localDay(new Date(Number(old.firstSeen))) : localDay(now);
  const next = { ...s, firstDay, starDone: !!old.done || !!s.starDone };
  writeAsk(next);
  return next;
};
export const writeAsk = (v) => { try { localStorage.setItem(ASK_KEY, JSON.stringify(v)); } catch { /* private mode */ } };

// True when the ask showed today, or is due and still waiting for a clear
// screen: either way the Dashboard's support cards stay away today.
export const askHoldsToday = (now = new Date()) => {
  const s = readJson(ASK_KEY);
  // http: = the app on this PC (a paired phone uses https; isPcPage in utils/share.js).
  return s.shownOn === localDay(now) || (globalThis.location?.protocol === 'http:' && askDue(s, now));
};
