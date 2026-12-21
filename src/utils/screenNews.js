// v1.10.88 - "New on this screen": after an update, the first time a screen
// that changed is opened, a small window lists what is new there
// (components/ScreenNews.jsx). Once per screen per version in this browser,
// never on the first day the app is used (a new user has nothing "new").
//
// EVERY RELEASE: update this file. Set `version` to the new version and write
// 2-5 short bullets for each screen the release changes (plain shop-owner
// words, at most 90 characters, the most useful first). Leave out screens
// that did not change. Keys are the menu ids in App.jsx. A `version` that is
// not the running version shows nothing, so an old list never shows twice.
// (docs/RELEASE_CHECKLIST.md has this step.)
//
// state (localStorage, mirrored by utils/prefsMirror.js):
//   { version: '1.10.88', seen: ['dashboard', ...], off: bool }
// `off` is Settings -> Appearance -> "Show what's new on each screen".

export const SCREEN_NEWS_KEY = 'freegstbill_screenNews';

export const SCREEN_NEWS = {
  version: '1.10.89',
  screens: {
    new: [
      'Customise is now in the top bar: one window, a tab for each part, a live preview',
      "Only the options your kind of business uses show; tick more in Customise",
      'Write your own terms, then click Save these terms for later',
      'Right-click a word underlined in red to correct its spelling',
      "A line's discount opens with + Discount, to keep the lines short",
    ],
    dashboard: [
      'Tick one invoice and click Download PDF, or use Download PDF in its ⋯ menu',
      'Tick two or more for one merged PDF or a ZIP of separate PDFs',
    ],
    clients: [
      'Add Client fits the screen: no scrolling to reach Save',
      'A drug licence number under Advanced options, printed under the GSTIN',
    ],
    purchases: [
      'Saving a bill saves its new supplier too',
      'Imported bills show straight away, and skipped ones are named',
    ],
    suppliers: [
      'Suppliers typed on older bills: add them all with one click',
      'A drug licence number box for each supplier, for medicine businesses',
    ],
    expenses: [
      'Type your own category name in the Category box',
      'The app tells you when an expense will not reduce a bank or cash balance, and why',
    ],
    settings: [
      'Preview invoice, beside Save all changes: see your changes without leaving Settings',
      'Each business keeps its own type, features, print style and terms',
      'Print & PDF, Signature on invoices: signature and stamp with the note, or the note only',
      'New invoice design: Compact GST, for A4 and A5',
      'Drug licence number for your business, clients and suppliers',
    ],
  },
};

// Pure: what to show on `screen` now, and the state to save with it.
// null = nothing to do. On the first day the app is used, this version's
// screens all count as seen (items: null), so a new user never gets them.
export const screenNewsDue = (state, screen, { firstDay, today, appVersion }, news = SCREEN_NEWS) => {
  const s = state && typeof state === 'object' && !Array.isArray(state) ? state : {};
  if (s.off || news.version !== appVersion) return null;
  if (!firstDay || firstDay >= today) {
    return s.version === news.version ? null : { items: null, state: { ...s, version: news.version, seen: Object.keys(news.screens) } };
  }
  const seen = s.version === news.version && Array.isArray(s.seen) ? s.seen : [];
  const items = news.screens[screen];
  if (!items?.length || seen.includes(screen)) return null;
  return { items, state: { ...s, version: news.version, seen: [...seen, screen] } };
};

export const readScreenNews = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SCREEN_NEWS_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
};
export const writeScreenNews = (v) => { try { localStorage.setItem(SCREEN_NEWS_KEY, JSON.stringify(v)); } catch { /* private mode */ } };
export const screenNewsOn = () => !readScreenNews().off;
export const setScreenNewsOn = (on) => { writeScreenNews({ ...readScreenNews(), off: !on }); return on; };
