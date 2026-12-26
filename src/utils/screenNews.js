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
  version: '1.10.90',
  screens: {
    new: [
      "Use a client's unused credit note on this invoice: the app offers it at the top",
      'Split one payment into cash, UPI and card; add an agent or executive to the invoice',
      'Your fields: your own boxes on the invoice and on each line, printed if you want',
      'First PDF: choose Downloads only, or also keep a copy in Saved Invoices',
    ],
    dashboard: [
      'Counter: quick walk-in billing with a big cart (Retail shop and Restaurant)',
      "A credit note's ⋯ menu: Use on an invoice, and Remove from invoice",
      'Faster with thousands of invoices',
    ],
    purchases: [
      'Debit note without a purchase bill: Returns -> New debit note',
      'Return phones to the supplier by IMEI: tick the serials going back',
    ],
    reports: [
      'IMEI / serial: what is in stock, sold or returned, for each serial',
      'Agent commission report, and faster reports with large books',
    ],
    clients: [
      'Client groups, and your own fields on each client',
      'Export clients to CSV',
      'With two businesses, each keeps its own clients',
    ],
    products: [
      'With two businesses, each keeps its own products and its own stock',
      'Selling in one business no longer changes the other business\'s stock',
    ],
    suppliers: [
      'Search box, and CSV import and export',
      'With two businesses, each keeps its own suppliers',
    ],
    settings: [
      'Easier to use: rarely needed settings sit under More options',
      'Staff logins: a PIN for each staff member, and you tick what they may do',
      'Your fields: ready-made sets for your business (pharma, hotel, petrol pump...)',
      'Data & Backups: daily backups by year and month; a backup folder for each company',
      'App & updates: update a PC with no internet from a downloaded file',
    ],
    support: [
      'Report a problem: fills in the details for you, private details removed',
      'The problem log shows only recent problems, one line each',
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
