// v1.10.88 - Settings' tabs and the list of everything you can search for in
// Settings. One list for both searches: the box at the top of Settings and the
// Settings results of the quick search (Ctrl+K, components/QuickSearch.jsx).
//
// SETTINGS_TABS: [tab id, name, its section ids in the order they show].
// v1.10.84 - 14 tabs became 6; v1.10.86 Appearance and App & updates;
// v1.10.88 - "Company" is "Business" (the id stays tab-company) and a new
// Invoices tab holds numbering, the new-invoice defaults, terms, tax rates and
// round off. Old section ids (saved tabs, Ctrl+K, the guide) still open the
// tab that now has them: tabOf() looks a section up wherever it is.
import { scoreText } from './howTo.js';

// v1.10.88 - the menu's business list -> "Add another business": Settings
// opens on Your businesses and starts the empty form (sessionStorage flag).
export const ADD_BUSINESS_KEY = 'fgsb_addBusiness';

export const SETTINGS_TABS = [
  // v1.10.90 (easy settings) - the tabs most people need first; on each tab
  // the card most people need first (Business details before Business type).
  ['tab-company',  'Business',           ['section-company', 'section-region', 'section-biztype', 'section-profiles']],
  ['tab-invoices', 'Invoices',           ['section-invnumber', 'section-newinvoice', 'section-terms', 'section-taxrates', 'section-roundoff']],
  ['tab-print',    'Print & PDF',        ['section-print']],
  // v1.10.90 - fields the user makes for clients, products, invoices... (YourFields.jsx).
  ['tab-fields',   'Your fields',        ['section-yourfields']],
  // v1.10.88 - one Backups card; section-backupzip and section-data are its rows.
  // v1.10.90 - Where your data is (DataFolders.jsx), under the Backups card.
  ['tab-data',     'Data & Backups',     ['section-backups', 'section-backupzip', 'section-data', 'section-datafolders', 'section-books', 'section-cloud']],
  ['tab-features', 'Features',           ['section-modules', 'section-costcentres', 'section-stock', 'section-reminders']],
  // v1.10.90 (#288) - Staff logins, under the PIN lock.
  ['tab-privacy',  'Privacy & Security', ['section-lock', 'section-staff', 'section-phone', 'section-privacy']],
  ['tab-look',     'Appearance',         ['section-appearance']],
  ['tab-updates',  'App & updates',      ['section-updates', 'section-app']],
];
export const ALL_SECTIONS = SETTINGS_TABS.flatMap(([, , sections]) => sections);
// A tab id or a section id -> its tab (the first tab for anything unknown).
const tabRow = (id) => SETTINGS_TABS.find(([tab, , sections]) => tab === id || sections.includes(id)) || SETTINGS_TABS[0];
export const tabOf = (id) => tabRow(id)[0];
export const tabName = (id) => tabRow(id)[1];
export const sectionsOf = (tab) => (SETTINGS_TABS.find(([t]) => t === tab) || SETTINGS_TABS[0])[2];

// Everything findable in Settings. label: what the card or box is called on
// screen; id: its section; find: a title inside the section to scroll to and
// outline (as howTo.js `find`); k: other words people type.
// v1.10.90 (easy settings) - everyday words too ("logo", "bank", "dark"), and
// the old names of renamed boxes, so both find them.
export const SETTINGS_ITEMS = [
  { label: 'Business type', id: 'section-biztype', k: 'shop kirana restaurant freelancer presets print style kind of business' },
  { label: 'Business details', id: 'section-company', k: 'company profile name address gstin gst number pan phone mobile email state country city pin code firm shop name' },
  { label: 'GSTIN', id: 'section-company', find: 'GSTIN', k: 'gst number gstin tax id vat registration' },
  { label: 'Region', id: 'section-region', k: 'india international both country vat abroad' },
  { label: 'GSTR filing details', id: 'section-company', find: 'GSTR filing details', k: 'aato turnover hsn 5 crore 10 crore e-invoice 30 days flipkart gstr json' },
  { label: 'LUT for exports', id: 'section-company', find: 'LUT for exports', k: 'lut sez export igst arn iec import export code' },
  { label: 'E-way bill dispatch address', id: 'section-company', find: 'E-way bill dispatch address', k: 'godown warehouse dispatch from eway' },
  { label: 'Drug licence no.', id: 'section-company', find: 'Drug licence', k: 'drug license medical chemist pharmacy' },
  { label: 'Bank and UPI accounts', id: 'section-company', find: 'Payment accounts', k: 'bank upi ifsc qr account payment accounts iban swift' },
  { label: 'Branding: logo, signature and stamp', id: 'section-company', find: 'Branding', k: 'logo signature stamp seal image picture' },
  { label: 'Signature', id: 'section-company', find: 'Branding', k: 'sign signature digital image' },
  { label: 'Your businesses', id: 'section-profiles', k: 'second business another company firm profiles switch hide' },
  { label: 'Invoice number format', id: 'section-invnumber', k: 'invoice number prefix series start numbering sequence bill number' },
  { label: 'Prefix per document type', id: 'section-invnumber', find: 'Prefix per document type', k: 'custom prefix quotation challan credit note' },
  { label: 'New invoice starts with', id: 'section-newinvoice', k: 'default due date document type gst rate paid by goods services' },
  { label: 'Terms and conditions', id: 'section-terms', k: 'terms conditions templates notes footer t&c' },
  { label: 'Tax rates', id: 'section-taxrates', k: 'gst rate custom percent presets' },
  { label: 'Round off', id: 'section-roundoff', k: 'round off totals rupee paise' },
  { label: 'Your fields', id: 'section-yourfields', k: 'custom fields own fields extra box column vehicle no patient fssai size colour pack ready-made sets preset preview optician pharma garments mobile electronics repair ecommerce marketplace clearing agent cha transport hotel construction jewellery restaurant freelancer clinic doctor school tuition automobile workshop hardware furniture printing event caterer travel gym salon rental agriculture petrol pump fuel indent nozzle' },
  { label: 'Print & PDF settings', id: 'section-print', k: 'print pdf paper printer' },
  { label: 'Thermal printer', id: 'section-print', k: 'thermal receipt 58mm 80mm pos' },
  { label: 'Invoice PDFs: Downloads or a copy', id: 'section-print', k: 'pdf copy saved invoices downloads folder keep copy where pdf' },
  { label: 'Invoice design', id: 'section-print', k: 'design template style look colour' },
  { label: 'PDF Style Editor', id: 'section-print', k: 'pdf style colours fonts' },
  { label: 'Section labels', id: 'section-print', k: 'labels language hindi' },
  { label: 'Watermarks', id: 'section-print', k: 'watermark paid draft' },
  { label: 'Multi-copy print', id: 'section-print', k: 'copies original duplicate triplicate' },
  { label: 'Company letterhead', id: 'section-print', k: 'letterhead header' },
  { label: 'Date format and margins', id: 'section-print', k: 'date format number decimal margins currency symbol' },
  { label: 'Features', id: 'section-modules', k: 'modules turn on off hide show menu switches' },
  { label: 'Counter (POS) billing', id: 'section-modules', k: 'counter pos point of sale quick billing cash change barcode scan' },
  { label: 'Low-stock alerts', id: 'section-stock', k: 'low stock alert threshold reorder' },
  { label: 'Reminders', id: 'section-reminders', k: 'reminders notifications bell alerts red dots switch off quotation challan credit limit bank tds advance tax backup' },
  { label: 'App lock / PIN', id: 'section-lock', k: 'pin password lock security' },
  { label: 'Staff logins', id: 'section-staff', k: 'staff employee user users roles login logins accountant cashier billing only view only permissions access worker' },
  { label: 'Phone or tablet', id: 'section-phone', k: 'phone mobile tablet pair qr wifi android iphone' },
  { label: 'Privacy & internet', id: 'section-privacy', k: 'offline mode internet privacy' },
  { label: 'Daily backups', id: 'section-backups', k: 'backup back up now restore daily automatic snapshot folder' },
  { label: 'Backup file (ZIP)', id: 'section-backupzip', k: 'zip backup restore move another pc new computer pen drive' },
  { label: 'Choose what to export or import', id: 'section-data', k: 'export import json backup parts restore one company separate business' },
  { label: 'Where your data is', id: 'section-datafolders', k: 'data folder books location path size open folder temp temporary backup folder each company browse' },
  { label: 'A backup folder for each company', id: 'section-datafolders', find: "Each company's own backup folder", k: 'company backup folder daily one company separate business browse' },
  { label: 'Close the books', id: 'section-books', k: 'close books lock period edit history' },
  { label: 'Google Drive backup', id: 'section-cloud', k: 'google drive cloud online' },
  { label: 'Appearance: App colour', id: 'section-appearance', k: 'colour color theme' },
  { label: 'Appearance: Text size', id: 'section-appearance', k: 'text size font bigger zoom' },
  { label: 'Appearance: Compact lists', id: 'section-appearance', k: 'compact rows dense' },
  { label: 'Appearance: Red dots in the menu', id: 'section-appearance', k: 'red dots menu badge' },
  { label: "Appearance: What's new on each screen", id: 'section-appearance', find: "Show what's new on each screen", k: 'new on this screen popup update news' },
  { label: 'Dark mode', id: 'section-appearance', find: 'Dark mode', k: 'dark night black theme' },
  { label: 'Accessibility', id: 'section-appearance', find: 'Accessibility', k: 'high contrast bigger buttons reduce motion keyboard focus' },
  { label: 'App & updates', id: 'section-updates', k: 'update version check upgrade' },
  { label: 'Update from a file', id: 'section-updates', k: 'offline update file zip setup no internet another pc' },
  { label: 'Restart, stop or remove the app', id: 'section-app', k: 'restart stop remove uninstall' },
];

// The items for a query, best first (empty query: none).
export const searchSettings = (query, limit = 8) => {
  if (!String(query || '').trim()) return [];
  return SETTINGS_ITEMS
    .map((item) => ({ item, s: scoreText(query, item.label, `${item.k || ''} ${tabName(item.id)}`) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.item);
};
