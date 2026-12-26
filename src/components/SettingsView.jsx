import { useState, useEffect, useRef } from 'react';
import { shrinkPicture } from '../utils/shrinkPicture';
import { getProfile, saveProfile, exportAllData, importData, inspectBackup, getTermsTemplates, getDefaultTermsId, setDefaultTermsId, getLastTermsPreset, saveTermsTemplate, deleteTermsTemplate, getAllProfiles, saveBusinessProfile, deleteBusinessProfile, getRegionMode, setRegionMode, getStockAlertSettings, saveStockAlertSettings, renameNumberSeries, renameBusinessOwner, getInvoiceDisplayOptions, saveInvoiceDisplayOptions, getCostCentres, saveCostCentres, setCompanyHidePin, keepOpened, switchBusiness } from '../store';
import RichEditor from './RichEditor';
import { htmlLines } from '../utils/invoiceStart';
import { ensureToken, findOrCreateFolder, uploadJSON } from '../services/googleDrive';
import { getCountryConfig, getStatesForCountry, validateTaxId, gstinFill, getCountriesForRegion, isModuleEnabled, getPaymentAccounts, createEmptyAccount, maskAccountNumber, reorderAccounts, setDefaultAccount, isValidUpiId, findSameBusiness, copyOfBusiness, businessKeyOf, localToday, decodeGstin, withFormerDetails } from '../utils';
import { normaliseLutArn, isLikelyLutArn, lutFyOptions, fyOf } from '../utils/lut';
// v1.10.36 — lucide's `Image` icon was imported as `Image`, which
// SHADOWED the browser's `HTMLImageElement` constructor. Reported:
// "Uncaught TypeError: et is not a constructor at onChange" on logo
// upload — the minified `et` was our imported React component, and
// `new Image()` inside handleImageUpload was trying to construct a
// React icon. Aliased to `ImageIcon` so `new Image()` resolves to
// the browser primitive again.
import { Save, Upload, Download, Plus, Trash2, Edit3, Image as ImageIcon, PenTool, Cloud, CloudOff, Building2, Lock, Search, Eye } from 'lucide-react';
import { initGoogleDrive, isConnected, disconnect } from '../services/googleDrive';
import { toast } from './Toast';
import { record as recordHappyMoment } from '../utils/happyMoments';
import { confirmAction, promptAction } from './ConfirmModal';
import PrintSettings from './PrintSettings';
import SettingsInvoicePreview from './SettingsInvoicePreview';
import HelpButton from './HelpButton';
import PageHeader from './PageHeader';
import BooksLockSettings from './BooksLockSettings';
import AppLockSettings from './AppLockSettings';
import StaffLogins from './StaffLogins';
import { currentStaff } from '../utils/appLock';
import { hiddenSettings } from '../utils/staffAccess';
import PrivacyInternet from './PrivacyInternet';
import AppearanceSettings from './AppearanceSettings';
import ReminderSettings from './ReminderSettings';
import PhoneAccessSettings from './PhoneAccessSettings';
import CostCentreSettings from './CostCentreSettings';
import YourFields from './YourFields';
import { BusinessTypePanel, FeaturesPanel, useFeatureDraft } from './FeatureSettings';
import { BUSINESS_SETTINGS_EVENT, takeSettingsOf } from '../utils/businessSwitch';
import { liveBusiness } from '../utils/bizKeys';
import { rekeyCentres } from '../utils/costCentres';
import InvoiceNumberSettings from './InvoiceNumberSettings';
import InvoiceStartSettings from './InvoiceStartSettings';
import SignatureImages, { SIGN_LAYOUTS } from './SignatureImages';
import { PURPOSE_CODE_OPTIONS } from '../utils/purposeCodes';
import DailyBackups from './DailyBackups';
import CompanyBackup from './CompanyBackup';
import DataFolders, { CompanyFolderAsk } from './DataFolders';
import { AppAndUpdates, BackupFiles, useAppStatus } from './AppSettings';
import { QUICK_TERMS } from '../utils/termsDefaults';
import { batchesOn } from './useBatchStock'; // v1.10.88 (#229)
import ComboInput from './ComboInput';
import { TaxRatesSetting, RoundOffSetting } from './InvoiceDefaults';
import { SETTINGS_TABS, ALL_SECTIONS, tabOf, tabName, sectionsOf, searchSettings, ADD_BUSINESS_KEY } from '../utils/settingsIndex';
import { spotlight, openFoldsAround } from '../utils/spotlight';
import SettingsFold from './SettingsFold';
import { markBackupCopied } from '../utils/backupReminder';

// v1.10.36 - the tab bar. v1.10.88 - the tabs and their sections are in
// utils/settingsIndex.js, with the list the Settings search and Ctrl+K use.
// Old section ids (Ctrl+K search, the app window's "Check for updates", saved
// tabs) open their tab and scroll to the section.
// v1.10.83 - the ? button opens the guide for the tab that is open.
// Each card inside a tab has its own ? next to its title too. The docs build
// (docs-site/build.mjs) checks that every one of these exists.
const SETTINGS_TAB_DOCS = {
  'section-biztype': 'settings#business-type',
  'section-company': 'settings#company-details', 'section-profiles': 'settings#business-profiles',
  'section-invnumber': 'settings#invoice-numbers', 'section-taxrates': 'settings#tax-rates', 'section-roundoff': 'settings#round-off',
  'section-terms': 'settings#terms', 'section-newinvoice': 'settings#new-invoice', 'section-print': 'print-settings', 'section-modules': 'settings#features',
  'section-stock': 'settings#stock', 'section-region': 'settings#region', 'section-lock': 'settings#lock', 'section-staff': 'settings#staff-logins', 'section-phone': 'phone', 'section-privacy': 'security#offline-mode',
  'section-backups': 'backup#automatic-backups', 'section-books': 'backup#close-books', 'section-cloud': 'settings#google-drive', 'section-data': 'backup#export-import',
  'section-updates': 'settings#updates', 'section-app': 'settings#restart', 'section-backupzip': 'backup#backup-zip', 'section-appearance': 'settings#appearance',
  'section-reminders': 'settings#reminders', 'section-yourfields': 'settings#your-fields',
  'section-datafolders': 'backup#where-data-lives',
};

export default function SettingsView({ onSaved, onOpenTrash }) {
  const [profile, setProfile] = useState({
    businessName: '', address: '', state: '', gstin: '', pan: '',
    email: '', phone: '', bankName: '', accountNumber: '', ifsc: '',
    logo: '', logoHeight: 48, signature: '', signatureHeight: 60, stamp: '', stampHeight: 70, upiId: '', googleClientId: '', googleDriveFolder: 'GST Billing Invoices',
  });
  // v1.10.83 - Settings is tabbed: each tab shows only its own page (asked
  // for: "instead of bigger setting pages it should load as tab pages").
  // Hidden tabs stay mounted, so an unsaved change on one tab is kept when
  // switching and the one Save bar still covers every tab. The open tab is
  // remembered for this browser session.
  const TAB_KEY = 'gst_settingsTab';
  // `activeSection` holds the open TAB's id; setActiveSection takes a tab or
  // a section id (a section: its tab opens and the page scrolls to it).
  const [activeSection, setActiveSectionState] = useState(() => {
    try { return tabOf(sessionStorage.getItem(TAB_KEY)); } catch { return SETTINGS_TABS[0][0]; }
  });
  const scrollToSection = (id) => {
    if (!ALL_SECTIONS.includes(id) || id === sectionsOf(tabOf(id))[0]) return;
    setTimeout(() => {
      const el = document.getElementById(id);
      openFoldsAround(el); // v1.10.90 - a section inside a "More options" fold
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };
  const setActiveSection = (id) => {
    const tab = tabOf(id);
    setActiveSectionState(tab);
    try { sessionStorage.setItem(TAB_KEY, tab); } catch { /* storage blocked */ }
    scrollToSection(id);
  };
  // v1.10.88 - the search box at the top: a word -> the cards and settings
  // that match (utils/settingsIndex.js, the same list as Ctrl+K); a click
  // opens the tab, scrolls to the card and outlines it (or the box in it).
  const [findText, setFindText] = useState('');
  const found = searchSettings(findText);
  const jumpTo = (item) => {
    setFindText('');
    setActiveSection(item.id);
    if (item.find) spotlight({ text: item.find, fallbackId: item.id });
    else {
      setTimeout(() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      spotlight({ id: item.id });
    }
  };
  // Opened at a section from elsewhere (App's openSettingsAt): first open
  // through sessionStorage, already open through this event.
  useEffect(() => {
    try { scrollToSection(sessionStorage.getItem(TAB_KEY)); } catch { /* storage blocked */ }
    const onOpen = (e) => setActiveSection(e.detail);
    window.addEventListener('fgsb:settings-open', onOpen);
    return () => window.removeEventListener('fgsb:settings-open', onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v1.10.55 — reported (#43, @sangwanmail-eng): "Some time details not save
  // after update in setting tab", and the title said there was no save button
  // at all.
  //
  // There is one, but the Company form runs ~450 lines of UI and its only
  // Save button sits at the very bottom. Edit your GSTIN near the top, scroll
  // on to another section, and nothing on screen tells you the change is
  // still unsaved — leave the page and it is gone.
  //
  // It reads as "sometimes" because this page mixes three persistence models
  // with no visible difference between them: Features toggles save silently
  // on click, Region saves on click and shows a toast, while Company, Invoice
  // Numbers and Terms each need their own button. Some edits stick, some
  // vanish, and the UI gives the user no way to predict which.
  //
  // Fix: track whether the profile differs from what was last persisted and
  // surface a sticky bar while it does, so the save is reachable from
  // anywhere on the page and unsaved work is never silent.
  const savedProfileRef = useRef(null);
  const [profileDirty, setProfileDirty] = useState(false);
  // v1.10.75 - the Company form stays locked until the saved profile has
  // loaded. On a slow PC, anything typed before then was silently replaced
  // when the load finished (found by the release gate on a busy machine).
  const [profileLoaded, setProfileLoaded] = useState(false);
  // Both the save bar and the "Jump to" bar stick to the top. They used to
  // share top: 0, so the save bar sat on top of the jump bar and hid it. The
  // jump bar now sticks just below the save bar, measured live because the
  // save bar wraps to two lines on narrow screens.
  // v1.10.83 - its height only set where a scrolled-to section stopped; tabs
  // open each page at the top, so that measurement went.
  const saveBarRef = useRef(null);

  // v1.10.56 — reported (#44, @sangwanmail-eng): "Firm profile setting not
  // saved. every time show popup".
  //
  // The profile was in fact saving fine. The v1.10.55 unsaved-changes
  // tracker was wrong: it recorded the on-disk baseline in handleSave only,
  // but the profile is persisted from THREE places —
  //   1. handleSave              (the Save Profile button)
  //   2. updateAccounts          (payment accounts auto-persist, v1.10.16)
  //   3. handleLoadProfile       (switching business profile)
  // After 2 or 3, the data was on disk but the baseline still held the older
  // copy, so the bar insisted there were unsaved changes forever — and the
  // beforeunload guard then threw a browser confirm dialog on every close.
  // That popup is what the user was seeing.
  //
  // Fix: one helper, called from every path that persists, so the baseline
  // can never drift from what is actually stored.
  const markProfileSaved = (p) => {
    savedProfileRef.current = JSON.stringify(p);
    setActiveBusiness(p);
    setProfileDirty(false);
  };

  // Recompute against the persisted baseline whenever the form changes.
  // Compared by value, not by "did an onChange fire", so typing a character
  // and deleting it again correctly leaves you clean.
  useEffect(() => {
    if (savedProfileRef.current === null) return; // profile not loaded yet
    setProfileDirty(JSON.stringify(profile) !== savedProfileRef.current);
  }, [profile]);

  // v1.10.56 — the beforeunload confirm added in v1.10.55 is GONE.
  // Even with the baseline bug fixed it was the wrong tool: it hijacks the
  // browser's own close dialog for a form the user may have no intention of
  // saving, and any future drift in the dirty check turns straight into a
  // popup on every exit. The sticky bar already makes unsaved work visible
  // without interrupting anyone.
  const [saving, setSaving] = useState(false);
  const [termsTemplates, setTermsTemplates] = useState([]);
  const [startTermsId, setStartTermsId] = useState('');
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [driveConnected, setDriveConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [businessProfiles, setBusinessProfiles] = useState([]);
  // v1.10.90 - a business just added: back it up to a folder of its own? (optional)
  const [askFolderFor, setAskFolderFor] = useState(null);
  // v1.10.79 - Invoice Number Format is its own component (InvoiceNumberSettings);
  // the page's "Save all" bar talks to it through this ref and two flags.
  const invNumRef = useRef(null);
  const [invNumDirty, setInvNumDirty] = useState(false);
  const [invNumSaving, setInvNumSaving] = useState(false);
  // The business this page belongs to (as saved), for its own numbering (#95).
  const [activeBusiness, setActiveBusiness] = useState(null);
  // v1.10.86 - what this copy can do, for App & updates and the backup ZIPs.
  const appStatus = useAppStatus();
  const [regionMode, setRegionModeState] = useState(getRegionMode());
  // v1.10.83 - Business type + Features: a draft, applied by "Save all changes".
  const features = useFeatureDraft();
  const [stockAlerts, setStockAlerts] = useState({ enabled: true, threshold: 5 });
  const [stockAlertsSaving, setStockAlertsSaving] = useState(false);
  // v1.10.75 - what is on disk for the forms that have their own Save, so
  // the bottom "Save all changes" bar knows what is still unsaved.
  const [stockSaved, setStockSaved] = useState(null);
  const fileInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const sigInputRef = useRef(null);
  const stampInputRef = useRef(null);
  const companyFormRef = useRef(null);
  const profileSaveRef = useRef(null); // the save the form just started
  const visibleCountries = getCountriesForRegion(regionMode);

  const handleRegionChange = (mode) => {
    setRegionModeState(mode);
    setRegionMode(mode);
    toast(`Region preference: ${mode === 'india' ? 'India only' : mode === 'international' ? 'International only' : 'Both'}`, 'success');
  };

  // v1.10.88 - Print & PDF moved an older signature into Branding (its
  // "Move it to Branding"): take it in without reloading the page, so edits
  // not saved yet stay. The saved copy (the unsaved-changes baseline) and the
  // app's profile get it too.
  useEffect(() => {
    const take = (e) => {
      const sig = e.detail?.signature;
      if (!sig) return;
      setProfile((prev) => ({ ...prev, signature: prev.signature || sig }));
      if (savedProfileRef.current) {
        const base = { ...JSON.parse(savedProfileRef.current), signature: sig };
        savedProfileRef.current = JSON.stringify(base);
        onSaved?.(base);
      }
    };
    window.addEventListener('fgsb:signature-moved', take);
    return () => window.removeEventListener('fgsb:signature-moved', take);
  }, [onSaved]);

  useEffect(() => {
    getProfile().then((p) => {
      setProfile(p);
      // Baseline for the unsaved-changes check — what is currently on disk.
      savedProfileRef.current = JSON.stringify(p);
      setActiveBusiness(p);
    }).catch(() => {}).finally(() => setProfileLoaded(true));
    loadTemplates();
    loadBusinessProfiles();
    setDriveConnected(isConnected());
    getStockAlertSettings().then((v) => { setStockAlerts(v); setStockSaved(JSON.stringify(v)); }).catch(() => {});
  }, []);

  const loadTemplates = async () => {
    const [list, id, last] = await Promise.all([getTermsTemplates(), getDefaultTermsId().catch(() => null), getLastTermsPreset().catch(() => null)]);
    setTermsTemplates(list);
    // A business-type preset picked last on an invoice: no template here is the starting one.
    setStartTermsId(last?.used ? '' : list.some((t) => t.id === id) ? id : list[0]?.id || '');
  };
  // v1.10.89 (#279) - another business opened: every panel reads its settings afresh.
  const [bizTick, setBizTick] = useState(0);
  useEffect(() => {
    const on = () => {
      setBizTick((n) => n + 1);
      loadTemplates().catch(() => {});
      // v1.10.90 - each business has its own low-stock settings.
      getStockAlertSettings().then((v) => { setStockAlerts(v); setStockSaved(JSON.stringify(v)); }).catch(() => {});
    };
    window.addEventListener(BUSINESS_SETTINGS_EVENT, on);
    return () => window.removeEventListener(BUSINESS_SETTINGS_EVENT, on);
  }, []);
  const startWithTerms = async (tpl) => {
    try {
      await setDefaultTermsId(tpl.id);
      setStartTermsId(tpl.id);
      toast(`New invoices${businessProfiles.length > 1 ? ` of ${activeBusiness?.businessName || 'this business'}` : ''} start with "${tpl.name}"`, 'success');
    } catch { toast('Could not save. Try again.', 'error'); }
  };
  const loadBusinessProfiles = async () => setBusinessProfiles(await getAllProfiles());

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  // ---- Payment Accounts manager ----
  // `editingAccount` = null ⇒ closed; an account object ⇒ form open for that
  // account; a fresh `createEmptyAccount()` ⇒ Add new flow. Saving merges back
  // into profile.paymentAccounts; profile.upiId/bankName/etc. are mirrored to
  // the DEFAULT account on save so legacy code paths and v1.4.x backups keep
  // working without a data migration.
  const [editingAccount, setEditingAccount] = useState(null);
  const [accountUpiWarning, setAccountUpiWarning] = useState('');

  // v1.10.89 (#151) - answers whether it was saved; the callers said "Account
  // added" even when the save failed, and the rest of the app (a new invoice)
  // kept the old accounts until the page was loaded again.
  const updateAccounts = async (nextAccounts) => {
    // Mirror the default account's fields onto the profile's flat bank/UPI
    // fields. Means: a v1.4.x reader of the same profile.json still sees the
    // current default account's details, and the existing flat-field code
    // paths (e.g. legacy fallback in InvoicePreview) continue to work.
    const def = nextAccounts.find(a => a.isDefault) || nextAccounts[0];
    const changes = {
      paymentAccounts: nextAccounts,
      ...(def ? {
        bankName: def.bankName || '',
        accountNumber: def.accountNumber || '',
        ifsc: def.ifsc || '',
        swift: def.swift || '',
        upiId: def.upiId || '',
      } : {}),
    };
    // Only the accounts are saved: a GSTIN or name typed above and not saved
    // yet stays unsaved. Saved along with them, it looked like another
    // business, which started with none of this one's settings.
    setProfile((prev) => ({ ...prev, ...changes }));
    const next = { ...(savedProfileRef.current ? JSON.parse(savedProfileRef.current) : profile), ...changes };
    // v1.10.16 — every account change (add, default, delete, reorder, switch
    // on/off) is saved at once, without the main Save button.
    // v1.10.56 (#44) — refresh the baseline on success, or the bar would
    // keep claiming unsaved changes for something already on disk.
    try {
      await saveProfile(next);
    } catch {
      toast('Could not save the payment accounts. They are still on this screen: press Save business details to try again.', 'error', 8000);
      return false;
    }
    markProfileSaved(next);
    setProfile((prev) => ({ ...prev })); // what is still unsaved counts again
    if (next.businessName?.trim()) await onSaved?.(next);
    return true;
  };

  const openAddAccount = () => {
    const fresh = createEmptyAccount();
    const existing = getPaymentAccounts(profile);
    // First account auto-marks Primary so the user never sees a "no default" state.
    if (existing.length === 0) fresh.isDefault = true;
    setEditingAccount(fresh);
    setAccountUpiWarning('');
  };

  const openEditAccount = (acc) => {
    setEditingAccount({ ...acc });
    setAccountUpiWarning('');
  };

  const cancelAccount = () => { setEditingAccount(null); setAccountUpiWarning(''); };

  const saveAccountForm = async () => {
    if (!editingAccount) return;
    const existing = getPaymentAccounts(profile).filter(a => a.id !== 'legacy');
    const idx = existing.findIndex(a => a.id === editingAccount.id);
    const next = idx >= 0 ? existing.map((a, i) => i === idx ? editingAccount : a) : [...existing, editingAccount];
    // Enforce: exactly one default (or zero if list empty).
    if (editingAccount.isDefault) {
      next.forEach(a => { if (a.id !== editingAccount.id) a.isDefault = false; });
    } else if (!next.some(a => a.isDefault) && next.length > 0) {
      next[0].isDefault = true;
    }
    setEditingAccount(null);
    setAccountUpiWarning('');
    if (await updateAccounts(next)) toast(idx >= 0 ? 'Account updated' : 'Account added', 'success');
  };

  const removeAccount = async (acc) => {
    if (!await confirmAction({
      title: `Delete payment account "${acc.label || acc.bankName || 'this account'}"?`,
      message: 'Existing invoices that used this account keep their bank details as they were saved, so their PDFs stay exactly as printed.',
      confirmLabel: 'Delete account',
      tone: 'danger',
    })) return;
    const next = getPaymentAccounts(profile).filter(a => a.id !== 'legacy' && a.id !== acc.id);
    if (next.length > 0 && !next.some(a => a.isDefault)) next[0].isDefault = true;
    if (await updateAccounts(next)) toast('Account removed', 'success');
  };

  const markDefault = async (acc) => {
    const next = setDefaultAccount(getPaymentAccounts(profile).filter(a => a.id !== 'legacy'), acc.id);
    if (await updateAccounts(next)) toast(`Default → ${acc.label || acc.bankName || 'account'}`, 'success');
  };

  const toggleAccountActive = (acc) => {
    const next = getPaymentAccounts(profile)
      .filter(a => a.id !== 'legacy')
      .map(a => a.id === acc.id ? { ...a, isActive: !(a.isActive !== false) } : a);
    updateAccounts(next);
  };

  const moveAccountIdx = (idx, delta) => {
    const list = getPaymentAccounts(profile).filter(a => a.id !== 'legacy');
    const next = reorderAccounts(list, idx, idx + delta);
    updateAccounts(next);
  };

  const importLegacyAsAccount = async () => {
    const fresh = createEmptyAccount(profile.bankName || 'Default account');
    fresh.bankName = profile.bankName || '';
    fresh.accountNumber = profile.accountNumber || '';
    fresh.ifsc = profile.ifsc || '';
    fresh.swift = profile.swift || '';
    fresh.upiId = profile.upiId || '';
    fresh.isDefault = true;
    if (await updateAccounts([fresh])) toast('Imported existing bank details as your first account', 'success');
  };

  const handleImageUpload = (field, e) => {
    const file = e.target.files?.[0];
    // v1.10.36 — Reset the input so re-selecting the SAME file re-fires
    // onChange. Without this, if a user's upload silently failed once
    // (browser can't decode HEIC etc.) they had to pick a DIFFERENT file
    // to try again; picking the same file was a no-op.
    try { e.target.value = ''; } catch { /* ignore */ }
    if (!file) return;

    // v1.10.36 — Reported "not able to set logo it show nothing".
    // Previous strict MIME whitelist (png/jpeg/webp/svg) silently
    // rejected HEIC/HEIF (iPhone default), GIF, BMP, TIFF with a
    // one-line toast users often missed. Now: accept anything the
    // browser can decode. The <img>.onerror fallback catches truly
    // undecodable files with a clearer message. Non-image files are
    // still caught by the .type prefix guard.
    if (!file.type.startsWith('image/') && file.type !== '') {
      toast(`This doesn't look like an image (type: ${file.type || 'unknown'}). Try a PNG or JPEG.`, 'warning', 6000);
      return;
    }
    // v1.10.90 (ERR-122) - any size: made small enough for an invoice here.
    const label = ({ logo: 'Logo', signature: 'Signature', stamp: 'Stamp' })[field] || 'Image';
    shrinkPicture(file, field).then((dataUrl) => {
      setProfile(prev => ({ ...prev, [field]: dataUrl }));
      toast(`${label} uploaded. Click Save business details to keep it.`, 'success', 4000);
    }).catch(() => {
      // v1.10.36 - HEIC from an iPhone is the usual cause.
      toast(`Could not decode this image (type: ${file.type || 'unknown'}). If it's a HEIC from iPhone, share it as JPEG — in Photos: Share → Copy Photo → Files → paste, or set Camera Format = "Most Compatible".`, 'error', 10000);
    });
  };

  const removeImage = (field) => setProfile(prev => ({ ...prev, [field]: '' }));

  const handleSave = (e) => {
    e.preventDefault();
    profileSaveRef.current = saveBusinessDetails();
  };
  // v1.10.91 (#328) - a corrected name or GSTIN is saved with the old one, so
  // the invoices, purchases and receipts made under it stay this business's.
  const detailsToSave = () => withFormerDetails(profile, activeBusiness);
  const saveBusinessDetails = async () => {
    const profile = detailsToSave();
    // v1.10.89 - the books go by GSTIN, so a new business with the GSTIN of a
    // saved one would take that one's place.
    const taken = !businessKeyOf(activeBusiness) && profile.gstin?.trim()
      && businessProfiles.find((bp) => businessKeyOf(bp) === businessKeyOf(profile) && bp.businessName?.trim().toLowerCase() !== profile.businessName?.trim().toLowerCase());
    if (taken && !await confirmAction({
      title: `${taken.businessName} already has this GSTIN`,
      message: `The app keeps separate books for each GSTIN. Saving puts ${profile.businessName} in the place of ${taken.businessName}, with the same invoices. If they are two businesses, go back and correct the GSTIN.`,
      confirmLabel: 'Save in its place',
      tone: 'warning',
    })) return false;
    try {
      setSaving(true);
      await saveProfile(profile);
      // v1.10.79 (#95) - saved under a new GSTIN or name: its own numbering follows.
      const oldKey = businessKeyOf(activeBusiness);
      const newKey = businessKeyOf(profile);
      if (oldKey && newKey && oldKey !== newKey) await renameNumberSeries(oldKey, newKey).catch(() => {});
      // v1.10.89 (#279) - and its type, features, print style and terms.
      // Kept only while the settings in use are its own (the menu can have
      // opened another business since this form was loaded).
      await takeSettingsOf(profile, { keep: !!oldKey && liveBusiness() === oldKey, fresh: !oldKey });
      // Its entry in Your businesses goes along with a corrected GSTIN or name
      // (not when both changed: that is another business typed over this one).
      const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
      if (oldKey && newKey && oldKey !== newKey && (same(profile.businessName, activeBusiness?.businessName) || same(profile.gstin, activeBusiness?.gstin))) {
        const list = await getAllProfiles().catch(() => []);
        const entry = copyOfBusiness(list, activeBusiness);
        if (entry && !copyOfBusiness(list, profile)) await saveBusinessProfile({ ...profile, id: entry.id });
        // v1.10.90 (#326) - its own clients, products and suppliers go along
        // (after its entry above: the server refuses while the old one is saved).
        await renameBusinessOwner(activeBusiness, profile).catch(() => {});
        loadBusinessProfiles();
      }
      // v1.10.83 (#112) - and its cost centres.
      if (oldKey && newKey && oldKey !== newKey) {
        await getCostCentres()
          .then((list) => list.some((c) => c.business === oldKey) && saveCostCentres(rekeyCentres(list, oldKey, newKey)))
          .catch(() => {});
      }
      // v1.10.16 — reported: "uploaded logo and saved but it's not showing on
      // invoice". Root cause was a stale `freegstbill_invoiceOptions.showLogo`
      // in localStorage from before the upload — DEFAULT_OPTIONS has it true,
      // but a false persisted from an earlier state kept it hidden even after
      // the upload. Now: whenever the user saves a profile that has a logo,
      // we force `showLogo: true` in the persisted invoice options. Same for
      // signature. Users who consciously want to hide the logo can still
      // uncheck it in the Customize panel — this fix only rescues the
      // silent-fail case.
      //
      // v1.10.36 — Reported again: "not able to set logo it show nothing
      // after saving". Root cause of the recurrence: v1.10.16 only wrote
      // to localStorage, but InvoiceGenerator fetches display options
      // from the SERVER on mount (see line ~631) and merges those over
      // the localStorage value. So a stale server-side `showLogo:false`
      // kept overriding the local override. Fix: PUSH the updated
      // display options to the server too — one API call keeps both
      // stores in sync. Non-blocking (.catch()) so a slow server
      // doesn't delay the "Profile saved" toast.
      if (profile.logo || profile.signature) {
        try {
          const raw = localStorage.getItem('freegstbill_invoiceOptions');
          const opts = raw ? JSON.parse(raw) : {};
          if (profile.logo) opts.showLogo = true;
          if (profile.signature) opts.showSignature = true;
          localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify(opts));
          // Also sync to server so InvoiceGenerator's mount-load doesn't
          // overwrite our fix with a stale server-side value.
          try {
            const serverOpts = await getInvoiceDisplayOptions().catch(() => null);
            const merged = { ...(serverOpts || {}), ...opts };
            saveInvoiceDisplayOptions(merged).catch(() => { /* non-blocking */ });
          } catch { /* server unreachable — localStorage still updated */ }
        } catch { /* localStorage full or blocked — skip */ }
      }
      if (onSaved) await onSaved(profile);
      // v1.10.55 (#43) — mark this state as the persisted baseline so the
      // unsaved-changes bar disappears.
      setProfile(profile);
      markProfileSaved(profile);
      toast('Business details saved!', 'success');
      if (!oldKey && newKey) setAskFolderFor(profile);
      return true;
    } catch (err) {
      // v1.10.90 (#322) - too big for the server: the pictures, so say which.
      toast(err?.status === 413
        ? 'Could not save: the logo, signature or stamp is too big. Remove it and pick it again; the app makes it smaller.'
        : `Could not save the business details${err?.message ? ` (${err.message})` : ''}.`, 'error', 10000);
      return false;
    }
    finally { setSaving(false); }
  };

  // Google Drive
  const handleConnectDrive = async () => {
    if (!profile.googleClientId.trim()) {
      toast('Enter your Google OAuth Client ID first', 'warning');
      return;
    }
    setConnecting(true);
    try {
      const result = await initGoogleDrive(profile.googleClientId);
      if (result.success) {
        setDriveConnected(true);
        toast('Connected to Google Drive!', 'success');
      } else {
        toast('Failed: ' + (result.error || 'Unknown error'), 'error');
      }
    } catch (err) {
      toast('Connection failed: ' + err.message, 'error');
    }
    setConnecting(false);
  };

  const handleDisconnectDrive = () => {
    disconnect();
    setDriveConnected(false);
    toast('Disconnected from Google Drive', 'info');
  };

  // Export / Import (granular)
  const ALL_BACKUP_PARTS = [
    { id: 'profile',        label: 'Business details',         hint: 'This business: name, address, GSTIN, bank, logo, signature' },
    { id: 'profiles',       label: 'All your businesses',      hint: 'Every business in Your businesses' },
    { id: 'bills',          label: 'Invoices / bills',         hint: 'Tax invoices, proforma, credit notes, etc.' },
    { id: 'clients',        label: 'Clients',                  hint: 'Saved client directory' },
    { id: 'products',       label: 'Products / Inventory',     hint: 'Product catalog with HSN, rate, stock' },
    { id: 'expenses',       label: 'Expenses',                 hint: 'Expense tracker entries and the cash book' },
    { id: 'purchases',      label: 'Purchase bills',           hint: 'Vendor bills used for ITC, and purchase orders' },
    { id: 'recurring',      label: 'Recurring invoices',       hint: 'Invoices that repeat every week, month or year' },
    { id: 'receipts',       label: 'Receipts',                 hint: 'Payment receipts' },
    { id: 'termsTemplates', label: 'Terms and conditions',     hint: 'Your saved terms' },
    { id: 'meta',           label: 'App settings',             hint: 'Region, features, invoice number format, what shows on invoices' },
    { id: 'localStorage',   label: 'Preferences on this computer', hint: 'Your own units, dark or light screens, last region' },
  ];

  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [exportSel, setExportSel] = useState(() => Object.fromEntries(ALL_BACKUP_PARTS.map(p => [p.id, true])));
  const [importSel, setImportSel] = useState(() => Object.fromEntries(ALL_BACKUP_PARTS.map(p => [p.id, true])));
  const [importInspection, setImportInspection] = useState(null);
  const [importJsonText, setImportJsonText] = useState('');
  const [exportToDrive, setExportToDrive] = useState(false);
  const [drivePending, setDrivePending] = useState(false);

  const toggleExport = (id) => setExportSel(prev => ({ ...prev, [id]: !prev[id] }));
  const toggleImport = (id) => setImportSel(prev => ({ ...prev, [id]: !prev[id] }));
  const exportToggleAll = (val) => setExportSel(Object.fromEntries(ALL_BACKUP_PARTS.map(p => [p.id, val])));
  // v1.10.74 - "Select all (with data)" ticks only categories that have data in the file
  const importToggleAll = (val) => setImportSel(Object.fromEntries(ALL_BACKUP_PARTS.map(p => [p.id, val && (importInspection?.counts?.[p.id] || 0) > 0])));

  const runExport = async () => {
    try {
      const json = await exportAllData(exportSel);
      const fileName = `freegstbill-backup-${new Date().toISOString().split('T')[0]}.json`;

      // Local download (always)
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName; a.click();
      URL.revokeObjectURL(url);
      markBackupCopied(localToday()); // v1.10.88 - the bell's backup reminder starts again

      // Optional Google Drive copy
      if (exportToDrive) {
        if (!profile?.googleClientId) {
          toast('Google Drive is not set up. Add the Google client ID in Settings, Data & Backups, Google Drive backup, For experts.', 'warning');
        } else {
          setDrivePending(true);
          const ok = await ensureToken(profile.googleClientId);
          if (!ok) { toast('Drive auth failed — backup downloaded locally only', 'warning'); }
          else {
            const folderName = (profile.googleDriveFolder || 'GST Billing Invoices') + ' - Backups';
            const folderId = await findOrCreateFolder(folderName);
            const result = await uploadJSON(fileName, json, folderId);
            toast(`Saved to Drive — ${result.name}`, 'success');
          }
          setDrivePending(false);
        }
      }

      toast('Backup downloaded', 'success');
      setShowExportModal(false);
    } catch (err) {
      console.error(err);
      toast('Export failed: ' + (err.message || 'unknown error'), 'error');
      setDrivePending(false);
    }
  };

  const handleImportPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const inspection = inspectBackup(text);
      if (!inspection.valid) { toast("This file doesn't look like a Free GST Billing backup.", 'error'); return; }
      setImportInspection(inspection);
      setImportJsonText(text);
      // Auto-tick only the parts that actually have data in the file
      const auto = {};
      ALL_BACKUP_PARTS.forEach(p => { auto[p.id] = (inspection.counts[p.id] || 0) > 0; });
      setImportSel(auto);
      setShowImportModal(true);
    } catch { toast('Could not read the file', 'error'); }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const runImport = async () => {
    try {
      const result = await importData(importJsonText, importSel);
      // v1.10.74 - list every restored category, not just five of them
      const parts = [];
      if (result.billCount) parts.push(`${result.billCount} invoice(s)`);
      if (result.hasProfile) parts.push('business details');
      if (result.profileCount) parts.push(`${result.profileCount} business(es)`);
      if (result.templateCount) parts.push(`${result.templateCount} template(s)`);
      if (result.clientCount) parts.push(`${result.clientCount} client(s)`);
      if (result.productCount) parts.push(`${result.productCount} product(s)`);
      if (result.expenseCount) parts.push(`${result.expenseCount} expense(s)`);
      if (result.purchaseCount) parts.push(`${result.purchaseCount} purchase bill(s)`);
      if (result.recurringCount) parts.push(`${result.recurringCount} recurring invoice(s)`);
      if (result.receiptCount) parts.push(`${result.receiptCount} receipt(s)`);
      const lsCount = importSel.localStorage ? (importInspection?.counts?.localStorage || 0) : 0;
      if (lsCount) parts.push(`${lsCount} local preference(s)`);
      toast(parts.length ? `Restored: ${parts.join(', ')}` : 'Restore complete', 'success');
      recordHappyMoment('restore'); // v1.10.88 - after the import, so a restored copy of the key cannot undo it
      if (importSel.profile) { const p = await getProfile(); setProfile(p); if (onSaved) onSaved(p); }
      if (importSel.termsTemplates) loadTemplates();
      if (importSel.profiles) loadBusinessProfiles();
      setShowImportModal(false);
      setImportInspection(null);
      setImportJsonText('');
    } catch (err) {
      console.error(err);
      toast('Import failed: ' + (err.message || 'unknown error'), 'error');
    }
  };

  const saveStockAlerts = async () => {
    setStockAlertsSaving(true);
    try {
      await saveStockAlertSettings(stockAlerts);
      setStockSaved(JSON.stringify(stockAlerts));
      toast('Low-stock alert settings saved', 'success');
    } catch { toast('Failed to save', 'error'); }
    setStockAlertsSaving(false);
  };

  // Terms templates
  const handleSaveTemplate = async () => {
    if (!editingTemplate.name.trim()) { toast('Name required', 'warning'); return; }
    await saveTermsTemplate({ ...editingTemplate });
    toast('Template saved!', 'success');
    setEditingTemplate(null);
    loadTemplates();
  };

  const handleDeleteTemplate = async (id) => {
    if (await confirmAction({
      title: 'Delete this template?',
      message: 'Existing invoices that used this Terms preset keep their text — this only removes the reusable template.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })) { await deleteTermsTemplate(id); toast('Deleted', 'success'); loadTemplates(); }
  };

  // Multi-business profiles
  // The saved profile the form was last loaded from (see findSameBusiness).
  const loadedProfileId = useRef(null);
  const sameSavedBusiness = () => findSameBusiness(businessProfiles, profile,
    businessProfiles.find((bp) => bp.id === loadedProfileId.current));

  const handleSaveAsProfile = async () => {
    if (!profile.businessName.trim()) { toast('Business name required', 'warning'); return; }
    // Update the saved profile of this same business, or create a new one
    const existing = sameSavedBusiness();
    await saveBusinessProfile({ ...profile, id: existing?.id || undefined });
    toast(existing ? 'Updated in Your businesses' : 'Saved in Your businesses', 'success');
    loadBusinessProfiles();
  };

  const handleLoadProfile = async (bp) => {
    // Keeps the form first, so nothing typed here is lost (#151: the other
    // business is read fresh; #125: a hidden one left behind hides again).
    let loaded;
    try {
      loaded = await switchBusiness(bp, { ...profile, id: sameSavedBusiness()?.id });
    } catch {
      toast(`Could not switch to ${bp.businessName}. Try again.`, 'error');
      return;
    }
    loadedProfileId.current = bp.id;
    loadBusinessProfiles();
    setProfile(loaded);
    // v1.10.56 (#44) — switching profiles persists immediately, so this IS
    // the saved state now.
    markProfileSaved(loaded);
    if (onSaved) await onSaved(loaded);
    toast(`Switched to ${bp.businessName}`, 'success');
  };

  // v1.10.85 (#125) - hide a company behind its own PIN, or show it again.
  const profilesChanged = () => { loadBusinessProfiles(); window.dispatchEvent(new Event('fgsb:profiles-changed')); };
  const handleHideProfile = async (bp) => {
    if (businessProfiles.filter((p) => !p.hidden).length < 2) {
      toast('Keep at least one business that is not hidden, so the app has one to open.', 'warning');
      return;
    }
    const pin = (await promptAction({
      title: `Hide ${bp.businessName}`,
      message: 'It leaves the business list until this PIN is typed (business list -> Open a hidden business). Use a PIN different from the app lock. This hides the business from view; it does not encrypt it.',
      inputType: 'password', placeholder: '6 or 8 digits', confirmLabel: 'Next',
    }))?.trim();
    if (!pin) return;
    if (!/^(\d{6}|\d{8})$/.test(pin)) { toast('The PIN must be 6 or 8 digits.', 'error'); return; }
    const again = (await promptAction({ title: 'Type the same PIN again', inputType: 'password', placeholder: '6 or 8 digits', confirmLabel: 'Hide business' }))?.trim();
    if (again !== pin) { if (again !== undefined) toast('The two PINs were not the same. Nothing changed.', 'error'); return; }
    try {
      const r = await setCompanyHidePin(bp.id, pin);
      keepOpened(r.profile, r.key); // stays in the list in this window until a switch or restart
      toast(`${bp.businessName} is hidden. Open it with its PIN from the business list.`, 'success');
      profilesChanged();
    } catch { toast('Could not hide the business.', 'error'); }
  };
  const handleShowProfile = async (bp) => {
    const currentPin = (await promptAction({ title: `Stop hiding ${bp.businessName}`, message: 'Type its PIN.', inputType: 'password', placeholder: '6 or 8 digits', confirmLabel: 'Stop hiding' }))?.trim();
    if (!currentPin) return;
    try {
      await setCompanyHidePin(bp.id, null, currentPin);
      toast(`${bp.businessName} is in the business list again.`, 'success');
      profilesChanged();
    } catch (e) {
      toast(e?.body?.code === 'wait' ? `Too many wrong tries. Wait ${e.body.wait} seconds.` : 'Wrong PIN. Nothing changed.', 'error');
    }
  };

  const handleDeleteProfile = async (id) => {
    if (await confirmAction({
      title: 'Delete this saved business?',
      message: 'Invoices already saved for this business stay untouched. This only removes it from Your businesses.',
      confirmLabel: 'Delete business',
      tone: 'danger',
    })) {
      await deleteBusinessProfile(id);
      toast('Removed from Your businesses', 'success');
      loadBusinessProfiles();
    }
  };

  // v1.10.67 (#66 item 3, @sangwanmail-eng) — park the company that is on
  // screen into Business Profiles BEFORE clearing the form. This used to just
  // blank the fields, so the next Save wrote the new company over the old one
  // - and on a fresh install the old one had never been saved as a profile,
  // which meant it was gone for good. Clearing also resets the unsaved-changes
  // baseline, so an empty form no longer claims you have unsaved work.
  const handleAddNewProfile = async () => {
    const current = profile.businessName?.trim();
    if (current) {
      const existing = sameSavedBusiness();
      try {
        await saveBusinessProfile({ ...profile, id: existing?.id || undefined });
        loadedProfileId.current = null; // the form is about to be a new company
        await loadBusinessProfiles();
      } catch {
        toast('Could not save the current business, so nothing was cleared. Try Save business details first.', 'error');
        return;
      }
    }
    // #66 item 2 — a second company is almost always in the same country as
    // the first, and this is an India-first app; the browser locale guessed
    // United States on an Indian shop and started them on a US form.
    const blank = {
      businessName: '', address: '', city: '', state: '', pin: '', country: profile.country || 'India',
      gstin: '', pan: '', email: '', phone: '', bankName: '', accountNumber: '', ifsc: '', swift: '',
      logo: '', logoHeight: 48, signature: '', signatureHeight: 60, stamp: '', stampHeight: 70, upiId: '', googleClientId: '', googleDriveFolder: 'GST Billing Invoices',
    };
    setProfile(blank);
    markProfileSaved(blank);
    setTaxIdWarning('');
    toast(current ? `${current} is safe in Your businesses. Fill in the new business, then click Save business details` : 'Fill in the new business, then click Save business details', 'info', 6000);
    setActiveSection('section-company');
    setTimeout(() => companyFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // v1.10.88 - "+ Add another business" in the menu's business list: once the
  // business on screen has loaded (it is kept in Your businesses first), start
  // the empty form, as the button on Your businesses does. Settings already
  // open hears it through fgsb:settings-open.
  const addNewRef = useRef(handleAddNewProfile);
  useEffect(() => { addNewRef.current = handleAddNewProfile; });
  useEffect(() => {
    if (!profileLoaded) return undefined;
    const take = () => {
      try {
        if (sessionStorage.getItem(ADD_BUSINESS_KEY) !== '1') return;
        sessionStorage.removeItem(ADD_BUSINESS_KEY);
      } catch { return; }
      addNewRef.current();
    };
    take();
    window.addEventListener('fgsb:settings-open', take);
    return () => window.removeEventListener('fgsb:settings-open', take);
  }, [profileLoaded]);

  // v1.10.75 - one Save for the whole page (asked for: "a global save button
  // at the bottom, sticky, that saves all data filled anywhere"). Bank
  // accounts, Region and Print & PDF already save as they change; these wait
  // for a Save. v1.10.83 - Business type and Features joined them (asked for:
  // "just checkbox and save button to apply").
  const unsaved = [
    profileDirty && 'Business details',
    invNumDirty && 'Invoice number format',
    stockSaved !== null && JSON.stringify(stockAlerts) !== stockSaved && 'Low-stock alerts',
    !!editingTemplate && 'Terms template',
    ...features.unsaved,
  ].filter(Boolean);
  const saveAll = async () => {
    if (!unsaved.length) { toast('Everything is already saved', 'info'); return; }
    // The Business details form goes through its own submit, so its checks still run.
    // v1.10.89 (#279) - and first: a business just added gets its own type and
    // features only once it is saved (they would change the previous one's).
    let saved = true;
    if (profileDirty) {
      profileSaveRef.current = null;
      companyFormRef.current?.requestSubmit();
      saved = !!(await profileSaveRef.current);
    }
    const jobs = [];
    if (unsaved.includes('Invoice number format')) jobs.push(invNumRef.current?.save());
    if (unsaved.includes('Low-stock alerts')) jobs.push(saveStockAlerts());
    if (editingTemplate) jobs.push(handleSaveTemplate());
    if (features.unsaved.length) {
      if (businessKeyOf(activeBusiness) || (profileDirty && saved) || !liveBusiness()) features.save();
      else toast('Business type and features are not saved yet. Save the new business first.', 'warning', 6000);
    }
    await Promise.all(jobs);
  };
  const [previewOpen, setPreviewOpen] = useState(false); // v1.10.89 - Preview invoice, in the bottom bar
  const discardAll = () => {
    if (profileDirty && savedProfileRef.current) setProfile(JSON.parse(savedProfileRef.current));
    invNumRef.current?.discard();
    if (stockSaved !== null) setStockAlerts(JSON.parse(stockSaved));
    setEditingTemplate(null);
    features.discard();
  };

  const [taxIdWarning, setTaxIdWarning] = useState('');
  const handleTaxIdBlur = () => {
    const result = validateTaxId(profile.country, profile.gstin);
    setTaxIdWarning(result.ok ? '' : result.message);
  };


  return (
    <div className="settings-container">
      {askFolderFor && <CompanyFolderAsk company={askFolderFor} onClose={() => setAskFolderFor(null)} />}
      {/* v1.10.36 — Header lifted with a soft primary-accent gradient
           card, gear glyph in a rounded badge for visual identity, and
           a subtle count chip showing how many sections there are so
           the user has a scale expectation before diving in. */}
      {/* v1.10.86 - in the top bar (the tabs and the Save bar stay as they were);
          the "7 tabs" count is gone: the tabs are right under it. */}
      <PageHeader
        title="Settings"
        help={{ title: 'Settings', doc: SETTINGS_TAB_DOCS[sectionsOf(activeSection)[0]] || 'settings' }}
        subtitle="Your business, invoices, printing, backups and the app"
      />

      {/* v1.10.75 - the section buttons, pinned at the top. They wrap onto a
           second line rather than scroll sideways (asked for: "top should not
           be scrollable"). Saving moved to one bar at the bottom of the page,
           below. It used to be two stacked sticky bars (~140px), one of them a
           white strip in dark mode from an undefined --card-bg-rgb.
           History: v1.10.36/37 scroll-spy pills; v1.10.55 (#43) unsaved
           Company edits made visible; v1.10.67 (#66 item 9) one Save always
           on screen. */}
      <div ref={saveBarRef} className="settings-bar" style={{
          position: 'sticky',
          zIndex: 30,
          padding: '0.45rem 0.55rem',
          marginBottom: '1.25rem',
          borderRadius: 12,
          border: '1px solid var(--border)',
          background: 'var(--bg-secondary)', // solid: content must not show through
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.08)',
        }}>
        {/* v1.10.90 (#288) - and the cards a staff login may not use (the owner's
            PIN, staff logins, phones, closing the books; backups without that tick). */}
        <style>{ALL_SECTIONS
          .filter((id) => !sectionsOf(activeSection).includes(id) || hiddenSettings(currentStaff()).includes(id))
          .map((id) => `#${id}`).join(', ') + ' { display: none !important; }'}</style>
        <div className="settings-search">
          <Search size={15} aria-hidden="true" className="settings-search-icon" />
          <input type="search" className="form-input" value={findText} placeholder="Search settings: logo, bank, GSTIN, backup, invoice number…"
            aria-label="Search settings" onChange={(e) => setFindText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && found[0]) { e.preventDefault(); jumpTo(found[0]); }
              if (e.key === 'Escape') setFindText('');
            }} />
          {findText.trim() && (
            <div className="settings-search-results" role="listbox" aria-label="Matching settings">
              {found.length === 0 && <p className="settings-search-none">Nothing in Settings matches "{findText.trim()}". Try another word, or Ctrl+K to search the whole app.</p>}
              {found.map((item) => (
                <button key={`${item.id}-${item.label}`} type="button" role="option" aria-selected="false" className="settings-search-item"
                  title={`Open ${tabName(item.id)} and show ${item.label}`} onClick={() => jumpTo(item)}>
                  <span>{item.label}</span>
                  <span className="settings-search-tab">{tabName(item.id)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <nav className="settings-jumpnav" aria-label="Settings sections" style={{
          display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center',
        }}>
          {SETTINGS_TABS.map(([id, label]) => {
            const active = activeSection === id;
            return (
              <a key={id} href={`#${id}`} title={`Show the ${label} settings`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection(id);
                  window.scrollTo({ top: 0 });
                }}
                style={{
                  fontSize: '0.76rem',
                  fontWeight: active ? 700 : 600,
                  padding: '0.38rem 0.8rem',
                  borderRadius: 999,
                  background: active
                    ? 'linear-gradient(135deg, var(--primary), var(--primary-darker))'
                    : 'var(--bg-secondary)',
                  color: active ? '#fff' : 'var(--text)',
                  textDecoration: 'none',
                  border: active ? '1px solid transparent' : '1px solid var(--border)',
                  transition: 'all 0.18s ease',
                  whiteSpace: 'nowrap',
                  boxShadow: active ? '0 4px 12px rgba(var(--primary-rgb), 0.4)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = 'var(--primary-light, rgba(30,64,175,0.08))';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = 'var(--bg-secondary)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }
                }}>
                {label}
              </a>
            );
          })}
        </nav>
      </div>

      {/* v1.10.37 — Flex-column wrapper for visual reordering. Each
           section keeps its DOM position (safe for the anchor IDs +
           scroll-spy IntersectionObserver + tab order for the primary
           actions) but the CSS `order:` on each section root controls
           the on-screen sequence. Reported: "if you click on first
           Company it goes down then if you click on Profiles comes up
           — should be sorted in a way the pages". Now the on-screen
           order matches the jump-nav pill order exactly.
           Target: Company → Profiles → Terms → Print & PDF → Features
           → Stock → Region → Backups → Google Drive → Import/Export
           → Updates. */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>

      {/* ---- Stock Alerts ---- */}
      {/* v1.10.36 — Redesign: prior layout had an awkward grid with the
           threshold input crammed next to inline "Common picks: 0, 3,
           5, 10" text — hard to scan, hard to click. Now: master toggle
           + one big Threshold row with clickable preset chips ABOVE the
           input so users can pick a common value in one click, then a
           number field for fine-tuning. Save button gets a subtle live
           status text next to it. */}
      <div id="section-stock" className="glass-panel p-6 mb-6" style={{ order: 6 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem', marginBottom: '0.9rem' }}>
          <div style={{
            width: 40, height: 40, flexShrink: 0,
            borderRadius: 10,
            background: 'rgba(245, 158, 11, 0.18)',
            color: '#d97706',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.15rem',
          }}>🔔</div>
          <div>
            <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Low-stock alerts <HelpButton title="Low-stock alerts" doc="settings#stock" size={16} style={{ marginLeft: 6 }} /></h3>
            <p className="save-note">Click Save on this card, or Save all changes at the bottom.</p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              Warns you in the 🔔 bell and on the Dashboard when a product is running out, so you reorder in time. Products shows it in amber too.
            </p>
          </div>
        </div>

        {/* Master toggle row */}
        <div style={{
          padding: '0.75rem 0.9rem',
          background: 'var(--bg-secondary)',
          borderRadius: 8,
          display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap',
          marginBottom: stockAlerts.enabled ? '0.85rem' : 0,
        }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
            <input type="checkbox" checked={!!stockAlerts.enabled}
              onChange={e => setStockAlerts(prev => ({ ...prev, enabled: e.target.checked }))}
              style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} />
            Show low-stock alerts
          </label>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', flex: 1, minWidth: 200 }}>
            {stockAlerts.enabled
              ? 'You are warned when a product\'s stock falls to the number below or under it.'
              : 'No warnings. Stock is still counted as before.'}
          </span>
        </div>

        {/* Threshold — chip presets + fine-tune input, only shown when enabled */}
        {stockAlerts.enabled && (
          <div style={{ marginBottom: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Warn at this stock</label>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Alert when stock ≤ <strong style={{ color: 'var(--text)' }}>{stockAlerts.threshold}</strong>
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { val: 0, label: '0', hint: 'Only when fully out' },
                { val: 3, label: '3', hint: 'Very tight' },
                { val: 5, label: '5', hint: 'Recommended' },
                { val: 10, label: '10', hint: 'Loose' },
              ].map(p => {
                const active = stockAlerts.threshold === p.val;
                return (
                  <button key={p.val} type="button"
                    onClick={() => setStockAlerts(prev => ({ ...prev, threshold: p.val }))}
                    title={p.hint}
                    style={{
                      padding: '0.45rem 0.85rem',
                      borderRadius: 999,
                      background: active
                        ? 'linear-gradient(135deg, var(--primary), var(--primary-darker))'
                        : 'var(--bg-secondary)',
                      color: active ? '#fff' : 'var(--text)',
                      border: active ? '1px solid transparent' : '1px solid var(--border)',
                      fontSize: '0.85rem', fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      minWidth: 44,
                      boxShadow: active ? '0 4px 10px rgba(var(--primary-rgb), 0.35)' : 'none',
                    }}>
                    {p.label}
                    <span style={{ display: 'block', fontSize: '0.6rem', fontWeight: 500, opacity: 0.85, marginTop: 1 }}>{p.hint}</span>
                  </button>
                );
              })}
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: '0.4rem' }}>or</span>
              <input type="number" min="0" max="9999" step="1"
                className="form-input" style={{ width: 90 }}
                value={stockAlerts.threshold}
                onChange={e => setStockAlerts(prev => ({ ...prev, threshold: Math.max(0, parseInt(e.target.value, 10) || 0) }))} />
            </div>
          </div>
        )}

        {/* v1.10.88 (#229) - expiry reminders, only with Batch and expiry on (Features). */}
        {batchesOn() && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem', fontSize: '0.85rem' }}>
            <label htmlFor="expiry-days" style={{ fontWeight: 600 }}>Expiry reminder</label>
            <input id="expiry-days" type="number" min="1" max="999" step="1" className="form-input" style={{ width: 90 }}
              value={stockAlerts.expiryDays ?? 90}
              onChange={e => setStockAlerts(prev => ({ ...prev, expiryDays: Math.max(1, parseInt(e.target.value, 10) || 1) }))} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>days before a batch expires (and when it has expired with stock left)</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Changes take effect after saving
          </span>
          <button title={stockAlertsSaving ? 'Saving…' : 'Save the low-stock alert settings'} type="button" className="btn btn-primary"
            disabled={stockAlertsSaving}
            onClick={saveStockAlerts}>
            <Save size={16} /> {stockAlertsSaving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {/* v1.10.88 - a switch for each kind of reminder in the bell. */}
      <div id="section-reminders" className="glass-panel p-6 mb-6" style={{ order: 6 }}>
        <ReminderSettings />
      </div>

      {/* v1.10.90 - fields the user makes (utils/customFields.js). */}
      <div id="section-yourfields" className="glass-panel p-6 mb-6" style={{ order: 4 }}><YourFields /></div>

      {/* ---- Thermal Printer Settings ---- */}
      <div id="section-print" style={{ order: 4 }}><PrintSettings key={bizTick} /></div>

      {/* v1.10.88 - ONE Backups card (was three: Backup Management + Trash Bin,
           Backup files (ZIP) and Data Management), in three rows: the daily
           backups, a backup ZIP (AppSettings.jsx), and export / import of the
           parts you choose. Every button and safety step is as it was. */}
      <div id="section-backups" className="glass-panel p-6 mb-6" style={{ order: 8 }}>
        <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Backups <HelpButton title="Backups" doc="backup#automatic-backups" size={16} style={{ marginLeft: 6 }} /></h3>
        <p className="settings-lead">Copies of all your data, so nothing is lost if this computer fails. The app makes one every day; you can make one any time.</p>
        <p className="save-note">Nothing to save: each button works when you click it. The backup folder has its own Save folder button.</p>
        <DailyBackups onOpenTrash={onOpenTrash} />
        {/* v1.10.86 - the Control Panel's Backup / Restore / folders. */}
        <BackupFiles status={appStatus} />
        {/* v1.10.90 (easy settings) - export / import of some parts, and one
            company: few need them, so in a fold (the search opens it). */}
        <SettingsFold id="backups-more" title="More ways to back up and restore" hint="Only some parts (invoices, clients...), or one company">
        <div id="section-data" className="settings-row" style={{ borderTop: 0, marginTop: 0, paddingTop: '0.5rem' }}>
          <h4 className="settings-row-title">Choose what to export or import <HelpButton title="Choose what to export or import" doc="backup#export-import" size={16} style={{ marginLeft: 6 }} /></h4>
          {/* Privacy notice — uses the global .notice .notice-info utility so dark/light look identical to every other info card. */}
          <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
            <span className="notice-icon">🔒</span>
            <div>
              <strong>Your data is on this computer only.</strong> Nothing is uploaded to
              us, our servers, or any third party — not invoices, not clients, not
              settings. Your data leaves this computer only if you send it to{' '}
              <strong>your own</strong> Google Drive (<em>Save to Drive</em> below, or
              with each PDF once Drive is set up). See Privacy &amp; internet for
              everything the app uses the internet for.
              Your books are in the <code>data</code> folder next to the app; invoice PDFs go to your Downloads folder.
            </div>
          </div>

          <p className="page-subtitle mb-4">
            Save only the parts you pick (invoices, clients, products, settings...) in one file, or bring them back from one.
            Keep the file on a pen drive, OneDrive or your own Google Drive.
          </p>
          <div className="flex gap-4" style={{ flexWrap: 'wrap' }}>
            <button title="Choose what to save in a backup file" type="button" className="btn btn-primary" onClick={() => setShowExportModal(true)}><Download size={18} /> Export Backup…</button>
            <button title="Pick a backup file to restore data from. You choose what comes back before anything changes." type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}><Upload size={18} /> Import Backup…</button>
            <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportPick} style={{ display: 'none' }} />
          </div>
        </div>
        {/* v1.10.90 (#294) - a backup of one company; shown with more than one. */}
        <CompanyBackup companies={businessProfiles} active={activeBusiness} onRestored={loadBusinessProfiles} />
        </SettingsFold>
      </div>

      {/* v1.10.90 - the books folder, the backup folders, a backup folder per company. */}
      <DataFolders />

      {/* v1.10.85 - close the books up to a date; the edit history. */}
      <div id="section-books" className="glass-panel p-6 mb-6" style={{ order: 8 }}><BooksLockSettings /></div>

      {/* v1.10.83 - Business type (first tab) and Features: FeatureSettings.jsx. */}
      <BusinessTypePanel features={features} />
      <FeaturesPanel features={features} regionMode={regionMode} canApply={!!businessKeyOf(activeBusiness) || !liveBusiness()} />

      {/* v1.10.83 (#112) - only while the feature is on, right under Features. */}
      {isModuleEnabled('costCentres', features.saved.modules) && (
        <div id="section-costcentres" style={{ order: 5 }}><CostCentreSettings profile={activeBusiness} /></div>
      )}

      {/* v1.10.77 (#84) - optional PIN lock. */}
      <div id="section-lock" className="glass-panel p-6 mb-6" style={{ order: 7 }}>
        <AppLockSettings />
      </div>
      {/* v1.10.90 (#288) - each staff member's own PIN and what they may do. */}
      <div id="section-staff" className="glass-panel p-6 mb-6" style={{ order: 7 }}>
        <StaffLogins />
      </div>
      {/* v1.10.85 - use on a phone or tablet on the same Wi-Fi (needs the PIN above). */}
      <div id="section-phone" className="glass-panel p-6 mb-6" style={{ order: 7 }}>
        <PhoneAccessSettings />
      </div>
      <div id="section-privacy" className="glass-panel p-6 mb-6" style={{ order: 7 }}>
        <PrivacyInternet />
      </div>
      <div id="section-appearance" className="glass-panel p-6 mb-6" style={{ order: 10 }}>
        <AppearanceSettings />
      </div>

      {/* ---- Business Profile ---- */}
      <form id="section-company" onSubmit={handleSave} className="glass-panel p-6 mb-6" ref={companyFormRef} style={{ order: 0 }}>
        <fieldset disabled={!profileLoaded} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <h3 className="section-title" style={{ marginBottom: '0.25rem' }}>Business details <HelpButton title="Business details" doc="settings#company-details" size={16} style={{ marginLeft: 6 }} /></h3>
        <p className="settings-lead">Your name, address and GSTIN, printed at the top of every invoice.</p>
        <p className="save-note">Click Save business details, or Save all changes at the bottom. Region and payment accounts save as you change them.</p>
        {(() => {
          const cc = getCountryConfig(profile.country);
          return (
            <>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group full-width">
                <label className="form-label">Business name *</label>
                <input required type="text" name="businessName" className="form-input" value={profile.businessName} onChange={handleChange} />
              </div>
              <div className="form-group full-width">
                <label className="form-label">Address</label>
                <textarea rows="2" name="address" className="form-input" value={profile.address} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">City</label>
                <input type="text" name="city" className="form-input" value={profile.city || ''} onChange={handleChange} placeholder="e.g. Mumbai" />
              </div>
              <div className="form-group">
                <label className="form-label">{cc.postalLabel}</label>
                <input type="text" name="pin" className="form-input" value={profile.pin || ''} onChange={handleChange} placeholder={cc.postalLabel} />
              </div>
              <div className="form-group">
                <label className="form-label">{cc.stateLabel}</label>
                {(() => {
                  const stateOpts = getStatesForCountry(profile.country || 'India');
                  return stateOpts.length > 0 ? (
                    <select name="state" className="form-input" value={profile.state} onChange={handleChange}>
                      <option value="">Select {cc.stateLabel}</option>
                      {stateOpts.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : (
                    <input type="text" name="state" className="form-input" value={profile.state || ''} onChange={handleChange} placeholder={cc.stateLabel} />
                  );
                })()}
              </div>
              <div className="form-group">
                <label className="form-label">Country</label>
                <select name="country" className="form-input" value={profile.country || 'India'} onChange={handleChange}>
                  {/* If the saved country is filtered out by the region toggle, keep it visible. */}
                  {profile.country && !visibleCountries.some(c => c.name === profile.country) && (
                    <option value={profile.country}>{profile.country}</option>
                  )}
                  {visibleCountries.map(c => <option key={c.code} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">{cc.taxIdLabel}</label>
                <input type="text" name="gstin" className="form-input"
                  style={taxIdWarning ? { borderColor: '#f59e0b' } : undefined}
                  value={profile.gstin}
                  onChange={(e) => {
                    handleChange(e);
                    if (taxIdWarning) setTaxIdWarning('');
                    // v1.10.86 - a full GSTIN fills in the state and PAN (empty ones only).
                    const v = e.target.value;
                    if ((profile.country || 'India') === 'India') setProfile(prev => ({ ...prev, ...gstinFill(prev, v) }));
                  }}
                  onBlur={handleTaxIdBlur}
                  placeholder={cc.taxIdPlaceholder} maxLength={20} />
                {taxIdWarning && <small style={{ color: '#d97706', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>⚠ {taxIdWarning}</small>}
              </div>
              {/* v1.10.88 - next to the GSTIN (a full GSTIN fills it in); was under Payment Accounts. */}
              {(profile.country || 'India') === 'India' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="business-pan">PAN</label>
                  <input id="business-pan" type="text" name="pan" className="form-input" value={profile.pan || ''} onChange={handleChange} placeholder="e.g. AAAAA1234A" maxLength={10} />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input type="text" name="phone" className="form-input" value={profile.phone} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" name="email" className="form-input" value={profile.email} onChange={handleChange} />
              </div>
            </div>
            {/* v1.10.90 (easy settings) - the boxes few businesses need, in one fold. */}
            <SettingsFold id="business-more" hint={(profile.country || 'India') === 'India' ? 'Region, drug licence, godown for e-way bills, GSTR filing details, LUT and IEC for exports' : 'Region'}>
            <div className="grid grid-cols-2 gap-4">
              {/* v1.10.88 - Region (was its own card on Print & PDF), next to the
                  country list it filters. Saves at once, as before. */}
              <div id="section-region" className="form-group">
                <label className="form-label" htmlFor="region-mode">Region <HelpButton title="Region" doc="settings#region" size={14} /></label>
                <select id="region-mode" className="form-input" value={regionMode} onChange={(e) => handleRegionChange(e.target.value)}>
                  <option value="india">🇮🇳 India only: GST, GSTR-1/3B, E-Way Bill, UPI QR</option>
                  <option value="international">🌍 International: VAT and other taxes, many currencies</option>
                  <option value="both">🌐 Both / Auto: all countries, pick per invoice</option>
                </select>
                <small className="field-hint" style={{ display: 'block' }}>Which countries and features the app shows. Saves as soon as you pick it; your data does not change.</small>
              </div>
              {/* v1.10.89 (#277) - medical shops and distributors. */}
              {(profile.country || 'India') === 'India' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="business-dl">Drug licence no. (optional)</label>
                  <input id="business-dl" type="text" name="drugLicence" className="form-input" value={profile.drugLicence || ''} onChange={handleChange} maxLength={80}
                    placeholder="e.g. 20B/1234, 21B/1235" title="For medical shops and distributors. Prints under your GSTIN on the invoice when filled in." />
                </div>
              )}
              {/* #241 - a godown the goods leave from, for e-way bills (Dispatch From). */}
              {(profile.country || 'India') === 'India' && (
                <div id="godown" className="form-group full-width" style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <label className="form-label" style={{ marginBottom: 6 }}>E-way bill dispatch address <HelpButton title="E-way bill dispatch address" doc="invoices#eway-bill" size={16} style={{ marginLeft: 6 }} /></label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 8 }}
                    title="Tick when goods leave from a godown and not from the address above. E-way bills then show the godown as Dispatch From.">
                    <input type="checkbox" id="use-warehouse" name="useWarehouse"
                      checked={!!profile.useWarehouse}
                      onChange={(e) => setProfile(p => ({ ...p, useWarehouse: e.target.checked }))} />
                    <label htmlFor="use-warehouse" style={{ fontSize: '0.82rem', margin: 0 }}>
                      Goods leave from a separate godown
                    </label>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.6rem' }}>
                    The e-way bill file shows this business and GSTIN as Bill From, and the godown as Dispatch From. You can still pick Office for one bill beside the E-Way Bill button.
                  </p>
                  {profile.useWarehouse && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label" htmlFor="warehouse-address" style={{ fontSize: '0.72rem' }}>Godown address</label>
                        <textarea id="warehouse-address" rows="2" name="warehouseAddress" className="form-input" value={profile.warehouseAddress || ''} onChange={handleChange}
                          title="Street address of the godown the goods leave from" />
                      </div>
                      <div>
                        <label className="form-label" htmlFor="warehouse-city" style={{ fontSize: '0.72rem' }}>City</label>
                        <input id="warehouse-city" type="text" name="warehouseCity" className="form-input" value={profile.warehouseCity || ''} onChange={handleChange}
                          title="City of the godown" />
                      </div>
                      <div>
                        <label className="form-label" htmlFor="warehouse-pin" style={{ fontSize: '0.72rem' }}>PIN code</label>
                        <input id="warehouse-pin" type="text" name="warehousePin" className="form-input" inputMode="numeric" maxLength={6} value={profile.warehousePin || ''} onChange={handleChange}
                          placeholder="6 digits" title="Six-digit PIN code of the godown" />
                      </div>
                      <div>
                        <label className="form-label" htmlFor="warehouse-state" style={{ fontSize: '0.72rem' }}>State</label>
                        <select id="warehouse-state" name="warehouseState" className="form-input" value={profile.warehouseState || ''} onChange={handleChange}
                          title="State of the godown (the e-way bill's actual from state)">
                          <option value="">Select state</option>
                          {getStatesForCountry('India').map(state => <option key={state} value={state}>{state}</option>)}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {/* v1.10.43 — GST-specific fields: AATO band + turnover
                  numbers. Drive the GSTR-1 export's HSN digit-length
                  gate (the gt/cur_gt turnover boxes were removed in v1.10.83;
                  the portal no longer wants them). India-only. */}
              {(profile.country || 'India') === 'India' && (
                <div className="form-group full-width" style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <label className="form-label" style={{ marginBottom: 2 }}>GSTR filing details <HelpButton title="GSTR filing details" doc="settings#gstr-details" size={16} style={{ marginLeft: 6 }} /></label>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.6rem' }}>Used only when you make the GSTR-1 and GSTR-3B files.</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 8 }}>
                    <input type="checkbox" id="aato-above-5cr" name="aatoAbove5Cr"
                      checked={!!profile.aatoAbove5Cr}
                      onChange={(e) => setProfile(p => ({ ...p, aatoAbove5Cr: e.target.checked }))} />
                    <label htmlFor="aato-above-5cr" style={{ fontSize: '0.82rem', margin: 0 }}>
                      Turnover (AATO) is <strong>above ₹5 crore</strong>
                    </label>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.6rem' }}>
                    Every item then needs an HSN code of at least <strong>{profile.aatoAbove5Cr ? '6 digits' : '4 digits'}</strong>. The GST portal refuses GSTR-1 if one is shorter.
                  </p>
                  {/* v1.10.88 - the IRP's 30-day limit for Rs 10 crore and above (from 1 Apr 2025). */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 8 }}
                    title="For e-invoicing: the e-invoice portal refuses an invoice more than 30 days old when last year's turnover was Rs 10 crore or more. The app then warns you before making the file.">
                    <input type="checkbox" id="aato-10cr" name="aatoAbove10Cr"
                      checked={!!profile.aatoAbove10Cr}
                      onChange={(e) => setProfile(p => ({ ...p, aatoAbove10Cr: e.target.checked }))} />
                    <label htmlFor="aato-10cr" style={{ fontSize: '0.82rem', margin: 0 }}>
                      Turnover last year <strong>₹10 crore or more</strong> (e-invoice 30-day limit)
                    </label>
                  </div>
                  {/* v1.10.83 (#133) - the turnover boxes (JSON gt / cur_gt) are
                      gone: those fields were only for 2017-18 returns. */}
                  {/* v1.10.86 (#209) - the Flipkart import puts this on each
                      invoice it makes (E-commerce operator GSTIN, Table 14). */}
                  <label className="form-label" htmlFor="flipkart-gstin" style={{ fontSize: '0.72rem' }}>Flipkart's GSTIN (for GSTR-1 Table 14) <HelpButton title="Flipkart's GSTIN" doc="gst-returns#table-14" size={14} /></label>
                  <input id="flipkart-gstin" type="text" className="form-input" maxLength={15} style={{ maxWidth: 260, ...(profile.flipkartGstin && !decodeGstin(profile.flipkartGstin)?.checksumOk ? { borderColor: '#f59e0b' } : {}) }}
                    value={profile.flipkartGstin || ''}
                    onChange={(e) => setProfile(p => ({ ...p, flipkartGstin: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '') }))}
                    placeholder="From your Flipkart seller panel" />
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0.3rem 0 0' }}>
                    Only if you sell on Flipkart. Type the GSTIN shown in your Flipkart seller panel or TCS certificate for your state.
                    {profile.flipkartGstin && !decodeGstin(profile.flipkartGstin)?.checksumOk && <span style={{ color: '#d97706' }}> ⚠ This is not a valid GSTIN. Check for a typo.</span>}
                  </p>
                </div>
              )}
              {/* v1.10.83 - LUT for exports / SEZ supplies (form GST RFD-11),
                  one per financial year, per business. */}
              {(profile.country || 'India') === 'India' && (
                <div id="lut" className="form-group full-width" style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <label className="form-label" style={{ marginBottom: 6 }}>LUT for exports and SEZ supplies <HelpButton title="LUT for exports" doc="settings#lut" size={16} style={{ marginLeft: 6 }} /></label>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.6rem' }}>
                    With a Letter of Undertaking (filed free on the GST portal, Form GST RFD-11, once per financial year) you bill exports and SEZ supplies without IGST. Invoices dated in the year below tick “under LUT” by themselves and print its ARN.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem' }}>
                    <div>
                      <label className="form-label" htmlFor="lut-arn" style={{ fontSize: '0.72rem' }}>LUT ARN (acknowledgement number)</label>
                      <input id="lut-arn" type="text" name="lutArn" className="form-input" maxLength={20}
                        value={profile.lutArn || ''}
                        onChange={(e) => setProfile(p => ({ ...p, lutArn: normaliseLutArn(e.target.value) }))}
                        placeholder="e.g. AD290426123456X" style={profile.lutArn && !isLikelyLutArn(profile.lutArn) ? { borderColor: '#f59e0b' } : undefined} />
                      {profile.lutArn && !isLikelyLutArn(profile.lutArn) && (
                        <small style={{ color: '#d97706', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>⚠ An ARN is usually 15 letters and digits, starting with AD. Check it against the portal's acknowledgement.</small>
                      )}
                    </div>
                    <div>
                      <label className="form-label" htmlFor="lut-fy" style={{ fontSize: '0.72rem' }}>Financial year it covers</label>
                      <select id="lut-fy" name="lutFy" className="form-input" value={profile.lutFy || ''} onChange={handleChange}>
                        <option value="">Choose the year</option>
                        {[...new Set([...lutFyOptions(), profile.lutFy].filter(Boolean))].map(fy => <option key={fy} value={fy}>FY {fy}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" htmlFor="lut-date" style={{ fontSize: '0.72rem' }}>Date filed (optional)</label>
                      <input id="lut-date" type="date" name="lutDate" className="form-input" value={profile.lutDate || ''} onChange={handleChange} />
                    </div>
                  </div>
                  {profile.lutArn && profile.lutFy && profile.lutFy !== fyOf(localToday()) && (
                    <p style={{ fontSize: '0.72rem', color: 'var(--warn-text)', margin: '0.5rem 0 0' }}>
                      This LUT is for FY {profile.lutFy}; today is in FY {fyOf(localToday())}. File a fresh LUT for the current year before your next export.
                    </p>
                  )}
                  {/* v1.10.90 (#321) - the Import Export Code (DGFT), printed on export invoices. */}
                  <div style={{ marginTop: '0.6rem', maxWidth: 260 }}>
                    <label className="form-label" htmlFor="iec-code" style={{ fontSize: '0.72rem' }}>IEC (Import Export Code, optional)</label>
                    <input id="iec-code" type="text" name="iecCode" className="form-input" maxLength={10}
                      value={profile.iecCode || ''} placeholder="e.g. ABCDE1234F"
                      title="Your 10-character IEC from DGFT. It prints on export invoices."
                      onChange={(e) => setProfile(p => ({ ...p, iecCode: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '') }))} />
                  </div>
                </div>
              )}
            </div>
            </SettingsFold>
            </>
          );
        })()}

        {/* ---- Payment Accounts ---- */}
        {(() => {
          const bankCC = getCountryConfig(profile.country);
          const isIndia = (profile.country || 'India') === 'India';
          // Show real accounts only — never the synthesised legacy entry, since this
          // panel is for editing the persistent array.
          const accounts = (profile.paymentAccounts || []).filter(a => a && a.id !== 'legacy');
          const hasLegacyFlat = !accounts.length && (profile.bankName || profile.accountNumber || profile.ifsc || profile.swift || profile.upiId);
          return (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.5rem', marginTop: '2rem' }}>
                <div>
                  <h3 className="section-title" style={{ margin: 0 }}>Payment accounts (bank and UPI) <HelpButton title="Payment accounts" doc="settings#payment-accounts" size={16} style={{ marginLeft: 6 }} /></h3>
                  <p className="settings-lead" style={{ margin: '0.15rem 0 0.25rem' }}>
                    The bank and UPI details printed on your invoices, with the UPI QR code. The ⭐ default one is on every new invoice.
                  </p>
                  <p className="save-note">Saves as you change it.</p>
                </div>
                <button title="Add a bank or UPI account to show on your invoices" type="button" className="btn btn-primary" onClick={openAddAccount}>
                  <Plus size={16} /> Add account
                </button>
              </div>

              {/* Migration banner — one-time prompt to lift the legacy flat fields into the new array. */}
              {hasLegacyFlat && (
                <div className="notice notice-warn" style={{ marginTop: '0.85rem' }}>
                  <span className="notice-icon">📋</span>
                  <div style={{ flex: 1 }}>
                    <strong>Your bank details from before are still here.</strong> Click below to make them your first payment account, then add more.
                    <div style={{ marginTop: '0.5rem' }}>
                      <button title="Copy the old bank details into a payment account" type="button" className="btn btn-secondary" onClick={importLegacyAsAccount} style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }}>
                        Import &amp; continue →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Empty state — no accounts AND no legacy fields */}
              {accounts.length === 0 && !hasLegacyFlat && (
                <div className="surface-card" style={{ marginTop: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                    No payment accounts yet. Add the first one: it becomes the ⭐ default.
                  </p>
                </div>
              )}

              {/* Account list */}
              {accounts.length > 0 && (
                <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {accounts.map((a, idx) => (
                    <div key={a.id} className="surface-card" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', opacity: a.isActive === false ? 0.55 : 1 }}>
                      <div style={{ flex: 1, minWidth: '220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {a.isDefault && <span title="Default account" style={{ fontSize: '0.95rem' }}>⭐</span>}
                          <strong style={{ fontSize: '0.92rem' }}>{a.label || a.bankName || 'Untitled account'}</strong>
                          {a.isActive === false && <span className="status-pill" style={{ '--pill-color': 'var(--text-muted)' }}>Inactive</span>}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem', lineHeight: 1.55 }}>
                          {a.bankName && <span>{a.bankName} · </span>}
                          {a.accountNumber && <span>A/C {maskAccountNumber(a.accountNumber)} · </span>}
                          {a.ifsc && <span>{bankCC.bankLabel || 'IFSC'} {a.ifsc}</span>}
                          {a.swift && <span> · SWIFT {a.swift}</span>}
                          {a.iban && <span> · IBAN {a.iban}</span>}
                          {a.purposeCode && <span> · Purpose code {a.purposeCode}</span>}
                          {a.paymentLink && <span> · 🔗 {a.paymentLink}</span>}
                          {a.upiId && <span> · 📱 {a.upiId}</span>}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        {!a.isDefault && (
                          <button type="button" className="icon-btn" onClick={() => markDefault(a)} title="Set as default">⭐</button>
                        )}
                        <button type="button" className="icon-btn" onClick={() => moveAccountIdx(idx, -1)} disabled={idx === 0} title="Move up">↑</button>
                        <button type="button" className="icon-btn" onClick={() => moveAccountIdx(idx, 1)} disabled={idx === accounts.length - 1} title="Move down">↓</button>
                        <button type="button" className="icon-btn" onClick={() => toggleAccountActive(a)} title={a.isActive === false ? 'Show this account on invoices again' : 'Hide this account from invoices (keeps it here)'}>
                          {a.isActive === false ? '✓' : '∅'}
                        </button>
                        <button type="button" className="icon-btn icon-btn-blue" onClick={() => openEditAccount(a)} title="Edit"><Edit3 size={15} /></button>
                        <button type="button" className="icon-btn icon-btn-red" onClick={() => removeAccount(a)} title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add/Edit modal */}
              {editingAccount && (
                <div className="modal-overlay" onClick={cancelAccount}>
                  <div className="modal-content" style={{ maxWidth: '560px' }} onClick={e => e.stopPropagation()}>
                    <h3 className="section-title" style={{ marginTop: 0 }}>{getPaymentAccounts(profile).some(a => a.id === editingAccount.id) ? 'Edit account' : 'Add account'} <HelpButton title="Add or edit a payment account" doc="settings#add-account" size={16} style={{ marginLeft: 6 }} /></h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label className="form-label">Name for this account (only you see it)</label>
                        <input type="text" className="form-input" value={editingAccount.label}
                          onChange={e => setEditingAccount(a => ({ ...a, label: e.target.value }))}
                          placeholder="e.g. HDFC Current — 1234" />
                      </div>
                      {/* v1.10.37 — Account Holder Name + Account Type
                          added. Reported: clients get "beneficiary name
                          mismatch" errors on NEFT/RTGS when the account
                          name differs from the trading name (common for
                          proprietorships, HUFs, abbreviated Pvt Ltd
                          names). Both fields are optional and print on
                          the invoice PDF when filled. */}
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label className="form-label">Account holder name</label>
                        <input type="text" title="The name on the cheque, as registered with the bank" className="form-input" value={editingAccount.accountHolderName || ''}
                          onChange={e => setEditingAccount(a => ({ ...a, accountHolderName: e.target.value }))}
                          placeholder={`Leave blank to use "${profile.businessName || 'Business Name'}"`} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Bank name</label>
                        <input type="text" className="form-input" value={editingAccount.bankName}
                          onChange={e => setEditingAccount(a => ({ ...a, bankName: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Account type <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: '0.72rem' }}>(optional)</span></label>
                        <select className="form-input" value={editingAccount.accountType || ''}
                          onChange={e => setEditingAccount(a => ({ ...a, accountType: e.target.value }))}>
                          <option value="">— Not specified —</option>
                          <option value="savings">Savings Account</option>
                          <option value="current">Current Account</option>
                          <option value="cc">Cash Credit (CC)</option>
                          <option value="od">Overdraft (OD)</option>
                          <option value="nre">NRE Account</option>
                          <option value="nro">NRO Account</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Account number {!isIndia && '/ IBAN'}</label>
                        <input type="text" className="form-input" value={editingAccount.accountNumber}
                          onChange={e => setEditingAccount(a => ({ ...a, accountNumber: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">{bankCC.bankLabel || 'IFSC Code'}</label>
                        <input type="text" className="form-input" value={editingAccount.ifsc}
                          onChange={e => setEditingAccount(a => ({ ...a, ifsc: e.target.value }))}
                          placeholder={bankCC.bankLabel} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">SWIFT / BIC (optional)</label>
                        <input type="text" className="form-input" value={editingAccount.swift}
                          onChange={e => setEditingAccount(a => ({ ...a, swift: e.target.value }))}
                          placeholder="e.g. HDFCINBB" />
                      </div>
                      {/* v1.10.83 - getting paid from abroad. */}
                      <div className="form-group">
                        <label className="form-label">IBAN (optional) <HelpButton title="Getting paid from abroad" doc="settings#paid-from-abroad" size={14} /></label>
                        <input type="text" className="form-input" value={editingAccount.iban || ''}
                          onChange={e => setEditingAccount(a => ({ ...a, iban: e.target.value.toUpperCase() }))}
                          placeholder="Only if a foreign bank gave you one" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Purpose code <HelpButton title="Purpose codes" doc="settings#paid-from-abroad" size={14} /></label>
                        <ComboInput type="text" className="form-input" options={PURPOSE_CODE_OPTIONS} listLabel="Purpose codes" value={editingAccount.purposeCode || ''}
                          onChange={e => setEditingAccount(a => ({ ...a, purposeCode: e.target.value.toUpperCase().trim() }))}
                          placeholder="e.g. P0802 for software work" />
                        <small style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>For payments from abroad, if any.</small>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Payment link</label>
                        <input type="text" className="form-input" value={editingAccount.paymentLink || ''}
                          onChange={e => setEditingAccount(a => ({ ...a, paymentLink: e.target.value }))}
                          placeholder="PayPal, Wise or Payoneer link" />
                        <small style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>On foreign currency invoices only.</small>
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label className="form-label">UPI ID (optional: makes the payment QR code)</label>
                        <input type="text" className="form-input"
                          style={accountUpiWarning ? { borderColor: '#f59e0b' } : undefined}
                          value={editingAccount.upiId}
                          onChange={e => { setEditingAccount(a => ({ ...a, upiId: e.target.value })); if (accountUpiWarning) setAccountUpiWarning(''); }}
                          onBlur={() => {
                            const v = (editingAccount.upiId || '').trim();
                            setAccountUpiWarning(v && !isValidUpiId(v) ? "Doesn't look like a UPI ID. Expected like merchant@hdfcbank or 9876543210@paytm." : '');
                          }}
                          placeholder="e.g. yourbusiness@hdfcbank" />
                        {accountUpiWarning && <small style={{ color: '#d97706', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>⚠ {accountUpiWarning}</small>}
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label className="form-label">Internal notes (not printed on the PDF)</label>
                        <textarea rows="1" className="form-input" value={editingAccount.notes}
                          onChange={e => setEditingAccount(a => ({ ...a, notes: e.target.value }))}
                          placeholder="e.g. Use for export clients only" />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                          <input type="checkbox" checked={!!editingAccount.isDefault}
                            onChange={e => setEditingAccount(a => ({ ...a, isDefault: e.target.checked }))}
                            style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                          <span><strong>⭐ Set as default account</strong> — preselected on every new invoice</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end mt-4">
                      <button title="Close this form without saving the account" type="button" className="btn btn-secondary" onClick={cancelAccount}>Cancel</button>
                      <button title="Save this payment account" type="button" className="btn btn-primary" onClick={saveAccountForm}>
                        <Save size={16} /> Save account
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          );
        })()}

        {/* Logo & Signature */}
        <h3 className="section-title mt-8" style={{ marginBottom: '0.25rem' }}>Branding: logo, signature and stamp <HelpButton title="Branding: logo, signature and stamp" doc="settings#branding" size={16} style={{ marginLeft: 6 }} /></h3>
        <p className="settings-lead">Your logo prints at the top of the invoice; the signature and stamp at the bottom.</p>
        <div className="grid grid-cols-2 gap-4">
          <div className="form-group">
            <label className="form-label">Logo</label>
            <div className="upload-area">
              {profile.logo ? (
                <div className="logo-upload-section">
                  <div className="logo-preview-box">
                    <img src={profile.logo} alt="Logo" style={{ height: `${profile.logoHeight || 48}px`, maxWidth: '180px', objectFit: 'contain', display: 'block' }} />
                    <button title="Remove the logo" type="button" className="icon-btn icon-btn-red upload-remove" onClick={() => removeImage('logo')}><Trash2 size={14} /></button>
                  </div>
                  <div className="logo-size-control">
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Logo size on the invoice</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>S</span>
                      <input type="range" min="24" max="80" value={profile.logoHeight || 48} onChange={(e) => setProfile(prev => ({ ...prev, logoHeight: Number(e.target.value) }))} className="logo-slider" />
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>L</span>
                    </div>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>{profile.logoHeight || 48}px height</span>
                  </div>
                  <button title="Pick a different logo image" type="button" className="upload-change-btn" onClick={() => logoInputRef.current?.click()}>Change logo</button>
                </div>
              ) : (
                <button title="Pick a logo image to print on your invoices" type="button" className="upload-btn" onClick={() => logoInputRef.current?.click()}>
                  <ImageIcon size={20} /><span>Upload logo</span><span className="upload-hint">PNG or JPG, square or wide (any size: made smaller for you)</span>
                </button>
              )}
              <input ref={logoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload('logo', e)} />
            </div>
            {/* v1.10.83 - the business's own name and logo at the top of the menu. */}
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer', marginTop: '0.6rem' }}>
              <input type="checkbox" checked={!!profile.showInMenu}
                onChange={(e) => setProfile(prev => ({ ...prev, showInMenu: e.target.checked }))}
                style={{ width: 16, height: 16, marginTop: 2, accentColor: 'var(--primary)' }} />
              <span>Show my business name and logo in the app&apos;s menu (top left)</span>
            </label>
          </div>
          <div className="form-group">
            <label className="form-label">Signature</label>
            <div className="upload-area">
              {profile.signature ? (
                <div className="logo-upload-section">
                  <div className="logo-preview-box">
                    <img src={profile.signature} alt="Signature" style={{ height: `${profile.signatureHeight || 60}px`, maxWidth: '180px', objectFit: 'contain', display: 'block' }} />
                    <button title="Remove the signature" type="button" className="icon-btn icon-btn-red upload-remove" onClick={() => removeImage('signature')}><Trash2 size={14} /></button>
                  </div>
                  <div className="logo-size-control">
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Signature size on the invoice</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>S</span>
                      <input type="range" min="30" max="110" value={profile.signatureHeight || 60} onChange={(e) => setProfile(prev => ({ ...prev, signatureHeight: Number(e.target.value) }))} className="logo-slider" />
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>L</span>
                    </div>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>{profile.signatureHeight || 60}px height</span>
                  </div>
                  <button title="Pick a different signature image" type="button" className="upload-change-btn" onClick={() => sigInputRef.current?.click()}>Change signature</button>
                </div>
              ) : (
                <button title="Pick a signature image to print on your invoices" type="button" className="upload-btn" onClick={() => sigInputRef.current?.click()}>
                  <PenTool size={20} /><span>Upload signature</span><span className="upload-hint">PNG or JPG (any size: made smaller for you)</span>
                </button>
              )}
              <input ref={sigInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload('signature', e)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Business stamp / seal</label>
            <div className="upload-area">
              {profile.stamp ? (
                <div className="logo-upload-section">
                  <div className="logo-preview-box">
                    <img src={profile.stamp} alt="Stamp" style={{ height: `${profile.stampHeight || 70}px`, maxWidth: '180px', objectFit: 'contain', display: 'block' }} />
                    <button title="Remove the stamp" type="button" className="icon-btn icon-btn-red upload-remove" onClick={() => removeImage('stamp')}><Trash2 size={14} /></button>
                  </div>
                  <div className="logo-size-control">
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Stamp size on the invoice</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>S</span>
                      <input type="range" min="30" max="120" value={profile.stampHeight || 70} onChange={(e) => setProfile(prev => ({ ...prev, stampHeight: Number(e.target.value) }))} className="logo-slider" />
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>L</span>
                    </div>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>{profile.stampHeight || 70}px height</span>
                  </div>
                  <button title="Pick a different stamp image" type="button" className="upload-change-btn" onClick={() => stampInputRef.current?.click()}>Change stamp</button>
                </div>
              ) : (
                <button title="Pick a stamp image to print on your invoices" type="button" className="upload-btn" onClick={() => stampInputRef.current?.click()}>
                  <ImageIcon size={20} /><span>Upload stamp</span><span className="upload-hint">PNG with a transparent background looks best (any size)</span>
                </button>
              )}
              <input ref={stampInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleImageUpload('stamp', e)} />
            </div>
            {/* v1.10.83 (#117) - where the stamp goes relative to the signature. */}
            {profile.stamp && profile.signature && (
              <div style={{ marginTop: '0.75rem' }}>
                <label className="form-label" htmlFor="sign-layout">Signature and stamp layout <HelpButton title="Signature and stamp layout" doc="settings#sign-layout" size={16} style={{ marginLeft: 6 }} /></label>
                <select id="sign-layout" className="form-input" value={profile.signLayout || 'side'}
                  onChange={(e) => setProfile(prev => ({ ...prev, signLayout: e.target.value }))}>
                  {SIGN_LAYOUTS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
                <div style={{ marginTop: '0.6rem', padding: '0.6rem', background: '#fff', border: '1px solid var(--border-color)', borderRadius: 8, color: '#0f172a', fontSize: '0.8rem' }}>
                  <div style={{ textAlign: 'center', marginBottom: '0.3rem', color: '#64748b' }}>Preview</div>
                  <SignatureImages sigImg={profile.signature} stampImg={profile.stamp}
                    sigHeight={profile.signatureHeight || 60} stampHeight={profile.stampHeight || 70} layout={profile.signLayout || 'side'} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button title={saving ? 'Saving…' : 'Save these business details'} type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save business details'}
          </button>
        </div>
        </fieldset>
      </form>

      {/* ---- Multi-Business Profiles ---- */}
      {/* v1.10.36 — Moved from ~line 1300 (was 500+ lines below the
           Company Details form) to sit immediately after it. Natural
           flow: fill Company Details → Save as Profile → see it in the
           switcher below. Prior placement forced users to scroll past
           9 sections to find the switcher. */}
      <div id="section-profiles" className="glass-panel p-6 mb-6" style={{ order: 2 }}>
        <div className="flex justify-between items-center mb-4" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 className="section-title" style={{ margin: 0 }}>Your businesses <HelpButton title="Your businesses" doc="settings#business-profiles" size={16} style={{ marginLeft: 6 }} /></h3>
            <p className="save-note">Saves as you click.</p>
          </div>
          <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
            <button title="Keep the business on screen in this list, then start an empty form for a new one" type="button" className="btn btn-secondary" onClick={handleAddNewProfile}>
              <Plus size={16} /> Add another business
            </button>
            <button title="Keep a copy of these business details in this list, to switch to later" type="button" className="btn btn-primary" onClick={handleSaveAsProfile}>
              <Building2 size={16} /> Save to this list
            </button>
          </div>
        </div>
        <p className="page-subtitle mb-4">
          More than one business or GSTIN? Keep each one here and switch between them. Switching first saves the business you are on.
        </p>
        {businessProfiles.length === 0 ? (
          <p className="text-muted" style={{ fontSize: '0.85rem' }}>
            No saved businesses yet. Fill in your business details and click "Save to this list".
          </p>
        ) : (
          <div className="template-list">
            {businessProfiles.map(bp => {
              const isActive = bp.businessName?.trim().toLowerCase() === profile.businessName?.trim().toLowerCase();
              return (
              <div key={bp.id} className="template-card" style={isActive ? { borderColor: 'var(--primary)', borderWidth: '2px' } : {}}>
                <div className="template-card-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>{bp.businessName}</strong>
                    {isActive && <span style={{ fontSize: '0.68rem', background: 'var(--primary)', color: '#fff', borderRadius: '4px', padding: '0.1rem 0.4rem', marginLeft: '0.5rem' }}>Active</span>}
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>
                      {bp.state}{bp.gstin ? ` | ${bp.gstin}` : ''}
                    </span>
                  </div>
                  <div className="flex gap-2" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <button title={isActive ? 'This is the business you are using now' : `Switch to ${bp.businessName}`} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                      onClick={() => handleLoadProfile(bp)} disabled={isActive}>
                      {isActive ? 'Current' : 'Switch'}
                    </button>
                    {/* v1.10.85 (#125) */}
                    <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                      onClick={() => (bp.hidden ? handleShowProfile(bp) : handleHideProfile(bp))}
                      title={bp.hidden ? 'Put it back in the business list, for everyone' : 'Leave it out of the business list until its own PIN is typed'}>
                      <Lock size={13} /> {bp.hidden ? 'Stop hiding' : 'Hide with PIN'}
                    </button>
                    <button className="icon-btn icon-btn-red" onClick={() => handleDeleteProfile(bp.id)} title="Remove this business from the list (its invoices stay)" aria-label={`Remove ${bp.businessName} from the list`} style={{ marginLeft: '0.5rem' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {bp.address && <p className="template-card-preview">{bp.address}</p>}
              </div>
            );
            })}
          </div>
        )}
      </div>

      {/* ---- Cloud Backup ---- */}
      <div id="section-cloud" className="glass-panel p-6 mb-6" style={{ order: 9 }}>
        <h3 className="section-title" style={{ marginBottom: '0.25rem' }}>Google Drive backup <HelpButton title="Google Drive backup" doc="settings#google-drive" size={16} style={{ marginLeft: 6 }} /></h3>
        <p className="settings-lead">Keep a copy of your invoice PDFs in your own Google Drive, to open on any phone or computer.</p>
        <p className="save-note">The two boxes under For experts wait for Save all changes at the bottom.</p>

        {/* Easy method */}
        <div style={{ background: 'var(--bg-secondary, #f8fafc)', borderRadius: '10px', padding: '1.25rem', marginBottom: '1rem', border: '1px solid var(--border)' }}>
          <h4 style={{ fontSize: '0.95rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Cloud size={18} color="var(--primary)" /> Easiest way: Google Drive for desktop (recommended)
          </h4>
          <ol style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.8, paddingLeft: '1.25rem', margin: 0 }}>
            <li>
              <a href="https://www.google.com/drive/download/" target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Download Google Drive for Desktop
              </a> (free from Google) and install it
            </li>
            <li>Sign in with your Google account — a <strong>Google Drive (G:)</strong> folder appears on your PC</li>
            <li>Set your browser to save downloads in a folder in Google Drive, or set Google Drive to back up your Downloads folder</li>
            <li>Done! All PDFs automatically sync to your Google Drive cloud</li>
          </ol>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.75rem', marginBottom: 0 }}>
            Open your invoices from any phone or computer at drive.google.com. Nothing to set up in this app.
          </p>
        </div>

        {/* Advanced API method - collapsible */}
        <details style={{ fontSize: '0.85rem' }}>
          <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.82rem', padding: '0.5rem 0' }}>
            For experts: upload straight to Google Drive (needs a Google Cloud project) <HelpButton title="For experts: upload straight to Google Drive" doc="settings#google-drive-api" size={16} style={{ marginLeft: 6 }} />
          </summary>
          <div style={{ paddingTop: '0.75rem' }}>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group full-width">
                <label className="form-label">Google client ID (OAuth)</label>
                <input type="text" name="googleClientId" className="form-input" value={profile.googleClientId} onChange={handleChange}
                  placeholder="xxxx.apps.googleusercontent.com" />
                <p className="field-hint">
                  <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer"
                    style={{ color: 'var(--primary)' }}>Open Google Cloud Console</a> &rarr; Create Project &rarr; Enable Drive API &rarr; Create OAuth Client ID (Web app) &rarr; Add <code>{window.location.origin}</code> as origin.
                </p>
              </div>
              <div className="form-group">
                <label className="form-label">Folder name in your Drive</label>
                <input type="text" name="googleDriveFolder" className="form-input" value={profile.googleDriveFolder} onChange={handleChange}
                  placeholder="GST Billing Invoices" />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <div className="flex gap-2 mt-2">
                  {driveConnected ? (
                    <>
                      <span className="status-badge" style={{ background: 'var(--info-bg)', color: 'var(--info-text)' }}>
                        <Cloud size={14} /> Connected
                      </span>
                      <button title="Stop saving invoices and backups to Google Drive" type="button" className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
                        onClick={handleDisconnectDrive}>
                        <CloudOff size={14} /> Disconnect
                      </button>
                    </>
                  ) : (
                    <button title={connecting ? 'Connecting…' : 'Sign in to Google Drive to save copies there'} type="button" className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                      onClick={handleConnectDrive} disabled={connecting}>
                      <Cloud size={16} /> {connecting ? 'Connecting...' : 'Connect Google Drive'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </details>
      </div>

      {/* ---- Invoices tab (v1.10.88) ---- */}
      {/* Invoice Number Format (per business since v1.10.79, #95); its own card since v1.10.88. */}
      <div id="section-invnumber" className="glass-panel p-6 mb-6" style={{ order: 3 }}>
        <InvoiceNumberSettings ref={invNumRef}
          businessKey={businessKeyOf(activeBusiness)} businessName={activeBusiness?.businessName}
          showScope={businessProfiles.length > 1}
          businesses={businessProfiles.map((bp) => ({ key: businessKeyOf(bp), name: bp.businessName || bp.gstin || 'Unnamed business' }))}
          onDirtyChange={setInvNumDirty} onSavingChange={setInvNumSaving} />
      </div>
      {/* v1.10.86 - what a new invoice starts with (type, due date, GST %, paid by, goods or services). */}
      <InvoiceStartSettings key={`start-${bizTick}`} country={profile?.country} />

      {/* ---- Terms Templates ---- */}
      <div id="section-terms" className="glass-panel p-6 mb-6" style={{ order: 3 }}>
        <div className="flex justify-between items-center mb-4" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 className="section-title" style={{ margin: 0 }}>Terms and conditions <HelpButton title="Terms and conditions" doc="settings#terms" size={16} style={{ marginLeft: 6 }} /></h3>
            <p className="save-note">A template you write: its own Save template button. Ready-made ones are added at once.</p>
          </div>
          <button title="Write a new terms and conditions template" type="button" className="btn btn-secondary" onClick={() => setEditingTemplate({ id: '', name: '', content: '' })}>
            <Plus size={16} /> Write your own
          </button>
        </div>
        <p className="settings-lead">The terms printed at the bottom of your invoices (payment due, returns, interest). Keep them here so you pick instead of typing.</p>

        {/* Quick Templates */}
        {!editingTemplate && (
          <div className="quick-templates-section">
            <p className="form-label" style={{ marginBottom: '0.5rem' }}>Ready-made terms: click one to add it to your list</p>
            <div className="quick-templates-grid">
              {QUICK_TERMS.map((qt, i) => (
                <button key={i} type="button" className="quick-template-btn" onClick={async () => {
                  // v1.10.74 - don't add a second copy when clicked twice
                  if (termsTemplates.some(t => t.name === qt.name)) { toast('You already have this template', 'info'); return; }
                  await saveTermsTemplate({ name: qt.name, content: qt.content });
                  toast(`Added: ${qt.name}`, 'success');
                  loadTemplates();
                }}>
                  <Plus size={14} /> {qt.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {editingTemplate && (
          <div className="template-editor">
            <div className="form-group">
              <label className="form-label">Name</label>
              <input type="text" className="form-input" value={editingTemplate.name}
                onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                placeholder="e.g. Standard Terms, Export Terms" />
            </div>
            <div className="form-group">
              <label className="form-label">Your terms (type or paste)</label>
              {/* v1.10.89 - the invoice screen's editor: terms saved there may have bold and lists. */}
              <RichEditor key={editingTemplate.id || 'new'} toolbar value={editingTemplate.content}
                onChange={(content) => setEditingTemplate((prev) => (prev ? { ...prev, content } : prev))}
                placeholder="Paste or type your terms & conditions..." />
            </div>
            <div className="flex gap-2 justify-end">
              <button title="Close the template without saving" type="button" className="btn btn-secondary" onClick={() => setEditingTemplate(null)}>Cancel</button>
              <button title="Save this terms and conditions template" type="button" className="btn btn-primary" onClick={handleSaveTemplate}><Save size={16} /> Save template</button>
            </div>
          </div>
        )}

        {termsTemplates.length === 0 && !editingTemplate ? (
          <p className="text-muted" style={{ fontSize: '0.85rem' }}>No terms yet. Click a ready-made one above, or Write your own.</p>
        ) : (
          <div className="template-list">
            {termsTemplates.map(tpl => (
              <div key={tpl.id} className="template-card">
                <div className="template-card-header">
                  <strong>{tpl.name}</strong>
                  <div className="flex gap-2">
                    {tpl.id === startTermsId
                      ? <span className="status-pill" style={{ '--pill-color': 'var(--success, #16a34a)' }} title="A new invoice of this business starts with these terms">New invoices start with this</span>
                      : <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }} onClick={() => startWithTerms(tpl)}
                          title="Start new invoices of this business with these terms. Each business has its own.">Use for new invoices</button>}
                    <button className="icon-btn icon-btn-blue" onClick={() => setEditingTemplate({ ...tpl })} title="Edit"><EditIcon size={14} /></button>
                    <button className="icon-btn icon-btn-red" onClick={() => handleDeleteTemplate(tpl.id)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="template-card-preview">{htmlLines(tpl.content).join('\n')}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* v1.10.88 - moved here from Print & PDF (InvoiceDefaults.jsx), same storage. */}
      <TaxRatesSetting />
      <RoundOffSetting key={`round-${bizTick}`} />

      {/* v1.10.36 — Multi-Business Profiles block relocated above,
           immediately after the Company Details form. Placeholder here
           kept as a comment so a code search for "Multi-Business
           Profiles" still lands somewhere sensible. */}

      {/* ---- App & updates (v1.10.86: with the Control Panel's cards) ---- */}
      <AppAndUpdates status={appStatus} />

      {/* ----------------------- Export modal ----------------------- */}
      {showExportModal && (
        <div className="modal-overlay" onClick={() => !drivePending && setShowExportModal(false)}>
          <div className="modal-content" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginTop: 0 }}>Export a backup file <HelpButton title="Export a backup file" doc="backup#export-backup" size={16} style={{ marginLeft: 6 }} /></h3>
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Choose what to include. Everything is on by default — uncheck anything you don't want.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <button title="Tick every item to export" type="button" className="btn btn-secondary" onClick={() => exportToggleAll(true)} style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}>Select all</button>
              <button title="Untick every item" type="button" className="btn btn-secondary" onClick={() => exportToggleAll(false)} style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}>Clear all</button>
            </div>
            <div className="cbx-list">
              {ALL_BACKUP_PARTS.map(p => (
                <label key={p.id} className="cbx-row">
                  <input type="checkbox" checked={!!exportSel[p.id]} onChange={() => toggleExport(p.id)} />
                  <span>
                    <span className="cbx-label">{p.label}</span>
                    <span className="cbx-hint">{p.hint}</span>
                  </span>
                </label>
              ))}
            </div>

            {/* Optional: Google Drive copy. Uses global cbx-row utility — identical dark/light. */}
            <label className="cbx-row" style={{ marginTop: '0.5rem' }}>
              <input type="checkbox" checked={exportToDrive} onChange={e => setExportToDrive(e.target.checked)} />
              <span>
                <span className="cbx-label">Also save a copy to my Google Drive</span>
                <span className="cbx-hint">
                  Uploads to <em>{(profile.googleDriveFolder || 'GST Billing Invoices')} - Backups</em> in your Drive. Needs the Google client ID under Google Drive backup, For experts. The file always downloads to your computer too.
                </span>
              </span>
            </label>

            <div className="flex gap-2 justify-end mt-4">
              <button title="Close without exporting" type="button" className="btn btn-secondary" onClick={() => setShowExportModal(false)} disabled={drivePending}>Cancel</button>
              <button title={drivePending ? 'Uploading…' : !Object.values(exportSel).some(Boolean) ? 'Tick at least one item first' : 'Download a backup file of the ticked items'} type="button" className="btn btn-primary" onClick={runExport} disabled={drivePending || !Object.values(exportSel).some(Boolean)}>
                {drivePending ? 'Uploading…' : <><Download size={16} /> Download Backup</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* v1.10.37 — end of flex-column reorder wrapper (opened after the
           jump-nav). Modal below stays outside so its z-index isn't
           captured by the flex context. */}
      </div>

      {/* ----------------------- Import modal ----------------------- */}
      {showImportModal && importInspection && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal-content" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginTop: 0 }}>Restore from a backup file <HelpButton title="Restore from a backup file" doc="backup#restore-from-backup" size={16} style={{ marginLeft: 6 }} /></h3>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.75rem' }}>
              File contents preview
              {importInspection.exportedAt && <span> — exported {new Date(importInspection.exportedAt).toLocaleString()}</span>}
              {importInspection.version && <span> · v{importInspection.version}</span>}
            </div>
            <div style={{
              padding: '0.6rem 0.85rem', borderRadius: '6px',
              background: 'var(--warn-bg)', border: '1px solid var(--warn-border)',
              fontSize: '0.78rem', color: 'var(--warn-text)', marginBottom: '0.75rem',
            }}>
              ⚠ Restoring <strong>replaces the same records here</strong> (the same invoice, client, product...) in the parts you tick. Parts you do not tick are not touched. Export a backup of your data as it is now first.
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <button title="Tick every item that has data in this file" type="button" className="btn btn-secondary" onClick={() => importToggleAll(true)} style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}>Select all (with data)</button>
              <button title="Untick every item" type="button" className="btn btn-secondary" onClick={() => importToggleAll(false)} style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}>Clear all</button>
            </div>
            <div className="cbx-list">
              {ALL_BACKUP_PARTS.map(p => {
                const count = importInspection.counts[p.id] || 0;
                return (
                  <label key={p.id} className={`cbx-row${count === 0 ? ' is-disabled' : ''}`}>
                    <input type="checkbox" checked={!!importSel[p.id]} disabled={count === 0} onChange={() => toggleImport(p.id)} />
                    <span style={{ flex: 1 }}>
                      <span className="cbx-label">{p.label}</span>
                      <span className="cbx-hint">{p.hint}</span>
                    </span>
                    <span className="cbx-meta" style={count > 0 ? { color: 'var(--success)', fontWeight: 600 } : undefined}>
                      {count > 0 ? `${count} item${count !== 1 ? 's' : ''}` : 'empty'}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex gap-2 justify-end mt-4">
              <button title="Close without restoring anything" type="button" className="btn btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
              <button title={!Object.values(importSel).some(Boolean) ? 'Tick at least one item first' : 'Restore the ticked items from this backup file'} type="button" className="btn btn-primary" onClick={runImport} disabled={!Object.values(importSel).some(Boolean)}>
                <Upload size={16} /> Restore selected
              </button>
            </div>
          </div>
        </div>
      )}

      {/* v1.10.75 - Save all changes, docked flat along the bottom edge of the
           screen (asked for: stuck to the bottom, not floating). Position and
           width are in index.css (.settings-savebar). */}
      <div className="settings-savebar" style={{
          zIndex: 40,
          display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap',
          padding: '0.6rem 1.5rem',
          borderTop: unsaved.length ? '2px solid #f59e0b' : '1px solid var(--border)',
          background: unsaved.length ? 'color-mix(in srgb, #f59e0b 8%, var(--bg-secondary))' : 'var(--bg-secondary)',
          boxShadow: '0 -4px 16px rgba(15, 23, 42, 0.10)',
        }}>
        <span style={{ flex: '1 1 220px', fontSize: '0.85rem', fontWeight: 600, color: unsaved.length ? '#f59e0b' : 'var(--text-muted)' }}
          title="These wait for Save all changes: Business type, Features, Business details, Invoice number format, Low-stock alerts and a terms template you are writing. Everything else saves as you change it, or with its own button.">
          {unsaved.length ? <>● Unsaved changes in {unsaved.join(', ')}</> : '✓ All changes saved'}
        </span>
        {unsaved.length > 0 && (
          <button title="Undo the changes you have not saved yet" type="button" className="btn" onClick={discardAll} style={{ fontSize: '0.85rem' }}>Discard</button>
        )}
        <button type="button" className="btn btn-secondary" data-testid="settings-preview" onClick={() => setPreviewOpen(true)} style={{ fontSize: '0.85rem' }}
          title="See how a new invoice looks with your settings, without leaving this page">
          <Eye size={16} /> Preview invoice
        </button>
        <button title={saving || invNumSaving || stockAlertsSaving ? 'Saving…' : 'Save every unsaved change on this page'} type="button" className="btn btn-primary" disabled={saving || invNumSaving || stockAlertsSaving} onClick={saveAll} style={{ fontSize: '0.85rem' }}>
          <Save size={16} /> {saving || invNumSaving || stockAlertsSaving ? 'Saving…' : 'Save all changes'}
        </button>
      </div>
      {previewOpen && <SettingsInvoicePreview profile={profile} unsaved={profileDirty} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}

function EditIcon({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" />
    </svg>
  );
}
