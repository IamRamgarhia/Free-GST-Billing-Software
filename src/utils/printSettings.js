// ============================================================================
// Thermal Print Settings — app-wide defaults, stored in localStorage.
// Consumed by InvoicePreview (as fallback under per-invoice options) and
// PrintSettings.jsx (as the UI form state).
// ============================================================================

export const DEFAULT_PRINT_SETTINGS = {
  // ==== Thermal-only ====
  // Typography
  fontFamily: 'mono',    // 'mono' | 'sans'
  fontSize: 'medium',    // 'small' | 'medium' | 'large' | 'xlarge'
  fontWeight: 'bold',    // 'normal' | 'bold' | 'ultra'
  allCaps: false,

  // Layout
  lineSpacing: 'normal', // 'compact' | 'normal' | 'comfortable'
  headerAlign: 'center', // 'left' | 'center'
  contrast: 'normal',    // 'normal' | 'high' | 'ultra'

  // Content
  showHSN: true,
  showRateLine: true,
  showAmountWords: true,
  showUPI: true,
  qrSize: 'medium',
  showLogo: true,
  showBankDetails: true,

  // Footer
  footerMessage: 'Thank you for your business!',
  cutMark: true,
  feedLines: 2,

  // Header
  headerCaps: true,
  showTagline: false,
  tagline: '',

  // ============================================================
  // ==== v1.9.0 PDF & universal print features ==================
  // ============================================================
  // Every one below is TOGGLEABLE. Users pick which they want.

  // -- Auto-print --
  autoPrintOnSave: false,   // send to default printer immediately after Save & PDF Download

  // -- v1.10.90 Invoice PDFs: '' (not asked yet) | 'downloads' | 'copy' (also
  // kept in Saved Invoices, by company, year and month; components/PdfCopies.jsx)
  pdfCopies: '',

  // -- Watermark --
  watermarkEnabled: false,
  watermarkText: 'DUPLICATE', // 'PAID' | 'DUPLICATE' | 'DRAFT' | 'OVERDUE' | 'COPY' | (custom text)
  watermarkOpacity: 15,       // 0-100 (percent)
  watermarkAngle: -35,        // degrees; -35 is the diagonal classic
  watermarkFontSize: 90,      // pt

  // -- Multi-copy print (GST rule 48) --
  multiCopyEnabled: false,
  multiCopyCount: 3,          // 1|2|3 — Original / Duplicate / Triplicate
  multiCopyLabels: ['ORIGINAL FOR RECIPIENT', 'DUPLICATE FOR TRANSPORTER', 'TRIPLICATE FOR SUPPLIER'],

  // -- Page numbers + header on subsequent pages --
  pageNumbersEnabled: true,
  pageHeaderEnabled: true,    // shows business name at top of pages 2+

  // -- Print margins (mm) --
  marginTop: 0,      // 0 = no margin (existing behaviour). Users on printers with
  marginBottom: 0,   // built-in margins can dial these UP; letterhead users set them
  marginLeft: 0,     // to shift content away from pre-printed logo.
  marginRight: 0,

  // -- Font family (sheet PDFs) --
  pdfFontFamily: 'helvetica',  // 'helvetica' | 'times' | 'courier'

  // -- Barcode / QR of invoice number --
  invoiceBarcodeEnabled: false,   // barcode of invoice # (Code128-style, printed via jsPDF text)
  invoiceQrEnabled: false,        // QR of invoice # (or verify URL if configured)
  invoiceQrUrl: '',               // e.g. https://mycompany.com/verify/{invoice_number}

  // -- Digital signature --
  signatureImage: '',        // base64 data URL (uploaded in Print Settings)
  signatureName: '',         // "Authorized Signatory Name"
  signatureShow: true,       // show on invoice? (defaults to on)

  // -- T&C on separate page --
  termsSeparatePage: false,  // put terms + notes on their own page 2

  // v1.10.37 — T&C rendering mode. Reported: PDF was showing terms as
  // a compact all-caps run-together block that was hard to read.
  // Now:
  //   'compact'   → historical behaviour: tiny 0.6rem font, honours the
  //                 global allCaps setting. Saves paper on multi-item
  //                 invoices where terms are just legal boilerplate.
  //   'formatted' → 0.78rem readable font, line breaks preserved,
  //                 mixed case regardless of allCaps. For terms users
  //                 actually want customers to read.
  termsFormatMode: 'compact',

  // -- Feedback / Review QR --
  feedbackQrEnabled: false,
  feedbackQrUrl: '',         // Google Reviews / feedback form / any URL
  feedbackQrLabel: 'Rate us · Give feedback',

  // -- Reprint indicator (automatic) --
  // v1.10.41 — Default flipped from true to false. Reported: user was
  // surprised by "REPRINT · Copy #2" stamp appearing on their invoice's
  // top-left, overlapping the logo, the second time they downloaded it.
  // Freelancer / services / manufacturing users have no need for POS
  // reprint tracking — it's a retail-counter feature (customer asks for
  // a duplicate bill). The Print Settings toggle is already gated to
  // retail/restaurant business presets (v1.10.36) so those users can
  // opt in; every other user gets the badge OFF unless they turn it on.
  reprintLabelEnabled: false, // when true, a "REPRINT · Copy #N" badge appears on any invoice
                              // whose printedCount > 0 (based on bill.printedCount field)

  // ============================================================
  // v1.9.1 additions — all dynamic (on/off toggles)
  // ============================================================

  // -- Print quality (PDF file size / render sharpness trade-off) --
  // v1.10.27 — default flipped from 'standard' to 'hd' after user report:
  // "make sure print is full 100% hd quality in pdf". HD uses PNG @ scale
  // capped at 6 (dpr × 2.5), which is 3-5× larger file than standard's
  // JPEG @ scale ≤ 4 but crisp on high-res prints. Users who prefer
  // email-friendly files can switch to 'standard' or 'draft' in Print
  // Settings.
  pdfQuality: 'hd',    // 'draft' (email-friendly) | 'standard' | 'hd' (default, crispest)

  // -- Dual currency display (for foreign clients) --
  dualCurrencyEnabled: false,
  dualCurrencyCode: 'USD',   // 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'AUD' — the "≈" secondary
  dualCurrencyRate: 83,      // 1 INR = 1/rate secondary — user maintains manually (or per-invoice)
  dualCurrencyPosition: 'below', // 'below' (line under primary) | 'inline' (same line, in parens)

  // -- PDF template style. Accepts 5 values but only 3 physical render
  // paths exist: `corporate` → classic + CSS class variant,
  // `minimalist` → minimal + CSS class variant. See InvoicePreview.jsx
  // `pdfStyleRaw` mapping (audit L8 comment fix). --
  pdfTemplate: 'modern',     // 'modern' | 'classic' | 'minimal' | 'corporate' | 'minimalist' | 'compact-gst'

  // -- Company letterhead --
  letterheadEnabled: false,
  letterheadImage: '',       // base64 data URL — full-page A4 background (renders behind content)
  letterheadOpacity: 100,    // 0-100 (typically 100 for pre-designed letterhead)
  letterheadHideHeader: true, // when using letterhead, most users hide the generated header block
  letterheadOnPaper: false,  // v1.10.91 (#343) - the paper already has it printed: the picture (if any) is only a guide on screen

  // -- Preview zoom (app-only, saved for user's preference) --
  previewZoom: 100,          // 50-200 percent

  // ============================================================
  // v1.9.2 — full user control over PDF colours + font scale
  // ============================================================
  // When userColorsEnabled = true, the following colours override any
  // template defaults. Users can tune every aspect of the visual output
  // without needing developer changes. Live preview updates instantly.
  userColorsEnabled: false,
  pdfPrimaryText: '#0f172a',    // main body text (dark)
  pdfMutedText: '#334155',      // secondary text (labels, addresses) — v1.9.2 default darkened from #64748b
  pdfAccent: '#1e40af',         // section labels + table header background
  pdfAccentText: '#ffffff',     // text on accent-coloured backgrounds
  pdfHeaderBg: '#f8fafc',       // invoice header block background (modern template)
  pdfDividerColor: '#334155',   // hairlines between sections (darkened default)

  // Font size scale multiplier — 0.8 to 1.4. Applied via CSS transform to the
  // whole invoice-preview-container, so everything scales proportionally.
  pdfFontScale: 1.0,            // 1.0 = default; 0.85 = compact; 1.15 = large

  // Print-mode text darkening — turn off if user has a modern high-quality
  // printer and prefers the on-screen greys.
  pdfDarkenOnPrint: true,

  // ============================================================
  // v1.9.3 — Full user control. Every hardcoded string / format
  // / preset now overridable so no developer changes are ever
  // needed for personalisation. The "easiest tool to use"
  // philosophy: 55+ settings, all discoverable, all persistent.
  // ============================================================

  // -- Custom section labels (multi-language) --
  // Users can rename every visible label to match their brand or language.
  // Pre-loaded presets: English (default), Hindi, Tamil, Marathi, Bengali.
  // Users can override any individual label without picking a language preset.
  labelLanguage: 'en',           // 'en' | 'hi' | 'ta' | 'mr' | 'bn' | 'custom'
  labelBillTo: '',               // '' → use language preset; anything else → override
  labelPlaceOfSupply: '',
  labelAmountInWords: '',
  labelBankDetails: '',
  labelTerms: '',
  labelNotes: '',
  // v1.10.36 — Removed labelShipTo / labelAuthorizedSignatory /
  // labelSubtotal / labelTotal / labelInvoice. All five were declared
  // as overridable label fields, but grep-verified they were never
  // consumed — InvoicePreview.jsx calls getLabel() only for billTo,
  // placeOfSupply, amountInWords, bankDetails, terms, notes. The
  // dead ones just added noise to every localStorage payload and
  // gave users controls that did nothing when they tried to rename.

  // -- Layout density --
  rowDensity: 'normal',          // 'compact' | 'normal' | 'comfortable'

  // -- Currency + Number formatting --
  currencyPosition: 'before',    // 'before' (₹100) | 'after' (100₹)
  numberFormat: 'indian',        // 'indian' (1,00,000) | 'western' (100,000) | 'european' (100.000,00)
  decimalPlaces: 2,              // 0 | 2 | 3 | 4

  // -- Date format --
  dateFormat: 'dd-mon-yyyy',     // 'dd-mon-yyyy' (02-Apr-2026) | 'dd-mm-yyyy' | 'mm-dd-yyyy' | 'yyyy-mm-dd' | 'dd-mmm-yyyy' | 'iso'

  // -- Watermark: custom text option --
  watermarkUseCustomText: false, // when true, watermarkCustomText overrides watermarkText preset
  watermarkCustomText: '',

  // -- Custom tax rate presets (user adds beyond 5/12/18/28) --
  // Additive to the built-in list. User adds/removes via UI.
  customTaxRates: [],            // [0.1, 0.25, 3, 7.5] etc.

  // v1.10.36 — Removed customInvoiceFields[] and columnWidths{}.
  // Both had "NOT YET WIRED" comments dating to v1.10.5, and nine
  // months later they still aren't consumed anywhere. Kept the door
  // open too long — deleting to trim every user's localStorage payload
  // and prevent settings-migration false positives.

  // -- Saved custom PDF templates --
  // Each saved template snapshot is a full settings object under a user-given
  // name. Users tune → save as "Retail Template" → recall any time.
  savedTemplates: [],            // [{ name: 'Retail v1', settings: {...} }]

  // -- Setup / onboarding --
  onboardingComplete: false,     // set to true after user finishes the setup wizard

  // v1.9.13 — Tracks which design preset the user last clicked, so the
  // preset picker can highlight it correctly. Multiple presets share the
  // same pdfTemplate value, so pdfTemplate alone is ambiguous.
  activePresetId: '',            // '' | 'modern' | 'classic' | 'corporate' | 'minimalist' | 'colorful' | 'minimal' | 'enterprise' | 'itservices' | 'retail'

  // v1.10.10 — Per-invoice-type prefix overrides. Empty string = fall
  // back to the built-in default from `INVOICE_TYPES[type].prefix`.
  // Users can now brand each series independently: `RTL` for retail
  // tax invoices, `RPT` for repeat customers, `QTE` for quotes,
  // whatever fits their internal numbering. Report request:
  // "every type should have special code to starts with because it
  // will mismatch". Each type gets its own atomic counter (already
  // the case — the server-side counter is per-prefix), so switching
  // Tax Invoice → 'INV' to 'RTL' resets the counter for RTL.
  customPrefixes: {
    'tax-invoice': '',      // default 'INV'
    'quotation': '',        // default 'QUO'
    'proforma': '',         // default 'EST'
    'bill-of-supply': '',   // default 'BOS'
    'composition': '',      // default 'COMP'
    'credit-note': '',      // default 'CN'
    'delivery-challan': '', // default 'DC'
    'sales-order': '',      // default 'SO' (v1.10.85)
  },

  // v1.10.11 — Compact upper-header mode. Reduces the padding + spacing
  // in the header / parties / place-of-supply blocks so users can fit
  // more product rows on page 1 before the invoice spills to page 2.
  // Reported: "upper header portion till before product rows make it
  // more compact so other details can feed thr". Off by default so
  // existing users don't see their invoices unexpectedly restyled.
  headerCompact: false,

  // v1.10.42 — Thermal print delivery mode. Reported (session-follow-up
  // to the v1.10.36 revert): "phir se laiye — direct print without
  // creating PDF wala".
  //   'direct' → invoice HTML is written into a hidden iframe with an
  //              @page size matching the roll width and printed via
  //              window.print(). Text stays VECTOR all the way to the
  //              driver → 203-dpi thermal rasterises at native resolution
  //              → sharp glyphs, small print jobs, fast buffer fill.
  //              This is what the v1.10.35 vector-HTML path did; we
  //              lost it in v1.10.36's revert.
  //   'pdf'    → invoice is rendered with html2canvas → JPEG → jsPDF,
  //              then the PDF is printed via iframe. Safer fallback when
  //              a printer / browser combo mis-handles CSS @page on the
  //              iframe path. This is the current (post-v1.10.36)
  //              behaviour, and remains the default for A4/A5/Letter.
  // Direct is the default because vector-to-thermal is measurably
  // sharper for the 95% of users on standard 58/80mm rolls; anyone hit
  // by an edge case can flip to 'pdf' without a code change.
  thermalPrintMode: 'direct',   // 'direct' | 'pdf'

  // v1.10.11 — Thermal buffer-safe mode. Old thermal printers with
  // small internal buffers (< 128 KB is common on ₹800-₹2000 units)
  // get stuck when the browser sends a colour or high-DPI receipt.
  // Enabling this switches the thermal render to grayscale + smaller
  // font baseline so the transmitted image data drops sharply.
  // Reported: "some old printers will not stuck in b/w print. Because
  // in market low beffer size printer available".
  thermalBufferSafe: false,

  // ============================================================
  // v1.9.4 — Payment reminder auto-scheduling + accessibility opts
  // ============================================================
  // Reminders are advisory: when the notification centre polls upcoming
  // filings + low stock, it also checks overdue invoices and surfaces
  // them here. Users get a bell-badge count; clicking opens the affected
  // bill's WhatsApp share prefilled with a reminder message.
  reminderEnabled: true,             // consumed by notification bell (overdue count)
  // v1.10.36 — Removed reminderDaysBeforeDue / reminderDaysAfterOverdue /
  // reminderTemplate. All three had "NOT YET WIRED" comments from
  // v1.10.5 and nine months later still aren't consumed anywhere.
};

export function getPrintSettings() {
  try {
    const raw = localStorage.getItem('gst_printSettings');
    if (!raw) return { ...DEFAULT_PRINT_SETTINGS };
    return { ...DEFAULT_PRINT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PRINT_SETTINGS };
  }
}

// v1.10.86 - (#194) the brand colour for jsPDF reports (statement PDFs), as
// [r, g, b]; the default blue when custom colours are off.
export function pdfAccentRGB() {
  const ps = getPrintSettings();
  const hex = String(ps.pdfAccent || '').replace('#', '');
  if (ps.userColorsEnabled && /^[0-9a-f]{6}$/i.test(hex)) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return [30, 64, 175];
}

// v1.10.86 - fired when print settings change outside Print & PDF (Settings →
// Company → Business type), so the open Print & PDF panel reloads them.
export const PRINT_SETTINGS_EVENT = 'fgsb:print-settings';

export function savePrintSettings(settings) {
  try {
    localStorage.setItem('gst_printSettings', JSON.stringify(settings));
    return true;
  } catch { return false; }
}

// ============================================================================
// v1.9.3 — Multi-language section labels
// Presets for major Indian languages. User can override any individual label
// via labelXxx field regardless of preset.
// ============================================================================
export const LABEL_PRESETS = {
  en: {
    billTo: 'BILL TO',
    shipTo: 'SHIP TO',
    placeOfSupply: 'PLACE OF SUPPLY',
    amountInWords: 'AMOUNT IN WORDS',
    bankDetails: 'BANK DETAILS',
    terms: 'TERMS & CONDITIONS',
    notes: 'NOTES',
    authorizedSignatory: 'Authorized Signatory',
    subtotal: 'Subtotal',
    total: 'Total',
    invoice: 'TAX INVOICE',
  },
  hi: {
    billTo: 'क्रेता (BILL TO)',
    shipTo: 'शिपिंग पता (SHIP TO)',
    placeOfSupply: 'आपूर्ति स्थान',
    amountInWords: 'शब्दों में राशि',
    bankDetails: 'बैंक विवरण',
    terms: 'नियम एवं शर्तें',
    notes: 'टिप्पणी',
    authorizedSignatory: 'अधिकृत हस्ताक्षरकर्ता',
    subtotal: 'उप-कुल',
    total: 'कुल',
    invoice: 'कर चालान',
  },
  ta: {
    billTo: 'விற்பனையாளர்',
    shipTo: 'அனுப்பும் முகவரி',
    placeOfSupply: 'விநியோக இடம்',
    amountInWords: 'சொற்களில் தொகை',
    bankDetails: 'வங்கி விவரங்கள்',
    terms: 'விதிமுறைகள்',
    notes: 'குறிப்புகள்',
    authorizedSignatory: 'அங்கீகரிக்கப்பட்ட கையொப்பம்',
    subtotal: 'மொத்தம்',
    total: 'மொத்தத்தொகை',
    invoice: 'வரி விலைப்பட்டியல்',
  },
  mr: {
    billTo: 'खरेदीदार',
    shipTo: 'शिपिंग पत्ता',
    placeOfSupply: 'पुरवठ्याचे ठिकाण',
    amountInWords: 'शब्दात रक्कम',
    bankDetails: 'बँक तपशील',
    terms: 'नियम व अटी',
    notes: 'नोट्स',
    authorizedSignatory: 'अधिकृत स्वाक्षरीकर्ता',
    subtotal: 'उप-एकूण',
    total: 'एकूण',
    invoice: 'कर चलन',
  },
  bn: {
    billTo: 'ক্রেতা',
    shipTo: 'শিপিং ঠিকানা',
    placeOfSupply: 'সরবরাহের স্থান',
    amountInWords: 'কথায় পরিমাণ',
    bankDetails: 'ব্যাংক বিবরণ',
    terms: 'শর্তাবলী',
    notes: 'নোট',
    authorizedSignatory: 'অনুমোদিত স্বাক্ষরকারী',
    subtotal: 'উপ-মোট',
    total: 'মোট',
    invoice: 'কর চালান',
  },
};

// Resolve a label — priority: user override → language preset → English default
export function getLabel(settings, key) {
  const overrideKey = 'label' + key.charAt(0).toUpperCase() + key.slice(1);
  if (settings[overrideKey]) return settings[overrideKey];
  const preset = LABEL_PRESETS[settings.labelLanguage] || LABEL_PRESETS.en;
  return preset[key] || LABEL_PRESETS.en[key] || '';
}

// ============================================================================
// v1.9.3 — Number + date formatting
// ============================================================================
export function formatNumber(n, settings) {
  const num = Number(n) || 0;
  const decimals = Number(settings.decimalPlaces ?? 2);
  const fmt = settings.numberFormat || 'indian';
  const abs = Math.abs(num);
  const rounded = abs.toFixed(decimals);
  // No "-0.00" for an amount that rounds to zero.
  const neg = num < 0 && Number(rounded) !== 0;

  if (fmt === 'western') {
    const [int, dec] = rounded.split('.');
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + (dec ? `${grouped}.${dec}` : grouped);
  }
  if (fmt === 'european') {
    const [int, dec] = rounded.split('.');
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + (dec ? `${grouped},${dec}` : grouped);
  }
  // indian (default): 1,00,000 grouping
  const [int, dec] = rounded.split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
  return (neg ? '-' : '') + (dec ? `${grouped}.${dec}` : grouped);
}

export function formatCurrencyEx(n, currencyCode, settings) {
  const symbolMap = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'د.إ', SGD: 'S$', AUD: 'A$', JPY: '¥', CAD: 'C$' };
  const sym = symbolMap[currencyCode] || currencyCode;
  const num = formatNumber(n, settings);
  return settings.currencyPosition === 'after' ? `${num}${sym}` : `${sym}${num}`;
}

export function formatDate(dateStr, settings) {
  if (!dateStr) return '';
  // A YYYY-MM-DD date read as a local date (new Date() takes it as UTC).
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  const fmt = settings.dateFormat || 'dd-mon-yyyy';
  switch (fmt) {
    case 'dd-mm-yyyy': return `${dd}/${mm}/${yyyy}`;
    case 'mm-dd-yyyy': return `${mm}/${dd}/${yyyy}`;
    case 'yyyy-mm-dd': return `${yyyy}-${mm}-${dd}`;
    case 'iso': return `${yyyy}-${mm}-${dd}`; // toISOString() is UTC: a day early in India
    case 'dd-mmm-yyyy': return `${dd}-${mon}-${yyyy}`;
    case 'dd-mon-yyyy':
    default: return `${dd} ${mon} ${yyyy}`;
  }
}

// v1.10.87 (#230) - when an invoice was made, for "Date & time" on the
// invoice: the date as Print Settings formats it, then "3:12 pm" (local time).
export function formatDateTime(when, settings = {}) {
  const d = new Date(when);
  if (!when || isNaN(d.getTime())) return '';
  const h = d.getHours();
  return `${formatDate(d.toISOString(), settings)}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// ============================================================================
// v1.9.3 — Business type presets (one-click configuration)
// Each preset patches printSettings with a common baseline for that vertical.
// User can still tweak everything afterwards.
// ============================================================================
export const BUSINESS_PRESETS = {
  retail_shop: {
    label: '🛒 Retail Shop / Kirana',
    hint: 'Small retail counter · thermal receipt · quick print',
    patch: {
      pdfTemplate: 'modern',
      fontSize: 'medium', fontWeight: 'bold', allCaps: true,
      autoPrintOnSave: true,
      showRateLine: true, showHSN: false,
      footerMessage: 'Thank you! Visit again!',
      cutMark: true, feedLines: 2,
      labelLanguage: 'en',
    },
  },
  freelancer: {
    label: '💻 Freelancer / Consultant',
    hint: 'A4 PDF · monthly retainer · professional feel',
    patch: {
      pdfTemplate: 'minimalist',
      showHSN: true, showAmountWords: true, showRateLine: true,
      pageNumbersEnabled: true, pageHeaderEnabled: true,
      pdfFontFamily: 'helvetica',
      pdfQuality: 'standard',
      labelLanguage: 'en',
    },
  },
  restaurant: {
    label: '🍽 Restaurant / Cafe / Bar',
    hint: '80mm thermal · compact receipt · UPI QR prominent',
    patch: {
      pdfTemplate: 'modern',
      fontSize: 'medium', fontWeight: 'bold', allCaps: false,
      autoPrintOnSave: true,
      showHSN: false, showRateLine: false, showAmountWords: false,
      showUPI: true, qrSize: 'large',
      cutMark: true, feedLines: 3,
      footerMessage: 'Thanks for dining with us!',
    },
  },
  wholesale: {
    label: '📦 Wholesale / Trading',
    hint: 'A5 landscape · multi-copy · GST rule 48 compliant',
    patch: {
      pdfTemplate: 'classic',
      multiCopyEnabled: true, multiCopyCount: 3,
      showHSN: true, showAmountWords: true,
      pdfDarkenOnPrint: true,
      pdfQuality: 'standard',
      labelLanguage: 'en',
    },
  },
  manufacturer: {
    label: '🏭 Manufacturing',
    hint: 'A4 · detailed items · e-Way Bill ready · multi-page headers',
    patch: {
      pdfTemplate: 'corporate',
      showHSN: true, showAmountWords: true, showRateLine: true,
      pageNumbersEnabled: true, pageHeaderEnabled: true,
      invoiceQrEnabled: true,
      multiCopyEnabled: true, multiCopyCount: 3,
    },
  },
  service: {
    label: '🛠 Service / Repair Shop',
    hint: 'A5 portrait · single copy · signature line prominent',
    patch: {
      pdfTemplate: 'classic',
      showHSN: false, showAmountWords: true,
      signatureShow: true,
      pdfFontFamily: 'helvetica',
      labelLanguage: 'en',
    },
  },
};

export function applyBusinessPreset(currentSettings, presetKey) {
  const preset = BUSINESS_PRESETS[presetKey];
  if (!preset) return currentSettings;
  return { ...currentSettings, ...preset.patch };
}

// Sample invoice for the Test Print button — uses the user's real business
// profile when available so the receipt looks realistic on their printer.
export const buildSampleInvoice = (profile) => ({
  profile: profile || {
    businessName: 'Your Business Name',
    address: 'Sample Street, Sample City',
    city: 'Sample City', state: 'Maharashtra', pin: '400001',
    phone: '+91-9999999999',
    gstin: '27AAAAA0000A1Z5',
    country: 'India',
  },
  client: { name: 'SAMPLE CUSTOMER', phone: '+91-9876543210', gstin: '', country: 'India' },
  details: { invoiceNumber: 'TEST/PRINT/0001', invoiceDate: new Date().toISOString().split('T')[0], placeOfSupply: '' },
  items: [
    { name: 'Sample Product One', hsn: '4820', quantity: 2, unit: 'Pcs', rate: 100, taxPercent: 18, discount: 0, cessPercent: 0 },
    { name: 'Sample Product Two', hsn: '9987', quantity: 1, unit: 'Nos', rate: 250, taxPercent: 12, discount: 0, cessPercent: 0 },
    { name: 'Sample Service Item', hsn: '9983', quantity: 1, unit: 'Hrs', rate: 500, taxPercent: 18, discount: 0, cessPercent: 0 },
  ],
  totals: {
    subtotal: 950, totalDiscount: 0, taxableAmount: 950,
    cgst: 90, sgst: 90, igst: 0, cess: 0,
    tcsAmount: 0, tdsAmount: 0, roundOff: 0,
    total: 1130,
  },
  invoiceType: 'tax-invoice',
});
