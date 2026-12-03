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
  version: '1.10.88',
  screens: {
    dashboard: [
      'Receive payment button: record a payment without leaving the Dashboard',
      'Tick overdue invoices and Send reminders: one WhatsApp per client lists them all',
      'New Invoice now sits at the right of the Invoices / Cancelled / Trash row',
      'Online sellers: scan a returned parcel and click RTO / return (switch it on in Features)',
    ],
    new: [
      'Drag a line by its grip (⋮⋮) to move it, or press Alt+Up / Alt+Down on the grip',
      'Pick a client who owes you: a chip shows how much and opens their unpaid bills',
      "Under a line: the last rate you billed this client (click Use) and the stock left",
      'Removed a line by mistake? Click Undo in the message',
      'Ctrl + Shift + D copies the line you are in, just below it',
    ],
    clients: [
      'Credit days: new invoices for this client get a due date that many days later',
      'Rarely used boxes are under Advanced options at the bottom of the client form',
      "Record payment on a client's card opens the receipt right here",
    ],
    receipts: [
      "Settle oldest first: one payment pays the client's oldest unpaid bills first",
      'With two or more bank accounts, pick the account the money went into',
      'Deleting a receipt can take its payment off the invoice too, with Undo',
      'The payment mode starts on the way you were paid last time',
    ],
    recurring: [
      'Generate all due makes every due invoice in one go, with Print and WhatsApp',
      'The bell reminds you 3 days before a recurring invoice is made',
    ],
    inventory: [
      'Batch and expiry for medicines: switch it on in Settings, Features',
      'Kits: tick Kit: sell from its items, and selling a kit takes its items from stock',
      '13-digit GS1 product codes now print as EAN-13 barcodes on labels',
    ],
    purchases: [
      'A purchase bill opens as a full page, with a large Total payable at the bottom',
      'Tick TDS deducted and pick Payment for: the app finds the section and rate',
      "Each line has an MRP box; a new MRP updates the product's MRP too",
      'Tick bills to Mark paid, print, export or delete them together (with Undo)',
      'A new supplier name on a bill shows Save as a supplier',
    ],
    suppliers: [
      'Add an opening balance to a supplier: You owe them or They owe you, as on a date',
      "Pay an opening balance with the green ₹ button on the supplier's row",
    ],
    expenses: [
      'The Vendor box lists past vendors and fills their category, GST % and GSTIN',
      "Duplicate (in the row's ⋯ menu) copies an expense dated today, for rent or salary",
      'Tick expenses to Mark paid, print, export or delete them together',
      'Deleted one by mistake? Click Undo in the message',
    ],
    cashbook: [
      'New Accounts tab: cash in hand and each bank account, with its balance today',
      "Move money: deposit, withdraw, bank to bank, and the owner's money in or out",
      'Set an opening balance for each account, and see a ledger for any dates',
      'Deleted an entry by mistake? Click Undo in the message',
    ],
    reports: [
      'Overview: the whole business on one page, with Compare with last year',
      'Balance sheet as on any date, and Cash flow for cash and each bank account',
      'Check my books lists what to fix, with a button to each place',
      "Product Performance: download a month's item sales in Excel, matching GSTR-1",
      'TDS & TCS: a quarterly TDS summary for your CA, in Excel or CSV',
    ],
    filing: [
      'See all (N) on the red and amber boxes lists every problem, with Open to fix it',
      'The GSTR-1 file no longer has invoices refused for their value',
      'GSTR-3B: a note says the portal fills Table 3 from your GSTR-1 and locks it',
    ],
    settings: [
      'A search box at the top finds any setting by a word, like PAN or backup',
      'New Invoices tab: number format, terms, tax rates and round off in one place',
      'Print & PDF: one Invoice design card, Row spacing and Signature on invoices',
      'Features, Reminders: tick which reminders the bell shows',
      'Appearance: a Dark mode switch and accessibility switches',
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
