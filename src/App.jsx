import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { PanelLeftOpen, PanelLeftClose, Home, FileText, Settings, Plus, Users, Package, BarChart3, Wallet, RefreshCw, Receipt, BookOpen, Moon, Sun, Download, X, ShoppingCart, ChevronDown, Building2, Pencil, HelpCircle, Search, Command, Bell, Calculator, Menu, Heart, Banknote, Truck, Contact, Wrench, Bug, Store } from 'lucide-react';
import { getAllProfilesWithHidden, getProfile, switchBusiness, getEnabledModules, getMenuOrder, getMenuHidden, getMenuDots, onMenuChanged, getAllBills, getAllProducts, getAllRecurring, getStockAlertSettings, runUpdateNow, getLockStatus, visibleProfiles, hasHiddenProfiles, openHiddenCompanies, isOpenedHidden, DATA_SAVED_EVENT, getBusinessType, setEnabledModules } from './store';
import { counterSwitchPatch, isCounterType } from './utils/counter'; // v1.10.90 (#288 counter)
import { slimSavedPictures } from './utils/slimPictures'; // v1.10.90 (ERR-122)
import { isModuleEnabled, localToday, DOCS_URL, trackedStock, businessKeyOf } from './utils';
import { orderedMenu } from './utils/businessTypes';
import SidebarMenu, { NavDot } from './components/SidebarMenu';
import MenuCustomise, { onOpenCustomiseMenu } from './components/MenuCustomise';
import { hiddenItems } from './utils/menuGroups';
import { findAttention, menuDots, rollupDot, readFiledMarks, readNewSeen, markNewSeen, NEW_IN } from './utils/attention';
// v1.10.88 (#229) - expiry reminders, only with Settings -> Features -> Batch and expiry on.
import { getAllPurchases, getAllDebitNotes, getMeta } from './store';
import { batchesOn } from './components/useBatchStock';
import { ExpiryNotices } from './components/BatchFields';
import { getPrintSettings } from './utils/printSettings';
import { THEME_KEY, THEME_EVENT } from './utils/appLook';
import { spotlight } from './utils/spotlight';
import { notifyUpdate, canAskToNotify, askToNotify, shouldAskToUpdate } from './utils/updateNotice';
// v1.10.4 — Route-level lazy loading. Prior App.jsx synchronously
// imported all 12 views (~15k LOC combined), so a first-paint on
// Dashboard downloaded and parsed GSTReturns (1952), InvoiceGenerator
// (2409), IncomeTax (1038), SettingsView (1479), PrintSettings (1294)
// etc. before the user even asked for them.
//
// Now:
//  - Dashboard stays eager — it's the default landing route.
//  - InvoiceGenerator stays eager — new-invoice is the primary action
//    reachable from Ctrl+K / manifest shortcut / big blue button.
//  - Every other view is React.lazy → own Vite chunk → fetched on
//    first navigation only. Suspense fallback is a lightweight spinner.
// Result: smaller initial JS payload; each heavy view chunk-caches
// once fetched.
import Dashboard from './components/Dashboard';
import InvoiceGenerator from './components/InvoiceGenerator';
import ToastContainer, { toast } from './components/Toast';
import UpdateOverlay from './components/UpdateOverlay';
import { releaseNoteTitles } from './utils/changelog';
import ErrorBoundary from './components/ErrorBoundary';
import ApiProblemBanner from './components/ApiProblemBanner';
import TempFolderBanner from './components/TempFolderBanner';
import ReportProblemDialog from './components/ReportProblemDialog';
import ConfirmModalContainer, { promptAction } from './components/ConfirmModal';
import WelcomeGuide from './components/WelcomeGuide';
import { WhatsNewAfterUpdate, SEEN_KEY as WHATS_NEW_SEEN_KEY } from './components/WhatsNewSlides';
const SettingsView = lazy(() => import('./components/SettingsView'));
// v1.10.86 - loaded on first Ctrl+K (it carries the How do I… list and the help index).
const QuickSearch = lazy(() => import('./components/QuickSearch'));
const QuickAdd = lazy(() => import('./components/QuickAdd'));
const ClientsView = lazy(() => import('./components/ClientsView'));
const InventoryView = lazy(() => import('./components/InventoryView'));
const ReportsView = lazy(() => import('./components/ReportsView'));
const ExpenseTracker = lazy(() => import('./components/ExpenseTracker'));
const RecurringInvoices = lazy(() => import('./components/RecurringInvoices'));
const ReceiptVoucher = lazy(() => import('./components/ReceiptVoucher'));
const CashBook = lazy(() => import('./components/CashBook'));
const GSTReturns = lazy(() => import('./components/GSTReturns'));
const IncomeTax = lazy(() => import('./components/IncomeTax'));
const PurchaseBills = lazy(() => import('./components/PurchaseBills'));
// v1.10.90 - Staff & salary (#298) and Job work (#297), off until switched on in Settings -> Features.
const StaffSalary = lazy(() => import('./components/StaffSalary'));
const JobWork = lazy(() => import('./components/JobWork'));
const CounterBilling = lazy(() => import('./components/CounterBilling')); // v1.10.90 (#288 counter)
const SupportView = lazy(() => import('./components/SupportView'));
import WeeklyAsk from './components/WeeklyAsk';
import ScreenNews from './components/ScreenNews';
import { ADD_BUSINESS_KEY } from './utils/settingsIndex';
import AppFooter from './components/AppFooter';
import OfflineModeButton from './components/OfflineModeButton';
import PhonePairButton from './components/PhonePairButton';
import { isOfflineMode } from './utils/offlineMode';
import { startView } from './utils/listPrefs';
import { NEW_PURCHASE_KEY, NEW_PURCHASE_EVENT } from './utils/newPurchase';
import { backupReminder, readBackupCopy, snoozeBackupReminder } from './utils/backupReminder';
import BackupReminder from './components/BackupReminder';
// v1.10.88 - more reminders in the bell, each with a switch in Settings -> Features -> Reminders.
import { findReminders, reminderSignatures, reminderOn, MORE_KINDS } from './utils/attention';
import { getAllClients, getAllReceipts, getAllBankStatements, getReminderSwitches } from './store';
import ReminderNotices from './components/ReminderNotices';
import HelpButton from './components/HelpButton';
import GearMenu from './components/GearMenu';
import LockButton from './components/LockButton';
import { lockNow, currentStaff } from './utils/appLock';
import { can, canSee, canOpenMenuItem, NO_ACCESS } from './utils/staffAccess';
import { NO_ACCESS_EVENT } from './store';
import { StartingNote } from './components/AppLock';
import { takeSettingsOf, onSwitchElsewhere, BUSINESS_SETTINGS_EVENT } from './utils/businessSwitch';
import { PageBarSlots, fitPageBar } from './components/pageBarSlots';
import { REPO_URL } from './utils/supporters';

const openDocs = () => window.open(DOCS_URL, '_blank', 'noopener,noreferrer');

// v1.10.90 (#292) - AbortSignal.timeout is Chrome / Edge 103+ only. An offline
// Windows 10 PC never updates Edge, and with no WebView2 (it needs internet to
// install) the Setup opens the app in that old Edge: the check threw every
// time and the page said "Starting..." for ever while the server was running.
const timeoutSignal = (ms) => {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
};

// v1.10.4 — Lightweight Suspense fallback shown while a lazy view
// downloads. Purely visual — no data fetching, no state.
function ViewLoading() {
  return (
    <div style={{ padding: '3rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        <span style={{
          display: 'inline-block', width: 14, height: 14, border: '2px solid var(--border)',
          borderTopColor: 'var(--primary)', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }} />
        Loading…
      </div>
    </div>
  );
}

const MENU_BRAND_KEY = 'gst_menuBrand';
// v1.10.88 (#260) - Ctrl+Alt+letter: [screen, the feature it needs, its name].
const ALT_JUMPS = {
  p: ['inventory', 'inventory', 'Products'],
  b: ['purchases', 'purchases', 'Purchases'],
  c: ['cashbook', 'cashBook', 'Cash & bank'],
  r: ['reports', 'reports', 'Reports'],
  e: ['expenses', 'expenses', 'Expenses'],
};

// v1.10.86 - the Control Panel moved into Settings -> App & updates: an old
// ?view=controlpanel link or a saved gst_currentView opens that tab instead.
const fromControlPanel = (view) => {
  if (view !== 'controlpanel') return view;
  try { sessionStorage.setItem('gst_settingsTab', 'section-updates'); } catch { /* storage blocked */ }
  return 'settings';
};

// The screen a tab opens on (v1.10.90: a function, so App can check it is
// one this login may use).
function firstView() {
  // PWA manifest "shortcuts" deep-link in via ?view=X (e.g. right-clicking
  // the pinned taskbar icon → "New Invoice" opens /?view=new). Honour that
  // before falling back to whatever the user was last looking at.
  try {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    // v1.10.74 - 'controlpanel' added so ?view=controlpanel deep links work too.
    const valid = ['dashboard', 'new', 'clients', 'inventory', 'expenses', 'purchases', 'suppliers', 'recurring', 'receipts', 'cashbook', 'reports', 'filing', 'incometax', 'settings', 'controlpanel', 'support', 'staff', 'jobwork', 'counter'];
    if (v && valid.includes(v)) {
      // Strip the query string so a refresh doesn't keep snapping back to
      // the shortcut target — only the *first* navigation honours it.
      window.history.replaceState({}, '', window.location.pathname);
      return fromControlPanel(v);
    }
  } catch { /* sandboxed history API — fall through */ }
  // 'guide' was the built-in User Guide (removed in v1.10.75).
  const last = sessionStorage.getItem('gst_currentView');
  // v1.10.86 - a new tab or window opens on the screen chosen in Customise
  // Dashboard ("Open the app on"); a reload keeps the screen it was on.
  return last && last !== 'guide' ? fromControlPanel(last) : startView();
}

function App() {
  // v1.10.90 (#288) - the staff member using this tab (null = the owner). Fixed
  // while the app is on screen: another PIN reloads it (AppLock.jsx).
  const staff = currentStaff();
  // v1.10.86 - the second first-run window (SetupWizard: business type, paper,
  // language) is gone; the welcome asks the business type itself.
  const [currentView, setViewState] = useState(() => {
    const v = firstView();
    return canSee(staff, v) ? v : 'dashboard';
  });
  // v1.10.90 (#288) - every way to a screen goes through here: a screen this
  // login may not use stays shut, with the reason.
  const setCurrentView = (v) => {
    if (canSee(staff, v)) setViewState(v);
    else toast(NO_ACCESS, 'warning');
  };
  useEffect(() => {
    let last = 0;
    const say = (e) => {
      if (Date.now() - last < 3000) return; // a screen that tried several changes: said once
      last = Date.now();
      toast(e.detail || NO_ACCESS, 'warning');
    };
    window.addEventListener(NO_ACCESS_EVENT, say);
    return () => window.removeEventListener(NO_ACCESS_EVENT, say);
  }, []);
  const [profile, setProfile] = useState(null);
  // v1.10.83 - the menu's own name and logo, as last shown (see `brand` below).
  const [menuBrandCache] = useState(() => {
    try { return JSON.parse(localStorage.getItem(MENU_BRAND_KEY) || 'null'); } catch { return null; }
  });
  useEffect(() => {
    if (!profile) return; // not loaded yet: keep what was there
    try {
      const name = String(profile.businessName || '').trim();
      if (!profile.showInMenu || !name) { localStorage.removeItem(MENU_BRAND_KEY); return; }
      const keep = { showInMenu: true, businessName: name, logo: profile.logo || '' };
      try { localStorage.setItem(MENU_BRAND_KEY, JSON.stringify(keep)); }
      catch { localStorage.setItem(MENU_BRAND_KEY, JSON.stringify({ ...keep, logo: '' })); } // a very large logo: the name at least
    } catch { /* browser storage off: the menu simply waits for the profile */ }
  }, [profile]);
  const [editingBill, setEditingBill] = useState(() => {
    try {
      const saved = sessionStorage.getItem('gst_editingBill');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [themeMode, setThemeMode] = useState(() => {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'dark' || v === 'amoled' ? v : 'light';
  });
  const darkMode = themeMode !== 'light';
  const [showWelcome, setShowWelcome] = useState(false);
  // v1.10.89 (ERR-119) - a browser that has not been through the welcome: until
  // the profile says whether it is needed, the app does not show. On a slow PC
  // the Dashboard used to be on screen for seconds and was then replaced.
  const [firstOpen, setFirstOpen] = useState(() => {
    try { return !localStorage.getItem('freegstbill_onboarded'); } catch { return false; }
  });
  const [serverDown, setServerDown] = useState(false);
  // v1.10.90 (#292) - why the server check keeps failing, shown on the start
  // page after about 30 s so a report says it (the page alone cannot know more).
  const [serverCheckError, setServerCheckError] = useState('');
  const retryTimer = useRef(null);

  const [serverStatus, setServerStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const profileLoaded = useRef(false);
  const [allProfiles, setAllProfiles] = useState([]);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  // Update notification state. Auto-checks GitHub on mount + every 6h.
  // The user can dismiss a specific version (stored in localStorage) so the
  // banner doesn't keep nagging once they've seen it. A NEW version released
  // after that dismissal will re-show the banner.
  // v1.10.87 - the screen open now, for the update check (it runs in a timer).
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;
  const [updateInfo, setUpdateInfo] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [notifyAsked, setNotifyAsked] = useState(false);
  const updateBannerVisible = updateInfo?.updateAvailable
    && localStorage.getItem('freegstbill_dismissedUpdate') !== updateInfo.latest;

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      // The server also skips it when Offline mode is on, but it reads the
      // copy in the data folder, which can lag behind this browser's.
      if (isOfflineMode()) return;
      try {
        const res = await fetch('/api/check-update');
        const data = await res.json();
        if (!cancelled) setUpdateInfo(data);
        // v1.10.84 - and a Windows notification, once per version (if allowed).
        if (!cancelled && data?.updateAvailable && localStorage.getItem('freegstbill_dismissedUpdate') !== data.latest) notifyUpdate(data.latest);
        // v1.10.87 (maintainer) - the Update window (new features, Update Now,
        // Remind me later, Skip this version) opens by itself once per opening
        // of the app; Skip this version stops it for that version. Never over
        // New Invoice, so it cannot interrupt typing (the menu button stays).
        if (!cancelled && shouldAskToUpdate(data, {
          skipped: localStorage.getItem('freegstbill_dismissedUpdate'),
          askedThisSession: sessionStorage.getItem('fgsb_updateAsked'),
          view: currentViewRef.current,
        })) {
          try { sessionStorage.setItem('fgsb_updateAsked', data.latest); } catch { /* private mode */ }
          setShowUpdateModal(true);
        }
      } catch { /* offline — quietly skip */ }
    };
    // First check ~5 seconds after mount so it doesn't fight the initial load.
    const initial = setTimeout(check, 5000);
    // Then re-check every 6 hours while the app is open.
    const interval = setInterval(check, 6 * 60 * 60 * 1000);
    return () => { cancelled = true; clearTimeout(initial); clearInterval(interval); };
  }, []);

  // ---- Notification centre ----
  // Computed from server data on app boot + every 10 minutes; tucked under a
  // bell icon next to dark-mode toggle in the sidebar. Each section is one
  // click away from the relevant page.
  const [notifications, setNotifications] = useState({ overdue: [], dueSoon: [], lowStock: [], filings: [], autoFire: null, recurringDue: [], expiring: [], expired: [], expiryDays: 90, backup: null });
  const [showNotifs, setShowNotifs] = useState(false);
  // v1.10.86 - "New" dots on screens with new features (utils/attention.js
  // NEW_IN), until each is opened once. A new install (no What's new seen,
  // setup not done) starts with all of them seen.
  const [newSeen, setNewSeen] = useState(() => {
    let fresh = false;
    try { fresh = !localStorage.getItem(WHATS_NEW_SEEN_KEY) && getPrintSettings().onboardingComplete !== true; } catch { /* storage blocked */ }
    return readNewSeen(fresh);
  });
  useEffect(() => { setNewSeen(s => markNewSeen(s, currentView)); }, [currentView]);

  // v1.10.62 — reported (#53, @sangwanmail-eng): "Notifications should clear
  // after check."
  //
  // They never did, and the reason is that these are not messages — they are
  // computed live from your data every time the app loads ("3 invoices are
  // overdue", "2 products are low on stock"). There was no notion of having
  // read one, so the badge simply reported what was true and stayed lit
  // forever.
  //
  // Marking them read cannot just hide them, though: if an invoice goes
  // overdue tomorrow you must be told, even if you dismissed yesterday's
  // overdue notice. So dismissal is recorded per section as a SIGNATURE of
  // what was actually shown — the specific invoice numbers, the specific
  // products. Dismissing stores that signature; the section stays quiet only
  // while the signature is unchanged. The moment the underlying facts differ
  // — a new overdue invoice, a different product running low — the signature
  // changes and the alert comes back on its own.
  //
  // Kept in localStorage: it is a per-machine reading preference, not
  // business data, and it must not travel in a backup or sync to another PC.
  const DISMISS_KEY = 'fgsb_dismissedNotifs';
  const [dismissed, setDismissed] = useState(() => {
    try { return JSON.parse(localStorage.getItem(DISMISS_KEY) || '{}'); } catch { return {}; }
  });

  const notifSignatures = useMemo(() => ({
    overdue: notifications.overdue.map(b => b.invoiceNumber || b.id).sort().join('|'),
    dueSoon: notifications.dueSoon.map(b => b.invoiceNumber || b.id).sort().join('|'),
    lowStock: notifications.lowStock.map(p => `${p.id || p.name}:${p.stock ?? ''}`).sort().join('|'),
    filings: notifications.filings.map(f => f.label || f.id || String(f)).sort().join('|'),
    autoFire: notifications.autoFire?.count > 0 ? `autofire:${notifications.autoFire.count}` : '',
    recurringDue: notifications.recurringDue.map(t => `${t.id}:${t.nextDate}`).sort().join('|'),
    expiring: notifications.expiring.map(r => `${r.productId}:${r.batch}:${r.qty}`).sort().join('|'),
    expired: notifications.expired.map(r => `${r.productId}:${r.batch}:${r.qty}`).sort().join('|'),
    ...reminderSignatures(notifications), // v1.10.88
  }), [notifications]);

  // A section counts toward the badge only when it has content AND that
  // content is not the exact thing the user already dismissed.
  // v1.10.88 - and its kind is switched on (Settings -> Features -> Reminders);
  // the red dots use this too.
  const reminderSwitches = getReminderSwitches();
  const modulesNow = getEnabledModules();
  const isLive = (key) => reminderOn(key, reminderSwitches, modulesNow) && !!notifSignatures[key] && dismissed[key] !== notifSignatures[key];

  const notifTotal = (isLive('overdue') ? notifications.overdue.length : 0)
    + (isLive('dueSoon') ? notifications.dueSoon.length : 0)
    + (isLive('lowStock') ? notifications.lowStock.length : 0)
    + (isLive('filings') ? notifications.filings.length : 0)
    + (isLive('autoFire') ? 1 : 0)
    + (isLive('recurringDue') ? notifications.recurringDue.length : 0)
    + (isLive('expiring') ? notifications.expiring.length : 0)
    + (isLive('expired') ? notifications.expired.length : 0)
    + (notifications.backup ? 1 : 0)
    + MORE_KINDS.reduce((n, k) => n + (isLive(k) ? notifications[k].length : 0), 0);

  // How many sections are currently showing something that could be cleared.
  // v1.10.88 - the backup reminder is quieted for 7 days instead (utils/backupReminder.js).
  const dismissableCount = ['overdue', 'dueSoon', 'lowStock', 'filings', 'autoFire', 'recurringDue', 'expiring', 'expired', ...MORE_KINDS]
    .filter(isLive).length + (notifications.backup ? 1 : 0);
  const clearBackupNote = () => setNotifications(n => ({ ...n, backup: null }));

  const markAllNotifsRead = () => {
    if (notifications.backup) { snoozeBackupReminder(localToday()); clearBackupNote(); }
    const next = { ...dismissed, ...notifSignatures };
    setDismissed(next);
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  // v1.10.86 - the bell and the menu's red dots both come from findAttention
  // (utils/attention.js). Looked at on start, on every screen change, a moment
  // after a bill / product / template / purchase is saved, and every 10 min.
  const profileRef = useRef(null);
  profileRef.current = profile;
  const profileKey = `${profile?.gstin || ''}|${profile?.businessName || ''}`;
  // v1.10.91 (#332) - each look reads every invoice, product and template; on
  // big books every screen change made the app read them all again. A screen
  // change looks again after a minute at most (a save still looks at once).
  const bellLooked = useRef({ at: 0, key: '' });
  useEffect(() => {
    let cancelled = false;
    let saveTimer = null;
    const compute = async () => {
      try {
        const [bills, products, stockAlertCfg, templates] = await Promise.all([
          getAllBills().catch(() => []),
          getAllProducts().catch(() => []),
          getStockAlertSettings().catch(() => ({ enabled: true, threshold: 5 })),
          getAllRecurring().catch(() => []),
        ]);
        const batches = batchesOn()
          ? { purchases: await getAllPurchases().catch(() => []), debitNotes: await getAllDebitNotes().catch(() => []) } : null;
        // v1.10.88 - what the newer reminders need, read only for the kinds switched on.
        const modules = getEnabledModules();
        const want = (k) => reminderOn(k, getReminderSwitches(), modules);
        const [purchases, clients, receipts, statements] = await Promise.all([
          batches?.purchases || (want('tdsDeposit') || want('tdsReturn') ? getAllPurchases().catch(() => []) : []),
          want('creditLimit') ? getAllClients().catch(() => []) : [],
          want('creditLimit') ? getAllReceipts().catch(() => []) : [],
          want('bankLines') && isModuleEnabled('cashBook', modules) ? getAllBankStatements().catch(() => []) : [],
        ]);
        if (cancelled) return;
        // Local dates: toISOString() is UTC (yesterday in India until 05:30),
        // while the server stamps lastRecurringAutoFire with its local date.
        const today = localToday();
        const prof = profileRef.current;
        const { overdue, dueSoon, lowStock, filings, recurringDue, expiring, expired } = findAttention({
          bills, products, stockCfg: stockAlertCfg, templates, profile: prof, filed: readFiledMarks(prof), batches,
        });
        // Recurring auto-fire breadcrumb — set by server.js processDueRecurring().
        // Only "fresh" (today's) auto-fires count as a notification; older ones
        // would otherwise stay sticky forever.
        let autoFire = null;
        try {
          const r = await fetch('/api/meta/lastRecurringAutoFire');
          if (r.ok) {
            const j = await r.json();
            if (j.value && j.value.date === today && j.value.count > 0) autoFire = j.value;
          }
        } catch { /* fine */ }
        // v1.10.88 - no backup copy off this computer for 7 days.
        // (v1.10.88 - unless switched off in Settings -> Features -> Reminders.)
        const backup = want('backup') ? backupReminder(readBackupCopy(today), today) : null;
        const more = findReminders({ bills, templates, clients, receipts, purchases, statements, modules, profile: prof });
        if (cancelled) return;
        // Stamped only once shown (review): a look cut short by a screen change must not skip the next one.
        bellLooked.current = { at: Date.now(), key: profileKey };
        setNotifications({ overdue, dueSoon, lowStock, filings, autoFire, recurringDue, expiring, expired, expiryDays: Number(stockAlertCfg?.expiryDays ?? 90), backup, ...more });
      } catch { /* offline / server down — leave previous counts */ }
    };
    if (bellLooked.current.key !== profileKey || Date.now() - bellLooked.current.at > 60 * 1000) compute();
    const interval = setInterval(compute, 10 * 60 * 1000);
    // Not while an invoice is open: its auto-save would redraw the app
    // between keystrokes. Leaving the editor looks again anyway.
    const onSaved = () => { if (currentView === 'new') return; clearTimeout(saveTimer); saveTimer = setTimeout(compute, 1500); };
    window.addEventListener(DATA_SAVED_EVENT, onSaved);
    return () => { cancelled = true; clearInterval(interval); clearTimeout(saveTimer); window.removeEventListener(DATA_SAVED_EVENT, onSaved); };
  }, [currentView, profileKey]); // recompute on view change so the bell stays fresh after the user records a payment

  // ---- Keyboard shortcuts + command palette ----
  // Ctrl+K opens a Spotlight-style command palette; Ctrl+N starts a new
  // invoice from anywhere; Ctrl+/ shows the full shortcuts list. Ctrl+S /
  // Ctrl+P live in InvoiceGenerator (they need invoice-form context). All
  // global handlers also accept Meta (⌘) for macOS users.
  // v1.10.86 - the search itself (results, "How do I…", keyboard) is
  // components/QuickSearch.jsx; it reads invoices, clients and products each
  // time it opens.
  const [showPalette, setShowPalette] = useState(false);
  // v1.10.88 - a window over the current screen (components/QuickAdd.jsx):
  // { kind: 'receipt', clientName } or { kind: 'client' }.
  const [quickAdd, setQuickAdd] = useState(null);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showReport, setShowReport] = useState(false); // v1.10.90 (support) - Report a problem

  // v1.10.69 - see runUpdateNow() in store.js for why this is no longer a link.
  const [updating, setUpdating] = useState(false);
  // v1.10.86 - the progress window (UpdateOverlay) shows the steps and any
  // error; on success the page reloads on the new version by itself.
  const handleUpdateNow = async () => {
    setUpdating(true);
    setShowUpdateModal(false);
    const result = await runUpdateNow();
    setUpdating(false);
    if (result.hint) toast(result.error, 'info', 10000);
  };

  const dismissUpdate = () => {
    if (updateInfo?.latest) {
      localStorage.setItem('freegstbill_dismissedUpdate', updateInfo.latest);
      // v1.10.6 — audit L10: was `setUpdateInfo(prev => prev ? { ...prev }
      // : prev)` "to trigger re-render". No-op — `setShowUpdateModal(false)`
      // below already re-renders, and `updateBannerVisible` reads
      // localStorage every render so the new dismissal is picked up.
    }
    setShowUpdateModal(false);
  };

  // Check if server is running — continuously monitors
  useEffect(() => {
    let cancelled = false;
    // v1.10.73 - a busy or older PC can take a few seconds to answer. One
    // slow reply used to replace the whole app with "Needs a Quick Start"
    // mid-invoice. Once the app has loaded, it now takes 3 missed checks in a
    // row (about 15 s) before saying the app is not running; before the first
    // load it still says so straight away.
    let misses = 0;

    const checkServer = async () => {
      try {
        // v1.10.84 - is the app's server really running? A GET can be answered
        // by the offline copy (the api-cache), so with the server stopped the
        // app showed old data with a green "running" dot. HEAD reaches the
        // server or fails.
        const live = await fetch('/api/profile', { method: 'HEAD', cache: 'no-store', signal: timeoutSignal(8000) });
        if (live.ok) {
          if (cancelled) return;
          // v1.10.91 (#332) - only once the books have opened: a server that
          // answers "here" but cannot give the business kept resetting this,
          // so the start screen went round for ever and never showed why.
          if (profileLoaded.current) misses = 0;
          setServerDown(false);
          setServerCheckError('');
          setServerStatus('online');
          if (!profileLoaded.current) {
            const res = await fetch('/api/profile', { signal: timeoutSignal(8000) });
            if (!res.ok) throw new Error('not ok');
            const p = await res.json();
            profileLoaded.current = true; // only now: a reply cut short is asked again
            misses = 0;
            // v1.10.89 (#279) - this business's own settings. v1.10.91 (#332):
            // the first screen waits 5 s for them at most; they follow when ready.
            await Promise.race([takeSettingsOf(p), new Promise((r) => setTimeout(r, 5000))]);
            setProfile(p);
            // v1.10.90 (ERR-122) - older pictures too big for an invoice, made smaller once.
            // (#288) Left to the owner or a login with Settings: the server refuses others.
            if (can(currentStaff(), 'settings')) slimSavedPictures().then((slim) => { if (slim && !cancelled) setProfile(slim); })
              .catch((e) => console.warn('Could not make the older pictures smaller:', e?.message || e));
            if (!p.businessName && !localStorage.getItem('freegstbill_onboarded')) {
              setShowWelcome(true);
            }
            setFirstOpen(false);
          }
          return;
        }
        throw new Error(`HTTP ${live.status}`);
      } catch (err) {
        if (cancelled) return;
        misses += 1;
        if (misses >= 6) setServerCheckError(`${err?.name || 'Error'}: ${err?.message || err}`);
        if (!profileLoaded.current || misses >= 3) {
          setServerDown(true);
          setServerStatus('offline');
        }
      }
    };

    checkServer();
    // Keep checking every 5 seconds (fast when down, normal heartbeat when up)
    retryTimer.current = setInterval(checkServer, 5000);

    return () => {
      cancelled = true;
      if (retryTimer.current) clearInterval(retryTimer.current);
    };
  }, []);

  // v1.10.83 - the "Install as Desktop App" banner is gone. The browser icon
  // it made opens only a browser window: it cannot start the app's server, so
  // after a restart it showed "Needs a Quick Start". The installers' own
  // Free GST Billing icon starts the server and opens the app.

  useEffect(() => {
    sessionStorage.setItem('gst_currentView', currentView);
  }, [currentView]);

  useEffect(() => {
    if (editingBill) {
      // _printOnOpen is a one-shot request; a refresh must not print again.
      const { _printOnOpen, ...toKeep } = editingBill;
      sessionStorage.setItem('gst_editingBill', JSON.stringify(toKeep));
    } else {
      sessionStorage.removeItem('gst_editingBill');
    }
  }, [editingBill]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    if (themeMode === 'amoled') document.documentElement.setAttribute('data-amoled', 'true');
    else document.documentElement.removeAttribute('data-amoled');
    localStorage.setItem(THEME_KEY, themeMode);
    // v1.10.88 - Settings -> Appearance has a Theme switch too (utils/appLook.js).
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: themeMode }));
    // v1.10.85 - the Windows Setup's window turns its title bar dark too.
    try { window.chrome?.webview?.postMessage(`theme:${darkMode ? 'dark' : 'light'}`); } catch { /* not the Setup's window */ }
  }, [themeMode, darkMode]);

  // v1.10.88 - the Theme switch in Settings -> Appearance.
  useEffect(() => {
    const onTheme = (e) => {
      const d = e.detail;
      if (d === 'light' || d === 'dark' || d === 'amoled') setThemeMode(d);
      else setThemeMode(d ? 'dark' : 'light');
    };
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  // Load all saved business profiles
  useEffect(() => {
    if (serverStatus === 'online') {
      getAllProfilesWithHidden().then(setAllProfiles).catch(() => {});
    }
    // v1.10.85 (#125) - Settings hid or showed a company.
    const reload = () => getAllProfilesWithHidden().then(setAllProfiles).catch(() => {});
    window.addEventListener('fgsb:profiles-changed', reload);
    return () => window.removeEventListener('fgsb:profiles-changed', reload);
  }, [serverStatus]);

  // v1.10.85 - a save refused because the books are closed for its date:
  // the server's reason, once, whatever screen it came from.
  useEffect(() => {
    const say = (e) => toast(e.detail?.error || 'The books are closed for that date (Settings -> Data).', 'error');
    window.addEventListener('fgsb:period-locked', say);
    return () => window.removeEventListener('fgsb:period-locked', say);
  }, []);

  // Close profile menu on outside click
  useEffect(() => {
    if (!showProfileMenu) return;
    const handler = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showProfileMenu]);

  // v1.10.85 (#125) - companies hidden behind their own PIN stay out of the
  // list until it is typed; a switch elsewhere hides them again.
  const shownProfiles = visibleProfiles(allProfiles);
  const anyHidden = hasHiddenProfiles(allProfiles);
  const openHidden = async () => {
    setShowProfileMenu(false);
    const pin = await promptAction({ title: 'Open a hidden business', message: 'Type the PIN of the business you want to open.', inputType: 'password', placeholder: '6 or 8 digits', confirmLabel: 'Open' });
    if (!pin) return;
    try {
      const ids = await openHiddenCompanies(pin.trim());
      const list = await getAllProfilesWithHidden();
      setAllProfiles(list);
      const first = visibleProfiles(list).find((p) => p.id === ids[0]);
      if (first) await handleSwitchProfile(first);
    } catch (e) {
      toast(e?.body?.code === 'wait' ? `Too many wrong tries. Wait ${e.body.wait} seconds.` : 'That PIN does not open a business.', 'error');
    }
  };

  // v1.10.89 - Settings open on one business starts again when the menu, or
  // another tab, opens another: its form would save the old one over the new.
  const [switches, setSwitches] = useState(0);
  useEffect(() => onSwitchElsewhere(async () => {
    setProfile(await getProfile());
    setSwitches((n) => n + 1);
  }), []);
  // v1.10.90 (#326) - a business given its own invoice numbering by the
  // update (server.js assignOwnSeries) is told once, the first time it opens.
  useEffect(() => {
    const key = businessKeyOf(profile);
    const seen = `fgsb.autoPrefixSeen.${key}`;
    if (!key || localStorage.getItem(seen)) return;
    getMeta('autoPrefixNotice').then((notice) => {
      const prefix = notice?.[key];
      if (!prefix) return;
      localStorage.setItem(seen, '1');
      toast(`${profile.businessName || 'This business'} now numbers its invoices on its own, starting ${prefix}, so they never mix with your other business. Change the prefix in Settings, Invoice number format.`, 'info', 12000);
    }).catch(() => {});
  }, [profile]);
  const handleSwitchProfile = async (bp) => {
    setShowProfileMenu(false);
    try {
      const loaded = await switchBusiness(bp);
      await takeSettingsOf(loaded); // v1.10.89 (#279) - its own type, features, print style and terms
      setProfile(loaded);
      setSwitches((n) => n + 1);
    } catch {
      toast(`Could not switch to ${bp.businessName}. Nothing was changed; try again.`, 'error');
    }
  };

  // A restart while a hidden company was open must not reopen it: move to the
  // first company that is not hidden. Once, on the first list from the server
  // (review: run on every switch, a stale `isActive` kept switching for ever).
  const hiddenStartChecked = useRef(false);
  useEffect(() => {
    if (hiddenStartChecked.current || !allProfiles.length) return;
    hiddenStartChecked.current = true;
    if (!allProfiles.some((p) => p.hidden && p.isActive && !isOpenedHidden(p.id))) return;
    const fallback = shownProfiles.find((p) => !p.hidden);
    if (fallback) handleSwitchProfile(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProfiles]);

  // v1.10.66 (#64 item 1) — identifies the active business for the screens
  // keyed on it below. GSTIN first, the same rule belongsToProfile() uses to
  // decide which records a business owns; the name covers a business that has
  // no GSTIN yet.
  const businessKey = String(profile?.gstin || profile?.businessName || '').trim().toUpperCase();

  // v1.10.66 (#59) — on a phone the sidebar is a slide-in menu. It closes as
  // soon as something in it is chosen, so picking a page never leaves the menu
  // covering the page that was just asked for. Opening the business list is
  // the one exception: that choice is not finished yet.
  const [navOpen, setNavOpen] = useState(false);
  const closeNavAfterPick = (e) => {
    const picked = e.target.closest('button');
    // v1.10.86 - nor opening / closing a menu group or arranging the menu.
    if (picked && !picked.classList.contains('profile-switcher-btn') && !picked.hasAttribute('data-keep-open')) setNavOpen(false);
  };

  // v1.10.76 - a fresh editor for every invoice opened, so nothing (such as
  // the stock record of the last invoice) carries over to the next one.
  const [editorKey, setEditorKey] = useState(0);
  // v1.10.77 (#84) - sidebar auto-hide (desktop): a slim strip of icons that
  // opens over the page when pointed at, for more room on small screens.
  const [sidebarAutoHide, setSidebarAutoHide] = useState(() => {
    try { return localStorage.getItem('freegstbill_sidebarAutoHide') === '1'; } catch { return false; }
  });
  const toggleSidebarAutoHide = (on) => {
    setSidebarAutoHide(on);
    try { localStorage.setItem('freegstbill_sidebarAutoHide', on ? '1' : '0'); } catch { /* private mode */ }
  };
  const handleNewInvoice = () => {
    if (!can(staff, 'sell')) { toast(NO_ACCESS, 'warning'); return; } // v1.10.90 (#288)
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill(null);
    setCurrentView('new');
  };

  // v1.10.86 - from a client's account: a new invoice with that client filled
  // in (InvoiceGenerator picks it up once its defaults are loaded), and the
  // payment receipt form opened for them.
  const handleNewInvoiceFor = (client) => {
    try { sessionStorage.setItem('gst_newInvoiceFor', JSON.stringify({ id: client?.id || '', name: client?.name || '' })); } catch { /* storage blocked */ }
    handleNewInvoice();
  };
  // v1.10.88 - Ctrl+Alt+N and Ctrl+K: a new purchase bill. PurchaseBills
  // takes the flag when it opens, or hears the event when Purchases is open
  // already (any other screen, Suppliers too, mounts it afresh: the
  // ErrorBoundary below is keyed by screen). The ref: the keyboard handler
  // keeps the first render's copy of this function.
  const handleNewPurchase = () => {
    if (!isModuleEnabled('purchases', getEnabledModules())) { toast('Purchases is switched off. Turn it on in Settings -> Features.', 'info'); return; }
    try { sessionStorage.setItem(NEW_PURCHASE_KEY, '1'); } catch { /* storage blocked */ }
    if (currentViewRef.current === 'purchases') window.dispatchEvent(new Event(NEW_PURCHASE_EVENT));
    else setCurrentView('purchases');
  };
  // v1.10.88 - Ctrl+K "Record payment" (and Clients' "Record payment"): the
  // new receipt window over the screen you are on.
  const handleRecordPayment = () => setQuickAdd({ kind: 'receipt' });
  // v1.10.88 - Ctrl+K: Expenses and the Cash book open with their form ready.
  const handleNewExpense = () => { setCurrentView('expenses'); spotlight({ text: 'Add Expense', click: true }); };
  const handleCashEntry = () => { setCurrentView('cashbook'); spotlight({ id: 'cash-amount' }); };
  // v1.10.88 - Cash & bank -> Accounts (Getting started, Check my books).
  const openCashAccounts = () => {
    setCurrentView('cashbook');
    spotlight({ text: 'Accounts', click: true });
  };
  const handleRecordPaymentFor = (clientName) => setQuickAdd({ kind: 'receipt', clientName: clientName || '' });

  const handleEditInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill(bill);
    setCurrentView('new');
  };

  // v1.10.77 (#86) - Print from the Dashboard row: opens the invoice just long
  // enough to build the same PDF the invoice screen prints (same pages, HD),
  // prints it, and comes back.
  const handlePrintInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill({ ...bill, _printOnOpen: true });
    setCurrentView('new');
  };

  const handleDuplicateInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    const clone = JSON.parse(JSON.stringify(bill));
    clone._isDuplicate = true;
    setEditingBill(clone);
    setCurrentView('new');
  };

  // v1.10.85 (#135) - also quotation -> sales order, and a sales order's
  // challan / invoice (prepared by utils/salesOrders.js dispatchDraft).
  const handleConvertToInvoice = (bill, type = 'tax-invoice') => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    const clone = JSON.parse(JSON.stringify(bill));
    clone._isDuplicate = true;
    clone._convertToType = clone._convertToType || type;
    setEditingBill(clone);
    setCurrentView('new');
  };

  // Pull the user's module preferences once per render. Re-mount happens
  // when settings save, which triggers a re-render via the profile state.
  const enabledModules = getEnabledModules();
  const showIfModule = (moduleId) => isModuleEnabled(moduleId, enabledModules);
  // v1.10.83 - a switch or a new order in Settings → Features redraws the
  // sidebar straight away.
  const [, setMenuTick] = useState(0);
  useEffect(() => onMenuChanged(() => setMenuTick(t => t + 1)), []);
  // v1.10.86 - "Customise menu" (the pencil at the top of the sidebar, or
  // Settings -> Features). Items taken out there leave the sidebar only:
  // navItems / bottomIds keep them, so Ctrl+K search still finds them.
  const [showMenuEditor, setShowMenuEditor] = useState(false);
  useEffect(() => onOpenCustomiseMenu(() => setShowMenuEditor(true)), []);
  const menuHidden = hiddenItems(getMenuHidden());
  // Sidebar items in the saved order; hidden ones dropped. `module: null`
  // items (Settings, Support & About, Lock app) are always shown.
  // v1.10.90 (#288) - and only what this login may use (utils/staffAccess.js).
  const menu = orderedMenu(getMenuOrder()).filter(m => (!m.module || showIfModule(m.module)) && canOpenMenuItem(staff, m.id));

  // v1.10.90 (#288 counter) - a retail shop or restaurant from before the
  // counter gets it switched on once (a switch set by hand is left alone);
  // again when another business opens with its own settings.
  useEffect(() => {
    const check = () => {
      const next = counterSwitchPatch(getEnabledModules(), getBusinessType());
      if (next) setEnabledModules(next);
    };
    check();
    window.addEventListener(BUSINESS_SETTINGS_EVENT, check);
    return () => window.removeEventListener(BUSINESS_SETTINGS_EVENT, check);
  }, []);

  // If the user just disabled the module backing the current view, kick them to dashboard
  // so they don't land on an empty page after toggling.
  useEffect(() => {
    const map = { new: 'invoicing', clients: 'clients', inventory: 'inventory', expenses: 'expenses', purchases: 'purchases', suppliers: 'purchases', recurring: 'recurring', receipts: 'receipts', cashbook: 'cashBook', reports: 'reports', filing: 'gstReturns', incometax: 'incomeTax', staff: 'staff', jobwork: 'jobWork', counter: 'counter' };
    const moduleForView = map[currentView];
    if (moduleForView && !isModuleEnabled(moduleForView, enabledModules)) {
      setCurrentView('dashboard');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentView, JSON.stringify(enabledModules)]);

  // v1.10.83 - order, labels and switches come from MENU_ITEMS (utils.js);
  // only the icons and click handlers live here.
  const NAV_EXTRAS = {
    // v1.10.88 - the menu says "Dashboard" (maintainer kept the short name); the page and the window
    // title keep "Dashboard" (`title`), as the page header does.
    dashboard: { icon: Home, label: 'Dashboard', title: 'Dashboard' },
    new: { icon: Plus, label: 'New Invoice', onClick: handleNewInvoice },
    counter: { icon: Store, label: 'Counter' }, // v1.10.90 (#288 counter)
    clients: { icon: Users, label: 'Clients' },
    inventory: { icon: Package, label: 'Products' },
    expenses: { icon: Wallet, label: 'Expenses' },
    purchases: { icon: ShoppingCart, label: 'Purchases' },
    // v1.10.88 - Purchases, opened on its Suppliers tab.
    suppliers: { icon: Truck, label: 'Suppliers' },
    recurring: { icon: RefreshCw, label: 'Recurring' },
    receipts: { icon: Receipt, label: 'Receipts' },
    cashbook: { icon: Banknote, label: 'Cash & bank' },
    staff: { icon: Contact, label: 'Staff & salary' },
    jobwork: { icon: Wrench, label: 'Job work' },
    reports: { icon: BarChart3, label: 'Reports' },
    filing: { icon: BookOpen, label: 'GST Returns' },
    incometax: { icon: Calculator, label: 'Income Tax' },
    // v1.10.75 - opens the online documentation, which covers every screen
    // and stays current; the old built-in guide had fallen far behind.
    guide: { icon: HelpCircle, label: 'User Guide', onClick: openDocs },
  };
  const navItems = menu.filter(m => m.section === 'main').map(m => ({ id: m.id, ...NAV_EXTRAS[m.id] }));
  const bottomIds = menu.filter(m => m.section === 'bottom').map(m => m.id);
  // v1.10.86 - red dots in the menu: the bell's live sections (so "Mark all
  // as read" clears both), an update, and "New" on screens still in the menu.
  // Only items that are switched on; one taken out of the menu shows on its
  // group's header (SidebarMenu), and anything at all on the phone's ☰ button.
  const shownIds = [...navItems.map(i => i.id), ...bottomIds];
  const allDots = getMenuDots() ? menuDots(notifications, {
    live: isLive, autoFire: notifications.autoFire,
    update: updateBannerVisible ? updateInfo.latest : null,
    unseenNew: Object.keys(NEW_IN.items).filter(id => !newSeen.includes(id) && !menuHidden.includes(id)),
  }) : {};
  const dots = Object.fromEntries(Object.entries(allDots).filter(([id]) => shownIds.includes(id)));
  const anyDot = rollupDot(Object.keys(dots), dots);
  // v1.10.86 - icons and names for the Customise menu window, as in the sidebar.
  const menuExtras = { ...NAV_EXTRAS, support: { icon: Heart, label: 'Support & About' }, settings: { icon: Settings, label: 'Settings' } };
  // v1.10.86 - a Settings tab / section from the sidebar (as openSettingsAt below).
  const openSettingsSection = (sectionId) => {
    try { sessionStorage.setItem('gst_settingsTab', sectionId); } catch { /* storage blocked */ }
    setCurrentView('settings');
    setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: sectionId })), 80);
  };
  // v1.10.83 - small buttons at the top right of every screen (asked for:
  // "dark mode button should be on top, not in the sidebar").
  const topIds = menu.filter(m => m.section === 'top').map(m => m.id);
  // v1.10.83 - the business's own name and logo at the top of the menu, when
  // it says so (Settings → Branding, or the first-run setup).
  // The profile comes from the server a moment after the first paint; until
  // then the menu uses the name and logo it showed last time (kept in this
  // browser), so a refresh does not flash "GST Billing" before the logo.
  const brand = profile || menuBrandCache;
  const ownBrand = !!brand?.showInMenu && !!String(brand?.businessName || '').trim();
  // The window's title bar shows the page and the business, like a desktop
  // program ("Invoices - Dice Codes"), not the long search-engine title.
  const pageEntry = NAV_EXTRAS[currentView] || menu.find(m => m.id === currentView);
  const pageLabel = pageEntry?.title || pageEntry?.label;
  const windowName = String(brand?.businessName || '').trim() || 'Free GST Billing';
  // v1.10.84 - and says so when an update is waiting (the taskbar shows it too).
  const updateNote = updateBannerVisible ? ` (update ${updateInfo.latest} available)` : '';
  useEffect(() => {
    document.title = (pageLabel ? `${pageLabel} - ${windowName}` : windowName) + updateNote;
  }, [pageLabel, windowName, updateNote]);
  // v1.10.86 - a search box you can see (it opens the Ctrl+K quick search);
  // a search icon on a phone (CSS hides the words).
  const openPalette = () => setShowPalette(true);
  const searchBox = (
    <button type="button" className="topbar-search" onClick={openPalette}
      title="Search or jump to a page (Ctrl+K)" aria-label="Search or jump to a page (Ctrl+K)">
      <Search size={16} />
      {/* v1.10.86 - shorter: the page title and its buttons share this line now. */}
      <span className="topbar-search-text">Search…</span>
      <kbd className="topbar-search-kbd">Ctrl+K</kbd>
    </button>
  );
  // v1.10.86 - the page title and the page's buttons sit in the top bar, in
  // these two boxes (components/PageHeader.jsx fills them). The bar steps down
  // (search icon, then a ⋯ menu, then a second line) only when it must.
  const [barTitleEl, setBarTitleEl] = useState(null);
  const [barActionsEl, setBarActionsEl] = useState(null);
  const [barMenuEl, setBarMenuEl] = useState(null);
  const barSlots = useMemo(() => (barTitleEl && barActionsEl ? { title: barTitleEl, actions: barActionsEl, menu: barMenuEl } : null), [barTitleEl, barActionsEl, barMenuEl]);
  const barRef = useRef(null);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => fitPageBar(bar));
    ro.observe(bar);
    for (const el of bar.children) ro.observe(el); // the title and buttons change with the screen
    return () => ro.disconnect();
  }, [barTitleEl, barActionsEl]);
  // v1.10.88 - the bar keeps Search, Lock, the screen's main button and the
  // bell; the rest of these are rows in the gear menu (components/GearMenu.jsx).
  const bellButton = topIds.includes('notifications') && (
    /* Opens the list of overdue / due-soon invoices, GST filing deadlines and
       low-stock items, each a click away from the page that fixes it. */
    <button type="button" className="topbar-btn" onClick={() => setShowNotifs(s => !s)}
      title={notifTotal > 0 ? `Notifications: ${notifTotal} things need you` : 'Notifications: nothing needs you now'}
      aria-label={notifTotal > 0 ? `Notifications: ${notifTotal}` : 'Notifications'}>
      <Bell size={18} />
      {notifTotal > 0 && <span className="topbar-badge">{notifTotal > 99 ? '99+' : notifTotal}</span>}
    </button>
  );
  const row = 'topbar-btn page-bar-btn';
  const gearRows = topIds.map(id => ({
    guide: [
      <button key="guide" type="button" className={row} onClick={openDocs} title="Open the user guide in your browser">
        <BookOpen size={18} aria-hidden="true" /><span className="pb-label">User guide</span>
      </button>,
      <button key="keys" type="button" className={row} onClick={() => setShowShortcutsHelp(true)} title="See all keyboard shortcuts (Ctrl+/)">
        <Command size={18} aria-hidden="true" /><span className="pb-label">Keyboard shortcuts</span>
      </button>,
      /* v1.10.90 (support) - what happened, with the details that help fix it. */
      <button key="report" type="button" className={row} onClick={() => setShowReport(true)} title="Tell us what went wrong: the app adds the details that help fix it">
        <Bug size={18} aria-hidden="true" /><span className="pb-label">Report a problem</span>
      </button>,
    ],
    /* v1.10.86 - the pairing QR code, or why it cannot be shown yet.
       v1.10.90 (#288) - the owner's only. */
    phone: staff ? null : <PhonePairButton key={id} className={`${row} topbar-phone`} onOpenSettings={() => {
      try { sessionStorage.setItem('gst_settingsTab', 'section-phone'); } catch { /* storage blocked */ }
      setCurrentView('settings');
      setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: 'section-phone' })), 80);
    }} />,
    /* v1.10.83 - Offline mode on / off, and what it changes. */
    offline: <OfflineModeButton key={id} className={row} onOpenSettings={() => {
      try { sessionStorage.setItem('gst_settingsTab', 'section-privacy'); } catch { /* storage blocked */ }
      setCurrentView('settings');
    }} />,
    darkMode: (
      <button key={id} type="button" className={row}
        onClick={() => setThemeMode((m) => (m === 'light' ? 'dark' : m === 'dark' ? 'amoled' : 'light'))}
        title={`Theme: ${themeMode === 'amoled' ? 'AMOLED Black' : themeMode === 'dark' ? 'Dark' : 'Light'} (click to switch)`}
        aria-label="Switch theme">
        {darkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        <span className="pb-label">{themeMode === 'amoled' ? 'AMOLED Black' : themeMode === 'dark' ? 'Dark mode' : 'Light mode'}</span>
      </button>
    ),
  })[id]).flat().filter(Boolean);
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const on = () => setIsPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  // One gear: in the phone top bar on a phone, at the end of this bar on a PC.
  const gear = (
    <GearMenu slotRef={setBarMenuEl}>
      {gearRows}
      {canSee(staff, 'settings') && (
        <button type="button" className={row} onClick={() => setCurrentView('settings')} title="Open all the settings">
          <Settings size={18} aria-hidden="true" /><span className="pb-label">All settings</span>
        </button>
      )}
    </GearMenu>
  );

  // Global keyboard shortcuts. Lives down here for the same TDZ reason —
  // the handler closes over `handleNewInvoice` which is declared above only.
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      const editable = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        setShowPalette(p => !p);
      } else if (e.key === '/') {
        e.preventDefault();
        setShowShortcutsHelp(s => !s);
      } else if ((e.key === 'l' || e.key === 'L') && e.shiftKey) {
        // v1.10.80 (#98) - lock now; does nothing when no PIN is set.
        e.preventDefault();
        getLockStatus().then((st) => { if (st?.enabled) lockNow(); }).catch(() => {});
      } else if ((e.key === 'n' || e.key === 'N') && e.altKey && !e.shiftKey && !editable) {
        // v1.10.88 - a new purchase bill (not while typing, like Ctrl+N).
        // Ctrl+Alt+N: Chrome and Edge keep Ctrl+Shift+N (private window) for
        // themselves, so a page never sees it.
        e.preventDefault();
        handleNewPurchase();
      } else if (e.altKey && !e.shiftKey && !editable && ALT_JUMPS[String(e.key).toLowerCase()]) {
        // v1.10.88 (#260) - Ctrl+Alt+P/B/C/R/E open a screen (not while typing).
        const [view, mod, name] = ALT_JUMPS[String(e.key).toLowerCase()];
        e.preventDefault();
        if (isModuleEnabled(mod, getEnabledModules())) setCurrentView(view);
        else toast(`${name} is switched off. Turn it on in Settings -> Features.`, 'info');
      } else if ((e.key === 'n' || e.key === 'N') && !editable) {
        e.preventDefault();
        handleNewInvoice();
      } else if ((e.key === 'b' || e.key === 'B') && !e.shiftKey && !editable) {
        // v1.10.87 - collapse the menu to icons / open it (not while typing:
        // Ctrl+B is bold in the terms editor).
        e.preventDefault();
        setSidebarAutoHide((v) => {
          try { localStorage.setItem('freegstbill_sidebarAutoHide', v ? '0' : '1'); } catch { /* private mode */ }
          return !v;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v1.9.4 — Accessibility hooks (v1.10.4/1.10.6 updated):
  //   1. Mirror `title` → `aria-label` on every icon button that lacks one.
  //      Runs on mount + via a MutationObserver when the DOM adds new
  //      icon buttons (bulk toolbars, modals, etc.). See M15.
  //   2. Global ESC handler for any open `.modal-overlay` — clicks the
  //      backdrop (which triggers the overlay's own close). No CSS
  //      class is added; the earlier `.esc-closable` idea was never
  //      implemented, comment cleaned up (audit L7).
  useEffect(() => {
    // v1.10.4 — audit M15. Prior code polled the DOM every 3 seconds
    // to mirror title→aria-label on new .icon-btn elements. Constant
    // idle-time work for a paper-thin accessibility win. Replaced with
    // a MutationObserver that fires ONLY when new buttons enter the
    // DOM. Existing buttons get the treatment once at mount.
    const mirrorTitleToAria = (root = document) => {
      root.querySelectorAll('button.icon-btn[title]:not([aria-label])').forEach(btn => {
        btn.setAttribute('aria-label', btn.getAttribute('title'));
      });
    };
    mirrorTitleToAria();
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) {  // Element
              if (node.matches?.('button.icon-btn[title]:not([aria-label])')) {
                node.setAttribute('aria-label', node.getAttribute('title'));
              }
              mirrorTitleToAria(node);
            }
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Global ESC → click the topmost modal-overlay (dismisses it).
    const onEsc = (e) => {
      if (e.key !== 'Escape') return;
      const overlays = Array.from(document.querySelectorAll('.modal-overlay'));
      const top = overlays[overlays.length - 1];
      if (!top) return;
      if (showPalette) return;
      top.click();
    };
    window.addEventListener('keydown', onEsc);
    return () => { observer.disconnect(); window.removeEventListener('keydown', onEsc); };
  }, [showPalette]);

  // v1.10.84 (maintainer, 7 Nov: "this window should never come") - inside the
  // Windows Setup's own window (WebView2 gives every page window.chrome.webview)
  // the window starts the app again by itself, and an update stops it for a
  // moment. No instructions there: the start screen's look until it answers
  // (the check below every 5 s brings the app back by itself). A browser or
  // the ZIP's launcher still gets the Quick Start help.
  // v1.10.90 (#292) - still not started after 30 s: the reason, to copy into a report.
  const checkDetails = serverCheckError && (
    <p className="server-down-hint" style={{ maxWidth: 560, userSelect: 'text', wordBreak: 'break-word' }}>
      Still not started. If it stays like this, report it at {REPO_URL}/issues with these details:{' '}
      <code>{serverCheckError} | {navigator.userAgent}</code>
    </p>
  );

  if (serverDown && typeof window !== 'undefined' && window.chrome?.webview) {
    return (
      <div className="app-window-starting" role="status" aria-live="polite" style={{
        position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: '1rem',
        background: darkMode ? '#0f172a' : '#f0f2f5', color: darkMode ? '#e2e8f0' : '#0f172a',
      }}>
        <img src="/icons/icon-192.png" alt="" width={72} height={72} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>Free GST Billing</h2>
        <div className="server-down-waiting"><div className="server-down-spinner" /><span>Starting again…</span></div>
        {checkDetails}
        <p style={{ position: 'absolute', bottom: 28, margin: 0, fontSize: '0.8rem', color: darkMode ? '#94a3b8' : '#64748b' }}>by DiceCodes</p>
      </div>
    );
  }

  if (serverDown) {
    return (
      <div className="server-down-overlay">
        <div className="server-down-modal">
          <FileText size={48} color="#3b82f6" />
          <h2>Free GST Billing Software Needs a Quick Start <HelpButton title="Needs a Quick Start" doc="shortcuts#app-not-running" size={16} /></h2>
          <p>
            Your data is <strong>100% safe</strong> on your computer — nothing is lost.
            The app just needs to be started once.
          </p>
          {/* v1.10.69 - there was an "Open GST Billing" button here, linking to
              freegstbill://start. Only the old Install FreeGSTBill.bat ever
              registered that protocol, and it stopped shipping in v1.10.44, so
              on every current install the button did nothing at all. There is
              also nothing it could do: a web page cannot start a program, and
              this screen is being served from the offline cache precisely
              because the server is not running. The steps below are the only
              real answer, so they are no longer the fallback. See ERR-019. */}
          <div className="server-down-steps">
            <p className="server-down-hint">How to start it:</p>
            <ol>
              <li>Double-click the <strong>Free GST Billing</strong> icon on your Desktop (the blue <strong>B</strong>)</li>
              <li>Or search <strong>"Free GST Billing"</strong> in the Start Menu</li>
            </ol>
            {/* v1.10.83 - an icon made by the browser ("Install as Desktop App",
                removed in this version) opens this window but cannot start the
                app. Say so, or people keep clicking it. */}
            <p className="server-down-hint">Opened this from a Chrome or Edge app icon? That icon cannot start the app. Use the Free GST Billing icon instead; you can remove the other one (right-click it, then Uninstall).</p>
          </div>
          <p className="server-down-safe">All your invoices, clients, and data are safely stored on your computer. They are never deleted or shared.</p>
          <div className="server-down-waiting">
            <div className="server-down-spinner" />
            <span>Starting... this page will open automatically.</span>
          </div>
          {checkDetails}
        </div>
      </div>
    );
  }

  if (firstOpen) return <StartingNote />;

  if (showWelcome) {
    return (
      <>
        <WelcomeGuide onComplete={(p) => {
          if (p) { setProfile(p); takeSettingsOf(p); }
          setShowWelcome(false);
        }} />
        {/* v1.10.86 - mounted (and blocked) during the welcome so a new install
            marks this version's slides as seen: none right after setup. */}
        <WhatsNewAfterUpdate blocked />
        <ToastContainer />
        <ConfirmModalContainer />
      </>
    );
  }

  return (
    <div className={`app-layout${sidebarAutoHide ? ' sidebar-autohide' : ''}`}>
      {/* v1.10.86 - "What's new" slides, once after an update (never during the
          first-run welcome, which renders above instead of this layout). */}
      <WhatsNewAfterUpdate blocked={showWelcome} onOpenSupport={() => setCurrentView('support')} />
      {/* v1.10.88 - the weekly star / support window (replaced the StarBanner line). */}
      <WeeklyAsk onOpenSupport={() => setCurrentView('support')} />
      {/* v1.10.88 - "New on this screen", once per changed screen after an update. */}
      <ScreenNews screen={currentView} onOpenSupport={() => setCurrentView('support')} />
      {/* v1.10.66 (#59) — phone-only top bar with the menu button. CSS hides it
          on wider screens, where the sidebar is always shown. */}
      <div className="mobile-topbar">
        <button type="button" className="mobile-topbar-btn" onClick={() => setNavOpen(true)}
          aria-label={anyDot ? `Open menu: ${anyDot.text}` : 'Open menu'} title={anyDot?.text} aria-expanded={navOpen}>
          <Menu size={22} />
          {/* v1.10.86 - a dot when something inside the menu has one. */}
          <NavDot dot={anyDot} />
        </button>
        <span className="mobile-topbar-title">GST Billing</span>
        <span className="mobile-topbar-business">{profile?.businessName || ''}</span>
        {searchBox}
        <LockButton />
        {bellButton}
        {isPhone && gear}
      </div>
      {navOpen && <div className="sidebar-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <div className={`sidebar${navOpen ? ' sidebar-open' : ''}`} onClick={closeNavAfterPick}>
        <div className="sidebar-brand">
          <div className={`sidebar-logo${ownBrand && brand.logo ? ' sidebar-logo-own' : ''}`}>
            {ownBrand && brand.logo ? <img src={brand.logo} alt="" />
              : ownBrand ? <span className="sidebar-logo-letter">{brand.businessName.trim().charAt(0).toUpperCase()}</span>
                : <FileText size={22} />}
          </div>
          {/* "by DiceCodes" always stays, under their name too. */}
          <div className="sidebar-brand-text">
            <h2 className={`sidebar-title${ownBrand ? ' sidebar-title-own' : ''}`} title={ownBrand ? `${brand.businessName} - Free GST Billing` : undefined}>{ownBrand ? brand.businessName : 'GST Billing'}</h2>
            <p className="sidebar-subtitle">by DiceCodes</p>
          </div>
          {/* v1.10.87 (maintainer) - collapse the menu to icons, or open it
              again (it no longer pops open on hover). Ctrl+B does the same. */}
          <button type="button" className={`sidebar-autohide-toggle${sidebarAutoHide ? ' on' : ''}`}
            aria-expanded={!sidebarAutoHide} aria-label={sidebarAutoHide ? 'Open the menu' : 'Collapse the menu to icons'}
            title={sidebarAutoHide ? 'Open the menu (Ctrl+B)' : 'Collapse the menu to icons (Ctrl+B)'}
            onClick={(e) => { e.stopPropagation(); toggleSidebarAutoHide(!sidebarAutoHide); }}>
            {sidebarAutoHide ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
        {/* v1.10.86 (maintainer) - the promise sits under the app name in the
            menu. v1.10.87 (maintainer) - on a PC it is in the top bar again,
            before Search; the menu keeps it on a phone (index.css). */}
        <div className="sidebar-free-row">
          <span className="topbar-free" title="Free forever: no paid version, no locked features, no ads, no tracking. Works on this computer, even offline.">Free forever</span>
        </div>

        <div className="profile-switcher" ref={profileMenuRef} style={{ position: 'relative' }}>
          <div className="profile-switcher-row">
            <button
              className="profile-switcher-btn"
              onClick={() => setShowProfileMenu(v => !v)}
              title={shownProfiles.length > 1 || anyHidden ? 'Switch business, or edit its details' : 'Edit business details'}
              aria-haspopup="menu" aria-expanded={showProfileMenu}
            >
              <Building2 size={14} />
              <span className="profile-switcher-name">{profile?.businessName || 'My Business'}</span>
              {/* v1.10.86 - always opens: "Edit business details" is in it (the pencil is now Customise menu). */}
              <ChevronDown size={13} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>
            {/* v1.10.86 - opens Customise menu (was: edit the business, now in the list on the left). */}
            <button
              type="button"
              className="profile-switcher-edit"
              onClick={() => { setShowProfileMenu(false); setShowMenuEditor(true); }}
              title="Customise menu" aria-label="Customise menu"
            >
              <Pencil size={13} />
            </button>
          </div>
          {showProfileMenu && (
            <div className="profile-switcher-menu">
              {shownProfiles.map(bp => (
                <button title={`Switch to ${bp.businessName}`}
                  key={bp.id || bp.businessName}
                  className={`profile-switcher-item${bp.businessName?.trim().toLowerCase() === profile?.businessName?.trim().toLowerCase() ? ' active' : ''}`}
                  onClick={() => handleSwitchProfile(bp)}
                >
                  {bp.businessName}
                </button>
              ))}
              {/* v1.10.88 - Settings -> Business opens on an empty form for the
                  new business (SettingsView takes ADD_BUSINESS_KEY).
                  v1.10.90 (#288) - these three need the Settings tick. */}
              {can(staff, 'settings') && (<>
              <button title="Set up another business with its own invoices, numbering and GST details"
                className="profile-switcher-item profile-switcher-details profile-switcher-add"
                onClick={() => {
                  setShowProfileMenu(false);
                  try { sessionStorage.setItem(ADD_BUSINESS_KEY, '1'); } catch { /* storage blocked */ }
                  // The Business tab, on the form the empty business opens in
                  // (Your businesses is just below it); no jump back and forth.
                  openSettingsSection('section-company');
                }}
              >
                <Plus size={13} /> Add another business
              </button>
              <button title="Change the name, address and GSTIN of this business"
                className="profile-switcher-item profile-switcher-details"
                onClick={() => { setShowProfileMenu(false); openSettingsSection('section-company'); }}
              >
                <Pencil size={13} /> Edit business details
              </button>
              </>)}
              {anyHidden && (
                <button title="Type a PIN to open a business you have hidden" className="profile-switcher-item profile-switcher-manage" onClick={openHidden}>
                  Open a hidden business...
                </button>
              )}
              {can(staff, 'settings') && (
                <button title="Add, switch or remove businesses in Settings"
                  className="profile-switcher-item profile-switcher-manage"
                  onClick={() => { setShowProfileMenu(false); openSettingsSection('section-profiles'); }}
                >
                  Manage businesses...
                </button>
              )}
            </div>
          )}
        </div>

        <nav className="sidebar-nav">
          {/* v1.10.86 - in groups that open and close; arranged in Customise menu (the pencil). */}
          <SidebarMenu items={navItems.filter(i => !menuHidden.includes(i.id))} currentView={currentView} dots={dots} rail={sidebarAutoHide}
            onPick={(item) => (item.onClick ? item.onClick() : setCurrentView(item.id))} />
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            {/* Update-available banner — only shows when GitHub has a newer version
                AND the user hasn't already dismissed THIS specific version. New
                releases re-show the banner. Click to view notes + update. */}
            {updateBannerVisible && (
              <button
                className="nav-btn"
                onClick={() => setShowUpdateModal(true)}
                title={`v${updateInfo.latest} is available`}
                style={{
                  background: 'var(--info-bg)',
                  borderColor: 'var(--info-border)',
                  color: 'var(--info-text)',
                  fontWeight: 600,
                  position: 'relative',
                }}
              >
                <Download size={18} />
                <span style={{ flex: 1, textAlign: 'left' }}>
                  Update to v{updateInfo.latest}
                </span>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: '#f59e0b', boxShadow: '0 0 0 3px rgba(245,158,11,0.25)',
                  flexShrink: 0,
                }} />
              </button>
            )}
            {/* v1.10.83 - in the order chosen in Settings → Features; switched-off
                ones are already left out of bottomIds. */}
            {bottomIds.filter(id => !menuHidden.includes(id)).map(id => ({
              support: (
                <button key={id}
                  className={`nav-btn nav-btn-support${currentView === 'support' ? ' nav-btn-support-active' : ''}`}
                  onClick={() => setCurrentView('support')}
                  title="Who makes this app, and how to help"
                >
                  <Heart size={18} /> Support &amp; About
                </button>
              ),
              settings: (
                <button key={id}
                  className={`nav-btn ${currentView === 'settings' ? 'nav-btn-active' : ''}`}
                  onClick={() => setCurrentView('settings')}
                  title={dots.settings?.text ? `Settings: ${dots.settings.text}` : 'Settings'}
                >
                  <Settings size={18} /> Settings
                  {/* v1.10.86 - the menu's red dot (was an amber one, for updates only). */}
                  <NavDot dot={dots.settings} />
                </button>
              ),
            })[id])}
          </div>
        </nav>
      </div>

      {/* v1.10.86 - outside the sidebar, so on a phone it is not inside the slide-in menu. */}
      {showMenuEditor && (
        <MenuCustomise extras={menuExtras} onClose={() => setShowMenuEditor(false)}
          onOpenFeatures={() => { setShowMenuEditor(false); openSettingsSection('section-modules'); }} />
      )}
      <div className="main-content">
        <div className="app-topbar" ref={barRef}>
          <div className="page-bar-title" ref={setBarTitleEl} />
          {/* v1.10.87 (maintainer) - the promise, just before Search. */}
          <span className="topbar-free topbar-free-bar" title="Free forever: no paid version, no locked features, no ads, no tracking. Works on this computer, even offline.">Free forever</span>
          {searchBox}
          <LockButton />
          <div className="page-bar-actions" ref={setBarActionsEl} />
          <div className="topbar-global">{bellButton}{!isPhone && gear}</div>
        </div>
        <PageBarSlots.Provider value={barSlots}>
        {/* v1.10.83 - a screen that throws shows "ran into a problem" here
            instead of blanking the app; keyed by screen so the sidebar works
            and opening another screen starts clean. */}
        <ApiProblemBanner />
        {/* v1.10.90 - the books or a backup folder in a folder Windows can empty. */}
        <TempFolderBanner onOpenSettings={openSettingsSection} />
        <ErrorBoundary key={currentView} onHome={() => setCurrentView('dashboard')}>
        {currentView === 'dashboard' && (
          // v1.10.90 - read again when another business opens (`switches`, not
          // businessKey: that would read everything twice as the app starts).
          <Dashboard key={switches} onNew={handleNewInvoice} onEdit={handleEditInvoice} onPrint={handlePrintInvoice} onDuplicate={handleDuplicateInvoice} onConvert={handleConvertToInvoice} onOpenProducts={() => setCurrentView('inventory')} onOpenPurchases={() => setCurrentView('purchases')} onOpenSettings={() => setCurrentView('settings')} onOpenGuide={openDocs} onOpenSupport={() => setCurrentView('support')} activeProfile={profile} onOpenCashAccounts={openCashAccounts}
            onOpenCounter={showIfModule('counter') && canSee(staff, 'counter') && isCounterType(getBusinessType()) ? () => setCurrentView('counter') : undefined} />
        )}
        {currentView === 'new' && (
          <InvoiceGenerator
            key={editorKey}
            onBack={() => { setEditingBill(null); setCurrentView('dashboard'); }}
            onNew={handleNewInvoice} profile={profile} editingBill={editingBill}
          />
        )}
        {/* v1.10.4 — All lazy views under one Suspense boundary. Only the
             matched view's chunk actually loads; others stay unfetched. */}
        <Suspense fallback={<ViewLoading />}>
        {/* v1.10.90 (#288 counter) - full screen over the app; Back / Esc returns to the Dashboard. */}
        {currentView === 'counter' && (
          <CounterBilling key={businessKey} profile={profile} onExit={() => setCurrentView('dashboard')} />
        )}
        {currentView === 'clients' && (
          <ClientsView key={businessKey} onNew={handleNewInvoice} onNewFor={handleNewInvoiceFor} onRecordPayment={handleRecordPaymentFor} onEdit={handleEditInvoice} onDuplicate={handleDuplicateInvoice} onPrint={handlePrintInvoice} />
        )}
        {currentView === 'inventory' && (
          // v1.10.83 (#115) - remounted per business, like the screens below, so its production list follows the switch.
          <InventoryView key={businessKey} onOpenPurchases={() => setCurrentView('purchases')} />
        )}
        {/* v1.10.66 (#64 item 1) — `key={businessKey}` remounts these screens
            when the business changes. Each reads the business once when it
            opens, so a switch left the previous company's records on screen,
            and a record added straight after switching was saved under the OLD
            business. Remounting makes every one of them read it again. */}
        {currentView === 'expenses' && (
          <ExpenseTracker key={businessKey} />
        )}
        {/* v1.10.88 - Suppliers in the menu is this same screen, opened on its
            Suppliers tab. */}
        {(currentView === 'purchases' || currentView === 'suppliers') && (
          <PurchaseBills key={businessKey} onOpenGstReturns={() => setCurrentView('filing')}
            startTab={currentView === 'suppliers' ? 'suppliers' : 'bills'} />
        )}
        {currentView === 'recurring' && (
          <RecurringInvoices key={businessKey} onEdit={handleEditInvoice} />
        )}
        {currentView === 'receipts' && (
          <ReceiptVoucher key={businessKey} />
        )}
        {currentView === 'cashbook' && (
          <CashBook key={businessKey} onOpenView={setCurrentView} />
        )}
        {currentView === 'staff' && <StaffSalary key={businessKey} />}
        {currentView === 'jobwork' && <JobWork key={businessKey} />}
        {currentView === 'reports' && (
          <ReportsView key={businessKey} onOpenView={setCurrentView} />
        )}
        {currentView === 'filing' && (
          <GSTReturns key={businessKey} onOpenPurchases={() => setCurrentView('purchases')} onOpenInvoice={handleEditInvoice} onOpenProducts={() => setCurrentView('inventory')} />
        )}
        {currentView === 'incometax' && (
          <IncomeTax key={businessKey} />
        )}
        {currentView === 'settings' && (
          <SettingsView key={switches} onSaved={async (p) => { await takeSettingsOf(p); setProfile(p); }}
            onOpenTrash={() => { setCurrentView('dashboard'); spotlight({ text: 'Trash', click: true }); }} />
        )}
        {currentView === 'support' && (
          <SupportView />
        )}
        </Suspense>
        {/* Version + DiceCodes line: Dashboard only, so it never takes space on working screens. */}
        {currentView === 'dashboard' && <AppFooter onOpenSupport={() => setCurrentView('support')} />}
        </ErrorBoundary>
        </PageBarSlots.Provider>
      </div>

      {/* Update modal — release notes + Export-backup-first nudge + Update Now */}
      {/* Notification popover — rendered as a click-out modal so it works on
          tablets too. Grouped by category with a navigate-to button per group. */}
      {showNotifs && (
        <div className="modal-overlay" onClick={() => setShowNotifs(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Notifications <HelpButton title="Notifications" doc="shortcuts#notifications" size={16} /></h3>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {/* v1.10.62 (#53) — clears everything currently shown. Each
                    section remembers exactly WHAT was cleared, so a genuinely
                    new overdue invoice or a different product running low
                    brings the alert back by itself. */}
                {dismissableCount > 0 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={markAllNotifsRead}
                    style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                    title="Clear these notifications. They return if something new happens.">
                    Mark all as read
                  </button>
                )}
                <button className="icon-btn" onClick={() => setShowNotifs(false)} title="Close"><X size={18} /></button>
              </span>
            </div>
            {notifTotal === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem 0', margin: 0 }}>
                All clear ✨ — nothing needs your attention right now.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {isLive('autoFire') && (
                  <button title="Go to the dashboard to see these recurring invoices" type="button" className="notice notice-info" onClick={() => { setShowNotifs(false); setCurrentView('dashboard'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">🔁</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.autoFire.count} recurring invoice{notifications.autoFire.count !== 1 ? 's' : ''} auto-generated today</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        Check the Dashboard for the new bills · review and download PDFs as needed
                      </div>
                    </div>
                  </button>
                )}
                {/* v1.10.86 - a due template the server did not make (the app was off, or it failed). */}
                {isLive('recurringDue') && (
                  <button title="Open recurring invoices to make the ones due" type="button" className="notice notice-warn" onClick={() => { setShowNotifs(false); setCurrentView('recurring'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">🔁</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.recurringDue.length} recurring invoice{notifications.recurringDue.length !== 1 ? 's' : ''} due to be made</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        {notifications.recurringDue.slice(0, 3).map(t => t.clientName || 'No client').join(' · ')} · open Recurring and use Generate Now
                      </div>
                    </div>
                  </button>
                )}
                {isLive('overdue') && (
                  <button title="Go to the dashboard to see the overdue invoices" type="button" className="notice notice-danger" onClick={() => { setShowNotifs(false); setCurrentView('dashboard'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">⚠</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.overdue.length} overdue invoice{notifications.overdue.length !== 1 ? 's' : ''}</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        {notifications.overdue.slice(0, 3).map(b => b.invoiceNumber).join(' · ')}{notifications.overdue.length > 3 ? ` · +${notifications.overdue.length - 3} more` : ''}
                      </div>
                    </div>
                  </button>
                )}
                {isLive('dueSoon') && (
                  <button title="Go to the dashboard to see invoices due soon" type="button" className="notice notice-warn" onClick={() => { setShowNotifs(false); setCurrentView('dashboard'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">⏰</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.dueSoon.length} invoice{notifications.dueSoon.length !== 1 ? 's' : ''} due in next 3 days</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        {notifications.dueSoon.slice(0, 3).map(b => `${b.invoiceNumber} (${b.clientName})`).join(' · ')}
                      </div>
                    </div>
                  </button>
                )}
                {isLive('filings') && (
                  <button title="Open GST filing to see what is due" type="button" className="notice notice-info" onClick={() => { setShowNotifs(false); setCurrentView('filing'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">📋</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.filings.length} GST filing{notifications.filings.length !== 1 ? 's' : ''} due in next 10 days</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        {notifications.filings.slice(0, 3).map(f => `${f.label} (${f.daysAway === 0 ? 'today' : f.daysAway + 'd'})`).join(' · ')}
                      </div>
                    </div>
                  </button>
                )}
                {isLive('lowStock') && (
                  <button title="Open inventory to see products running low" type="button" className="notice notice-note" onClick={() => { setShowNotifs(false); setCurrentView('inventory'); }} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
                    <span className="notice-icon">📦</span>
                    <div style={{ flex: 1 }}>
                      <strong>{notifications.lowStock.length} product{notifications.lowStock.length !== 1 ? 's' : ''} low on stock</strong>
                      <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
                        {notifications.lowStock.slice(0, 3).map(p => `${p.name} (${trackedStock(p)} left)`).join(' · ')}
                      </div>
                    </div>
                  </button>
                )}
                <ExpiryNotices expiring={notifications.expiring} expired={notifications.expired} days={notifications.expiryDays}
                  showExpiring={isLive('expiring')} showExpired={isLive('expired')}
                  onOpen={() => { setShowNotifs(false); setCurrentView('inventory'); }} />
                {/* v1.10.88 - the newer reminders; `tab`: a tab or folder there, clicked by its name. */}
                <ReminderNotices att={notifications} live={isLive}
                  onGo={(view, tab) => { setShowNotifs(false); setCurrentView(view); if (tab) spotlight({ text: tab, click: true }); }}
                  onSettings={(id) => { setShowNotifs(false); openSettingsSection(id); }} />
                {notifications.backup && (
                  <BackupReminder reminder={notifications.backup} onDone={clearBackupNote}
                    onOpenBackups={() => { setShowNotifs(false); openSettingsSection('section-backups'); }} />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick search - Ctrl/Cmd+K or the search box (v1.10.86: components/QuickSearch.jsx). */}
      {showPalette && (
        <Suspense fallback={null}>
          <QuickSearch onClose={() => setShowPalette(false)}
            navItems={navItems} topIds={topIds} updateInfo={updateInfo}
            onNewInvoice={handleNewInvoice} onEditInvoice={handleEditInvoice} onView={setCurrentView}
            onNewPurchase={handleNewPurchase} onRecordPayment={handleRecordPayment}
            onNewClient={() => setQuickAdd({ kind: 'client' })} onNewExpense={handleNewExpense} onCashEntry={handleCashEntry}
            onSettings={openSettingsSection} onDarkMode={() => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))}
            onShortcuts={() => setShowShortcutsHelp(true)} onUpdate={() => setShowUpdateModal(true)} onOpenDocs={openDocs} />
        </Suspense>
      )}

      {quickAdd && (
        <Suspense fallback={null}>
          <QuickAdd open={quickAdd} profile={profile} onClose={() => setQuickAdd(null)} />
        </Suspense>
      )}

      {showReport && <ReportProblemDialog onClose={() => setShowReport(false)} />}

      {/* Keyboard-shortcuts help — Ctrl/Cmd+/. Single-pane reference. */}
      {showShortcutsHelp && (
        <div className="modal-overlay" onClick={() => setShowShortcutsHelp(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Keyboard Shortcuts <HelpButton title="Keyboard shortcuts" doc="shortcuts#keyboard" size={16} /></h3>
              <button className="icon-btn" onClick={() => setShowShortcutsHelp(false)} title="Close"><X size={18} /></button>
            </div>
            <table className="kv-list">
              <tbody>
                {/* v1.10.86 - each one checked in the code: App.jsx (K, /, N, Alt+N, Shift+L)
                    and InvoiceGenerator.jsx (S, P, Enter, Shift+D, Delete, Shift+F). */}
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>K</kbd></td><td>Search or jump to a page (the search box at the top)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>N</kbd></td><td>New invoice (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>N</kbd></td><td>New purchase bill (when not typing in a box)</td></tr>
                {/* v1.10.88 (#260) - ALT_JUMPS: open a screen, when it is switched on. */}
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>P</kbd></td><td>Open Products (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>B</kbd></td><td>Open Purchases (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>C</kbd></td><td>Open Cash &amp; bank (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>R</kbd></td><td>Open Reports (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>E</kbd></td><td>Open Expenses (when not typing in a box)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>S</kbd></td><td>Save the invoice (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>P</kbd></td><td>Download the PDF (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Enter</kbd></td><td>Add an item row (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>D</kbd></td><td>Copy the item row the cursor is in, just below it (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Delete</kbd></td><td>Remove the item row the cursor is in; Undo puts it back (on New Invoice)</td></tr>
                <tr><td><kbd>Enter</kbd></td><td>In the Item box: pick the highlighted product (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>F</kbd></td><td>Hide or show the preview (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>B</kbd></td><td>Collapse the menu to icons, or open it again</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>L</kbd></td><td>Lock the app (when a PIN is set)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>/</kbd></td><td>Show or hide this list</td></tr>
                <tr><td><kbd>Esc</kbd></td><td>Close any open modal</td></tr>
              </tbody>
            </table>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.75rem', marginBottom: 0 }}>
              On macOS, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>.
            </p>
          </div>
        </div>
      )}

      {showUpdateModal && updateInfo && (
        <div className="modal-overlay" onClick={() => setShowUpdateModal(false)}>
          <div className="modal-content" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <div>
                <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
                  Update available — v{updateInfo.latest} <HelpButton title="Updating the app" doc="update#update-window" size={16} />
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                  You're on v{updateInfo.current}
                  {updateInfo.releasePublishedAt && ` · released ${new Date(updateInfo.releasePublishedAt).toLocaleDateString()}`}
                </p>
              </div>
              <button className="icon-btn" onClick={() => setShowUpdateModal(false)} title="Close"><X size={18} /></button>
            </div>

            {/* Data-safety reassurance — explicit, prominent. Same .notice-info style
                as the Data Management privacy card so users learn one visual pattern. */}
            <div className="notice notice-info" style={{ marginBottom: '0.85rem' }}>
              <span className="notice-icon">🔒</span>
              <div>
                <strong>Your data is safe.</strong> Updates only refresh the app code and dependencies — your <code>data/</code> folder (invoices, clients, products, settings) and <code>Saved Invoices/</code> PDF archive are <strong>never touched</strong>. The updater downloads this release from GitHub, backs up your data, puts the new version in place and restarts the app.
              </div>
            </div>

            {/* Release notes */}
            {/* v1.10.87 - the main points only, as plain text (the release page
                was shown whole, with its ## and ** marks); the full notes are a
                click away on GitHub. */}
            <div className="surface-card" style={{ maxHeight: '320px', overflowY: 'auto', fontSize: '0.82rem', lineHeight: 1.55, marginBottom: '0.85rem' }}>
              {releaseNoteTitles(updateInfo.releaseNotes).length > 0 ? (
                <>
                  <strong style={{ display: 'block', marginBottom: '0.35rem' }}>What&apos;s new in v{updateInfo.latest}</strong>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                    {releaseNoteTitles(updateInfo.releaseNotes).map((t) => <li key={t} style={{ marginBottom: '0.2rem' }}>{t}</li>)}
                  </ul>
                  <a href={updateInfo.releaseUrl || 'https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest'} target="_blank" rel="noopener noreferrer"
                    style={{ display: 'inline-block', marginTop: '0.5rem', color: 'var(--primary)' }}>Read the full notes on GitHub</a>
                </>
              ) : updateInfo.releaseNotes ? <div style={{ whiteSpace: 'pre-wrap' }}>{updateInfo.releaseNotes}</div> : (
                <span style={{ color: 'var(--text-muted)' }}>
                  No release notes available — see the full changelog at{' '}
                  <a href={updateInfo.releaseUrl || 'https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases'} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>GitHub Releases</a>.
                </span>
              )}
            </div>

            {/* Suggested pre-update step: export a backup */}
            <div className="notice notice-warn" style={{ marginBottom: '1rem' }}>
              <span className="notice-icon">💡</span>
              <div>
                <strong>Recommended:</strong> export a backup before updating, just in case. <button title="Go to Settings to export a backup first" type="button" className="btn-link" onClick={() => { setShowUpdateModal(false); openSettingsSection('section-data'); }} style={{ background: 'none', border: 0, color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', padding: 0 }}>Open Settings → Data &amp; Backups</button> and click <em>Export Backup…</em>.
              </div>
            </div>

            <div className="flex gap-2 justify-end" style={{ flexWrap: 'wrap' }}>
              <button title="Do not remind me about this version again" type="button" className="btn btn-secondary" onClick={dismissUpdate}>
                Skip this version
              </button>
              <button title="Close this and remind me next time" type="button" className="btn btn-secondary" onClick={() => setShowUpdateModal(false)}>
                Remind me later
              </button>
              {updateInfo.releaseUrl && (
                <a title="Read about this update on GitHub" href={updateInfo.releaseUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
                  View on GitHub
                </a>
              )}
              {/* The .deb, AppImage, Docker and Mac app copies update by installing the new package (server.js updateHint). */}
              {updateInfo.downloadUrl && (
                <a title="Open the download for the new Mac app in your browser" href={updateInfo.downloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                  <Download size={16} /> Download the new Mac app
                </a>
              )}
              {!updateInfo.updateHint && (
                <button title={updating ? 'Updating…' : 'Download and install this update now'} type="button" className="btn btn-primary" disabled={updating} onClick={handleUpdateNow}>
                  <Download size={16} /> {updating ? 'Updating…' : 'Update Now'}
                </button>
              )}
            </div>
            {!notifyAsked && canAskToNotify() && (
              <p style={{ fontSize: '0.78rem', marginTop: '0.6rem', marginBottom: 0 }}>
                <button title="Get a Windows notification when the next update is out" type="button" className="btn-link" onClick={() => { setNotifyAsked(true); askToNotify(updateInfo.latest); }}
                  style={{ background: 'none', border: 0, color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', padding: 0 }}>
                  Tell me with a Windows notification when the next update comes out
                </button>
              </p>
            )}
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.6rem', marginBottom: 0 }}>
              {updateInfo.updateHint || <><em>Update Now</em> backs up your data, then fetches the newest release. It takes about a minute — leave this window open; the app opens again on the new version by itself.</>}
            </p>
          </div>
        </div>
      )}

      <ToastContainer />
      <ConfirmModalContainer />
      <UpdateOverlay />
    </div>
  );
}

export default App;
