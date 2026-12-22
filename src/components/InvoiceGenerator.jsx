import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import { Maximize2, ArrowLeft, Plus, Trash2, Download, UserPlus, Pencil, Settings, ChevronUp, ChevronDown, GripVertical, MessageCircle, Check, Loader, Truck, Printer, Eye, EyeOff, QrCode, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from '../utils/invoiceCanvas';
import { saveBill, saveProduct, deleteBill, applyStockChanges, getNextInvoiceNumber, typedNumberInSeries, raiseInvoiceCounter, getTermsTemplates, getDefaultTermsId, setDefaultTermsId, getLastTermsPreset, setLastTermsPreset, saveTermsTemplate, getAllClients, saveClient, getProfile, getAllProducts, getInvoiceDisplayOptions, saveInvoiceDisplayOptions, patchInvoiceDefaults, getAllProfiles, getRegionMode, saveRecurring, getAllRecurring, getAllBills, getEnabledModules, getBusinessType, activePriceLevels, saveReceipt, deleteReceipt, reserveReceiptNo, getAllReceipts } from '../store';
import { trackedStock, clientPaperPrefs, clientPaperOptions, INVOICE_TYPES, isModuleEnabled, businessKeyOf, GST_DOC_NUMBER, COUNTRIES, deliveryChargeLine, stockEffect, appliedStock, stockDelta, generateEWayBillJSON, formatCurrency, getCountryConfig, getStatesForCountry, getAllUnits, addCustomUnit, removeCustomUnit, getCountriesForRegion, TDS_SECTIONS, TCS_SECTIONS, REMOVED_TCS_SECTIONS, TDS_SECTIONS_2025, TCS_SECTIONS_2025, tdsSectionsFor, tcsSectionsFor, movedSection, sectionOptionLabel, TERMS_PRESETS, getActiveAccounts, getDefaultAccount, getAccountById, getDefaultUnitForMode, filterUnitsByMode, PAPER_SIZES, getPaperSize, computeInvoiceTotals, GST_SPLIT_EXACT, clientYearToDate, htmlHasText, ORDER_DETAIL_FIELDS, invoiceOptionOn, DEFAULT_DECLARATION, decodeGstin, safePageBoundaries, localToday, toLocalIsoDate, parseLocalDate, paymentStatusFor, getStateCode, SALES_INVOICE_TYPES, spreadBillDiscount, amountDue, withReceivedNow, receivedNowPayment, printsCopies, ROUND_OFF_MODES, manualRoundOff, pdfFileName } from '../utils';
import { receiptForPayment, withNextReceiptNo } from '../utils/bankMatch';
import { PAID_MODES, lastPaidMode, rememberPaidMode } from './askPaidMode';
import { restAfter } from '../utils/splitPayment';
import { agentFieldsOf } from '../utils/agents';
import { getPrintSettings, savePrintSettings } from '../utils/printSettings';
import { BUSINESS_SETTINGS_EVENT } from '../utils/businessSwitch';
import { liveBusiness } from '../utils/bizKeys';
import { ITEM_TEXT_KEYS } from '../utils/itemText';
import { fitItemTable, pdfScalePlan, singleTableLines } from '../utils/invoiceFit';
import { sendPdfOnWhatsApp, invoiceShareMessage } from '../utils/share';
import { keepPdfCopy, savePdfCopy, pdfCopiesChoice } from './PdfCopies';
import { confirmAction, promptAction } from './ConfirmModal';
// v1.10.88 (#229) - Batch and expiry (Settings -> Features); nothing shows while it is off.
import { useBatchDocs, batchesOn } from './useBatchStock';
import { BatchSelect } from './BatchFields';
import { batchMoves, productBatches, pickBatch, lineWithBatch, tracksBatches, isExpired, expiryText, batchShortfalls, splitByBatch } from '../utils/batches';
import { kitLineFields, isKit, kitAvailable } from '../utils/manufacturing';
import { tcsRateFor, tcsNoPanApplies, noPanTcsRate } from '../utils/tdsRules';
import { useCostCentres } from './useCostCentres';
import { CostCentreSelect } from './CostCentrePicker';
import { centreFields } from '../utils/costCentres';
import { isExportOrSez, lutCoversDate, normaliseLutArn, fyOf } from '../utils/lut';
import { PURPOSE_CODE_OPTIONS } from '../utils/purposeCodes';
import { currentStaff } from '../utils/appLock';
import { can, NO_EDIT } from '../utils/staffAccess';
import { baseCurrencyOf, currencyForClient, isForeignClient, currencyCountryMismatch } from '../utils/fx';
import ExportDetailsFields from './ExportDetailsFields'; // v1.10.90 (#321)
// v1.10.90 (#311) - IMEI / serial stock: suggestions and warnings on a line's Serial / IMEI box.
import { useSerialStock } from './useSerialStock';
import { serialChoicesFor, serialWarning, serialCountsOn, withSerialPicked, serialsForQty, returnSerialChoices, returnSerialWarning } from '../utils/serialStock';
// v1.10.90 - Your fields on invoice lines (size, colour, ...): boxes under each line, printed under the item.
import { LineFieldInputs } from './LineFields';
import { useFieldDefs } from './useFieldDefs';
import { fieldsFor } from '../utils/customFields';
import { withLineFields, fillFromProduct, linesProblem } from '../utils/lineFields';
import { costOfGoodsSold } from '../utils/products';
import InvoiceCurrency from './InvoiceCurrency';
import PrintPreviewModal from './PrintPreviewModal';
import { ensureToken, findOrCreateFolder, uploadPDF } from '../services/googleDrive';
import { isOfflineMode } from '../utils/offlineMode';
import RichEditor from './RichEditor';
import ItemTextControls from './ItemTextControls';
import { DETAIL_CHOICES, LINE_EXTRAS, lineExtraShown, shownDetailFields, usedDetailFields, usedLineExtras } from '../utils/detailFields';
import InvoicePanelSettings from './InvoicePanelSettings';
import InvoicePreview from './InvoicePreview';
import ScanBarcodeBox from './ScanBarcodeBox';
import { addScannedLine, findByBarcode } from '../utils/barcode';
import { hasAltUnit, lineInUnit } from '../utils/stock';
import { lineFactor } from '../utils';
import { suggestGstRate, autoFillRate, rateText } from '../utils/hsnRates';
import HelpButton from './HelpButton';
import ComboInput from './ComboInput';
import { getClientCredit, planCreditApplication } from '../utils/clientCredit';
import ClientModal from './ClientModal';
import { EInvoiceEditorModal } from './EInvoiceModal';
import { toast } from './Toast';
import { phoneDigits, findClientByPhone, newPhoneClient } from '../utils/phoneClients';
import { changeSize, itemWithUnit, sizeSqft, sizeHasDims, SIZE_STEPS, withRftLines, rftSources, perimeterRft } from '../utils/glass';
import { orderSummary, salesOrderOf, SO_STATUS_LABELS } from '../utils/salesOrders';
// v1.10.85 - price levels and the credit-limit warning.
import { priceForLevel, lineDiscountFromProduct } from '../utils/priceLevels';
import { findSavedClient, paidTowards, clientKey, clientTotalDue, openingDue } from '../utils/clientLedger';
// v1.10.90 - Your fields (Settings -> Your fields): the invoice details' own boxes.
import { InvoiceFields } from './CustomFieldInputs';
import { firstProblem, printSnapshot } from '../utils/customFields';
import { invoiceValues, invoiceFieldsPatch, oldRowsLeft } from '../utils/customFieldValues';
import { DEFAULT_OPTIONS, sampleLines, sampleBuyer } from '../utils/invoiceSample';
import { startTermsOf } from '../utils/termsDefaults';
import { START_KEY, lastInvoiceType, rememberInvoiceType, startTypeFor, startDueDate, startTaxRate, startPaidMode, startOptionsPatch, htmlLineCount, htmlFirstWords, displayOptionsOf } from '../utils/invoiceStart';
import { orderRates, rateLabel, rateTitle, lineRateNote } from '../utils/gstRateRules';
import { RETURN_CONDITIONS, RETURN_CONDITION_TIP } from '../utils/returns';
import CreditLimitWarning from './CreditLimitWarning';
import ClientDues from './ClientDues';
import SaveLineProduct from './SaveLineProduct';
import { lastBilledRate, lineStock, hsnSuggestions, salePriceHistory, recentPrices } from '../utils/lineHints';
import { useInvoiceCards, InvoiceCard, useLineDrag } from './InvoiceCards';
import { placeAt } from '../utils/invoiceCards';
import { withPdfText } from '../utils/pdfText';

// Load draft from sessionStorage
function loadDraft() {
  try {
    const saved = sessionStorage.getItem('gst_invoiceDraft');
    return saved ? JSON.parse(saved) : null;
  } catch { return null; }
}

// v1.10.84 - "Print" beside each part of the form that prints, so it can be
// left off this invoice where it is typed. It is the same switch as in
// Customize (invoiceOptions[optKey]); unset means printed.
function PrintToggle({ optKey, options, setOptions, disabled, label = 'Print' }) {
  const on = options?.[optKey] !== false;
  return (
    <label className="print-toggle" title={on ? 'Printed on this invoice. Untick to leave it off.' : 'Not printed on this invoice. Tick to print it.'}>
      <input type="checkbox" checked={on} disabled={disabled}
        onChange={(e) => setOptions((prev) => ({ ...prev, [optKey]: e.target.checked }))} />
      {label}
    </label>
  );
}

// v1.10.86 (#147, #189) - a part of the form that opens on click and, while
// closed, says in a few words what is in it ("Terms: Standard (5 lines)"), so
// New Invoice is shorter without hiding anything. Pass open / onToggle to
// open it from elsewhere; otherwise it starts as defaultOpen says.
function FoldSection({ title, help, summary, defaultOpen = false, open, onToggle, children, testId }) {
  const [ownOpen, setOwnOpen] = useState(!!defaultOpen);
  const isOpen = open ?? ownOpen;
  return (
    <details className="fold-section" open={isOpen} data-testid={testId}
      onToggle={(e) => { const now = e.currentTarget.open; if (now !== isOpen) { setOwnOpen(now); onToggle?.(now); } }}>
      <summary title={isOpen ? `Hide ${title}` : `Show ${title}`}>
        <span className="fold-title">{title}</span>
        {help}
        {summary && <span className="fold-summary">{summary}</span>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

// v1.10.88 - switched off (greyed) in Customise while the system-generated note is on.
const SIGNATORY_KEYS = ['showSignature', 'showSignatoryText'];

// v1.10.83 - an invoice's LUT choice and the ARN copied onto it belong to that
// invoice only. invoiceOptions doubles as the user's defaults (localStorage and
// the server), so these are taken out whenever options are saved as, or read
// from, the defaults - as paymentAccountSnapshot already is.
// v1.10.83 - tdsRecorded (TDS recorded with a payment) is per-invoice too.
// v1.10.90 (#317) - roundOffManual (a round-off typed on the invoice) too.
const LUT_OPTION_KEYS = ['isLUT', 'lutArn', 'lutFy', 'lutManual', 'tdsRecorded', 'roundOffManual'];
// v1.10.83 - order-detail boxes that only goods use (hidden on a services invoice).
const stripLutOptions = (o) => { LUT_OPTION_KEYS.forEach((k) => { delete o[k]; }); return o; };
const lutOptionsOf = (o) => Object.fromEntries(LUT_OPTION_KEYS.filter((k) => k in (o || {})).map((k) => [k, o[k]]));

const ACCENT_PRESETS = [
  { color: '#1e40af', label: 'Blue' },
  { color: '#7c3aed', label: 'Purple' },
  { color: '#0f766e', label: 'Teal' },
  { color: '#be123c', label: 'Red' },
  { color: '#c2410c', label: 'Orange' },
  { color: '#15803d', label: 'Green' },
  { color: '#0369a1', label: 'Sky' },
  { color: '#1e293b', label: 'Dark' },
];

// The ? beside each group title in the Customize panel opens that group's part of the guide.
const OPTION_GROUP_HELP = {
  'Header & branding': 'invoice-options#show-header',
  'Client / Bill-to': 'invoice-options#show-client',
  'Invoice meta': 'invoice-options#show-meta',
  'Tax': 'invoice-options#show-items',
  'Items table': 'invoice-options#show-items',
  'Totals': 'invoice-options#show-totals',
  'Compliance flags (India)': 'invoices#reverse-charge',
  'Footer': 'invoice-options#show-footer',
};

const PDF_STYLES = [
  { id: 'classic', label: 'Classic', desc: 'Clean with top accent bar' },
  { id: 'modern', label: 'Modern', desc: 'Bold header with color block' },
  { id: 'minimal', label: 'Minimal', desc: 'Simple, borderless layout' },
  { id: 'boxed', label: 'Boxed grid', desc: 'Every section in ruled boxes, item table filled to a fixed height' },
  { id: 'tally', label: 'Tally style', desc: 'The Tally layout: order and dispatch boxes, HSN tax summary, declaration' },
  { id: 'compact-gst', label: 'Compact GST', desc: 'Compact layout with GST columns' },
];

// v1.10.7 — audit H14. Extracted from the inline `items.map(...)` block
// in InvoiceGenerator. Wrapped in React.memo so only the row whose
// `item` reference changed re-renders on any keystroke.
//
// Contract:
//  • `item` — the specific line-item object. Only THIS row's ref
//    changes when the user types in it (handleItemChange uses
//    functional setState with `prev.map`, preserving unchanged item
//    references).
//  • All shared config props (invoiceOptions, units, countryTaxRates,
//    taxLabel, taxLabelIntlLabel, currency, showGST, profileCountry)
//    only change identity when they legitimately change — those DO
//    warrant a re-render across all rows.
//  • All handlers are useCallback in the parent so their identity
//    stays stable across renders.
//  • `suggestions` — the ROW's list of product suggestions. Passed in
//    as a plain array so React.memo can compare it shallowly.
//
// Perf win: typing "Widget" (6 chars) in row 1 of an invoice with 20
// items used to trigger 20 × 6 = 120 row re-renders. Now: 6 (just row 1).
// v1.10.74 - the fixed-discount pickers showed "₹" on every invoice; show
// the invoice currency's own symbol (falls back to the code, e.g. "AED").
const currencySymbolFor = (code) =>
  COUNTRIES.find(c => c.currency === (code || 'INR'))?.currencySymbol || code || '₹';

// v1.10.37 — Sub-component: the Description input + product-suggestion
// dropdown, with keyboard navigation. Extracted so LineItem stays lean
// and the local `activeIdx` state doesn't cause other row fields to
// re-render on every arrow-key press.
// #167 - the boxes of a line item in order, for Enter to move along.
function rowFields(row) {
  return [...(row?.querySelectorAll('input, select, textarea') || [])].filter((el) => !el.disabled
    && el.type !== 'checkbox' && el.type !== 'hidden' && el.offsetParent !== null
    && !el.closest('.line-item-description-row'));
}
// v1.10.88 - the small link buttons under a line (HSN hints, Use), and "12 Nov"
// ("12 Nov 2025" in another year).
// v1.10.89 - the bank details frozen on an invoice are not the ones in Settings any more.
const bankDetailsChanged = (saved, now) => !!saved && !!now
  && ['bankName', 'accountHolderName', 'accountNumber', 'accountType', 'ifsc', 'iban', 'swift', 'upiId'].some((k) => String(saved[k] || '') !== String(now[k] || ''));
const LINK_STYLE = { fontSize: '0.68rem', padding: 0, border: 0, background: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' };
const shortDay = (iso) => {
  if (!iso) return '';
  const d = parseLocalDate(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
};
// v1.10.88 - the id of the line the cursor is in (Ctrl+Shift+D, Ctrl+Delete), or null.
const cursorLineId = () => document.activeElement?.closest?.('.line-item-row')?.dataset.itemId || null;
function focusField(el) {
  if (!el) return;
  el.focus();
  if (typeof el.select === 'function' && el.tagName !== 'SELECT') el.select();
}

function SuggestingInput({ item, suggestions, onFieldChange, onSelectProduct, onSetProductSearch, currency }) {
  // v1.10.88 - the first suggestion is highlighted as soon as the list shows,
  // so Enter picks it (Enter used to do nothing until an arrow key was
  // pressed). ArrowUp from the first moves off the list, and Esc closes it:
  // Enter then keeps the typed name. The highlight belongs to what is typed
  // (nav.q), so a new letter starts again at the first match.
  const [nav, setNav] = useState({ q: null, i: 0 });
  const activeIdx = nav.q === item.name && nav.i < suggestions.length ? nav.i : (suggestions.length ? 0 : -1);
  const setActiveIdx = (f) => setNav({ q: item.name, i: typeof f === 'function' ? f(activeIdx) : f });
  // v1.10.83 - the name box grows with the text (and can be dragged taller), so
  // a long item name can be read and edited in full.
  const boxRef = useRef(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [item.name]);
  // #182 - the highlighted suggestion stays in view while arrowing down a long list.
  const listRef = useRef(null);
  useEffect(() => {
    if (activeIdx >= 0) listRef.current?.children[activeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);
  const commit = (idx) => {
    const pick = suggestions[idx] ?? suggestions[0];
    if (!pick) return;
    onSelectProduct(item.id, pick);
    // #167 - a picked product fills HSN, rate and GST: the cursor goes on to
    // the box after HSN (Qty, or Length on a size line) once the row has drawn.
    const row = boxRef.current?.closest('.line-item-row');
    requestAnimationFrame(() => {
      const fields = rowFields(row);
      const hsnAt = fields.findIndex((el) => el.classList.contains('line-item-hsn'));
      focusField(fields[(hsnAt >= 0 ? hsnAt : fields.indexOf(boxRef.current)) + 1]);
    });
  };
  const handleKey = (e) => {
    // v1.10.85 (#137) - a barcode typed (or scanned) into the Item box, then
    // Enter: its product is picked, as if its suggestion were clicked.
    // The barcode match is always first (see getProductSuggestions, which
    // leaves it out with Barcodes off or when a product has that exact name).
    if (e.key === 'Enter' && !e.shiftKey && activeIdx < 0 && suggestions[0]
      && findByBarcode([suggestions[0]], item.name) && isModuleEnabled('barcodes', getEnabledModules())) {
      e.preventDefault(); e.stopPropagation(); commit(0); return;
    }
    // A name is one line: Enter never breaks it (the row's Enter-adds-a-row still runs).
    if (e.key === 'Enter' && !e.shiftKey && activeIdx < 0) e.preventDefault();
    if (!suggestions.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => (i === 0 ? -1 : i < 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      // A highlighted suggestion is picked; with none (moved off the list)
      // Enter falls through to the row: on to the next box.
      if (activeIdx >= 0) {
        e.preventDefault();
        e.stopPropagation();
        commit(activeIdx);
      }
    } else if (e.key === 'Escape') {
      onSetProductSearch({ itemId: null, query: '' });
    }
  };
  return (
    <>
      <textarea ref={boxRef} rows={1} className="form-input line-item-name" value={item.name}
        placeholder="Item"
        onChange={(e) => onFieldChange(item.id, 'name', e.target.value.replace(/\s*\n\s*/g, ' '))}
        onBlur={() => setTimeout(() => onSetProductSearch({ itemId: null, query: '' }), 200)}
        onKeyDown={handleKey}
        autoComplete="off" />
      {suggestions.length > 0 && (
        <div className="product-suggestions" role="listbox" ref={listRef}>
          {suggestions.map((p, i) => (
            <div key={p.id} className="product-suggestion-item"
              role="option"
              aria-selected={i === activeIdx}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseDown={() => onSelectProduct(item.id, p)}
              style={i === activeIdx ? { background: 'var(--primary-light, rgba(30,64,175,0.12))' } : undefined}>
              <span className="product-suggestion-name">{p.name}</span>
              <span className="product-suggestion-meta">
                {/* v1.10.86 (#219) - MRP and stock too, so similar names are told apart. */}
                {[
                  p.hsn && `HSN: ${p.hsn}`,
                  p.rate && formatCurrency(p.rate, currency || 'INR'),
                  Number(p.mrp) > 0 && `MRP ${formatCurrency(p.mrp, currency || 'INR')}`,
                ].filter(Boolean).join(' · ')}
                {trackedStock(p) !== null && (trackedStock(p) > 0
                  ? ` · Stock ${trackedStock(p)}`
                  : <span style={{ color: 'var(--danger)', fontWeight: 600 }}> · Out of stock</span>)}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// #126 - the fields the user named on each invoice are Your fields since
// v1.10.90 (components/CustomFieldInputs.jsx, InvoiceFields).

// #140 - a Sq.ft line: Length x Width in inches, pieces, round-up step; the
// square feet are the line's quantity. "Type amount" bills a fixed amount.
function SizeFields({ item, onSizeChange, clampNonNeg }) {
  const s = item.size;
  const box = (key, label) => (
    <div className="line-item-field" style={{ flex: 0.6, minWidth: 64 }}>
      <label className="form-label">{label}</label>
      <input type="number" min="0" step="any" className="form-input" value={s[key]}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onSizeChange(item.id, { [key]: clampNonNeg(e.target.value) })} />
    </div>
  );
  return (
    <>
      {box('l', 'Length (in)')}
      {box('w', 'Width (in)')}
      {box('pcs', 'Pcs')}
      <div className="line-item-field" style={{ flex: 0.7, minWidth: 80 }}>
        <label className="form-label">Round up</label>
        <select className="form-input" value={Number(s.step) || 0}
          onChange={(e) => onSizeChange(item.id, { step: Number(e.target.value) })}>
          {SIZE_STEPS.map((n) => <option key={n} value={n}>{n ? `${n} inch` : 'No'}</option>)}
        </select>
      </div>
      <div className="line-item-field" style={{ flex: 0.7, minWidth: 84 }}>
        <label className="form-label">Sq.ft</label>
        {sizeHasDims(s) ? (
          <input type="text" className="form-input" value={sizeSqft(s)} disabled title="Rounded length x width / 144 x pieces" />
        ) : (
          <input type="number" min="0" step="any" className="form-input" value={s.sqft ?? ''}
            title="No size typed: type the square feet, or fill Length and Width"
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSizeChange(item.id, { sqft: clampNonNeg(e.target.value) })} />
        )}
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', marginTop: 2, cursor: 'pointer' }}>
          <input type="checkbox" checked={!!s.manual} onChange={(e) => onSizeChange(item.id, { manual: e.target.checked })} />
          Type amount
        </label>
      </div>
    </>
  );
}

// v1.10.85 (#140) - an RFT line (polish, channel): its quantity is the sq.ft
// or the edges (running feet) of all glass lines, the ticked ones, or typed.
function RftFields({ item, sizeLines, onRftChange, clampNonNeg }) {
  const r = item.rft;
  const set = (patch) => onRftChange(item.id, patch);
  const ids = new Set(r.ids || []);
  return (
    <div className="line-item-field" style={{ flex: 2.4, minWidth: 220 }}>
      <label className="form-label">Running feet from</label>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <select className="form-input" style={{ flex: 1, minWidth: 110 }} value={r.basis} aria-label="Measure"
          onChange={(e) => set({ basis: e.target.value })}>
          <option value="sqft">Sq.ft of glass</option>
          <option value="perimeter">Edges (running ft)</option>
        </select>
        <select className="form-input" style={{ flex: 1, minWidth: 100 }} value={r.from} aria-label="Which lines"
          onChange={(e) => set({ from: e.target.value })}>
          <option value="all">All glass lines</option>
          <option value="selected">Lines I tick</option>
          <option value="custom">Type it</option>
        </select>
        {r.from === 'custom' ? (
          <input type="number" min="0" step="any" className="form-input" style={{ width: 80 }} value={r.custom ?? ''}
            aria-label="Quantity" onFocus={(e) => e.target.select()}
            onChange={(e) => set({ custom: clampNonNeg(e.target.value) })} />
        ) : (
          <input type="text" className="form-input" style={{ width: 80 }} value={item.quantity} disabled aria-label="Quantity"
            title={r.basis === 'perimeter' ? '2 x (rounded length + width) / 12 x pieces' : 'Sq.ft of the glass lines'} />
        )}
      </div>
      {r.from === 'selected' && (
        <div style={{ display: 'flex', gap: '2px 10px', flexWrap: 'wrap', fontSize: '0.72rem', marginTop: 3 }}>
          {sizeLines.length === 0 && <span style={{ color: 'var(--text-muted)' }}>No Sq.ft lines on this invoice yet</span>}
          {sizeLines.map((s) => (
            <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer' }}>
              <input type="checkbox" checked={ids.has(s.id)}
                onChange={(e) => set({ ids: e.target.checked ? [...ids, s.id] : [...ids].filter((x) => x !== s.id) })} />
              {s.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// #240 - a credit-note line's return condition. Stored values as #240 saves
// them; only Good goes back into stock (stockEffect in utils.js).
// v1.10.88 (#239) - the list lives in utils/returns.js (imported above), shared with the Return window.

const LineItem = memo(function LineItem({
  item, invoiceOptions, showGST, taxLabel,
  units, countryTaxRates, filterUnitsByMode, invoiceMode,
  currency, profileCountry, suggestions,
  onFieldChange, onSelectProduct, onSetProductSearch,
  onAddCustomUnit, onRemoveCustomUnit, onRemove, clampNonNeg,
  isLastRow, onAddRow, isOnlyRow, onSizeChange, sizeLines, onRftChange, notInProducts, onSaveAsProduct,
  lineAmount, lineTax, batchRows, batchAll, onBatchPick, batchWarn, rateNote, showCondition, lastBilled, pastPrices, stockInfo,
  lineNo, grip, onMoveBy, dragMark, anyDiscount, freeOn, serialOn, serialChoices, serialWarn, lineFields, serialFromInvoice,
}) {
  const [discountOpen, setDiscountOpen] = useState(false);
  const discountRef = useRef(null);
  const discountShown = invoiceOptions.showDiscount && (discountOpen || anyDiscount || !!invoiceOptions.discountOnEveryLine);
  // v1.10.88 - a blank HSN: up to 3 codes whose description matches the item name (click to fill).
  const hsnHints = useMemo(() => (invoiceOptions.showHSN && !String(item.hsn || '').trim() && !item.isCharge ? hsnSuggestions(item.name) : []),
    [invoiceOptions.showHSN, item.hsn, item.name, item.isCharge]);
  // v1.10.22 - the HSN typed or picked; the GST % follows a code with one usual
  // rate, only while the rate was not changed by hand (18 or 0 count as unset).
  // Codes whose rate depends on price/size/packing never auto-fill.
  const setHsn = (val) => {
    onFieldChange(item.id, 'hsn', val);
    const suggested = autoFillRate(val);
    if (suggested !== null && (item.taxPercent === undefined || item.taxPercent === 18 || item.taxPercent === 0)) {
      onFieldChange(item.id, 'taxPercent', suggested);
    }
  };
  // v1.10.37 — Keyboard shortcut: Enter on any input inside the LAST
  // row adds a new row. Muscle-memory for POS users — reported: "if
  // user hits Enter on last item field the natural expectation is a
  // new blank row". Excludes Shift+Enter (soft newline in text
  // fields) and only fires on isLastRow to avoid Enter-mashing on
  // middle rows creating trailing empty rows.
  // v1.10.84 (#167) - Enter moves along the row like a billing program: Item
  // -> HSN -> Qty -> Unit -> Rate. Enter in Rate (or a box after it) finishes
  // the row: the next row's Item box, or a new row on the last one (#151).
  const handleRowKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest('.line-item-description-row')) return; // a description can have new lines
    const fields = rowFields(e.currentTarget);
    const at = fields.indexOf(e.target);
    if (at < 0) return;
    const rateAt = fields.findIndex((el) => el.classList.contains('line-item-rate'));
    e.preventDefault();
    if (rateAt < 0 || at < rateAt) { focusField(fields[at + 1]); return; }
    if (!isLastRow) { focusField(e.currentTarget.nextElementSibling?.querySelector('.line-item-name')); return; }
    // Only a row with something in it adds a new one, so an accidental Enter
    // on a blank row doesn't spawn another blank row.
    const hasContent = (item.name && item.name.trim()) || Number(item.rate) > 0 || Number(item.quantity) > 0;
    if (hasContent) onAddRow?.();
  };
  return (
    <div className={`line-item-row${dragMark ? ` line-item-${dragMark}` : ''}`} data-item-id={item.id} onKeyDown={handleRowKeyDown}>
      {/* v1.10.86 - sized in index.css (.line-item-name-field): beside a preview it has the first line to itself. */}
      <div className="line-item-field line-item-name-field">
        {/* v1.10.74 - was "Description", which clashed with "+ Add description" below. */}
        <label className="form-label">Item</label>
        {/* v1.10.37 — Keyboard nav on product suggestions. Reported:
            "20 invoices/day is slow because product picker forces the
            mouse." Now: ArrowDown / ArrowUp cycles suggestions, Enter
            commits the highlighted one (or the first if none is
            highlighted). Escape closes the dropdown. v1.10.88 - the first
            match is highlighted as the list shows, so Enter picks it. */}
        {/* v1.10.88 - drag the grip to move the line; with it focused, Alt+Up / Alt+Down. */}
        <div className="line-item-name-wrap">
          <button type="button" className="line-item-grip" title="Drag to move this line up or down (or Alt+Up / Alt+Down)"
            aria-label={`Move line ${lineNo} up or down (Alt+Up / Alt+Down)`}
            onPointerDown={(e) => grip.down(e, item.id)} onPointerMove={grip.move} onPointerUp={grip.up} onPointerCancel={grip.cancel}
            onKeyDown={(e) => {
              if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
              e.preventDefault();
              onMoveBy(item.id, e.key === 'ArrowUp' ? -1 : 1);
            }}>
            <GripVertical size={16} aria-hidden="true" />
          </button>
          <SuggestingInput
            item={item}
            suggestions={suggestions}
            onFieldChange={onFieldChange}
            onSelectProduct={onSelectProduct}
            onSetProductSearch={onSetProductSearch}
            currency={currency}
          />
        </div>
        {/* v1.10.85 (#183) - a name that is not one of your products: say so, and offer to save it. */}
        {notInProducts && suggestions.length === 0 && (
          <div className="not-in-products" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Not in your Products.{' '}
            <button title="Save this item to your Products list" type="button" className="link-btn" style={{ fontSize: '0.72rem', padding: 0, border: 0, background: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
              onClick={() => onSaveAsProduct(item)}>Save it to Products</button>
          </div>
        )}
        {/* v1.10.88 - the rate this client was last billed for this product. */}
        {lastBilled && suggestions.length === 0 && (
          <div className="line-item-last-rate" data-testid="line-last-rate" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}
            title={`On invoice ${lastBilled.invoiceNumber}`}>
            Last billed to them at {formatCurrency(lastBilled.rate, currency || 'INR')} on {shortDay(lastBilled.date)}
            {Number(item.rate) !== lastBilled.rate && (<>
              {' · '}
              <button type="button" className="link-btn" title="Put this rate on the line" style={{ ...LINK_STYLE, fontSize: '0.72rem' }}
                onClick={() => onFieldChange(item.id, 'rate', lastBilled.rate)}>Use</button>
            </>)}
          </div>
        )}
      </div>
        {/* v1.10.90 (#312) - the last 5 sale prices of this product, this client's first. */}
        {pastPrices?.length > 0 && suggestions.length === 0 && (
          <details className="line-item-past-prices" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2, position: 'relative' }}>
            <summary style={{ cursor: 'pointer' }} title="The last prices this product was sold at, this client's first">Past prices</summary>
            <div style={{ position: 'absolute', top: '100%', left: 0, zIndex: 20, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, boxShadow: '0 4px 14px rgba(0,0,0,0.15)', padding: '0.35rem 0.5rem', whiteSpace: 'nowrap' }}>
              <table style={{ borderCollapse: 'collapse', fontSize: '0.72rem' }} aria-label="Past sale prices">
                <tbody>
                  {pastPrices.map((p) => (
                    <tr key={`${p.invoiceNumber}-${p.rate}-${p.qty}`} style={{ fontWeight: p.theirs ? 600 : undefined }} title={`Invoice ${p.invoiceNumber}`}>
                      <td style={{ padding: '1px 6px 1px 0' }}>{shortDay(p.date)}</td>
                      <td style={{ padding: '1px 6px', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.client}</td>
                      <td style={{ padding: '1px 6px', textAlign: 'right' }}>{p.qty} x</td>
                      <td style={{ padding: '1px 6px', textAlign: 'right' }}>{formatCurrency(p.rate, currency || 'INR')}</td>
                      <td style={{ padding: '1px 0 1px 6px' }}>
                        {Number(item.rate) !== p.rate && <button type="button" className="link-btn" title="Put this rate on the line" style={LINK_STYLE} onClick={() => onFieldChange(item.id, 'rate', p.rate)}>Use</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      {invoiceOptions.showHSN && (
        <div className="line-item-field" style={{ flex: 1, position: 'relative' }}>
          <label className="form-label">{invoiceMode === 'services' ? 'SAC' : 'HSN/SAC'}</label>
          <input type="text" className="form-input line-item-hsn" value={item.hsn}
            onChange={(e) => setHsn(e.target.value)} />
          {hsnHints.length > 0 && (
            <div className="line-item-hsn-hints" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2, display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
              Maybe
              {hsnHints.map((h) => (
                <button key={h.code} type="button" className="link-btn" title={`Fill in ${h.code}: ${h.label}. Check it is right for this item.`}
                  style={LINK_STYLE} onClick={() => setHsn(h.code)}>{h.code}</button>
              ))}
            </div>
          )}
          {/* Show the label of the matched HSN inline so the user can
              confirm the code is right. Hidden until at least 4 chars. */}
          {(() => {
            const s = suggestGstRate(item.hsn);
            if (!s || !item.hsn || String(item.hsn).length < 4) return null;
            return (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, padding: '3px 6px', fontSize: '0.68rem', color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', zIndex: 1 }}
                title={`${s.label} — ${rateText(s)} is the usual rate since 22 Sep 2025 - check yours`}>
                → {rateText(s)} usual rate since 22 Sep 2025 - check yours · {s.label}
              </div>
            );
          })()}
        </div>
      )}
      {item.size ? (
        <SizeFields item={item} onSizeChange={onSizeChange} clampNonNeg={clampNonNeg} />
      ) : item.rft ? (
        <RftFields item={item} sizeLines={sizeLines || []} onRftChange={onRftChange} clampNonNeg={clampNonNeg} />
      ) : (
      <div className="line-item-field" style={{ flex: 0.7 }}>
        <label className="form-label">Qty</label>
        {item.unit === 'NA' ? (
          <input type="text" className="form-input" value="-" disabled
            title="Unit NA: no quantity - the amount is the rate" />
        ) : (
          <input type="number" min="0" step="any" className="form-input" value={item.quantity}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onFieldChange(item.id, 'quantity', clampNonNeg(e.target.value))} />
        )}
        {/* v1.10.88 - the stock left of the picked product; red when this line takes more. */}
        {stockInfo && item.unit !== 'NA' && (
          <small className="line-item-stock" data-testid="line-stock" role={stockInfo.short ? 'status' : undefined}
            title={stockInfo.short
              ? `This line takes ${stockInfo.need}${stockInfo.perUnit !== 1 ? ` ${item.baseUnit || ''}` : ''} but the stock shows ${stockInfo.stock}. You can still save; check the stock.`
              : 'Stock left of this product before this invoice'}
            style={{ display: 'block', marginTop: 2, fontSize: '0.7rem', color: stockInfo.short ? 'var(--danger)' : 'var(--text-muted)', fontWeight: stockInfo.short ? 600 : 400 }}>
            Stock {stockInfo.stock}{stockInfo.perUnit !== 1 && item.baseUnit ? ` ${item.baseUnit}` : ''}
          </small>
        )}
      </div>
      )}
      {/* v1.10.90 (#276, #277) - free units of a scheme (10 + 1): no value, no GST, but they leave stock. */}
      {(freeOn || Number(item.freeQty) > 0) && !item.size && !item.rft && item.unit !== 'NA' && (
        <div className="line-item-field" style={{ flex: 0.6 }}>
          <label className="form-label">Free</label>
          <input type="number" min="0" step="any" className="form-input line-item-free" value={item.freeQty ?? ''} placeholder="0"
            aria-label={`Free quantity of ${item.name || 'this line'}`}
            title="Free units with this line (10 + 1). They have no value and no GST, but they leave stock."
            onFocus={(e) => e.target.select()}
            onChange={(e) => onFieldChange(item.id, 'freeQty', e.target.value === '' ? '' : clampNonNeg(e.target.value))} />
        </div>
      )}
      {/* v1.10.83 - a services invoice that does not print the unit has no unit column. */}
      {(invoiceMode !== 'services' || invoiceOptionOn(invoiceOptions, 'showItemUnit')) && <div className="line-item-field" style={{ flex: 0.9 }}>
        <label className="form-label">Unit</label>
        <select className="form-input" value={item.unit || getDefaultUnitForMode(invoiceMode)}
          onChange={(e) => {
            if (e.target.value === '__custom__') { onAddCustomUnit(item.id); return; }
            if (e.target.value.startsWith('__remove__::')) {
              const label = e.target.value.replace('__remove__::', '');
              onRemoveCustomUnit(label);
              return;
            }
            onFieldChange(item.id, 'unit', e.target.value);
          }}>
          {(() => {
            const visible = filterUnitsByMode(units, invoiceMode);
            const showCurrentExtra = item.unit && !visible.some(u => u.label === item.unit);
            return (
              <>
                {showCurrentExtra && <option value={item.unit}>{item.unit}</option>}
                {visible.map(u => (
                  <option key={u.label} value={u.label}>{u.label}{u.custom ? ' ★' : ''}</option>
                ))}
              </>
            );
          })()}
          <option value="__custom__">＋ Add custom…</option>
          {units.some(u => u.custom) && units.filter(u => u.custom).map(u => (
            <option key={`rm-${u.label}`} value={`__remove__::${u.label}`}>− Remove "{u.label}"</option>
          ))}
        </select>
      </div>}
      {/* v1.10.86 - (#189, #192) the product's MRP, shown while the MRP column is on. */}
      {invoiceOptionOn(invoiceOptions, 'showMRP') && (
        <div className="line-item-field" style={{ flex: 0.9 }}>
          <label className="form-label">MRP</label>
          <input type="number" min="0" step="any" className="form-input line-item-mrp" value={item.mrp ?? ''}
            title="Printed price on the pack. For information only: the rate and totals do not use it."
            onFocus={(e) => e.target.select()}
            onChange={(e) => onFieldChange(item.id, 'mrp', clampNonNeg(e.target.value))} />
        </div>
      )}
      {/* v1.10.88 (#229) - the batch a batch-tracked product is taken from (or put back to, on a credit note). */}
      {batchRows && (
        <div className="line-item-field" style={{ flex: 1.4, minWidth: 150 }}>
          <label className="form-label">Batch</label>
          <BatchSelect rows={batchRows} value={item.batch} allBatches={batchAll}
            onPick={(row) => onBatchPick(item.id, row)} ariaLabel={`Batch of ${item.name || 'this line'}`} />
          {/* v1.10.88 - more than the batch has left: a warning, the bill still saves. */}
          {batchWarn && (
            <small className="line-item-batch-warn" role="status" title="This bill takes more than the stock shows for this batch. Check the batch, or save anyway."
              style={{ display: 'block', marginTop: '0.2rem', fontSize: '0.7rem', color: 'var(--warn-text, #b45309)' }}>⚠ {batchWarn}</small>
          )}
        </div>
      )}
      {/* #240 - on a credit note, whether the returned goods go back into stock. */}
      {showCondition && (
        <div className="line-item-field" style={{ flex: 1, minWidth: 110 }}>
          <label className="form-label">Condition</label>
          <select className="form-input line-item-condition" value={item.returnCondition ?? 'Good'}
            title={RETURN_CONDITION_TIP} aria-label={`Condition of ${item.name || 'this line'}`}
            onChange={(e) => onFieldChange(item.id, 'returnCondition', e.target.value)}>
            {RETURN_CONDITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      )}
      <div className="line-item-field" style={{ flex: 1.2 }}>
        <label className="form-label">{item.size?.manual ? 'Amount' : item.size ? 'Rate / sq.ft' : 'Rate'}{currency && currency !== 'INR' ? ` (${currencySymbolFor(currency)})` : ''}</label>
        {item.size?.manual ? (
          // #140 - Type amount: the amount is kept on the size; the rate per
          // sq.ft follows from it (so GSTR-1 and stock still see the area).
          <input type="number" min="0" step="any" className="form-input line-item-rate" value={item.size.amount ?? ''}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSizeChange(item.id, { amount: clampNonNeg(e.target.value) })} />
        ) : (
          <input type="number" min="0" step="any" className="form-input line-item-rate" value={item.rate}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onFieldChange(item.id, 'rate', clampNonNeg(e.target.value))} />
        )}
      </div>
      {showGST && (
        <div className="line-item-field" style={{ flex: 1 }}>
          <label className="form-label">{taxLabel} %</label>
          <select className="form-input"
            value={countryTaxRates.includes(Number(item.taxPercent)) ? String(item.taxPercent) : '__custom__'}
            onChange={async (e) => {
              if (e.target.value === '__custom__') {
                const raw = await promptAction({
                  title: `Custom ${taxLabel} rate`,
                  message: `Enter a ${taxLabel} rate between 0% and 100% (up to 2 decimals).`,
                  defaultValue: String(item.taxPercent || 0),
                  placeholder: 'e.g. 7.5',
                  inputType: 'number',
                  confirmLabel: 'Apply rate',
                });
                if (raw === null) return;
                const n = parseFloat(raw);
                if (!isFinite(n) || n < 0 || n > 100) { toast('Tax rate must be between 0 and 100', 'warning'); return; }
                onFieldChange(item.id, 'taxPercent', n);
              } else {
                onFieldChange(item.id, 'taxPercent', parseFloat(e.target.value) || 0);
              }
            }}>
            {countryTaxRates.map(r => (
              <option key={r} value={String(r)} title={rateTitle(r, (profileCountry || 'India') === 'India')}>{rateLabel(r, (profileCountry || 'India') === 'India')}</option>
            ))}
            <option value="__custom__">{countryTaxRates.includes(Number(item.taxPercent)) ? 'Custom…' : `${item.taxPercent}% (custom)`}</option>
          </select>
        </div>
      )}
      {showGST && invoiceOptions.showCess && (profileCountry || 'India') === 'India' && (
        <div className="line-item-field" style={{ flex: 0.8 }}>
          <label className="form-label" title="GST Compensation Cess (tobacco / auto / coal etc.)">Cess %</label>
          <input type="number" min="0" max="500" step="any" className="form-input"
            value={item.cessPercent || 0}
            onChange={(e) => onFieldChange(item.id, 'cessPercent', clampNonNeg(e.target.value))} />
        </div>
      )}
      {/* v1.10.89 - opens with + Discount; on every line once one has a discount, or as set in Settings. */}
      {discountShown && (
        <div className="line-item-field" style={invoiceMode === 'services' ? { flex: 1.2, minWidth: 130, maxWidth: 320 } : { flex: 1.8, minWidth: 200, maxWidth: 320 }}>
          <label className="form-label">Discount</label>
          {/* v1.10.22 — two-mode discount: fixed rupees OR percent-of-line.
              v1.10.23 — wider min-width so value + mode selector stay
              readable on narrow rows.
              v1.10.25 — added third selector for the discount BASE when in
              fixed mode. Options: Net Amount (default), Unit Price (₹ off
              each unit × qty), Price With Tax (₹ off the tax-inclusive
              total — tax gets backed out so consumer sees clean round). */}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <input ref={discountRef} type="number" min="0" step="any" className="form-input line-item-discount" aria-label="Discount" value={item.discount}
              onFocus={(e) => { setDiscountOpen(true); e.target.select(); }}
              onChange={(e) => onFieldChange(item.id, 'discount', clampNonNeg(e.target.value))}
              style={{ flex: 1, minWidth: 55 }} />
            <select className="form-input"
              value={item.discountType === 'percent' ? 'percent' : 'fixed'}
              onChange={(e) => onFieldChange(item.id, 'discountType', e.target.value)}
              style={{ width: 52, padding: '0.4rem 0.3rem', fontSize: '0.82rem' }}
              title="Discount mode: fixed amount or percent of line">
              <option value="fixed">{currencySymbolFor(currency)}</option>
              <option value="percent">%</option>
            </select>
            {/* Base only meaningful for fixed-mode. Percent of any base is
                mathematically identical (proportional), so hide the
                selector when type='percent' to avoid dead UI. */}
            {item.discountType !== 'percent' && invoiceMode !== 'services' && (
              <select className="form-input"
                value={item.discountBase || 'net'}
                onChange={(e) => { onFieldChange(item.id, 'discountBase', e.target.value); onFieldChange(item.id, 'withTaxRule', 2); }}
                style={{ width: 78, padding: '0.4rem 0.3rem', fontSize: '0.75rem' }}
                title="What the ₹ discount applies to. Net = qty×rate (default). Unit = ₹X off each unit. WithTax = ₹X off tax-inclusive total.">
                <option value="net">Net</option>
                <option value="unit">Unit</option>
                <option value="with-tax">W/Tax</option>
              </select>
            )}
          </div>
        </div>
      )}
      {/* v1.10.88 - an old GST rate or a cess for the invoice's date (never blocks). */}
      {rateNote && (
        <div className="notice notice-warn" role="note" data-testid="line-rate-note"
          title="A reminder only: the invoice saves as it is. Change the rate or cess if this item's rate has changed."
          style={{ flexBasis: '100%', fontSize: '0.75rem', padding: '0.3rem 0.6rem', margin: '0.2rem 0 0' }}>
          {rateNote}
        </div>
      )}
      {/* v1.10.86 - the row's foot: + Add description on the left; the line's
          total and the delete button lined up at the right of every row (the
          delete button used to wrap onto a line of its own). */}
      <div className={`line-item-foot${item.description || item._descOpen ? ' line-item-foot-desc' : ''}`}>
      {/* v1.10.90 - Your fields on invoice lines: a row of small boxes, only when there are any. */}
      <LineFieldInputs defs={lineFields} item={item} onFieldChange={onFieldChange} />
      {/* v1.10.22 — inline expandable description per row. Reported: "add
          option so user can directly enter product description into
          invoice directly". Hidden by default; expands on click. Persists
          with the item and renders under the item name in the PDF/preview. */}
      <div className="line-item-description-row">
        {item.description || item._descOpen ? (
          <textarea
            className="form-input"
            rows={2}
            placeholder="Description (optional, shown under this line in the PDF)"
            value={item.description || ''}
            onChange={(e) => onFieldChange(item.id, 'description', e.target.value)}
            style={{ fontSize: '0.82rem', resize: 'vertical', minHeight: 40 }} />
        ) : (
          <button type="button" className="btn btn-secondary"
            onClick={() => onFieldChange(item.id, '_descOpen', true)}
            style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', color: 'var(--text-muted)' }}
            title="Add a description that will show under this line in the PDF">
            + Add description
          </button>
        )}
      </div>
      {/* v1.10.90 (#319) - serial numbers / IMEI, printed under the item; Reports finds them. */}
      {/* v1.10.90 (#311) - also shown when the product has serials in stock: they are offered under the box. */}
      {(serialOn || item.serialNo || item._serialOpen || serialChoices?.length > 0) && (
        <div className={`line-item-description-row line-item-serial-row${item.serialNo || item._serialOpen ? ' line-item-serial-open' : ''}`}>
          {item.serialNo || item._serialOpen ? (
            <textarea className="form-input" rows={1} maxLength={2000}
              placeholder="Serial no. / IMEI (one or more, comma or new line)"
              aria-label={`Serial numbers of ${item.name || 'this line'}`}
              value={item.serialNo || ''}
              onChange={(e) => onFieldChange(item.id, 'serialNo', e.target.value)}
              style={{ fontSize: '0.82rem', resize: 'vertical', minHeight: 34 }} />
          ) : (
            <button type="button" className="btn btn-secondary"
              onClick={() => onFieldChange(item.id, '_serialOpen', true)}
              style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', color: 'var(--text-muted)' }}
              title="Add the serial number or IMEI of what you sell. It prints under this line.">
              + Serial / IMEI{serialChoices?.length > 0 ? ` (${serialChoices.length} ${serialFromInvoice ? 'on the invoice' : 'in stock'})` : ''}
            </button>
          )}
          {/* v1.10.90 (#311) - in-stock serials of this product; typing narrows them, a click adds one. */}
          {(item.serialNo || item._serialOpen) && serialChoices?.length > 0 && (
            <div className="line-item-serial-choices" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', alignItems: 'center', marginTop: '0.25rem', fontSize: '0.72rem' }}>
              <span className="text-muted">{serialFromInvoice ? 'On the invoice:' : 'In stock:'}</span>
              {serialChoices.slice(0, 8).map((s) => (
                <button key={s} type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.1rem 0.4rem' }}
                  title="Add this serial no. / IMEI to the line" onClick={() => onFieldChange(item.id, 'serialNo', withSerialPicked(item.serialNo, s))}>
                  {s}
                </button>
              ))}
              {serialChoices.length > 8 && <span className="text-muted">and {serialChoices.length - 8} more: type a few digits to find one</span>}
            </div>
          )}
          {serialWarn && (
            <small className="line-item-serial-warn" role="status" title="Check the serial no. / IMEI. You can still save."
              style={{ display: 'block', marginTop: '0.2rem', fontSize: '0.7rem', color: 'var(--warn-text, #b45309)' }}>⚠ {serialWarn}</small>
          )}
        </div>
      )}
      {invoiceOptions.showDiscount && !discountShown && (
        <button type="button" className="btn btn-secondary" data-testid="line-add-discount"
          onClick={() => { setDiscountOpen(true); setTimeout(() => discountRef.current?.focus(), 0); }}
          style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', color: 'var(--text-muted)' }}
          title="Give a discount on this line">
          + Discount
        </button>
      )}
      <div className="line-item-end">
        {/* v1.10.86 - the line's amount as the invoice works it out (totals.lines):
            after its discount, with its GST. Shown only, never typed. */}
        <span className="line-item-amount" data-testid="line-amount"
          title={lineTax > 0 ? `${formatCurrency(lineAmount - lineTax, currency || 'INR')} + ${taxLabel} ${formatCurrency(lineTax, currency || 'INR')}` : 'Qty x Rate, less the discount'}>
          {lineTax > 0 ? `With ${taxLabel}` : 'Amount'} <strong>{formatCurrency(lineAmount || 0, currency || 'INR')}</strong>
        </span>
        {/* v1.10.74 - removeItem keeps the last row, so the button did nothing there; say so. */}
        <button type="button" className="icon-btn icon-btn-red" onClick={() => onRemove(item.id)} aria-label="Remove this line"
          disabled={isOnlyRow} title={isOnlyRow ? 'An invoice needs at least one line' : 'Remove'}><Trash2 size={16} /></button>
      </div>
      </div>
    </div>
  );
});

// v1.10.77 (#88) - the Tally and Boxed designs pad the item table so a short
// bill still looks like a full page. When that padding alone pushes the
// invoice past one PDF page, trim it (from the bottom) just enough, so the
// terms, bank details and signature stay on page 1. Returns a function that
// puts everything back. Elements: [data-pdf-spacer="stretch"] rows have their
// cells shortened; [data-pdf-spacer="row"] rows are hidden whole.
// #140 - size billing (Settings -> Features) and the rounding step last used,
// so a glass shop picks 3 or 6 inches once.
const sizeBillingOn = () => isModuleEnabled('sizeBilling', getEnabledModules());
// v1.10.90 (#276, #277) - the Free box next to Qty (Settings -> Features -> Free quantity).
const freeQtyOn = () => isModuleEnabled('freeQty', getEnabledModules());
const SIZE_STEP_KEY = 'fgsb_sizeStep';
const lastSizeStep = () => {
  try { return Number(localStorage.getItem(SIZE_STEP_KEY)) || 0; } catch { return 0; }
};
const rememberSizeStep = (step) => {
  try { localStorage.setItem(SIZE_STEP_KEY, String(Number(step) || 0)); } catch { /* sandboxed */ }
};

// v1.10.86 - Settings -> Appearance -> Text size zooms the app and zooms the
// invoice sheet back (index.css); this is the sheet's own zoom (1 normally).
const sheetZoom = (el) => { try { return Number(getComputedStyle(el).zoom) || 1; } catch { return 1; } };

// #161 - a hidden preview sits off-screen and transparent; in html2canvas's
// copy of the page it is put back on-screen so the capture is not blank.
function showHiddenPaneInClone(clonedDoc) {
  const pane = clonedDoc.querySelector('.preview-pane');
  if (pane) Object.assign(pane.style, { left: '0px', top: '0px', opacity: '1' });
}

// Test hook for tests/smoke.mjs (ERR-024): where the things a PDF page must
// never cut through sit, in the invoice's own CSS px. Read-only.
function pdfLayoutHook(root) {
  const t = root.getBoundingClientRect().top;
  const rel = (el) => { const r = el.getBoundingClientRect(); return [r.top - t, r.bottom - t]; };
  const firstRow = root.querySelector('.inv-table tbody tr');
  const sig = root.querySelector('.inv-signature, [data-pdf-signature]');
  return {
    rowHeight: firstRow ? rel(firstRow)[1] - rel(firstRow)[0] : 0,
    signature: sig ? rel(sig) : null,
    blocks: [...root.querySelectorAll('.inv-footer-block')].map(rel).filter(([a, b]) => b - a > 2),
    atoms: [...root.querySelectorAll('.inv-signature, img, [data-pdf-page-boundary]')].map(rel).filter(([a, b]) => b - a > 2),
  };
}

function fitSpacersToOnePage(container, pageWmm, pageHmm, ps) {
  const m = (k) => Math.max(0, Number(ps?.[k]) || 0);
  const availW = Math.max(20, pageWmm - m('marginLeft') - m('marginRight'));
  const availH = Math.max(20, pageHmm - m('marginTop') - m('marginBottom'));
  const onePagePx = availH * container.getBoundingClientRect().width / availW;
  let over = container.scrollHeight - onePagePx + 3;
  const spacers = [...container.querySelectorAll('[data-pdf-spacer]')];
  const room = spacers.reduce((s, el) => s + el.getBoundingClientRect().height, 0);
  if (over <= 3 || over > room) return () => {};
  const undo = [];
  for (const el of spacers.reverse()) {
    if (over <= 0) break;
    const h = el.getBoundingClientRect().height;
    if (el.dataset.pdfSpacer === 'row') {
      const prev = el.style.display;
      el.style.display = 'none';
      undo.push(() => { el.style.display = prev; });
      over -= h;
    } else {
      const cells = [...el.children];
      const prev = cells.map((c) => c.style.height);
      const next = Math.max(0, h - over);
      cells.forEach((c) => { c.style.height = `${next}px`; });
      undo.push(() => cells.forEach((c, i) => { c.style.height = prev[i]; }));
      over -= h - next;
    }
  }
  return () => undo.reverse().forEach((f) => f());
}

const NO_ITEM_TEXT = Object.fromEntries(ITEM_TEXT_KEYS.map((k) => [k, '']));

export default function InvoiceGenerator({ onBack, onNew, profile: profileProp, editingBill }) {
  const draft = loadDraft();
  const [allProfiles, setAllProfiles] = useState([]);
  const [activeProfile, setActiveProfile] = useState(profileProp);
  const profile = activeProfile || profileProp;
  // v1.10.86 - a brand-new invoice (not a draft, an edit or a copy) starts
  // from Settings -> "New invoice starts with" (utils/invoiceStart.js). The
  // browser copy of the defaults is read here; the server copy, a moment
  // later, in the display-options load below.
  const [blankNew] = useState(() => !editingBill && !draft);
  const [localStart] = useState(() => { try { return JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}')[START_KEY] || {}; } catch { return {}; } });
  const [lastTypeAtOpen] = useState(lastInvoiceType);
  const typePicked = useRef(false); // the user picked a type on this invoice
  const salesOrdersOn = isModuleEnabled('salesOrders', getEnabledModules());
  const typeAllowed = (t) => t !== 'sales-order' || salesOrdersOn;
  const [invoiceType, setInvoiceType] = useState(() => draft?.invoiceType || (blankNew ? startTypeFor(localStart, lastTypeAtOpen, typeAllowed) : 'tax-invoice'));
  // email/phone/isSEZ must be part of initial state — otherwise the SEZ flag
  // set inside ClientModal is silently discarded on save, and reopening the
  // bill can never restore contact fields even if the saved client has them.
  // v1.10.85 (#147) - with Start with "Cash Sale" on, a new invoice starts with that customer.
  const [client, setClient] = useState(draft?.client || { name: !editingBill && isModuleEnabled('cashSaleDefault', getEnabledModules()) ? 'Cash Sale' : '', address: '', city: '', pin: '', state: '', gstin: '', country: '', email: '', phone: '', isSEZ: false, isDeemedExport: false });
  // v1.9.1 — preview zoom (session-only). Reads from printSettings for the
  // initial value so the user's preference carries across bill switches.
  // v1.10.33 — Was READ-ONLY: the initial-load line pulled from
  // printSettings.previewZoom but nothing ever wrote it back. Every fresh
  // session started at 100% regardless of "sticky" comment. Now persists
  // on every change through the useEffect below. Also added a ref +
  // handleFitToWidth for the "Fit" button that actually fits.
  const previewPaneRef = useRef(null);
  const [previewZoom, setPreviewZoom] = useState(() => {
    try { return Number(getPrintSettings().previewZoom) || 100; } catch { return 100; }
  });
  useEffect(() => {
    try {
      const s = getPrintSettings();
      if (Number(s.previewZoom) !== previewZoom) {
        savePrintSettings({ ...s, previewZoom });
      }
    } catch { /* sandboxed localStorage — session-only degradation ok */ }
  }, [previewZoom]);
  // v1.10.33 — Actual fit-to-width. A4 preview renders at 794px @ 96dpi;
  // narrower paper sizes (A5, thermal, custom) can be smaller so we honor
  // the preview element's natural offsetWidth when possible. Fallback to
  // 794 covers the moment before InvoicePreview has mounted. Scale is
  // clamped 50-200% (matches the +/- limits so users don't get a "Fit"
  // that falls outside the range they can then tweak from).
  //
  // v1.10.33 (v2) — offsetWidth is LAYOUT width, unaffected by
  // `transform: scale(...)`. First cut divided by currentScale which
  // over-corrected on every click ("Fit → 44% → Fit → 24% → …").
  // Just read offsetWidth as-is — it's already the natural (unscaled)
  // width of the preview at the current paper size.
  // v1.10.86 - the preview opens fitted to its pane and stays fitted while
  // the pane changes size (Fit is lit while it is on); − / + switch it off.
  // It used to open at the last zoom (100%), cutting off the amounts on the
  // right at 1366 px while the Fit button looked switched on. The pane's
  // offsetWidth less a scrollbar's room is used, so a vertical scrollbar
  // coming and going cannot make it re-fit back and forth.
  const [previewFit, setPreviewFitState] = useState(() => {
    try { return localStorage.getItem('fgsb_previewFit') !== '0'; } catch { return true; }
  });
  const setPreviewFit = (on) => {
    setPreviewFitState(on);
    try { localStorage.setItem('fgsb_previewFit', on ? '1' : '0'); } catch { /* sandboxed */ }
  };
  const handleFitToWidth = useCallback(() => {
    if (!previewPaneRef.current) { setPreviewZoom(100); return; }
    const pane = previewPaneRef.current;
    const scaler = pane.querySelector('.preview-scaler');
    const preview = scaler?.querySelector('.invoice-preview-container');
    const paneWidth = pane.offsetWidth - 32; // a scrollbar's room + 8px breathing room each side
    // v1.10.86 - Text size zooms the app and zooms the sheet back: its own
    // px are 1/zoom of the pane's (sheetZoom).
    const naturalWidth = (preview?.offsetWidth || 794) * sheetZoom(preview);
    if (!(paneWidth > 0 && naturalWidth > 0)) return; // hidden (phone, or Hide Preview): keep the zoom
    const ratio = paneWidth / naturalWidth;
    const nextZoom = Math.max(30, Math.min(200, Math.floor(ratio * 100)));
    setPreviewZoom(nextZoom);
  }, []);
  // v1.10.86 - on a phone the bar that stays on screen would take a fifth
  // of it; once it sticks, its first row (Back, saved state) slides under the
  // phone header and the buttons and totals stay. The row's height is
  // measured, so a larger text size still lines up (index.css uses it).
  const toolbarRef = useRef(null);
  useEffect(() => {
    const tb = toolbarRef.current;
    const actions = tb?.querySelector('.generator-actions');
    if (!tb || !actions || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => tb.style.setProperty('--tb-first-row', `${Math.max(0, actions.offsetTop - 8)}px`));
    ro.observe(tb);
    return () => ro.disconnect();
  }, []);
  const zoomBy = (step) => { setPreviewFit(false); setPreviewZoom(z => Math.max(30, Math.min(200, z + step))); };
  // v1.10.22 — reported: "sidebar menu toggle option so customer will get
  // a close view for entries because quantity entry u see space is like
  // that we have to see in invoice preview what we are entering". Focus
  // mode: hide the preview so the editor gets the full width during
  // heavy data entry.
  const [previewCollapsed, setPreviewCollapsed] = useState(() => {
    try { return localStorage.getItem('fgsb_previewCollapsed') === '1'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('fgsb_previewCollapsed', previewCollapsed ? '1' : '0'); } catch { /* sandboxed */ }
  }, [previewCollapsed]);
  const [details, setDetails] = useState(draft?.details || {
    invoiceNumber: '',
    // Local date: toISOString() is UTC, so between midnight and 05:30 in
    // India a new invoice was dated yesterday.
    invoiceDate: localToday(),
    // v1.10.83 - a freelancer's invoice is due in 15 days unless changed.
    // v1.10.86 - or as Settings -> New invoice starts with -> Due in says.
    dueDate: startDueDate(localToday(), localStart, getBusinessType()),
    placeOfSupply: '',
    originalInvoiceRef: '',
    // v1.10.11 — Ship To fields. Default: same as billing (no extra
    // fields shown). Untick to type a separate delivery address.
    shipToSameAsBilling: true,
    shippingAddress: '',
    shippingCity: '',
    shippingPin: '',
    shippingState: '',
  });
  // v1.10.83 (#112) - optional cost centre, kept in details.costCentre /
  // costCentreName so drafts, edits and duplicates carry it. Not printed.
  const { on: ccOn, centres } = useCostCentres(profile);

  const [items, setItems] = useState(draft?.items || [
    { id: Date.now().toString(), name: '', hsn: '', quantity: 1, unit: 'Nos', rate: 0, discount: 0, taxPercent: 18, cessPercent: 0 }
  ]);
  // v1.10.24 — Client credit balance state. Loaded once on mount + refreshed
  // when the client name changes. `creditToApply` is what the user chose to
  // apply on THIS bill; it becomes a `credit-applied` payment at save time,
  // paired with a `credit-transferred-out` entry on each source bill.
  const [allBillsForCredit, setAllBillsForCredit] = useState([]);
  const [creditToApply, setCreditToApply] = useState(0);
  const [creditSaved, setCreditSaved] = useState([]); // v1.10.90 (#304) - the entries the save put on it, for its print
  // v1.10.85 (#185) - money received while making the invoice (a cash sale):
  // saved as one payment on the bill, with its receipt, as the Dashboard's
  // Record Payment does. receivedPay keeps that payment's id (and when it was
  // first recorded) across saves, so a re-save or an auto-save replaces it
  // instead of adding another; receivedReceipt is the receipt last written.
  // v1.10.86 - a new invoice: how it was paid as Settings says, else the last one used.
  const [receivedNow, setReceivedNow] = useState(() => ({ amount: '', mode: blankNew ? startPaidMode(localStart, lastPaidMode(), PAID_MODES) : lastPaidMode() }));
  const openedPaidMode = useRef(receivedNow.mode);
  const receivedPay = useRef(null);
  const receivedReceipt = useRef('');
  // v1.10.90 (#284) - "Received now" split two ways (e.g. part cash, part
  // UPI): the second part is its own payment and receipt, kept like the first.
  const [splitNow, setSplitNow] = useState(() => ({ amount: '', mode: 'upi', shown: false }));
  const splitPay = useRef(null);
  const splitReceipt = useRef('');
  const [units, setUnits] = useState(getAllUnits());
  const [taxInclusive, setTaxInclusive] = useState(draft?.taxInclusive || false);

  // v1.10.4 — totals is now a `useMemo` (was a `useState` fed by
  // `useEffect + setTotals` which forced a second full render on every
  // keystroke). Same value on every render for the same inputs; the
  // extra render pass per character was the biggest perf hit in this
  // component per the audit's finding H15.
  const [saving, setSaving] = useState(false);
  // v1.10.86 - Save PDF shows a moving bar while the PDF is being made.
  const [pdfBusy, setPdfBusy] = useState(false);
  const [termsTemplates, setTermsTemplates] = useState([]);
  const [selectedTermsId, setSelectedTermsId] = useState(draft?.selectedTermsId || '');
  const [startTermsId, setStartTermsId] = useState(''); // v1.10.89 - the template new invoices start with
  // v1.10.88 - the business-type preset the Terms came from, so its select
  // shows it (it used to snap back to "Pick a business type"). Kept with the
  // invoice (data.termsPresetId / data.termsTemplateId) so reopening shows it.
  const [termsPresetId, setTermsPresetId] = useState(draft?.termsPresetId || '');
  const [customTerms, setCustomTerms] = useState(draft?.customTerms || '');
  // v1.10.88 (maintainer: "show what i select in both places all the time") -
  // each select keeps its own choice; "(edited)" goes only on the one used last.
  const [termsPicked, setTermsLast] = useState('');
  const presetText = TERMS_PRESETS.find((p) => p.id === termsPresetId)?.body;
  const termsLast = termsPicked || (presetText && presetText === customTerms ? 'preset' : '');
  const showStartTerms = (start) => {
    setSelectedTermsId(start.templateId);
    setTermsPresetId(start.presetId);
    setCustomTerms(start.text);
    setTermsLast(start.from);
  };
  const [customNotes, setCustomNotes] = useState(draft?.customNotes || '');
  const [internalNote, setInternalNote] = useState(draft?.internalNote || '');
  const [extraSections, setExtraSections] = useState(draft?.extraSections || []);
  const [savedClients, setSavedClients] = useState([]);
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  // v1.10.37 — Keyboard nav on client picker. Arrow keys cycle,
  // Enter commits, Escape closes. -1 = no highlight yet.
  const [clientPickerIdx, setClientPickerIdx] = useState(-1);
  const [selectedClientId, setSelectedClientId] = useState(null);
  // v1.10.84 (#129) - the phone box: what is typed, and a new customer's name.
  const [phoneQuery, setPhoneQuery] = useState('');
  const [newPhoneName, setNewPhoneName] = useState('');
  const [showClientModal, setShowClientModal] = useState(false);
  const [modalClient, setModalClient] = useState(null);
  const [isEditingClient, setIsEditingClient] = useState(false);
  const clientNameRef = useRef(null);
  const clientSuggestionsRef = useRef(null);
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState({ itemId: null, query: '' });
  const [invoiceOptions, setInvoiceOptions] = useState(() => {
    try {
      const saved = localStorage.getItem('freegstbill_invoiceOptions');
      const persisted = saved ? JSON.parse(saved) : {};
      // v1.10.20 — paymentAccountSnapshot is per-bill data (frozen bank
      // details at time of save). It must NEVER be inherited via the
      // user-preference stores (localStorage / server). Strip on read so
      // opening Invoice B doesn't pick up Invoice A's snapshot.
      delete persisted.paymentAccountSnapshot; stripLutOptions(persisted);
      // Persisted options are the user's defaults, draft can override for in-progress work
      // v1.10.86 - a brand-new invoice: goods / services and GST as it starts.
      const start = blankNew ? startOptionsPatch(persisted, invoiceType, lastTypeAtOpen, getBusinessType()) : {};
      return { ...DEFAULT_OPTIONS, ...persisted, ...start, ...(draft?.invoiceOptions || {}) };
    } catch { return draft?.invoiceOptions || { ...DEFAULT_OPTIONS }; }
  });
  // v1.10.89 - the open settings part ('' = closed), and the options as they
  // were when it opened (Undo changes).
  const [settingsTab, setSettingsTab] = useState('');
  const [settingsBefore, setSettingsBefore] = useState({});
  // v1.10.36 — Portal-based print preview modal state. Only opens for
  // thermal receipts; A4 users hit Print → OS dialog directly since the
  // OS dialog already shows a preview. See directPrint + executePrint.
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const printRef = useRef(null);
  // v1.10.48 — reported: "live preview show full when browser zoom on 50%".
  // `transform: scale()` shrinks what is PAINTED but never the element's
  // layout box, so the preview kept reserving its full natural width
  // (.invoice-preview-container is a hard `width: 210mm` ≈ 794px) at every
  // zoom level. On a pane narrower than that the sheet overflowed
  // horizontally, and because .preview-pane centres its children the LEFT
  // overflow scrolled out of reach entirely — the user saw a permanently
  // clipped invoice. Dropping the browser to 50% zoom "fixed" it only
  // because it doubles the viewport in CSS px, clearing 794px. That makes
  // this bug purely a function of pane width, so it is invisible on wide
  // monitors and reproduces every time on a 1366px laptop.
  //
  // Fix: measure the preview's natural size and reserve exactly
  // natural × zoom on a wrapper element, so the layout box tracks what is
  // actually painted. The container's width is intrinsic (mm, not %), so
  // sizing an ancestor cannot feed back into it — no observer loop.
  const [previewNatural, setPreviewNatural] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = printRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setPreviewNatural((prev) => {
      const z = sheetZoom(el); // v1.10.86 - in the frame's px (Text size)
      const w = el.offsetWidth * z; const h = el.offsetHeight * z;
      return prev.w === w && prev.h === h ? prev : { w, h };
    });
    // No explicit first call: observe() delivers an initial callback with
    // the current size, so the mount measurement comes for free without a
    // synchronous setState in the effect body.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewCollapsed]);
  // v1.10.86 - keep the preview fitted: when it opens, when the pane is
  // resized (window, sidebar, Show Preview) and when the paper size changes.
  useEffect(() => {
    const pane = previewPaneRef.current;
    if (!previewFit || previewCollapsed || !pane || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => handleFitToWidth());
    ro.observe(pane);
    return () => ro.disconnect();
  }, [previewFit, previewCollapsed, previewNatural.w, handleFitToWidth]);
  const draftInitialized = useRef(!!draft);
  // v1.10.77 - only a brand-new blank invoice gets the first saved Terms
  // template filled in. It used to happen to every form once the templates
  // loaded, so opening a SAVED invoice replaced its terms (and auto-save then
  // stored the wrong terms on it), and a restored draft lost its terms too.
  const blankNewInvoice = useRef(!editingBill && !draft);
  const draftOptions = useRef(draft?.invoiceOptions || {});
  // v1.10.77 (#86) - a cancelled document, or one already converted into an
  // invoice, opens read-only: nothing is saved (no auto-save, Save explains
  // why); Download and Print still work. Duplicate it to make a new one.
  // v1.10.90 (#288) - a saved invoice opened by a staff login without "Edit or
  // cancel saved invoices" opens read-only the same way.
  const [readOnlyByLogin] = useState(() => !!editingBill && !editingBill._isDuplicate && !editingBill._convertToType
    && !can(currentStaff(), 'editBills'));
  const [readOnlyDoc] = useState(() => readOnlyByLogin || (!!editingBill && !editingBill._isDuplicate && !editingBill._convertToType
    && (editingBill.status === 'cancelled' || !!editingBill.convertedTo)));
  // v1.10.90 - Your fields on invoice lines that apply to this company and
  // document type (none on a services invoice).
  const fieldDefs = useFieldDefs();
  const lineServices = (invoiceOptions.invoiceMode || 'goods') === 'services';
  const lineDefs = useMemo(() => (lineServices ? [] : fieldsFor(fieldDefs, 'line', { businessKey: businessKeyOf(profile), docType: invoiceType })),
    [fieldDefs, lineServices, profile, invoiceType]);
  // v1.10.90 - Your fields: the ones for the invoice details of this company and type.
  const invoiceDefs = fieldsFor(fieldDefs, 'invoice', { businessKey: businessKeyOf(profile), docType: invoiceType });
  // v1.10.83 (#111) - the IRN the portal gave this invoice. A duplicate or a
  // conversion is a new document and starts without one.
  const [einvoice, setEinvoice] = useState(() => (editingBill && !editingBill._isDuplicate ? editingBill.einvoice || null : null));
  const [showEinvoice, setShowEinvoice] = useState(null); // { saved } while open
  // v1.10.87 (#230) - when this bill was first saved (bill.createdAt), for
  // Customize -> "Date & time". A new bill (and a duplicate or conversion)
  // gets it on its first save; until then the preview shows the time now.
  // A bill saved before v1.10.87 has none, and prints none.
  const [createdAt, setCreatedAt] = useState(() => (editingBill && !editingBill._isDuplicate && !editingBill._convertToType ? editingBill.createdAt || null : null));
  const madeAt = createdAt || (editingBill && !editingBill._isDuplicate && !editingBill._convertToType ? null : new Date().toISOString());
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const autoSaveTimer = useRef(null);
  // v1.10.85 - the books are closed for this invoice's date (423): auto-save
  // stops instead of asking again every 2 s; Save still says why.
  const autoSaveLocked = useRef(false);
  // v1.10.22 — reported: "if user click back without even changing anything
  // it always ask to save and close". Cause: handleBack checked
  // `autoSaveStatus !== 'saved'`, and autoSaveStatus started at 'idle' on
  // mount (never flipping to 'saved' until an auto-save fired). So opening
  // an existing bill and immediately clicking Back showed the modal even
  // with zero edits. Now: `isDirty` is set only on real post-init changes,
  // and Back reads it instead. Cleared on successful save.
  const isDirty = useRef(false);
  // Skip stock deduction when EDITING an existing bill — but NOT when
   // duplicating one (P1 #21: `_isDuplicate` marks a new sale that must
   // decrement stock). Same logic applies to convert-to-tax-invoice which
   // sets _convertToType — that's also a new bill in a new type.
  // v1.10.76 (#80) - what this bill has done to stock before it is first saved
  // from this editor: an issued bill, its own record; a conversion takes over
  // the original's record (so a challan's or an old quotation's stock is
  // counted once, not again); a duplicate or a new bill, nothing. Once the
  // bill is on the server, every save works from the server's record instead.
  const stockStart = useRef(editingBill && (!editingBill._isDuplicate || editingBill._convertToType) ? appliedStock(editingBill) : {});
  const conversionMarked = useRef(false);
  // v1.10.76 (#83) - has this invoice been downloaded or printed? Then a plain
  // Save refreshes its PDF in Saved Invoices too (v1.10.90: when Invoice PDFs
  // keeps copies, components/PdfCopies.jsx).
  const hasOutput = useRef(!!editingBill && !editingBill._isDuplicate && !editingBill._convertToType && (Number(editingBill.printedCount) || 0) > 0);
  const hasInitialized = useRef(false); // prevent auto-save during initial load
  // Whether we've already atomically reserved a counter number for this form.
  // Peek-on-mount + reserve-on-save (P0 #9) avoids burning counter values on
  // cancelled/abandoned forms.
  const numberReserved = useRef(!!editingBill);
  // Whether the bill has been successfully persisted to the server AT LEAST
  // ONCE this session. Editing = true from the start (bill already exists).
  // For new bills, flips to true after the first successful save. Used to
  // decide whether subsequent saves need overwrite: true (they do — same
  // invoice number, otherwise the server 409s).
  // v1.10.79 - a duplicate or conversion has not been saved yet.
  const hasBeenSaved = useRef(!!editingBill && !editingBill._isDuplicate);
  // The number this bill is stored under on the server (null until the first
  // save of a new bill). When the Invoice Number field no longer matches it,
  // the save is a RENAME: the bill moves to the new number, which must be
  // free, and the old file goes. It used to be saved as a second invoice with
  // overwrite on - replacing any other invoice that had the typed number - and
  // the old one stayed, so the sale was counted twice.
  const savedId = useRef(editingBill && !editingBill._isDuplicate ? editingBill.id : null);
  // v1.10.88 (#229) - each batch-tracked product's batches, as this invoice
  // can take them: the stock this bill already took is counted back (the bill
  // it was saved as, or the challan it takes over, as stockStart does).
  const { on: batchOn, docs: batchDocs, reload: reloadBatches } = useBatchDocs();
  const batchRows = useMemo(() => {
    if (!batchOn || !batchDocs) return null;
    // v1.10.88 - "Invoice the rest" of a sales order takes over its challans (_absorb).
    const own = savedId.current || (editingBill?._convertToType ? [editingBill.id, ...(editingBill._absorb || [])] : null);
    const moves = batchMoves({ ...batchDocs, products, excludeBillId: own });
    return new Map(products.filter(tracksBatches).map((p) => [p.id, productBatches(p, moves)]));
  }, [batchOn, batchDocs, products, editingBill]);
  // v1.10.88 (#229) - Make delivery challan from a sales order: the lines start
  // on the batches that expire first (split when one does not hold it all),
  // once the batch stock has loaded. Not for a restored draft.
  const challanBatched = useRef(!!draft);
  useEffect(() => {
    if (challanBatched.current || !batchRows?.size || editingBill?._convertToType !== 'delivery-challan' || !salesOrderOf(editingBill)) return;
    challanBatched.current = true;
    setItems((prev) => splitByBatch(prev, (id) => batchRows.get(id)));
  }, [batchRows, editingBill]);
  // The last number the editor filled in by itself (a peek), so it knows which
  // number it may replace when the business turns out to be another (#95).
  const peekedNumber = useRef(null);
  // Each number request gets a ticket; only the latest one's answer is used, so
  // an answer that arrives late (asked before the business was known) cannot
  // overwrite the right one.
  const peekSeq = useRef(0);
  const warnedLongNumber = useRef(false);

  const typeConfig = INVOICE_TYPES[invoiceType];
  const showGST = invoiceOptions.showGST;
  // Tax label and rate presets follow the seller's country, not the client's, since
  // the seller charges and remits the tax. Sellers without a country fall back to India.
  const sellerCountryConfig = getCountryConfig(profile?.country);
  // v1.10.5 — audit M25 fix. Merge user's custom tax rates from Print
  // Settings into the country's default preset list. Prior code
  // persisted `customTaxRates` in localStorage but never read them
  // back, so the "Custom tax rate presets" UI in Print Settings was
  // dead weight. Now: user adds 3, 0.25, 7.5 → they appear in the
  // per-line tax dropdown alongside 0/5/12/18/28.
  const _psPrintForRates = getPrintSettings();
  const customRates = Array.isArray(_psPrintForRates.customTaxRates)
    ? _psPrintForRates.customTaxRates.map(Number).filter(n => isFinite(n) && n >= 0 && n <= 100)
    : [];
  const baseCountryRates = sellerCountryConfig.taxRates && sellerCountryConfig.taxRates.length
    ? sellerCountryConfig.taxRates
    : COUNTRIES[0].taxRates;
  // v1.10.88 - India: the old 12% and 28% come last, marked "(old)".
  const sellerInIndia = (profile?.country || 'India') === 'India';
  const countryTaxRates = useMemo(
    () => orderRates([...new Set([...baseCountryRates, ...customRates])].sort((a, b) => a - b), sellerInIndia),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseCountryRates.join(','), customRates.join(','), sellerInIndia]
  );
  // Rate for a new row: 18% where it exists (India's standard rate), else the
  // second-highest rate. Was always second-highest, which turns into 28% once
  // 40% is in the list.
  // v1.10.86 - or the GST % chosen in Settings -> New invoice starts with.
  const defaultTaxRate = startTaxRate(invoiceOptions[START_KEY], countryTaxRates);
  // The first, still empty line of a new invoice takes that rate too (the
  // Settings copy from the server can arrive a moment after it opened).
  useEffect(() => {
    if (!blankNew) return;
    setItems(prev => (prev.length === 1 && !String(prev[0].name || '').trim() && !Number(prev[0].rate) && prev[0].taxPercent !== defaultTaxRate
      ? [{ ...prev[0], taxPercent: defaultTaxRate }] : prev));
  }, [blankNew, defaultTaxRate]);
  const taxLabel = sellerCountryConfig.taxLabel || 'GST';

  // Clamp a numeric input to non-negative (and finite). Used for qty/rate/discount.
  // v1.10.7 — hoisted stable identity so memoized LineItem's props stay
  // shallow-equal across parent re-renders.
  const clampNonNeg = useCallback((raw) => {
    const n = parseFloat(raw);
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }, []);

  // Persist options — v1.10.4 audit M16.
  // Prior: every checkbox flip fired an immediate `/api/display-options`
  // POST. Wiggling a toggle 10× → 10 network requests. localStorage
  // stays synchronous (needed for reload persistence); the server POST
  // is now debounced 800ms so quick option-tweak spins settle to one
  // request.
  const optionsPersistTimer = useRef(null);
  const pendingPersist = useRef(null); // v1.10.87 (#237) - see below: { options, biz }
  // v1.10.75 - a saved bill's options are that bill's, not the defaults for
  // new invoices. Opening an old bill used to write its options back as the
  // defaults (here) and then let the server defaults replace the bill's own
  // (the mount load below), so a bill saved without round-off could come back
  // rounded, with a different total, and the Settings switch flipped itself.
  const editingSaved = !!editingBill?.data && !editingBill?._isDuplicate;
  // v1.10.89 (#279) - the business whose defaults this invoice's options are:
  // with another one opened since, they are no longer saved as defaults.
  const optionsBiz = useRef(liveBusiness());
  // Your own number prefix for a type, always that business's: the print
  // settings on this PC change with the business (review of v1.10.89).
  const ownPrefixes = useRef(null);
  const customPrefixOf = (type) => {
    if (!ownPrefixes.current || !optionsBiz.current || optionsBiz.current === liveBusiness()) ownPrefixes.current = getPrintSettings().customPrefixes || {};
    return (ownPrefixes.current[type] || '').trim();
  };
  useEffect(() => {
    if (editingSaved || (optionsBiz.current && optionsBiz.current !== liveBusiness())) return undefined;
    // v1.10.20 — Strip paymentAccountSnapshot before persisting. It's per-
    // bill data (bank details frozen at save time), not a user preference.
    // Prior code auto-persisted the entire invoiceOptions to localStorage
    // AND to the server, so opening Invoice A (Bank X snapshot) polluted
    // both stores, and opening Invoice B inherited Bank X — defeating the
    // v1.10.19 backfill entirely.
    const { paymentAccountSnapshot: _snap, ...persistable } = invoiceOptions;
    stripLutOptions(persistable);
    localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify(persistable));
    if (hasInitialized.current) {
      clearTimeout(optionsPersistTimer.current);
      const biz = liveBusiness(); // v1.10.89 (#279) - the business it was changed in
      pendingPersist.current = { options: persistable, biz };
      optionsPersistTimer.current = setTimeout(() => {
        pendingPersist.current = null;
        saveInvoiceDisplayOptions(persistable, biz).catch(() => {});
      }, 800);
    }
    return () => clearTimeout(optionsPersistTimer.current);
  }, [invoiceOptions, editingSaved]);
  // v1.10.87 (#237) - an option changed just before leaving New Invoice was
  // dropped with the timer above, and the next invoice then took the older
  // server copy. It is sent on the way out instead.
  useEffect(() => () => {
    const last = pendingPersist.current;
    if (last) saveInvoiceDisplayOptions(last.options, last.biz).catch(() => {});
  }, []);
  // v1.10.89 (#279) - another business opened with New Invoice on screen: an
  // empty invoice becomes that business's (name, number, options, terms), as if
  // New Invoice was opened there. One already begun stays its own business's in
  // everything, as do a saved invoice, a copy and a conversion: taking part of
  // it printed one business's name with another's terms and GST settings.
  const termsNow = useRef(null);
  useEffect(() => { termsNow.current = { templates: termsTemplates, id: selectedTermsId, presetId: termsPresetId, text: customTerms, type: invoiceType, begun: isMeaningfulInvoice() }; });
  const savedOptions = !!editingBill?.data;
  useEffect(() => {
    if (savedOptions) return undefined;
    const take = async () => {
      const [saved, defId, last, opened] = await Promise.all([getInvoiceDisplayOptions().catch(() => null), getDefaultTermsId().catch(() => null), getLastTermsPreset().catch(() => null), getProfile().catch(() => null)]);
      const { templates, id, presetId, text, type, begun } = termsNow.current;
      if (begun || !opened) return;
      const opts = saved || {};
      delete opts.paymentAccountSnapshot;
      stripLutOptions(opts);
      optionsBiz.current = liveBusiness();
      setActiveProfile(opened);
      setInvoiceOptions({ ...DEFAULT_OPTIONS, ...opts, ...startOptionsPatch(opts, type, lastInvoiceType(), getBusinessType()) });
      const start = startTermsOf(templates, defId, last, TERMS_PRESETS);
      setStartTermsId(start.templateId);
      const asPicked = [templates.find((t) => t.id === id)?.content, TERMS_PRESETS.find((p) => p.id === presetId)?.body].includes(text);
      if (asPicked) showStartTerms(start); // terms typed here are kept
    };
    window.addEventListener(BUSINESS_SETTINGS_EVENT, take);
    return () => window.removeEventListener(BUSINESS_SETTINGS_EVENT, take);
  }, [savedOptions]);

  // Load saved display options from server on mount (overrides localStorage if available)
  useEffect(() => {
    // The bill's own options win (see above). v1.10.85 - a duplicate or a
    // conversion too: these defaults arrived a moment after it opened and put
    // back the last new invoice's currency (a USD bill's copy came up in INR).
    if (editingBill?.data) return;
    getInvoiceDisplayOptions().then(serverOpts => {
      if (serverOpts) {
        // v1.10.20 — Strip cross-invoice bleed-through of paymentAccountSnapshot
        // from any stale server-persisted options (pre-v1.10.20 clients would
        // have posted it). Preserves the current bill's snapshot in `prev`.
        delete serverOpts.paymentAccountSnapshot;
        stripLutOptions(serverOpts);
        // v1.10.77 - a restored draft keeps its own choices (design, columns
        // ...); the saved defaults only fill what it does not set. They used
        // to replace the draft's options a moment after a page refresh.
        // v1.10.86 - a brand-new invoice starts as the server's Settings say
        // (this browser's copy, read when it opened, may be older: a phone).
        const serverStart = serverOpts[START_KEY] || {};
        const startType = blankNew ? startTypeFor(serverStart, lastTypeAtOpen, typeAllowed) : invoiceType;
        const start = blankNew ? startOptionsPatch(serverOpts, startType, lastTypeAtOpen, getBusinessType()) : {};
        const merged = { ...DEFAULT_OPTIONS, ...serverOpts, ...start, ...draftOptions.current };
        // Each only while still as the invoice opened (the answer can come
        // after the user started typing on a slow phone).
        if (blankNew) {
          if (startType !== invoiceType && !typePicked.current) handleTypeChange(startType, { auto: true });
          setReceivedNow(prev => (prev.amount || prev.mode !== openedPaidMode.current ? prev : { ...prev, mode: startPaidMode(serverStart, prev.mode, PAID_MODES) }));
          const bt = getBusinessType();
          setDetails(prev => (prev.dueDate === startDueDate(prev.invoiceDate, localStart, bt)
            ? { ...prev, dueDate: startDueDate(prev.invoiceDate, serverStart, bt) } : prev));
        }
        setInvoiceOptions(prev => {
          // Only update if different to avoid unnecessary re-renders
          const changed = Object.keys(merged).some(k => merged[k] !== prev[k]);
          if (changed) {
            // Preserve the per-bill snapshot from prev when applying server defaults.
            const nextOpts = { ...merged, paymentAccountSnapshot: prev.paymentAccountSnapshot, ...lutOptionsOf(prev) };
            const { paymentAccountSnapshot: _skip, ...toPersist } = nextOpts;
            stripLutOptions(toPersist);
            localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify(toPersist));
            return nextOpts;
          }
          return prev;
        });
      }
    }).catch(() => {}).finally(() => {
      // v1.10.86 - "New invoice for this client" (Clients): fill the client in
      // once the defaults above are in, so their paper size and currency win.
      let want = null;
      try { want = JSON.parse(sessionStorage.getItem('gst_newInvoiceFor') || 'null'); sessionStorage.removeItem('gst_newInvoiceFor'); } catch { /* storage blocked */ }
      if (!want?.name || !blankNew) return;
      getAllClients().then((list) => {
        const cli = (list || []).find((c) => (want.id && c.id === want.id)) || (list || []).find((c) => clientKey(c.name) === clientKey(want.name));
        if (cli) selectSavedClient(cli);
        else setClient((prev) => ({ ...prev, name: want.name })); // a name billed before but not saved as a client
      }).catch(() => {});
    });
  }, [editingBill]);

  // v1.10.37 — Debounced sessionStorage draft save. Previously the
  // effect ran on EVERY keystroke, stringifying the entire form (20+
  // fields including rich-text terms and 30-item lines) on each key.
  // On a low-end Android POS this was measurable jank. 400ms trailing
  // debounce = same crash-safety (the browser will flush pending
  // timers on beforeunload) with 40× fewer JSON.stringify calls
  // during a typing burst.
  useEffect(() => {
    const t = setTimeout(() => {
      const draftData = { invoiceType, client, details, items, customTerms, customNotes, internalNote, extraSections, selectedTermsId, termsPresetId, invoiceOptions: { ...invoiceOptions, [START_KEY]: undefined }, taxInclusive }; // v1.10.86 - the setting is not the draft's
      try { sessionStorage.setItem('gst_invoiceDraft', JSON.stringify(draftData)); } catch { /* private mode / quota exceeded — skip */ }
    }, 400);
    return () => clearTimeout(t);
  }, [invoiceType, client, details, items, customTerms, customNotes, internalNote, extraSections, selectedTermsId, termsPresetId, invoiceOptions, taxInclusive]);

  // Mark initialized after first render cycle so auto-save doesn't trigger on load
  useEffect(() => {
    const t = setTimeout(() => { hasInitialized.current = true; }, 1500);
    return () => clearTimeout(t);
  }, []);

  // An invoice is "meaningful" once it has a client name AND at least one line item
  // with a description and a non-zero amount. Until then we only auto-save to
  // sessionStorage (draft) — never to the persistent bills list. This prevents the
  // bug where opening "New Invoice" and clicking away saves an empty bill to the list.
  const isMeaningfulInvoice = useCallback(() => {
    if (editingBill) return true; // editing an existing bill — always persist changes
    if (!client?.name?.trim()) return false;
    return items.some(item => (item.name || '').trim() && (item.quantity || 0) * (item.rate || 0) > 0);
  }, [client?.name, items, editingBill]);

  // v1.10.58 — reported (#47 item 1, @sangwanmail-eng): "New invoice save
  // and print without client name and without any product add."
  //
  // isMeaningfulInvoice() above already encoded exactly the right rule, but
  // it only gated AUTO-save and the leave-guard. The explicit Save button
  // and the Print / Download paths called saveInvoiceToDB() with no checks
  // at all, so an empty form saved happily.
  //
  // That is worse than an empty record: saving reserves an invoice number
  // from the atomic counter. A blank invoice permanently consumes a number
  // in the sequence, and GST expects that sequence to be gapless — so a few
  // stray saves leave holes a CA has to explain.
  //
  // Returns null when the invoice is fit to save, otherwise the specific
  // reason, so the user is told which field is missing rather than just
  // being refused.
  const validateForSave = useCallback(() => {
    // v1.10.90 - a required line field left empty (new documents, duplicates
    // and conversions; a saved invoice is not held back by a field made later).
    const lineProblem = !editingBill || editingBill._isDuplicate ? linesProblem(lineDefs, items) : '';
    if (lineProblem) return lineProblem;
    if (editingBill) return null; // an existing bill is already a real record
    if (!client?.name?.trim()) {
      return 'Add a client name before saving.';
    }
    const hasRealItem = items.some(
      item => (item.name || '').trim() && (item.quantity || 0) * (item.rate || 0) > 0,
    );
    if (!hasRealItem) {
      return 'Add at least one item with a quantity and rate before saving.';
    }
    return null;
  }, [client?.name, items, editingBill, lineDefs]);

  // v1.10.86 - what keeps a new invoice from being saved: its card is opened
  // (it may be closed) and the box focused. The client name first, then the
  // first line without a name, quantity or rate. Used by Save / Print / PDF /
  // WhatsApp and by the "Draft - click to complete" badge.
  const focusMissing = () => {
    const focusSoon = (find) => setTimeout(() => {
      const el = find();
      if (!el) return;
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    if (!client?.name?.trim()) {
      cards.open('client');
      focusSoon(() => clientNameRef.current);
      return;
    }
    const line = items.find((it) => !(it.name || '').trim() || !((it.quantity || 0) * (it.rate || 0) > 0)) || items[0];
    if (!line) return;
    cards.open('items');
    focusSoon(() => {
      const row = document.querySelector(`.line-item-row[data-item-id="${line.id}"]`);
      return (!(line.name || '').trim() && row?.querySelector('.line-item-name'))
        || (!(Number(line.quantity) > 0) && row?.querySelector('input[type="number"]'))
        || row?.querySelector('.line-item-rate') || row?.querySelector('.line-item-name');
    });
  };
  const showProblem = (problem) => { toast(problem, 'warning'); focusMissing(); };

  // Debounced auto-save (2s after last change), gated on meaningful content.
  //
  // v1.8.1 CHANGE: for NEW bills that haven't been explicitly saved yet,
  // auto-save persists ONLY to the sessionStorage draft (via the effect
  // below that saves invoiceOptions). It does NOT hit the server or reserve
  // a counter number.
  //
  // Reason: users reported that opening "New Invoice" and typing burned
  // a counter value even if they never clicked Save. Auto-save was the
  // culprit — it fired 2s after any meaningful edit and atomically
  // reserved. The counter should only increment when the user commits.
  //
  // For EDITING existing bills (or after the first manual save), auto-save
  // still writes through to the server so mid-session edits are safe.
  useEffect(() => {
    if (!hasInitialized.current || readOnlyDoc) return;
    // v1.10.22 — any real post-init change flips the dirty flag so Back
    // can distinguish "loaded and untouched" from "actually edited".
    isDirty.current = true;
    if (!details.invoiceNumber) return;
    if (!isMeaningfulInvoice()) {
      setAutoSaveStatus(s => s === 'saved' ? 'idle' : s);
      return;
    }

    // NEW-bill guard: skip server auto-save until the user has explicitly
    // saved once. The sessionStorage draft is still auto-persisted via the
    // separate effect below, so nothing is lost if the tab crashes.
    // Nothing is stored yet, so the badge must not say "All changes saved"
    // (it used to flash that here); it reads "Not saved yet" instead.
    // Duplicates and conversions too (v1.10.79): nothing is stored, and no
    // number is taken, until the first Save.
    if ((!editingBill || editingBill._isDuplicate) && !hasBeenSaved.current) return;
    if (autoSaveLocked.current) return;

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(async () => {
      try {
        setAutoSaveStatus('saving');
        await saveInvoiceToDB(true);
        setAutoSaveStatus('saved');
        isDirty.current = false; // successful save clears dirty
        setTimeout(() => setAutoSaveStatus(s => s === 'saved' ? 'idle' : s), 2000);
      } catch (err) {
        if (err?.status === 423) autoSaveLocked.current = true;
        console.error('Auto-save failed:', err);
        setAutoSaveStatus('idle');
      }
    }, 2000);

    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
  }, [invoiceType, client, details, items, customTerms, customNotes, internalNote, extraSections, invoiceOptions, isMeaningfulInvoice, receivedNow, splitNow]);

  // Save-before-leave guard. P2 #32 rewrites this from the dangerous
  // browser `confirm()` (OK = save, Cancel = stay — users conditioned to
  // "Cancel = discard" hit Cancel expecting to leave) to a proper 3-option
  // modal. Modal state below; handleBack just opens it.
  const [leaveModal, setLeaveModal] = useState(false);
  const handleBack = () => {
    // v1.10.22 — use isDirty (real change tracking) instead of
    // autoSaveStatus. autoSaveStatus starts at 'idle' on mount and only
    // flips to 'saved' after an auto-save fires, so the old check reported
    // dirty-not-saved for every freshly-loaded bill.
    if (isMeaningfulInvoice() && isDirty.current) {
      setLeaveModal(true);
      return;
    }
    clearDraft();
    onBack();
  };

  const leaveActions = {
    saveAndExit: async () => {
      try {
        setAutoSaveStatus('saving');
        const no = await saveInvoiceToDB();
        if (!no) { setAutoSaveStatus('idle'); return; }
        toast('Invoice saved', 'success');
        clearDraft();
        setLeaveModal(false);
        onBack();
      } catch {
        toast('Save failed — staying on the page so you can retry', 'error');
      }
    },
    discardAndExit: () => {
      clearDraft();
      setLeaveModal(false);
      onBack();
    },
    cancel: () => setLeaveModal(false),
  };

  useEffect(() => {
    const handler = (e) => {
      // v1.10.22 — mirror the handleBack fix: only warn on real dirty state.
      if (isMeaningfulInvoice() && isDirty.current) {
        e.preventDefault();
        e.returnValue = ''; // browsers show their own confirmation dialog
        return '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isMeaningfulInvoice]);

  const clearDraft = () => {
    sessionStorage.removeItem('gst_invoiceDraft');
  };

  // v1.10.88 - "Invoice saved" has a New invoice button. Changes made after
  // the save are asked about first (the message stays up for 10 seconds).
  const startNewInvoice = async () => {
    if (aliveRef.current && isDirty.current && isMeaningfulInvoice() && !await confirmAction({
      title: 'Start a new invoice?',
      message: 'This invoice has changes made after it was saved. They are not saved yet.',
      confirmLabel: 'Start new', cancelLabel: 'Stay here', tone: 'warning',
    })) return;
    clearDraft();
    onNew();
  };
  const savedToast = () => toast('Invoice saved', 'success', 3500,
    onNew ? [{ label: 'New invoice', onClick: startNewInvoice }] : null);

  // v1.10.16 — reported: user adds a 2nd business profile in Settings, comes
  // back to the invoice generator, but the "Billing From (Business Profile)"
  // chip row (which only renders when allProfiles.length > 1) doesn't
  // appear until they switch profiles once. Root cause: getAllProfiles()
  // fired once on mount; if the SPA kept InvoiceGenerator mounted while the
  // user was in Settings, the new profile never showed. Fix: also refetch
  // when the window regains visibility. Belt-and-braces since the
  // conditional-render path in App.jsx already unmounts+remounts, but this
  // covers the case where a stale server response is cached mid-navigation.
  useEffect(() => {
    const refetchProfiles = () => getAllProfiles().then(setAllProfiles).catch(() => {});
    const onVisible = () => { if (document.visibilityState === 'visible') refetchProfiles(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refetchProfiles);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refetchProfiles);
    };
  }, []);

  // Load terms templates and saved clients
  useEffect(() => {
    getAllProfiles().then(p => { setAllProfiles(p); if (!activeProfile && p.length > 0) setActiveProfile(profileProp); }).catch(() => {});
    Promise.all([getTermsTemplates(), getDefaultTermsId().catch(() => null), getLastTermsPreset().catch(() => null)]).then(([templates, defId, last]) => {
      setTermsTemplates(templates);
      const start = startTermsOf(templates, defId, last, TERMS_PRESETS); // v1.10.89 (#279) - this business's own
      setStartTermsId(start.templateId);
      if (blankNewInvoice.current && !selectedTermsId) showStartTerms(start);
    });
    getAllClients().then(clients => {
      setSavedClients(clients);
      // Auto-link if editing a bill with a known client
      if (client.name.trim()) {
        const match = clients.find(c => clientKey(c.name) === clientKey(client.name));
        if (match) setSelectedClientId(match.id);
      }
    });
    getAllProducts().then(setProducts);
    // v1.10.24 — Load bills once for client-credit lookup. Refreshed after
    // save (inside saveInvoiceToDB's success path) so the balance stays
    // current when the same session creates multiple invoices for one client.
    getAllBills().then(setAllBillsForCredit).catch(() => {});
  }, []);

  // Initialize from editing bill or generate new number (skip if restoring from draft)
  useEffect(() => {
    if (draftInitialized.current) {
      draftInitialized.current = false;
      return;
    }
    if (editingBill?.data) {
      const d = editingBill.data;
      setClient(d.client);
      setItems(d.items);
      setInvoiceType(d.invoiceType || 'tax-invoice');
      if (d.customTerms !== undefined) setCustomTerms(d.customTerms);
      setSelectedTermsId(d.termsTemplateId || '');
      setTermsPresetId(d.termsPresetId || '');
      if (d.customNotes !== undefined) setCustomNotes(d.customNotes);
      if (d.internalNote !== undefined) setInternalNote(d.internalNote);
      if (d.extraSections) setExtraSections(d.extraSections);
      if (d.taxInclusive !== undefined) setTaxInclusive(d.taxInclusive);
      if (d.invoiceOptions) {
        // User's persisted defaults as base, bill options overlay
        // v1.10.19 — Backfill paymentAccountSnapshot for pre-v1.10.18 bills.
        // Reported after v1.10.18: "swaping bank account issue solve work on
        // old bills or not... i cant see it is working". Right — v1.10.18
        // only froze the snapshot at save time, so bills saved before that
        // release still resolved the bank via the live profile. But those
        // bills DID persist a full profile snapshot in d.profile since
        // v1.4.x, so we can recover the original account by looking it up
        // in d.profile.paymentAccounts (or the flat legacy fields).
        // v1.10.20 — Strip paymentAccountSnapshot from `persisted` before
        // merging. Otherwise Invoice A's snapshot (auto-saved to
        // localStorage) contaminates Invoice B's merge, and the
        // `!mergedOpts.paymentAccountSnapshot` check below sees a snapshot
        // that isn't actually the current bill's. That single bug defeated
        // the entire v1.10.19 backfill in practice.
        let mergedOpts = null;
        try {
          const saved = localStorage.getItem('freegstbill_invoiceOptions');
          const persisted = saved ? JSON.parse(saved) : {};
          delete persisted.paymentAccountSnapshot; stripLutOptions(persisted);
          // showRoundOff: a saved bill that never stored it was not rounded
          // (OPTIONS_OFF_BY_DEFAULT); the new ON default must not change its total.
          // v1.10.85 (review) - a bill saved before the before-GST discount existed
          // took its whole-bill discount after GST: never let the last new
          // invoice's choice change an issued bill's GST.
          // v1.10.88 - nor the signature default (Print & PDF): a bill that never
          // stored these printed the signatory block and no note.
          // v1.10.89 - nor the item text: a bill made before it existed keeps its look.
          // v1.10.90 (#317) - nor the round-off mode: one saved before it rounded to the nearest rupee.
          mergedOpts = { ...DEFAULT_OPTIONS, ...persisted, showRoundOff: false, roundOffMode: 'nearest', invoiceDiscountBeforeGst: false, showSignature: true, showSystemGeneratedNote: false, signatureWithNote: true, ...NO_ITEM_TEXT, ...d.invoiceOptions };
        } catch { mergedOpts = { ...DEFAULT_OPTIONS, showRoundOff: false, ...d.invoiceOptions }; }
        // Backfilling only happens if the bill genuinely has no snapshot.
        // Check d.invoiceOptions directly (not mergedOpts) to sidestep any
        // remaining cross-store bleed-through.
        // v1.10.21 — Also heal contaminated snapshots from the v1.10.18–19
        // window. Reported: "after i full reloaded again all vanished and
        // asigned to same account which is default." Cause: bills saved
        // between v1.10.18 and v1.10.19 had snapshots polluted by
        // cross-invoice localStorage bleed — the snapshot's own `id` didn't
        // match the bill's selectedAccountId. v1.10.20 stopped the leak but
        // didn't touch the already-saved bad snapshots. Now: if the stored
        // snapshot's id doesn't match the stored selection, treat it as
        // stale and re-derive from d.profile (the frozen-at-save profile
        // snapshot, which still has the original account).
        const billSnap = d.invoiceOptions.paymentAccountSnapshot;
        const billSelId = d.invoiceOptions.selectedAccountId;
        const snapshotIsStale = billSnap && billSelId && billSnap.id && billSnap.id !== billSelId;
        if ((!billSnap || snapshotIsStale) && d.profile) {
          const snap = getAccountById(d.profile, billSelId);
          if (snap) mergedOpts.paymentAccountSnapshot = snap;
        }
        // v1.10.89 - a copy or a converted document is a new one: today's bank details.
        if (editingBill._isDuplicate) delete mergedOpts.paymentAccountSnapshot;
        setInvoiceOptions(mergedOpts);
      } else {
        // A bill saved with no options at all was never rounded.
        setInvoiceOptions(prev => ({ ...prev, showRoundOff: false }));
      }

      if (editingBill._isDuplicate) {
        const convertType = editingBill._convertToType;
        const type = convertType || d.invoiceType || 'tax-invoice';
        if (convertType) {
          setInvoiceType(convertType);
          const config = INVOICE_TYPES[convertType];
          // v1.10.85 (#186) - an invoice with GST switched off (a non-GST
          // supply) stays off as a credit note; it used to come back on.
          const fromNoGstType = INVOICE_TYPES[d.invoiceType || 'tax-invoice']?.showGST === false;
          if (config) setInvoiceOptions(prev => {
            // (review) from a no-GST type the new type's default applies only to a
            // sales invoice: a bill of supply's credit note stays without GST.
            const on = !!config.showGST && (prev.showGST !== false || (fromNoGstType && SALES_INVOICE_TYPES.includes(convertType)));
            return { ...prev, showGST: on, showPlaceOfSupply: on };
          });
        }
        // v1.10.10 — read per-type prefix override from print settings.
        const overridePrefix = customPrefixOf(type);
        const prefix = overridePrefix || INVOICE_TYPES[type]?.prefix || 'INV';
        const seq = ++peekSeq.current;
        getNextInvoiceNumber(prefix, { peek: true, explicitPrefix: !!overridePrefix, invoiceType: type, businessKey: businessKeyOf(profile) }).then(num => {
          if (seq !== peekSeq.current) return;
          peekedNumber.current = num;
          // v1.10.85 (#135) - a conversion keeps the sales order it belongs to
          // (salesOrderNo, set by utils/salesOrders.js dispatchDraft or copied
          // from a challan); a plain Duplicate is a new sale of its own.
          const { salesOrderNo: _so, ...ownDetails } = d.details || {};
          setDetails({ ...(convertType ? d.details : ownDetails), invoiceNumber: num, invoiceDate: localToday() });
          numberReserved.current = false;
        });
      } else {
        setDetails(d.details);
      }
    } else if (!details.invoiceNumber) {
      // v1.10.10 — honour the per-type prefix override for fresh invoices.
      const overridePrefix = customPrefixOf(invoiceType);
      const prefix = overridePrefix || INVOICE_TYPES[invoiceType]?.prefix || 'INV';
      const seq = ++peekSeq.current;
      getNextInvoiceNumber(prefix, { peek: true, explicitPrefix: !!overridePrefix, invoiceType, businessKey: businessKeyOf(profile) }).then(num => {
        if (seq !== peekSeq.current) return;
        peekedNumber.current = num;
        setDetails(prev => ({ ...prev, invoiceNumber: num }));
        numberReserved.current = false;
      });
    }
  }, [editingBill]);

  // v1.10.79 (#95) - the number shown on an unsaved invoice follows the
  // business it is for: each business can number on its own, and the business
  // is often known only after the first render. Without this the screen showed
  // the shared series' next number while Save took the business's own.
  const bizKey = businessKeyOf(profile);
  const peekedFor = useRef(bizKey);
  useEffect(() => {
    if (!bizKey || peekedFor.current === bizKey) return;
    peekedFor.current = bizKey;
    if ((editingBill && !editingBill._isDuplicate) || numberReserved.current || hasBeenSaved.current) return;
    // Only a number the editor filled in itself (or none): a draft's own
    // number, or one typed by hand, stays as it is.
    if (details.invoiceNumber && details.invoiceNumber !== peekedNumber.current) return;
    const overridePrefix = customPrefixOf(invoiceType);
    const prefix = overridePrefix || INVOICE_TYPES[invoiceType]?.prefix || 'INV';
    const seq = ++peekSeq.current;
    getNextInvoiceNumber(prefix, { peek: true, explicitPrefix: !!overridePrefix, invoiceType, businessKey: bizKey })
      .then((num) => {
        if (seq !== peekSeq.current || numberReserved.current) return;
        // Read before it changes: React may run the updater below later, when the
        // ref already holds the new number, and it then kept the old one (ERR-118).
        const was = peekedNumber.current;
        peekedNumber.current = num;
        setDetails((prev) => (prev.invoiceNumber && prev.invoiceNumber !== was ? prev : { ...prev, invoiceNumber: num }));
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bizKey]);

  // Seed the payment-account selection on first render. For a freshly-created
  // invoice (no editingBill, no value yet) we prefer the profile's ⭐ default,
  // then the last-used account from localStorage, then the first active
  // account. Resolving here once means the dropdown shows the right value
  // immediately rather than flickering through nulls.
  // v1.10.22 — reported: "if user added two account and star the one account
  // while creating new invoice it shows old star account not new". Root
  // cause: prior priority was last-used → default → first-active. Changing
  // the ⭐ in Settings didn't invalidate the last-used pointer, so new
  // invoices kept picking the old account. Fix: ⭐ default always wins
  // when set. Last-used stays as a fallback when no account is starred
  // (e.g. an in-progress migration).
  useEffect(() => {
    if (editingBill) return; // editing — keep whatever the bill stored
    if (invoiceOptions.selectedAccountId) return; // already set
    if (!profile) return;
    const lastUsedKey = `gst_lastUsedAccountId_${profile.id || profile.businessName || 'default'}`;
    let candidate = null;
    try { candidate = localStorage.getItem(lastUsedKey); } catch { /* sandboxed */ }
    const active = getActiveAccounts(profile);
    const defaultId = getDefaultAccount(profile)?.id || null;
    const candidateResolves = candidate && active.some(a => a.id === candidate);
    const next = defaultId
      || (candidateResolves ? candidate : null)
      || active[0]?.id
      || null;
    if (next) setInvoiceOptions(prev => ({ ...prev, selectedAccountId: next }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.businessName, editingBill]);

  // Persist the just-used account to localStorage so the NEXT new invoice on
  // this profile defaults to the same one. Saved on every change rather than
  // only on Save so power users typing through 5 invoices in a row get sticky
  // behaviour even if they navigate without saving each one.
  useEffect(() => {
    if (!profile || !invoiceOptions.selectedAccountId) return;
    const lastUsedKey = `gst_lastUsedAccountId_${profile.id || profile.businessName || 'default'}`;
    try { localStorage.setItem(lastUsedKey, invoiceOptions.selectedAccountId); } catch { /* ignore */ }
  }, [profile?.id, profile?.businessName, invoiceOptions.selectedAccountId]);

  // When loading a saved bill, prefer the LIVE business profile that matches the bill's
  // snapshot (by id, falling back to businessName). Means a Settings rename / address
  // edit / new logo flows through to all historical invoices on next PDF render. Falls
  // back to the snapshot if that profile was deleted.
  useEffect(() => {
    if (!editingBill?.data?.profile || allProfiles.length === 0) return;
    const snap = editingBill.data.profile;
    const liveMatch = allProfiles.find(p =>
      (p.id && snap.id && p.id === snap.id) ||
      (p.businessName && p.businessName === snap.businessName)
    );
    if (liveMatch && liveMatch !== activeProfile) setActiveProfile(liveMatch);
  }, [editingBill, allProfiles, activeProfile]);

  const isIssuedInvoice = !!editingBill && !editingBill._isDuplicate && !editingBill._convertToType;
  // v1.10.88 - how CGST and SGST are split (GST_SPLIT_EXACT for new documents);
  // a saved invoice keeps the split it was made with, so its figures never move.
  const gstSplit = isIssuedInvoice ? editingBill.data?.invoiceOptions?.gstSplit : GST_SPLIT_EXACT;

  // v1.10.68 (#68, idea from @deppen12) — the GSTIN already names the state and
  // carries a checksum, so fill the state and catch a typo without any API key
  // or internet. The state decides place of supply: get it wrong and the
  // invoice charges CGST + SGST where it owes IGST, or the other way round.
  const [gstinHint, setGstinHint] = useState(null);
  // v1.10.86 - "More client details" (address, state, GSTIN, ship-to) is folded.
  const [clientMoreOpen, setClientMoreOpen] = useState(false);
  // v1.10.86 - the cards of this screen: their order and which are closed (InvoiceCards.jsx).
  const cards = useInvoiceCards();
  const handleClientGstinBlur = () => {
    const decoded = decodeGstin(client.gstin);
    if (!decoded) { setGstinHint(null); return; }
    if (!decoded.checksumOk) {
      setGstinHint({ tone: 'warn', message: 'This GSTIN fails its own checksum — check for a typo.' });
      return;
    }
    if (!decoded.state) { setGstinHint(null); return; }
    if (!client.state?.trim()) {
      setClient(prev => ({ ...prev, state: decoded.state }));
      setGstinHint({ tone: 'ok', message: `Registered in ${decoded.state} — state filled in.` });
    } else if (client.state.trim().toLowerCase() !== decoded.state.toLowerCase()) {
      setGstinHint({ tone: 'warn', message: `This GSTIN is registered in ${decoded.state}, but the state says ${client.state}.` });
    } else {
      setGstinHint({ tone: 'ok', message: `Registered in ${decoded.state}.` });
    }
  };

  // v1.10.85 (#135) - "Invoice the rest" of a sales order takes over its
  // challans (and their stock): it can only be an invoice.
  const absorbLocked = (type) => !!editingBill?._absorb?.length && !SALES_INVOICE_TYPES.includes(type);
  const handleTypeChange = async (type, { auto = false } = {}) => {
    if (isIssuedInvoice || absorbLocked(type)) return;
    setInvoiceType(type);
    // v1.10.86 - the next new invoice starts as the type picked here
    // (unless Settings names a type).
    if (!auto) { rememberInvoiceType(type); typePicked.current = true; }
    const config = INVOICE_TYPES[type];
    // v1.10.14 — honour the per-type prefix override when switching invoice type.
    const overridePrefix = customPrefixOf(type);
    const prefix = overridePrefix || config?.prefix || 'INV';
    // Peek — actual reservation happens on save.
    const seq = ++peekSeq.current;
    const num = await getNextInvoiceNumber(prefix, { peek: true, explicitPrefix: !!overridePrefix, invoiceType: type, businessKey: businessKeyOf(profile) });
    if (seq !== peekSeq.current) return;
    peekedNumber.current = num;
    numberReserved.current = false;
    setDetails(prev => ({ ...prev, invoiceNumber: num }));

    // Auto-set options based on type
    if (type === 'bill-of-supply') {
      setInvoiceOptions(prev => ({ ...prev, showGST: false, showPlaceOfSupply: false }));
    } else {
      // v1.10.85 (#186) - GST switched off by hand (a non-GST supply) stays
      // off on another type, e.g. a credit note; from a bill of supply the
      // new type's own setting applies.
      const fromNoGstType = INVOICE_TYPES[invoiceType]?.showGST === false;
      setInvoiceOptions(prev => {
        const on = !!config.showGST && (prev.showGST !== false || (fromNoGstType && SALES_INVOICE_TYPES.includes(type)));
        return { ...prev, showGST: on, showPlaceOfSupply: on };
      });
    }
  };

  const toggleOption = (key) => {
    // v1.10.83 - once the unit is switched by hand, Goods / Services no longer flip it.
    setInvoiceOptions(prev => ({ ...prev, [key]: !invoiceOptionOn(prev, key), ...(key === 'showItemUnit' ? { showItemUnitManual: true } : {}) }));
  };

  // v1.10.83 - invoice currency. The rate belongs to one currency, so a new
  // currency starts with no rate (the last one used is offered as a hint).
  const baseCurrency = baseCurrencyOf(profile);
  const currencyPatch = (prev, cur) => (cur === (prev.currency || baseCurrency) ? {} : {
    currency: cur, exchangeRate: '',
    ...(cur !== baseCurrency ? { lastForeignCurrency: cur } : {}),
  });
  const setCurrency = (cur) => setInvoiceOptions(prev => ({ ...prev, ...currencyPatch(prev, cur) }));
  // v1.10.85 (#180) - the TDS / TCS sections of the invoice's date: the
  // Income-tax Act, 2025 from 1 April 2026. A new invoice (or a copy) dated
  // then moves a 1961 section to its new place; a saved invoice keeps its own.
  const tdsList = tdsSectionsFor(details.invoiceDate);
  const tcsList = tcsSectionsFor(details.invoiceDate);
  const savedInvoice = !!editingBill && !editingBill._isDuplicate && !editingBill._convertToType;
  useEffect(() => {
    if (savedInvoice || tdsList !== TDS_SECTIONS_2025) return;
    setInvoiceOptions((prev) => {
      // A typed rate (a lower-deduction certificate) is kept (movedSection).
      const tds = movedSection(prev.tdsSection, prev.tdsRate, 'tds');
      const tcs = movedSection(prev.tcsSection, prev.tcsRate, 'tcs');
      const patch = {};
      if (tds) Object.assign(patch, { tdsSection: tds.section, tdsRate: tds.rate });
      if (tcs) Object.assign(patch, { tcsSection: tcs.section, tcsRate: tcs.rate });
      return Object.keys(patch).length ? { ...prev, ...patch } : prev;
    });
    // Also after the options load or change (a draft, the saved display options).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tdsList, savedInvoice, invoiceOptions.tdsSection, invoiceOptions.tcsSection]);
  // v1.10.88 (#180) - TCS without the buyer's PAN: the higher rate of
  // s.397(2)(b)(ii) (utils/tdsRules.js), set when the section or the client
  // changes on an invoice not yet saved. A rate typed in by hand (neither the
  // usual nor the higher one) is kept; so is one typed after this ran.
  const tcsUsualRate = tcsList.find((s) => s.code === invoiceOptions.tcsSection)?.rate;
  const tcsRule = tcsRateFor({ section: invoiceOptions.tcsSection, usualRate: tcsUsualRate, client });
  const tcsNoPan = !!invoiceOptions.showTCS && tcsRule.noPan;
  useEffect(() => {
    if (savedInvoice || !invoiceOptions.showTCS || tcsUsualRate === undefined || !tcsNoPanApplies(invoiceOptions.tcsSection)) return;
    setInvoiceOptions((prev) => {
      const cur = Number(prev.tcsRate);
      const auto = cur === Number(tcsUsualRate) || cur === noPanTcsRate(tcsUsualRate);
      return auto && cur !== tcsRule.rate ? { ...prev, tcsRate: tcsRule.rate } : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedInvoice, invoiceOptions.showTCS, invoiceOptions.tcsSection, tcsUsualRate, tcsRule.noPan]);

  const setExchangeRate = (v) => setInvoiceOptions(prev => ({
    ...prev, exchangeRate: v,
    ...(Number(v) > 0 ? { fxRates: { ...(prev.fxRates || {}), [prev.currency]: v } } : {}),
  }));

  // v1.10.4 — useMemo replaces the prior useEffect+setTotals pair. Same
  // math (extracted to pure `computeInvoiceTotals` in v1.10.1), but
  // computed inline during render so React doesn't double-render on
  // every keystroke.
  // v1.10.66 (#61) — client.country now decides exports, and client.gstin /
  // profile.gstin stand in for a missing state. All three must be listed:
  // switching only the country left the old CGST + SGST split on screen, and
  // that stale split is what Save stored.
  // This client's sales so far this financial year, for the ₹50L threshold of
  // 194Q / 206C(1H). Not stored in invoiceOptions (it changes with every
  // invoice); fed to the calculation only.
  const clientYtd = useMemo(
    () => clientYearToDate(allBillsForCredit, client?.name, details?.invoiceDate, editingBill?.id),
    [allBillsForCredit, client?.name, details?.invoiceDate, editingBill?.id],
  );
  const totals = useMemo(() => computeInvoiceTotals({
    items, profile, client, details, showGST, taxInclusive,
    // v1.10.83 - TDS recorded with a payment belongs to that issued invoice only.
    invoiceOptions: { ...invoiceOptions, gstSplit, tcsCumulativeThisYear: clientYtd, tdsCumulativeThisYear: clientYtd, tdsRecorded: isIssuedInvoice ? invoiceOptions.tdsRecorded : undefined },
  }), [gstSplit, isIssuedInvoice, invoiceOptions.tdsRecorded, clientYtd, invoiceOptions.tcsSection, invoiceOptions.tdsSection, items, client.state, client?.country, client?.gstin, client?.isSEZ, profile?.state, profile?.country, profile?.gstin, showGST, taxInclusive, invoiceOptions.showRoundOff, invoiceOptions.roundOffMode, invoiceOptions.roundOffManual, invoiceOptions.showTDS, invoiceOptions.tdsRate, invoiceOptions.tdsCumulativeThisYear, invoiceOptions.showTCS, invoiceOptions.tcsRate, invoiceOptions.tcsCumulativeThisYear, invoiceOptions.reverseCharge, invoiceOptions.invoiceDiscountValue, invoiceOptions.invoiceDiscountType, invoiceOptions.invoiceDiscountBeforeGst, invoiceOptions.isLUT, details?.placeOfSupply]);
  // v1.10.85 (#190) - the lines as they are saved and printed: each with its
  // part of a whole-bill discount taken before GST (none after GST).
  const { invoiceDiscountBeforeGst: discBeforeGst, invoiceDiscountValue: discValue, invoiceDiscountType: discType } = invoiceOptions;
  // v1.10.85 (#185) - "Received now" is for sales that had no payment when
  // opened; an invoice already paid (in part) shows what was paid instead.
  const paidWhenOpened = editingBill && !editingBill._isDuplicate ? (editingBill.payments || []) : [];
  const paidSoFar = Math.round(paidWhenOpened.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100) / 100;
  const canReceiveNow = SALES_INVOICE_TYPES.includes(invoiceType) && !readOnlyDoc && paidWhenOpened.length === 0;
  // v1.10.90 (#304) - client credit / credit notes being used print on it too ("Credit note CN-12 applied").
  const creditShown = useMemo(() => (!editingBill && creditToApply > 0.005 && client.name && SALES_INVOICE_TYPES.includes(invoiceType)
    ? planCreditApplication(client.name, allBillsForCredit, creditToApply, '', profile)?.targetEntries || [] : []), [editingBill, creditToApply, client.name, allBillsForCredit, invoiceType, profile]);
  const printedPayments = canReceiveNow ? [receivedNow, ...(splitNow.shown ? [splitNow] : []), ...(creditShown.length ? creditShown : creditSaved)] : paidWhenOpened; // v1.10.89 (#271) - "Paid by" on a thermal receipt; v1.10.90 (#284) - and the QR's amount
  const receivableNow = Math.max(0, Math.round((amountDue({ totalAmount: totals.total, data: { totals } }) - (editingBill ? 0 : creditToApply)) * 100) / 100);
  // v1.10.85 (#189, #147) - profit on this bill: value before GST less what the
  // goods cost (each product's Purchase price, see costOfGoodsSold). Sales in
  // the business's own currency only (purchase prices are in it). Shown on
  // screen only; Hide is remembered (the customer may see the screen).
  const [profitShown, setProfitShownState] = useState(() => { try { return localStorage.getItem('fgsb_billProfitHidden') !== '1'; } catch { return true; } });
  const setProfitShown = (on) => { setProfitShownState(on); try { localStorage.setItem('fgsb_billProfitHidden', on ? '0' : '1'); } catch { /* storage blocked */ } };
  const billProfit = useMemo(() => {
    if (!SALES_INVOICE_TYPES.includes(invoiceType) || (invoiceOptions.currency || baseCurrency) !== baseCurrency) return null;
    const lines = (items || []).filter((i) => String(i.name || '').trim() && !i.isCharge);
    if (!lines.length) return null;
    const { cost, missing } = costOfGoodsSold([{ invoiceType, data: { items: lines } }], products);
    if (!(cost > 0)) return null; // nothing with a purchase price: no figure to show
    const revenue = Number(totals.taxableAmount) || 0;
    const profit = Math.round((revenue - cost) * 100) / 100;
    return { profit, margin: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null, missing: missing.length };
  }, [invoiceType, invoiceOptions.currency, baseCurrency, items, products, totals.taxableAmount]);
  const billItems = useMemo(
    // (review) only while GST is charged, as in computeInvoiceTotals.
    // v1.10.90 - with each line's Your fields cleaned and its print snapshot (lineFields.js).
    () => withLineFields(spreadBillDiscount(items, { invoiceDiscountBeforeGst: !!discBeforeGst && showGST, invoiceDiscountValue: discValue, invoiceDiscountType: discType }, !showGST || taxInclusive), lineDefs),
    [items, discBeforeGst, discValue, discType, showGST, taxInclusive, lineDefs],
  );

  // v1.10.83 - exports and SEZ supplies under a LUT (Settings › Company).
  // A new invoice ticks "under LUT" by itself when the business's saved LUT
  // covers the invoice date's financial year, until the user changes the tick
  // (lutManual). A saved invoice opened for editing keeps its own choice. The
  // LUT's ARN and year are copied onto the invoice so a later LUT never
  // changes what an old invoice prints.
  const lutEligible = !!showGST && isExportOrSez({ profile, client, details });
  const lutDefault = lutCoversDate(profile, details?.invoiceDate);
  const lutLocked = !!editingBill && !editingBill._isDuplicate;
  useEffect(() => {
    if (!lutEligible || lutLocked) return;
    setInvoiceOptions(prev => {
      const isLUT = prev.lutManual ? !!prev.isLUT : lutDefault;
      const lutArn = isLUT ? normaliseLutArn(profile?.lutArn) : '';
      const lutFy = lutArn ? (profile?.lutFy || '') : '';
      if (!!prev.isLUT === isLUT && (prev.lutArn || '') === lutArn && (prev.lutFy || '') === lutFy) return prev;
      return { ...prev, isLUT, lutArn, lutFy };
    });
    // The invoice's own LUT fields are deps too: a draft restored after the
    // first run (or made before the LUT was saved) is brought in line. The
    // update returns prev once it agrees, so this settles in one pass.
  }, [lutEligible, lutDefault, lutLocked, profile?.lutArn, profile?.lutFy, invoiceOptions.isLUT, invoiceOptions.lutArn, invoiceOptions.lutFy, invoiceOptions.lutManual]);
  const toggleLut = (on) => setInvoiceOptions(prev => {
    const lutArn = on ? normaliseLutArn(profile?.lutArn) : '';
    return { ...prev, lutManual: true, isLUT: on, lutArn, lutFy: lutArn ? (profile?.lutFy || '') : '' };
  });

  // v1.10.24 — Compute available client credit from prior overpayments.
  // Excludes the bill we're editing (that would double-count our own
  // in-progress creditToApply state). `available` is the FIFO-orderable
  // total; `sources` powers the auditable "from Bill A/2026-27/00X" trail.
  const clientCredit = useMemo(() => {
    if (!client?.name?.trim()) return { available: 0, sources: [] };
    const otherBills = editingBill
      ? allBillsForCredit.filter(b => b.id !== editingBill.id)
      : allBillsForCredit;
    return getClientCredit(client.name, otherBills, profile);
  }, [client?.name, allBillsForCredit, editingBill, profile]);

  // Auto-apply once per client change when the setting is on. Uses a
  // ref-tracked "last seen client" so subsequent item edits (which move
  // totals.total up and down) don't blow away a user's manual override.
  const lastAutoAppliedClient = useRef(null);
  useEffect(() => {
    if (editingBill) return;
    if (!invoiceOptions.autoApplyClientCredit) {
      lastAutoAppliedClient.current = null;
      return;
    }
    const name = client?.name?.trim() || '';
    if (!name || lastAutoAppliedClient.current === name) return;
    lastAutoAppliedClient.current = name;
    const cap = Math.min(clientCredit.available, Number(totals.total) || 0);
    setCreditToApply(cap > 0.005 ? cap : 0);
  }, [client?.name, clientCredit.available, invoiceOptions.autoApplyClientCredit, editingBill]);

  // Warn when the seller's state is missing for Indian GST invoices — without it, the
  // interstate detection silently defaults to intrastate (CGST+SGST) which is a real money bug.
  useEffect(() => {
    const isIndia = (profile?.country || 'India') === 'India';
    if (!isIndia || !showGST) return;
    if (!profile?.state && client?.state) {
      const key = `gst_stateWarning_${profile?.businessName || 'profile'}`;
      if (!sessionStorage.getItem(key)) {
        toast('Set your business State in Settings — required for correct CGST/SGST vs IGST split.', 'warning');
        sessionStorage.setItem(key, '1');
      }
    }
  }, [profile?.state, profile?.country, profile?.businessName, client?.state, showGST]);

  // v1.10.7 — audit H14: handlers wrapped in useCallback so the memoized
  // LineItem below sees stable references and only re-renders the ROW
  // that actually changed. Prior code created new function identities
  // every render → every keystroke re-rendered EVERY line item.

  // #140 - Length / Width / pieces / rounding / manual amount of a size line.
  const handleSizeChange = useCallback((id, patch) => {
    if ('step' in patch) rememberSizeStep(patch.step);
    setItems(prev => prev.map(item => (item.id === id && item.size
      ? changeSize(item, patch)
      : item)));
  }, []);

  // #140 - an RFT line's measure, lines or typed value; the quantity follows
  // from the size lines in the effect below, after any change to them.
  const handleRftChange = useCallback((id, patch) => {
    setItems(prev => prev.map(item => (item.id === id && item.rft ? { ...item, rft: { ...item.rft, ...patch } } : item)));
  }, []);
  useEffect(() => { setItems(prev => withRftLines(prev)); }, [items]);
  // The Sq.ft lines an RFT line can tick; only RFT rows get it (memo).
  const hasRft = items.some((i) => i.rft);
  const sizeLines = useMemo(() => (hasRft ? rftSources(items).map((i) => ({
    id: i.id,
    label: `${i.name || `Line ${items.indexOf(i) + 1}`} (${sizeSqft(i.size)} sq.ft${perimeterRft(i.size) ? `, ${perimeterRft(i.size)} rft` : ''})`,
  })) : []), [items, hasRft]);

  // v1.10.85 - the saved client this invoice is for (credit limit, price
  // level); their level only counts while Price levels is switched on.
  const savedClientNow = useMemo(() => findSavedClient(savedClients, selectedClientId, client.name), [savedClients, selectedClientId, client.name]);
  const clientLevel = activePriceLevels().some((l) => l.id === savedClientNow?.priceLevel) ? savedClientNow.priceLevel : '';
  // v1.10.88 - under a picked product: the rate this client was last billed
  // for it (lineHints.js), worked out once per product and unit on the bill.
  const lastBilledKey = items.filter((i) => i.productId).map((i) => `${i.productId}|${i.unit || ''}`).join('\n');
  const lastBilledMap = useMemo(() => {
    const out = {};
    if (!client?.name?.trim() || readOnlyDoc) return out;
    for (const key of new Set(lastBilledKey.split('\n').filter(Boolean))) {
      const [productId, unit] = key.split('|');
      const hit = lastBilledRate({ bills: allBillsForCredit, clientName: client.name, productId, unit, currency: invoiceOptions.currency || baseCurrency,
        taxInclusive, excludeId: editingSaved ? editingBill.id : null, profile });
      if (hit) out[key] = hit;
    }
    return out;
  }, [lastBilledKey, allBillsForCredit, client?.name, readOnlyDoc, invoiceOptions.currency, baseCurrency, taxInclusive, editingSaved, editingBill, profile]);
  // v1.10.90 (#312) - the past sale prices of the picked products: one pass
  // over the bills already loaded when a product or unit changes (not per
  // keystroke), then this client's first. Off-switch: Settings, Features.
  const pastPricesOn = isModuleEnabled('pastPrices', getEnabledModules());
  const priceHistory = useMemo(() => (pastPricesOn && !readOnlyDoc ? salePriceHistory({ bills: allBillsForCredit, keys: lastBilledKey.split('\n').filter(Boolean),
    currency: invoiceOptions.currency || baseCurrency, taxInclusive, excludeId: editingSaved ? editingBill.id : null, profile }) : null),
  [pastPricesOn, readOnlyDoc, allBillsForCredit, lastBilledKey, invoiceOptions.currency, baseCurrency, taxInclusive, editingSaved, editingBill, profile]);
  const pastPricesMap = useMemo(() => {
    const out = {};
    for (const [key, sales] of priceHistory || []) if (sales.length) out[key] = recentPrices(sales, client.name);
    return out;
  }, [priceHistory, client.name]);
  // ...and the stock left: what the saved invoice being edited took out is put back.
  const appliedOnOpen = useMemo(() => (editingSaved ? appliedStock(editingBill) : null), [editingSaved, editingBill]);

  const handleItemChange = useCallback((id, field, value) => {
    // #143 / #140 - a unit change can make the line NA (no quantity) or a
    // Sq.ft size line, or turn a size line back (see itemWithUnit).
    // v1.10.85 (#148) - on a product with a second unit, picking Box bills by
    // the box (stock counts 12 per box) at the box price; back to Pcs, the piece
    // price. Any unit change drops the box factor first (lineInUnit).
    // A new name typed on a box line drops the box factor (it is another item).
    const change = (item) => {
      if (field === 'name' && lineFactor(item) !== 1) return { ...lineInUnit(item, null, item.unit), name: value };
      // v1.10.87 (review) - a discount typed by hand is the user's (no product mark).
      if (field === 'discount' || field === 'discountType') return { ...item, [field]: value, discountFromProduct: undefined };
      // v1.10.90 (#311) - a part return keeps only as many serials as go back (the others are offered under the box).
      if (field === 'quantity' && invoiceType === 'credit-note' && item.serialNo) return { ...item, quantity: value, serialNo: serialsForQty(item.serialNo, value) };
      if (field !== 'unit') return { ...item, [field]: value };
      const p = item.productId && products.find((x) => x.id === item.productId);
      // The client's level price, when the product has one for that level.
      const levelPrice = p && clientLevel ? Number(p.levelPrices?.[clientLevel]) || null : null;
      return itemWithUnit(lineInUnit(item, p && hasAltUnit(p) ? p : null, value, { levelPrice }), value, { sizeOn: sizeBillingOn(), step: lastSizeStep() });
    };
    setItems(prev => prev.map(item => item.id === id ? change(item) : item));
    if (field === 'name') {
      setProductSearch({ itemId: id, query: value });
    }
  }, [products, clientLevel, invoiceType]);

  // The line a product makes. v1.10.85 (#137) - shared by picking it from the
  // suggestions and by scanning its barcode, so both fill the same fields.
  const productLine = (item, product) => ({
    // #148 - lineInUnit with no product drops a box factor left from before.
    ...itemWithUnit(lineInUnit(item, null, item.unit), product.unit || item.unit || 'Nos', { sizeOn: sizeBillingOn(), step: lastSizeStep() }),
    name: product.name,
    hsn: product.hsn || '',
    // v1.10.29 — Prefer sellingPrice for sales invoices (falls back to
    // legacy `rate` for pre-v1.10.29 products).
    rate: priceForLevel(product, clientLevel), // v1.10.85 - or the client's level price
    taxPercent: product.taxPercent ?? defaultTaxRate,
    // v1.10.84 - nil-rated / exempt / non-GST, for GSTR-1 Table 8.
    gstTreatment: product.gstTreatment || '',
    productId: product.id,
    ...kitLineFields(product), // v1.10.88 (#244) - a kit's items leave stock, not the kit
    isCharge: false, // a product picked on the delivery line makes it a product line
    // v1.10.86 - (#189, #192) the product's MRP comes along (editable on the line).
    mrp: Number(product.mrp) > 0 ? Number(product.mrp) : '',
    // v1.10.87 (#219) - the product's default discount, if the line has none typed yet.
    ...lineDiscountFromProduct(item, product),
    // v1.10.88 (#229) - the batch that expires first (FEFO); its MRP if it has one.
    ...(batchRows ? (tracksBatches(product) ? lineWithBatch({}, pickBatch(batchRows.get(product.id))) : { batch: undefined, expiry: undefined }) : {}),
    // v1.10.90 - the product's values fill the line's empty Your fields (a new snapshot prints).
    ...(lineDefs.some((f) => f.fromProduct) ? {
      custom: fillFromProduct(lineDefs, item.custom, product, item.productId ? products.find((p) => p.id === item.productId) : null),
      printFields: undefined,
    } : {}),
  });
  // v1.10.87 (#219) - a default discount must be seen: the Discount column comes on.
  const showDiscountFor = (product) => {
    if (lineDiscountFromProduct({}, product).discount) setInvoiceOptions(prev => (prev.showDiscount ? prev : { ...prev, showDiscount: true }));
  };
  const selectProduct = useCallback((itemId, product) => {
    setItems(prev => prev.map(item => item.id === itemId ? productLine(item, product) : item));
    setProductSearch({ itemId: null, query: '' });
    showDiscountFor(product);
  }, [countryTaxRates, clientLevel, batchRows, lineDefs, products]);
  // v1.10.88 - "Only N left in batch X." under a sale or challan line that
  // takes more than its batch has (this bill counted back). Never blocks.
  const batchWarnings = useMemo(() => (batchRows && [...SALES_INVOICE_TYPES, 'delivery-challan'].includes(invoiceType)
    ? batchShortfalls(items, (id) => batchRows.get(id)) : {}), [batchRows, invoiceType, items]);
  // v1.10.88 (#229) - a batch picked by hand; an expired one needs a yes
  // (except on a credit note: expired goods can come back).
  const pickLineBatch = useCallback(async (itemId, row) => {
    if (row && !row.unbatched && isExpired(row.expiry) && invoiceType !== 'credit-note' && !await confirmAction({
      title: 'This batch has expired',
      message: `Batch ${row.batch} expired at the end of ${expiryText(row.expiry)}. Sell it anyway?`,
      confirmLabel: 'Sell anyway', cancelLabel: 'Go back', tone: 'warning',
    })) return;
    setItems(prev => prev.map(item => item.id === itemId ? lineWithBatch(item, row) : item));
  }, [invoiceType]);

  // v1.10.85 (#183) - a line whose name is none of the saved products (only
  // once there are products, and never the delivery-charges line). A hint, not
  // a block: one-off items are fine.
  const productNames = useMemo(() => new Set(products.map((p) => String(p.name || '').trim().toLowerCase())), [products]);
  const isUnknownItem = (item) => products.length > 0 && !item.isCharge && !item.productId
    && String(item.name || '').trim().length > 1 && !productNames.has(String(item.name).trim().toLowerCase());
  // (review) a SAC code (99...) saves a service, not goods; one save at a time
  // and a fresh look at Products first, so a double click makes no twin. The
  // line is not linked to it: this invoice moves no stock of a product that
  // has none entered (products picked from now on are linked as usual).
  // v1.10.88 - "Save it to Products" opens a small window (SaveLineProduct)
  // to check the details and add the stock in hand and the purchase price.
  const [lineToSave, setLineToSave] = useState(null);
  const [savingLine, setSavingLine] = useState(false);
  const saveLineAsProduct = useCallback((item) => setLineToSave(item), []);
  const saveLineProduct = async (f) => {
    if (savingLine) return;
    if (!f.name) { toast('Type a name for the product', 'warning'); return; }
    setSavingLine(true);
    try {
      const latest = await getAllProducts();
      if (latest.some((p) => String(p.name || '').trim().toLowerCase() === f.name.toLowerCase())) {
        setProducts(latest);
        setLineToSave(null);
        toast(`${f.name} is already in Products`, 'info');
        return;
      }
      const rate = Number(f.rate) || 0;
      const saved = await saveProduct({ name: f.name, hsn: String(f.hsn || '').trim(), unit: f.unit || 'Nos',
        sellingPrice: rate, rate, taxPercent: Number(f.taxPercent) || 0, kind: f.service ? 'service' : 'goods',
        purchasePrice: Number(f.purchasePrice) || 0,
        // Blank stock: not counted (as on the Products form).
        ...(!f.service && String(f.stock).trim() !== '' && Number(f.stock) >= 0 ? { stock: Number(f.stock) } : {}),
        ...(Number(lineToSave?.mrp) > 0 ? { mrp: Number(lineToSave.mrp) } : {}) }); // v1.10.86 - (#189)
      setProducts(await getAllProducts());
      setLineToSave(null);
      toast(`${saved.name} saved to Products`, 'success');
    } catch { toast('Could not save it to Products.', 'error'); }
    finally { setSavingLine(false); }
  };

  const getProductSuggestions = useCallback((itemId) => {
    if (productSearch.itemId !== itemId || !productSearch.query.trim()) return [];
    const q = productSearch.query.toLowerCase();
    // #137 - the product whose barcode this is comes first (Enter picks it):
    // only with Barcodes on, and not when a product is called exactly that.
    const exactName = products.some(p => (p.name || '').trim().toLowerCase() === q.trim());
    const hit = isModuleEnabled('barcodes', getEnabledModules()) && !exactName ? findByBarcode(products, productSearch.query) : null;
    const list = products.filter(p => p !== hit && (
      p.name?.toLowerCase().includes(q) || p.hsn?.toLowerCase().includes(q)
    ));
    // v1.10.85 (#182) - up to 50 in a scrolling list (it was the first 5, so
    // similar names could not be reached); names starting with what was typed first.
    const starts = (p) => ((p.name || '').toLowerCase().startsWith(q) ? 0 : 1);
    list.sort((a, b) => starts(a) - starts(b));
    // v1.10.88 (#244) - a kit shows how many its items' stock allows.
    return (hit ? [hit, ...list] : list).slice(0, 50).map(p => (isKit(p) ? { ...p, stock: kitAvailable(p, products) ?? undefined } : p));
  }, [productSearch.itemId, productSearch.query, products]);

  // v1.10.77 (#87) - one delivery-charges line per invoice (see deliveryChargeLine).
  const hasDeliveryCharge = items.some((i) => i.isCharge);
  // v1.10.83 - a services invoice (the freelancer type starts in it) shows only
  // what services need: no delivery charges, ship-to or dispatch boxes, no unit
  // column unless the unit is printed, and the whole-bill discount behind a click.
  const servicesMode = (invoiceOptions.invoiceMode || 'goods') === 'services';
  const [wholeDiscountOpen, setWholeDiscountOpen] = useState(false);
  const [detailsAll, setDetailsAll] = useState(false);
  const detailsUsed = useMemo(() => usedDetailFields(allBillsForCredit), [allBillsForCredit]);
  const extrasUsed = useMemo(() => usedLineExtras(allBillsForCredit), [allBillsForCredit]);
  const showsExtra = (key) => lineExtraShown(key, { own: invoiceOptions.lineExtras, typeId: getBusinessType(), services: servicesMode, used: extrasUsed });
  const anyLineDiscount = items.some((i) => Number(i.discount) > 0);
  // v1.10.90 (#276) - not on a sales order: its challans and invoice split the quantities.
  const freeOnLines = freeQtyOn() && !servicesMode && invoiceType !== 'sales-order';
  const serialOnLines = showsExtra('serial'); // v1.10.90 (#319)
  // v1.10.90 (#311) - IMEI / serial stock for the lines (not on a credit note
  // or a saved bill only viewed): this bill itself is left out.
  const serialIdx = useSerialStock(allBillsForCredit, savedId, invoiceType !== 'credit-note' && !readOnlyDoc && !servicesMode);
  const serialCounts = useMemo(() => serialCountsOn(items), [items]);
  // v1.10.90 (#311) - a credit note: each line's serials on the invoice it is against (by line id), to pick from.
  const cnFromSerials = useMemo(() => {
    const ref = String(details.originalInvoiceRef || '').trim().toLowerCase();
    if (invoiceType !== 'credit-note' || !ref) return null;
    const inv = allBillsForCredit.find((b) => b.invoiceType !== 'credit-note' && String(b.invoiceNumber || '').trim().toLowerCase() === ref);
    return inv ? new Map((inv.data?.items || []).filter((it) => it.serialNo).map((it) => [it.id, it.serialNo])) : null;
  }, [invoiceType, details.originalInvoiceRef, allBillsForCredit]);
  const addDeliveryCharge = () => {
    if (hasDeliveryCharge) return;
    setItems((prev) => [...prev, deliveryChargeLine(prev)]);
  };

  // An empty line. Default unit depends on whether this invoice is for goods
  // or services — freelancers and consultants get 'Hrs' by default,
  // retailers/manufacturers get 'Nos'. The dropdown still shows the user's
  // last-used unit if they've overridden a previous row.
  const blankLine = (list) => ({
    id: Date.now().toString(), name: '', hsn: '', quantity: 1, rate: 0, discount: 0,
    unit: list.length > 0 && list[list.length - 1].unit ? list[list.length - 1].unit : getDefaultUnitForMode(invoiceOptions.invoiceMode),
    taxPercent: showGST ? defaultTaxRate : 0,
    cessPercent: 0,
  });

  // v1.10.85 (#137) - the Scan barcode box: the product goes on as a new line
  // (or the empty one), and the same code again adds 1 to its quantity.
  const barcodesOn = isModuleEnabled('barcodes', getEnabledModules());
  const scanBarcode = (code) => {
    const product = findByBarcode(products, code);
    if (!product) { toast(`No product has the barcode ${code}`, 'warning'); return; }
    setItems(prev => addScannedLine(prev, product, (line) => productLine(line, product), blankLine));
    showDiscountFor(product);
  };

  const addItem = () => {
    const line = blankLine(items);
    const newId = line.id;
    setItems(prev => [...prev, line]);
    // Move keyboard focus to the new row's Item box so users who
    // Tab to the Add Item button and press Enter don't have to grab the
    // mouse. requestAnimationFrame waits until React has actually rendered
    // the new row in the DOM before we try to find/focus it.
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-item-id="${newId}"] .line-item-name`); // #151: the Item box is a textarea since v1.10.83 - "input" found HSN
      if (el) el.focus();
    });
  };

  // Custom unit handler — prompts for a label, persists to localStorage, applies to current item.
  // v1.10.7 — useCallback for the LineItem memoization benefit.
  const handleAddCustomUnit = useCallback(async (itemId) => {
    const label = await promptAction({
      title: 'Add custom unit',
      message: 'Enter a short unit label. Saved for reuse across future invoices.',
      placeholder: 'e.g. Carat, Bundle, Bushel',
      confirmLabel: 'Add unit',
    });
    if (!label) return;
    const trimmed = label.trim();
    if (!trimmed) return;
    if (trimmed.length > 20) { toast('Unit name must be 20 characters or fewer', 'warning'); return; }
    const ok = addCustomUnit(trimmed);
    setUnits(getAllUnits());
    if (!ok) {
      toast(`Unit "${trimmed}" already exists or is reserved`, 'info');
    } else {
      toast(`Unit "${trimmed}" added`, 'success');
    }
    handleItemChange(itemId, 'unit', trimmed);
  }, [handleItemChange]);

  const handleRemoveCustomUnit = useCallback(async (label) => {
    if (!await confirmAction({
      title: `Remove custom unit "${label}"?`,
      message: 'Existing invoices keep this label unchanged. It just no longer appears in the unit dropdowns.',
      confirmLabel: 'Remove unit',
      tone: 'danger',
    })) return;
    removeCustomUnit(label);
    setUnits(getAllUnits());
    toast(`Removed custom unit "${label}"`, 'success');
  }, []);

  // v1.10.88 - a removed line can be put back: "Line removed · Undo" returns
  // it to the same place, while this invoice is still open (aliveRef).
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; });
  const aliveRef = useRef(true);
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const removeItem = useCallback((id) => {
    const list = itemsRef.current;
    const at = list.findIndex((item) => item.id === id);
    if (at < 0 || list.length <= 1) return; // an invoice keeps one line
    const line = list[at];
    setItems(prev => prev.length > 1 ? prev.filter(item => item.id !== id) : prev);
    const undo = () => {
      if (!aliveRef.current) return;
      setItems(prev => (prev.some((item) => item.id === id) ? prev : [...prev.slice(0, at), line, ...prev.slice(at)]));
    };
    toast(`Line ${at + 1} removed${String(line.name || '').trim() ? `: ${String(line.name).trim()}` : ''}`, 'info', 8000,
      [{ label: 'Undo', onClick: undo }]);
  }, []);

  // v1.10.88 - lines move by their grip: dragged, or Alt+Up / Alt+Down with it
  // focused. Only the order of `items` changes; each line keeps all its data.
  const placeLine = useCallback((id, slot) => {
    setItems(prev => placeAt(prev, prev.findIndex((item) => item.id === id), slot));
  }, []);
  const lineDrag = useLineDrag(placeLine);
  const moveLineBy = useCallback((id, step) => {
    setItems(prev => {
      const from = prev.findIndex((item) => item.id === id);
      return placeAt(prev, from, step > 0 ? from + step + 1 : from + step);
    });
    // React may move the row's box, which drops the focus: put it back.
    requestAnimationFrame(() => document.querySelector(`.line-item-row[data-item-id="${id}"] .line-item-grip`)?.focus());
  }, []);
  const lineDragMark = (id, idx) => {
    const d = lineDrag.drag;
    if (!d?.active) return '';
    if (d.id === id) return 'held';
    if (d.slot === idx) return 'drop-before';
    return d.slot === items.length && idx === items.length - 1 ? 'drop-after' : '';
  };

  // v1.10.89 - terms picked on a new invoice are what the next one starts with.
  // A saved invoice, copy or conversion changes only itself.
  const rememberTemplate = (id) => {
    if (savedOptions) return;
    setStartTermsId(id);
    setDefaultTermsId(id, optionsBiz.current || undefined).catch((err) => console.error('Terms choice not remembered:', err));
  };
  const handleTermsSelect = (templateId) => {
    setSelectedTermsId(templateId);
    setTermsLast('template');
    const tpl = termsTemplates.find(t => t.id === templateId);
    if (!tpl) return;
    setCustomTerms(tpl.content);
    rememberTemplate(tpl.id);
  };

  // v1.10.89 (maintainer: "custom terms any user can add and save for future")
  // - the terms typed here become a saved template, or update the one loaded.
  const loadedTerms = termsTemplates.find((t) => t.id === selectedTermsId);
  const termsUnsaved = htmlHasText(customTerms) && !termsTemplates.some((t) => t.content === customTerms);
  const keepTerms = async (tpl) => {
    try {
      const saved = await saveTermsTemplate({ ...tpl, content: customTerms });
      setTermsTemplates((prev) => (prev.some((t) => t.id === saved.id) ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved]));
      setSelectedTermsId(saved.id);
      setTermsLast('template');
      rememberTemplate(saved.id);
      toast(`Terms saved as "${saved.name}". Pick them under Load saved template on any invoice.`, 'success');
    } catch { toast('The terms could not be saved. Try again.', 'error'); }
  };
  const saveTermsAsNew = async () => {
    const typed = await promptAction({
      title: 'Save these terms',
      message: 'Give them a name, to pick them on any invoice later.',
      placeholder: 'e.g. My shop terms',
      confirmLabel: 'Save',
    });
    if (typed === null) return;
    const name = String(typed).trim();
    if (!name) { toast('Type a name to save the terms', 'warning'); return; }
    const same = termsTemplates.find((t) => String(t.name || '').trim().toLowerCase() === name.toLowerCase());
    if (same && !(await confirmAction({
      title: `Replace "${same.name}"?`,
      message: 'You already have terms with this name. Invoices already made keep their own terms.',
      confirmLabel: 'Replace', tone: 'warning',
    }))) return;
    await keepTerms(same || { name });
  };
  const startWithTheseTerms = async () => {
    try {
      await setDefaultTermsId(loadedTerms.id, optionsBiz.current || undefined);
      setStartTermsId(loadedTerms.id);
      toast(`New invoices start with "${loadedTerms.name}"`, 'success');
    } catch { toast('Could not save. Try again.', 'error'); }
  };

  // v1.10.88 - a client with Credit days (Client form): a new invoice for them
  // is due that many days after the invoice date, unless the due date was set
  // by hand on this invoice (dueByHand). A saved invoice keeps its due date.
  const dueByHand = useRef(false);
  const applyCreditDays = (cli) => {
    const days = Math.floor(Number(cli?.creditDays) || 0);
    if (days <= 0 || editingSaved || dueByHand.current) return;
    setDetails((prev) => ({ ...prev, dueDate: startDueDate(prev.invoiceDate || localToday(), { dueDays: days }) }));
  };

  // v1.10.90 (#265) - a new invoice takes the client's agent (none: cleared).
  const applyAgent = (cli) => {
    if (editingSaved || !isModuleEnabled('agents', getEnabledModules())) return;
    setDetails((prev) => ({ ...prev, ...agentFieldsOf(cli) }));
  };

  const selectSavedClient = (cli) => {
    // Spread the FULL client — earlier versions cherry-picked six fields
    // and silently dropped country/email/phone/isSEZ. Consequence: loading
    // an SEZ client via auto-complete cleared the SEZ flag, so the invoice
    // computed CGST+SGST instead of IGST → wrong tax on the filed return.
    setClient({
      name: cli.name || '',
      address: cli.address || '',
      city: cli.city || '',
      pin: cli.pin || '',
      state: cli.state || '',
      gstin: cli.gstin || '',
      country: cli.country || '',
      email: cli.email || '',
      phone: cli.phone || '',
      isSEZ: !!cli.isSEZ,
      isDeemedExport: !!cli.isDeemedExport,
      ...(cli.pan ? { pan: cli.pan } : {}), // v1.10.88 - TCS without a PAN (s.397(2))
      ...(cli.drugLicence ? { drugLicence: cli.drugLicence } : {}), // v1.10.89 (#277)
    });
    setSelectedClientId(cli.id);
    setShowClientSuggestions(false);
    applyCreditDays(cli);
    applyAgent(cli);
    // v1.9.1 — auto-apply per-client print preferences (if set on the client
    // record). Overrides invoice-level defaults for this session. Only fires
    // for NEW bills (not when editing) since editing bills keep saved options.
    //
    // v1.10.12 — reported: "one client is set with thermal invoice print,
    // others are also changing the preview". Root cause: prior code only
    // set a patch WHEN the client had a preference — so switching from
    // Client A (thermal) → Client B (no preference) left the thermal
    // setting sticky. Now we ALWAYS assign paperSize / currency /
    // clientAutoPrint to the new client's value OR the app default, so
    // client B resets to A4/INR cleanly.
    if (!editingBill) {
      setInvoiceOptions(prev => ({
        ...prev,
        // v1.10.33 — Was `cli.preferredPaperSize || 'a4'` which HARD-RESET
        // to A4 for every client without an explicit preference — wiping
        // out the user's globally saved default (e.g. someone who prints
        // every invoice on 80mm thermal would land back on A4 the moment
        // they picked a client). Now falls back to prev.paperSize so
        // globally-persisted choice sticks until the user changes it.
        ...clientPaperOptions(cli, prev),
        // v1.10.48 — Custom paper carries its dimensions in SEPARATE
        // fields, and prior code restored only `preferredPaperSize`. So a
        // client saved on 'custom' came back as 'custom' with no width —
        // and getPaperSize() defaults a missing custom width to 80mm,
        // whose `kind` is 'thermal'. Net effect: selecting that client
        // silently turned the invoice into an 80mm receipt. Restore the
        // dimensions with the size, falling back to the current values
        // rather than to getPaperSize's thermal default.
        // v1.10.83 - the client's saved currency, else theirs if abroad,
        // else the business's own. It used to keep the previous invoice's
        // currency, so after a USD invoice an Indian client was billed in USD.
        ...currencyPatch(prev, currencyForClient(cli, profile, { preferred: cli.preferredCurrency, lastForeign: prev.lastForeignCurrency })),
        // v1.10.5 — client-level auto-print override (see original comment).
        clientAutoPrint: !!cli.autoPrint,
      }));
    }
    toast(`Loaded client: ${cli.name}`, 'info');
  };

  // Open modal to add new client (pre-fill from current invoice fields)
  const openAddClientModal = () => {
    // v1.10.74 - pass country too; without it the modal fell back to the
    // business country and saving could overwrite the invoice's country.
    setModalClient({ name: client.name || '', address: client.address || '', city: client.city || '', pin: client.pin || '', state: client.state || '', gstin: client.gstin || '', country: client.country || '' });
    setIsEditingClient(false);
    setShowClientModal(true);
    setShowClientSuggestions(false);
  };

  // v1.10.84 (#129) - a whole number that matches a saved customer fills
  // them in at once; one that does not offers a name box to add them.
  const onPhoneChange = (value) => {
    setPhoneQuery(value);
    const found = findClientByPhone(savedClients, value);
    if (found && found.id !== selectedClientId) selectSavedClient(found);
  };
  const phoneIsNew = phoneDigits(phoneQuery).length >= 10 && !findClientByPhone(savedClients, phoneQuery);
  const addPhoneCustomer = async () => {
    if (!phoneIsNew) return;
    const data = newPhoneClient(phoneQuery, newPhoneName, profile, savedClients);
    try {
      await saveClient(data);
      const updated = await getAllClients();
      setSavedClients(updated);
      const saved = findClientByPhone(updated, data.phone);
      if (saved) selectSavedClient(saved);
      else setClient(prev => ({ ...prev, ...data }));
      setNewPhoneName('');
      toast(`Added customer: ${data.name}`, 'success');
    } catch {
      toast('Could not save the customer. Is the app still running?', 'error');
    }
  };

  // Open modal to edit existing saved client
  const openEditClientModal = (cli) => {
    setModalClient(cli);
    setIsEditingClient(true);
    setShowClientModal(true);
  };

  // Save from modal (add or update)
  const handleClientModalSave = async (formData) => {
    const data = { ...formData };
    if (isEditingClient && modalClient?.id) data.id = modalClient.id;
    await saveClient(data);
    const updated = await getAllClients();
    setSavedClients(updated);
    // Sync the invoice form with the FULL saved record — dropping
    // country/email/phone/isSEZ here was the SEZ tax bug.
    setClient({
      name: data.name || '',
      address: data.address || '',
      city: data.city || '',
      pin: data.pin || '',
      state: data.state || '',
      gstin: data.gstin || '',
      country: data.country || '',
      email: data.email || '',
      phone: data.phone || '',
      isSEZ: !!data.isSEZ,
      isDeemedExport: !!data.isDeemedExport,
      ...(data.pan ? { pan: data.pan } : {}), // v1.10.88 - TCS without a PAN (s.397(2))
      ...(data.drugLicence ? { drugLicence: data.drugLicence } : {}), // v1.10.89 (#277)
    });
    // v1.10.83 - a new client abroad gets their currency on a new invoice.
    if (!editingSaved) setCurrency(currencyForClient(data, profile, { preferred: data.preferredCurrency, lastForeign: invoiceOptions.lastForeignCurrency }));
    applyCreditDays(data);
    applyAgent(data);
    if (isEditingClient && modalClient?.id) {
      setSelectedClientId(modalClient.id);
      toast(`Client "${data.name}" updated!`, 'success');
    } else {
      const found = updated.find(c => clientKey(c.name) === clientKey(data.name) && !savedClients.some(old => old.id === c.id));
      if (found) setSelectedClientId(found.id);
      toast(`Client "${data.name}" saved!`, 'success');
    }
    setShowClientModal(false);
  };

  // v1.10.6 — audit L15. Small filter but cheap to memoize; keeps the
  // suggestion list identity stable across renders where neither
  // input matters (saves a downstream re-render of the suggestion
  // dropdown).
  const filteredClients = useMemo(() => {
    const q = client.name.trim().toLowerCase();
    if (!q) return savedClients;
    return savedClients.filter(cli => cli.name.toLowerCase().includes(q));
  }, [client.name, savedClients]);

  // Close suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (clientSuggestionsRef.current && !clientSuggestionsRef.current.contains(e.target) &&
          clientNameRef.current && !clientNameRef.current.contains(e.target)) {
        setShowClientSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // v1.10.90 - the client's Your fields to print under Bill to, taken from the
  // saved client when the invoice is saved. A saved invoice keeps its own; a
  // new one (a copy too) takes the client's as they are now.
  const clientWithPrintFields = (c, clientId, fresh) => {
    const saved = clientId ? savedClients.find((x) => x.id === clientId) : null;
    if (Array.isArray(c.printFields) && !(fresh && saved)) return c;
    const { printFields: _old, ...rest } = c;
    const printFields = printSnapshot(fieldsFor(fieldDefs, 'client', { businessKey: businessKeyOf(profile) }), saved?.custom);
    return printFields.length ? { ...rest, printFields } : rest;
  };
  const saveInvoiceToDBNow = async (skipStockDeduction = false, extraPatch = {}) => {
    if (readOnlyDoc) {
      toast(readOnlyByLogin ? NO_EDIT : editingBill.convertedTo
        ? `Already converted to ${editingBill.convertedTo}, so it is not changed. Use Duplicate to make a new one.`
        : 'A cancelled invoice is not changed. Undo the cancel on the Dashboard, or use Duplicate.', 'warning');
      return null;
    }
    // v1.10.90 - a field of yours that must be filled, or does not fit.
    const fieldProblem = firstProblem(invoiceDefs, invoiceValues(invoiceDefs, details));
    if (fieldProblem) { toast(fieldProblem, 'warning'); return null; }
    // Lazy counter reservation: if this is a NEW bill (no editingBill) and
    // the invoice number is still the peeked value, do the atomic increment
    // now. This means a mounted-but-cancelled form doesn't burn a counter
    // number → gapless sequences for CA-audited businesses.
    //
    // v1.9.0 — extraPatch lets callers stamp print-history fields
    // (printedCount + lastPrintedAt) at save time without needing to
    // pipe them through the entire bill state.
    let finalInvoiceNumber = details.invoiceNumber;
    let followTyped = null; // #145: a typed number the series follows after the save
    // v1.10.79 - a duplicate or a conversion is a new document too: it reserves
    // its number like a new invoice. It used to save under the number it only
    // peeked, without moving the counter, so the next conversion got the same
    // number and failed to save.
    const isNewDoc = !editingBill || !!editingBill._isDuplicate;
    if (isNewDoc && !numberReserved.current) {
      try {
        // v1.10.10 — honour user's per-type prefix override.
        const overridePrefix = customPrefixOf(invoiceType);
        const prefix = overridePrefix || INVOICE_TYPES[invoiceType]?.prefix || 'INV';
        const numOpts = { explicitPrefix: !!overridePrefix, invoiceType, businessKey: businessKeyOf(profile), invoiceDate: details.invoiceDate };
        // A number typed by hand (a paper bill book's next number) is kept. It
        // used to be replaced by the next counter number on the first save,
        // whatever was in the field. Only the number the editor filled in
        // itself (or none) takes the next counter number.
        const typed = String(details.invoiceNumber || '').trim();
        const ownNumber = !!typed && typed !== peekedNumber.current
          && typed !== await getNextInvoiceNumber(prefix, { ...numOpts, peek: true });
        if (!ownNumber) {
          finalInvoiceNumber = await getNextInvoiceNumber(prefix, numOpts);
          setDetails(prev => ({ ...prev, invoiceNumber: finalInvoiceNumber }));
        } else {
          // #145 - the next document carries on after a typed number that fits
          // the series and is ahead of it (a lower one leaves the series
          // alone). Only noted here: the counter moves once the save worked.
          const s = await typedNumberInSeries(typed, prefix, numOpts);
          if (s.n && s.n >= s.next) followTyped = s;
        }
        numberReserved.current = true;
      } catch { /* fall back to the peeked value; server will 409 if it collides */ }
    }

    // v1.10.18 — reported: "if i change bank account for the customer to one
    // bank then other also changed to that — it should show the bank was
    // selected at the time of making but it wont." Root cause: InvoicePreview
    // resolves the account via getAccountById(profile, selectedAccountId) at
    // render time. Only the id is stored on the bill; account details
    // (bankName, accountNumber, IFSC, UPI) come from the CURRENT profile at
    // render time. So editing "Bank A" in Settings retroactively rewrote
    // every historical invoice that had used Bank A. Fix: freeze the resolved
    // account into invoiceOptions.paymentAccountSnapshot at save time.
    // v1.10.19 — When the invoiceOptions already carry a snapshot AND its id
    // matches the current selection, KEEP it. This preserves the backfilled
    // snapshot for pre-v1.10.18 bills that get re-saved without a bank
    // change. Only re-snapshot from the live profile when the user
    // intentionally switched to a different account (id changed) or when
    // no prior snapshot exists.
    const priorSnapshot = invoiceOptions.paymentAccountSnapshot;
    // v1.10.89 (ERR-113) - no account picked by hand (the default one) keeps it
    // too: saving again stored today's bank details while the PDF printed the old.
    const priorMatchesSelection = priorSnapshot && (!invoiceOptions.selectedAccountId || priorSnapshot.id === invoiceOptions.selectedAccountId);
    const snapAccount = priorMatchesSelection
      ? priorSnapshot
      : getAccountById(profile, invoiceOptions.selectedAccountId);
    // v1.10.86 - what new invoices start with is a setting, not this bill's.
    const { tdsRecorded, [START_KEY]: _start, ...optionsOwn } = invoiceOptions;
    // v1.10.88 - no design of its own (Print & PDF "Stop using it" cleared the
    // invoice-screen one): it keeps the Print & PDF design it was made with, so
    // changing that later never changes how this invoice prints.
    const invoiceOptionsWithSnapshot = { ...optionsOwn, gstSplit, pdfStyle: optionsOwn.pdfStyle || getPrintSettings().pdfTemplate || 'classic', ...(isIssuedInvoice && tdsRecorded ? { tdsRecorded } : {}), paymentAccountSnapshot: snapAccount || null };

    // v1.10.24 — Plan client-credit application. If the user chose to
    // apply any credit on this invoice (via the banner in the Billed To
    // section), compute the dual-entry patches now: a `credit-applied`
    // payment on this bill + `credit-transferred-out` entries on the
    // source overpaid bills. Both are applied inside the try/catch
    // below so a save failure doesn't leave the source bills half-updated.
    const creditPlan = (!editingBill && creditToApply > 0.005 && SALES_INVOICE_TYPES.includes(invoiceType)) // v1.10.90 (#304) - only a sale is paid
      ? planCreditApplication(client.name, allBillsForCredit, creditToApply, finalInvoiceNumber, profile)
      : null;

    // v1.10.41 — Payment-preservation guard. Reported: user recorded
    // a payment on the Dashboard while an editor tab still had the
    // pre-payment `editingBill` cached; when the editor was later
    // saved (e.g. printed, marked, or manually saved), the stale
    // editingBill.payments overwrote the server copy and the
    // payment vanished from the invoice while the receipt file
    // survived on disk. Fix: for edits, fetch the latest server
    // bill first and union any payments (by receiptNo, or by
    // amount+date+mode fingerprint for older records) that
    // aren't already in editingBill's copy. Non-fatal on network
    // error — worst case reverts to old behaviour, and the
    // Dashboard reconciliation pass catches it on next load.
    // v1.10.77 (#86) - a duplicate or a conversion is a NEW invoice: it starts
    // unpaid. It used to copy the original's payments (and, through the fetch
    // below, any paid on the original later), so a converted quotation could
    // come out as Paid.
    const ownBill = !!editingBill && !editingBill._isDuplicate;
    const priorId = savedId.current;
    const renameFrom = priorId && priorId !== finalInvoiceNumber ? priorId : null;
    // A rename saves under the new number, then removes the old copy. The
    // server refuses to remove a bill whose credit paid another invoice, which
    // left two live copies (the sale counted twice). Stop before saving.
    if (renameFrom) {
      let usedBy = null;
      try {
        usedBy = (await getAllBills()).find((b) => b.id !== renameFrom && (b.payments || b.data?.payments || [])
          .some((p) => p?.mode === 'credit-applied' && ((p.creditSourceBillIds || []).includes(renameFrom) || p.creditNoteId === renameFrom))); // v1.10.90 (#304) - or a credit note used on it
      } catch { /* the server's own check still stands */ }
      if (usedBy) {
        toast(`${renameFrom} can't be renumbered: its credit paid ${usedBy.invoiceNumber || usedBy.id}. Keep the number ${renameFrom}.`, 'error', 8000);
        return null;
      }
    }
    // v1.10.85 (#185) - the "Received now" payment saved before is left out
    // here and added back below as it is now (or not at all, once cleared).
    const ownNowId = receivedPay.current?.id || null;
    const ownSplitId = splitPay.current?.id || null; // v1.10.90 (#284)
    const seedPayments = withReceivedNow(withReceivedNow(ownBill ? editingBill.payments : [], ownNowId, null), ownSplitId, null);
    // Also for a NEW bill once it is saved: its stored copy holds the client
    // credit applied on the first save (and any payment recorded since). A
    // later save started from no payments and wiped them.
    if (priorId) {
      try {
        const serverBills = await getAllBills();
        const fresh = serverBills.find(b => b.id === priorId);
        const freshPayments = Array.isArray(fresh?.payments) ? fresh.payments : [];
        for (const fp of freshPayments) {
          const dup = seedPayments.some(p =>
            (fp.receiptNo && p.receiptNo === fp.receiptNo)
            || (fp.id && p.id === fp.id)
            || (Math.abs((Number(p.amount) || 0) - (Number(fp.amount) || 0)) < 0.005
                && p.date === fp.date
                && (p.mode || '') === (fp.mode || ''))
          );
          if (!dup && !(ownNowId && fp.id === ownNowId) && !(ownSplitId && fp.id === ownSplitId)) seedPayments.push(fp);
        }
      } catch { /* non-fatal — reconciliation pass will catch it */ }
    }
    if (creditPlan) seedPayments.push(...creditPlan.targetEntries); // v1.10.90 (#304) - and one per credit note used
    // v1.10.85 (#185) - offered only on a sale that had no payments when it
    // was opened (those are shown, not changed, here). Its date is the
    // invoice date.
    const nowBase = canReceiveNow
      ? receivedNowPayment({ id: ownNowId, amount: receivedNow.amount, mode: receivedNow.mode, date: details.invoiceDate, recordedAt: receivedPay.current?.recordedAt })
      : null;
    // v1.10.86 (#202) - its receipt takes the next number of the RCP series,
    // reserved once (the first save with the amount) and kept on re-saves.
    const nowPayment = !nowBase ? null
      : ownNowId ? (receivedPay.current?.receiptNo ? { ...nowBase, receiptNo: receivedPay.current.receiptNo } : nowBase)
        : await withNextReceiptNo(nowBase, () => reserveReceiptNo(profile));
    if (nowPayment) seedPayments.push(nowPayment);
    // v1.10.90 (#284) - the second part of a split, the same way.
    const splitBase = canReceiveNow && splitNow.shown
      ? receivedNowPayment({ id: ownSplitId, amount: splitNow.amount, mode: splitNow.mode, date: details.invoiceDate, recordedAt: splitPay.current?.recordedAt })
      : null;
    const splitPayment = !splitBase ? null
      : ownSplitId ? (splitPay.current?.receiptNo ? { ...splitBase, receiptNo: splitPay.current.receiptNo } : splitBase)
        : await withNextReceiptNo(splitBase, () => reserveReceiptNo(profile));
    if (splitPayment) seedPayments.push(splitPayment);
    // Cleared (or no longer a sale): its receipt is removed once the bill
    // without the payment is saved (review: removed first, a refused save left
    // the payment on the saved bill with no receipt).
    const removeNowReceipt = ownNowId && !nowPayment ? ownNowId : '';
    const removeSplitReceipt = ownSplitId && !splitPayment ? ownSplitId : '';
    const seedPaidAmount = seedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    // v1.10.41 — Recompute status from the merged paid amount rather
    // than trusting editingBill.status. If a payment was recorded on
    // Dashboard while the editor was open (see comment above), that
    // stale status would still say 'unpaid' and this save would
    // downgrade a fully-paid invoice.
    // v1.10.76 (#80) - the server's copy of this bill once we know the number
    // is ours: its stock record is what has really been moved, even if this
    // editor was opened from an older copy (a page refresh, another tab).
    const isIssued = !!editingBill && !editingBill._isDuplicate;
    let serverCopy = null;
    if (isIssued || hasBeenSaved.current) {
      try { serverCopy = (await getAllBills()).find((b) => b.id === (renameFrom || finalInvoiceNumber)) || null; } catch { /* treated as not saved yet */ }
    }
    const stockFrom = serverCopy ? appliedStock(serverCopy) : stockStart.current;
    // v1.10.76 - editing a cancelled invoice keeps it cancelled. It used to come
    // back as Unpaid: into totals and GST returns again, and now stock too.
    const keepCancelled = isIssued && (serverCopy?.status || editingBill.status) === 'cancelled';
    // Paid once the payments cover the total less any TDS the client deducts.
    // v1.10.90 (#303) - less the GST TDS / TCS recorded on its receipts.
    const keptGstCredits = ownBill ? (serverCopy?.gstCredits || editingBill.gstCredits) : undefined;
    const computedStatus = paymentStatusFor({ totalAmount: totals.total, data: { totals }, gstCredits: keptGstCredits }, seedPaidAmount);
    // Preserve 'overdue' when nothing is paid — otherwise trust the
    // freshly computed status.
    const seedStatus = keepCancelled ? 'cancelled' : (computedStatus === 'unpaid' && ownBill && editingBill.status === 'overdue')
      ? 'overdue'
      : computedStatus;

    // v1.10.86 (#202) - a typed name that is a saved client's (case and
    // spaces aside) is that client, as if picked from the list: the bill gets
    // their exact name, so it never starts a second ledger for them.
    const linkedClient = !selectedClientId ? findSavedClient(savedClients, null, client.name) : null;
    const billClient = linkedClient && linkedClient.name !== client.name ? { ...client, name: linkedClient.name } : client;
    if (linkedClient) {
      setSelectedClientId(linkedClient.id);
      if (billClient !== client) setClient(billClient);
    }
    // v1.10.87 (#230) - kept from the first save (the server keeps it too).
    const ownTime = editingBill && !editingBill._isDuplicate && !editingBill._convertToType;
    const billCreatedAt = createdAt || serverCopy?.createdAt || (ownTime ? undefined : new Date().toISOString());
    const bill = {
      id: finalInvoiceNumber,
      clientName: billClient.name,
      ...(billCreatedAt ? { createdAt: billCreatedAt } : {}),
      invoiceNumber: finalInvoiceNumber,
      invoiceDate: details.invoiceDate,
      invoiceType,
      currency: invoiceOptions.currency || 'INR',
      totalAmount: totals.total,
      // v1.10.1 — was `cgst + sgst + igst` which omitted UTGST and cess.
      // Reports treated cess as revenue for tobacco/auto/coal sellers.
      totalTaxAmount: totals.totalTaxAmount ?? (totals.cgst + totals.sgst + (totals.utgst || 0) + totals.igst + (totals.cess || 0)),
      status: seedStatus,
      paidAmount: seedPaidAmount,
      payments: seedPayments,
      // Preserve any pre-existing print history + carry through the patch
      printedCount: extraPatch.printedCount ?? (ownBill ? editingBill.printedCount : 0) ?? 0,
      lastPrintedAt: extraPatch.lastPrintedAt ?? (ownBill ? editingBill.lastPrintedAt : null) ?? null,
      // Kept from the saved bill: rebuilt from scratch, they used to be lost.
      ...(keepCancelled ? { cancelledAt: serverCopy?.cancelledAt || editingBill.cancelledAt || null } : {}),
      ...(isIssued && (serverCopy?.convertedTo || editingBill.convertedTo) ? { convertedTo: serverCopy?.convertedTo || editingBill.convertedTo } : {}),
      // v1.10.83 (#111) - kept: the bill is rebuilt from scratch here, and an
      // IRN imported on the Dashboard while this editor was open is on the
      // server copy.
      ...((serverCopy?.einvoice || einvoice) ? { einvoice: serverCopy?.einvoice || einvoice } : {}),
      // v1.10.83 - the "TDS certificate received" tick from Reports › TDS & TCS.
      ...(ownBill && (serverCopy?.tdsCertificate || editingBill.tdsCertificate) ? { tdsCertificate: true } : {}),
      // v1.10.90 (#303) - GST TDS / TCS recorded on its receipts.
      ...(keptGstCredits ? { gstCredits: keptGstCredits } : {}),
      // v1.10.90 - what Your fields print is kept (printFields). A new
      // invoice takes it now; a saved one keeps its own (the boxes renew it
      // when typed in), so renaming or deleting a field later does not change it.
      data: { profile, client: clientWithPrintFields(billClient, linkedClient?.id || selectedClientId, isNewDoc),
        details: { ...details, ...invoiceFieldsPatch(invoiceDefs, details), ...(!isNewDoc && Array.isArray(details.printFields) ? { printFields: details.printFields } : {}), invoiceNumber: finalInvoiceNumber }, items: billItems, totals, invoiceType, customTerms, customNotes, internalNote, extraSections, invoiceOptions: invoiceOptionsWithSnapshot, taxInclusive,
        termsPresetId, termsTemplateId: selectedTermsId,
        // A converted quotation/proforma/challan's stock moved to its invoice:
        // its own record stays empty, or a save would take the stock twice.
        stockApplied: isIssued && (serverCopy?.convertedTo || editingBill.convertedTo) ? {} : stockEffect(items, invoiceType, seedStatus) }
    };
    // Editing an existing bill → always overwrite. NEW bill on second-and-
    // later save this session → also overwrite (same invoice number, would
    // otherwise 409). NEW bill on first save → no overwrite, so a typo
    // hitting an existing invoice number gets caught by the server.
    // v1.10.79 - a duplicate or conversion is NEW on its first save. It used to
    // count as "editing", so saving it overwrote whatever invoice already had
    // that number: converting two quotations in a row replaced the first
    // invoice with the second.
    // A rename never overwrites: the new number must be free.
    const shouldOverwrite = !renameFrom && (!isNewDoc || hasBeenSaved.current);
    // The number this bill actually ended up under: the 409 retry below can
    // move it, and the recurring template + callers must use the real one.
    let savedNumber = bill.id;
    try {
      await saveBill(bill, { overwrite: shouldOverwrite });
      if (bill.createdAt && bill.createdAt !== createdAt) setCreatedAt(bill.createdAt);
      // #145 - saved under the typed number: the series carries on after it.
      // A big jump (a typo such as 1200 for 0120) is asked first, because the
      // counter never goes back down.
      if (followTyped) {
        const { key, n, next } = followTyped;
        const ok = n <= next + 50 || await confirmAction({
          title: `Carry on numbering after ${bill.id}?`,
          message: `That number is ${n - next + 1} ahead of your series. Yes: the next invoice gets number ${n + 1}, and the numbers in between are never used. No: this invoice keeps its number and the series carries on from ${next}.`,
          confirmLabel: 'Yes, carry on after it',
          cancelLabel: 'No, keep the series',
        });
        if (ok) await raiseInvoiceCounter(key, n).catch(() => {});
      }
      // v1.10.24 — Follow-up: write the `credit-transferred-out` entries
      // to each source overpaid bill. Sequential so a failure on any one
      // stops the chain (rare — same origin, same server, right after we
      // just succeeded on the primary save). If any patch does fail, the
      // primary bill still has the credit-applied entry; the source
      // bill's overpayment display just remains stale until it's edited.
      // Toast lets the user know.
      // v1.10.90 (#304) - also with only credit notes used (they need no patch).
      if (creditPlan) {
        try {
          for (const { updatedBill } of creditPlan.sourcePatches) {
            await saveBill(updatedBill, { overwrite: true });
          }
          const applied = creditPlan.amountApplied;
          const from = creditPlan.consumedFrom.map(c => c.invoiceNumber).join(', ');
          toast(`${formatCurrency(applied, invoiceOptions.currency || 'INR')} credit applied from ${from}`, 'success');
          // Refresh local bills list so the credit banner drops for next time.
          getAllBills().then(setAllBillsForCredit).catch(() => {});
          setCreditSaved((prev) => [...prev, ...creditPlan.targetEntries]);
          setCreditToApply(0);
        } catch (creditErr) {
          console.error('Source-bill credit patch failed:', creditErr);
          toast('Credit applied on this bill, but source bill update failed. Please review Client ledger.', 'warning');
        }
      }
      // v1.10.35 — Reported: "if user has selected thermal or any paper
      // size according to client it should always show that same auto or
      // else if user create new invoice and select thermal and if again
      // create new invoice with a4 pdf it should remember the choice and
      // next time show same so that if user change in new it won't
      // change that in older one".
      //
      // Behaviour:
      //  - Client selected: persist paperSize + currency + auto-print
      //    onto the client record so next invoice for that client
      //    defaults to the same choice.
      //  - No client selected: fall through to global default (already
      //    persisted via localStorage 'freegstbill_invoiceOptions' on
      //    every options change — see the useEffect around line 594).
      //  - Prior client-select code (~line 1131) reads cli.preferred*
      //    already, so this write-side fix closes the loop.
      // Fire-and-forget: don't block the save UX on a preference update.
      if (selectedClientId) {
        const cli = savedClients.find(c => c.id === selectedClientId);
        if (cli) {
          const { preferredPaperSize: nextPaperSize, preferredCustomPaperWidth: nextCustomW, preferredCustomPaperHeight: nextCustomH } = clientPaperPrefs(invoiceOptions);
          const nextCurrency = invoiceOptions.currency || 'INR';
          // v1.10.48 — Persist the custom dimensions too. Saving only the
          // paper-size KEY meant 'custom' round-tripped without its width,
          // and getPaperSize() reads a missing custom width as 80mm, i.e.
          // thermal. See the restore side in handleSelectClient.
          const changed = cli.preferredPaperSize !== nextPaperSize
            || cli.preferredCurrency !== nextCurrency
            || cli.preferredCustomPaperWidth !== nextCustomW
            || cli.preferredCustomPaperHeight !== nextCustomH;
          if (changed) {
            const updatedClient = {
              ...cli,
              preferredPaperSize: nextPaperSize,
              preferredCurrency: nextCurrency,
              preferredCustomPaperWidth: nextCustomW,
              preferredCustomPaperHeight: nextCustomH,
            };
            saveClient(updatedClient).then(() => {
              // Refresh the in-memory clients list so subsequent
              // handleSelectClient calls see the new preference.
              setSavedClients(prev => prev.map(c => c.id === cli.id ? updatedClient : c));
            }).catch(() => { /* non-blocking */ });
          }
        }
      }
      // Mark that the invoice has been persisted at least once — subsequent
      // saves (auto-save, Save & Leave, Save & Download) can safely overwrite.
      hasBeenSaved.current = true;
      isDirty.current = false; // v1.10.22 — successful save clears dirty flag
    } catch (err) {
      if (err?.status === 409 && renameFrom) {
        toast(`Invoice number ${bill.id} is already used by another invoice. This invoice is still saved as ${renameFrom}.`, 'error');
        return null;
      }
      if (err?.status === 409) {
        // v1.10.23 — reported (GH #16): "A bill with this invoice number
        // already exists" on create/update/status-change/add-payment. Root
        // cause: the atomic counter can lag behind the actual bills on
        // disk (backup restore, cross-tab save, hand-crafted bill numbers)
        // so `peek` returns an id that already exists → 409. Prior code
        // forced the user to hand-fix the number. Now: for a NEW bill,
        // retry with a fresh reservation, incrementing the counter until
        // we land on a truly unused number (capped at 1000 tries so a
        // pathological data state can't spin forever).
        if (isNewDoc && !shouldOverwrite) {
          const overridePrefix = customPrefixOf(invoiceType);
          const prefix = overridePrefix || INVOICE_TYPES[invoiceType]?.prefix || 'INV';
          let nextNum = bill.id;
          let success = false;
          // Each try moves the counter on for good, so this walks past a run of
          // numbers taken by a CSV import or a restore once, then never again.
          // ponytail: one local request pair per taken number; fine up to ~1000.
          for (let i = 0; i < 1000; i++) {
            try {
              nextNum = await getNextInvoiceNumber(prefix, { explicitPrefix: !!overridePrefix, invoiceType, businessKey: businessKeyOf(profile), invoiceDate: details.invoiceDate });
              const retryBill = { ...bill, id: nextNum, invoiceNumber: nextNum };
              retryBill.data = { ...retryBill.data, details: { ...retryBill.data.details, invoiceNumber: nextNum } };
              await saveBill(retryBill, { overwrite: false });
              success = true;
              savedNumber = nextNum;
              // Push the new number back into the form so the preview + any
              // subsequent save operate on the resolved id.
              setDetails(prev => ({ ...prev, invoiceNumber: nextNum }));
              hasBeenSaved.current = true;
              isDirty.current = false;
              if (nextNum !== bill.id) {
                toast(`Invoice number ${bill.id} was already used — saved as ${nextNum} instead.`, 'info');
              }
              break;
            } catch (retryErr) {
              if (retryErr?.status !== 409) throw retryErr;
              // else: number still taken, loop and try again with next counter.
            }
          }
          if (!success) {
            toast(`Could not find a free invoice number after 1000 attempts. Please change the number manually.`, 'error');
            return null;
          }
        } else {
          toast(`Invoice number ${bill.id} already exists. Change it before saving.`, 'error');
          return null;
        }
      } else {
        throw err;
      }
    }

    savedId.current = savedNumber;
    // v1.10.85 (#185) - the bill (with the payment) is saved; now its receipt,
    // written as the Dashboard writes it (same id as the payment, so the Cash
    // book pairs them). Only after the bill: a refused save (period lock, 423)
    // has thrown before this, leaving nothing half-saved.
    receivedPay.current = nowPayment ? { id: nowPayment.id, recordedAt: nowPayment.recordedAt, receiptNo: nowPayment.receiptNo } : null;
    splitPay.current = splitPayment ? { id: splitPayment.id, recordedAt: splitPayment.recordedAt, receiptNo: splitPayment.receiptNo } : null;
    // v1.10.90 (#284) - each part of "Received now" (one, or two when split).
    for (const [removeId, payment, lastSig] of [[removeNowReceipt, nowPayment, receivedReceipt], [removeSplitReceipt, splitPayment, splitReceipt]]) {
      if (removeId) {
        try { await deleteReceipt(removeId); } catch (err) {
          if (err?.status !== 404) toast('The invoice is saved without the payment, but its receipt could not be removed. Delete it on the Receipts page.', 'warning', 8000);
        }
        lastSig.current = '';
      }
      if (payment) {
        const receipt = receiptForPayment({ ...bill, id: savedNumber, invoiceNumber: savedNumber }, payment);
        const sig = JSON.stringify(receipt);
        if (sig !== lastSig.current) {
          try { await saveReceipt(receipt); lastSig.current = sig; } catch {
            toast('The invoice and the payment received are saved, but its receipt could not be saved. Save again to retry.', 'warning', 8000);
          }
        }
      }
    }
    // A rename: the bill now lives under its new number, so the old file goes
    // (to the Trash, from where it can be restored).
    if (renameFrom && renameFrom !== savedNumber) {
      // The old copy's stock moved to the new number (stockFrom above), so
      // the trashed copy records none: restoring it must not move it again.
      try {
        if (serverCopy?.data) await saveBill({ ...serverCopy, data: { ...serverCopy.data, stockApplied: {} } }, { overwrite: true });
        await deleteBill(renameFrom);
      }
      catch { toast(`Saved as ${savedNumber}, but the old copy ${renameFrom} could not be removed. Delete it from the Dashboard.`, 'warning', 8000); }
    }

    // If the user ticked "Make this recurring", create/update the recurring
    // template alongside the invoice. We store enough on the template to
    // regenerate identical future invoices: client snapshot + items +
    // invoice options. Server-side processDueRecurring uses these.
    if (invoiceOptions.recurring?.enabled) {
      try {
        const rec = invoiceOptions.recurring;
        // The template this invoice already has (also under its old number
        // after a rename). Every save of the invoice used to rewrite it from
        // scratch - occurrences back to 0 and nextDate back to the first date -
        // so a template that had already fired fired again.
        const allTemplates = await getAllRecurring().catch(() => []);
        const existing = allTemplates.find((t) => t.id === `tpl_${savedNumber}`)
          || (renameFrom ? allTemplates.find((t) => t.id === `tpl_${renameFrom}`) : null);
        const templateId = existing?.id || `tpl_${savedNumber}`; // stable: tied to source invoice number
        // The schedule the server has advanced is kept unless the first date
        // was changed on this invoice.
        const keepSchedule = !!existing && existing.requestedNextDate === rec.nextDate;
        // Days from invoice date to due date, so generated invoices get a due date too.
        const dueDays = details.dueDate && details.invoiceDate
          ? Math.round((parseLocalDate(details.dueDate) - parseLocalDate(details.invoiceDate)) / 86400000) : null;
        await saveRecurring({
          ...(existing || {}),
          id: templateId,
          sourceInvoiceId: savedNumber,
          active: existing ? existing.active !== false : true,
          frequency: rec.frequency || 'monthly',
          interval: rec.interval || 1,
          nextDate: keepSchedule ? existing.nextDate : rec.nextDate,
          anchorDay: keepSchedule ? existing.anchorDay ?? null : null,
          requestedNextDate: rec.nextDate,
          endMode: rec.endMode || 'never',
          endDate: rec.endDate || '',
          maxOccurrences: rec.maxOccurrences || null,
          occurrencesCreated: existing?.occurrencesCreated || 0,
          createdAt: existing?.createdAt || new Date().toISOString(),
          lastGenerated: existing?.lastGenerated || null,
          // Which business it bills for (the server matches ownerGstin first),
          // where the supply is, and the payment terms.
          ownerGstin: profile?.gstin || '',
          ownerName: profile?.businessName || '',
          placeOfSupply: details.placeOfSupply || '',
          dueDays: Number.isFinite(dueDays) && dueDays >= 0 ? dueDays : null,
          // Snapshot the data needed to regenerate. Profile is resolved live at
          // generation time (so business renames flow through), but client,
          // items, invoiceType, customTerms, etc. are frozen as the user wants
          // them on every recurring instance.
          clientName: client.name,
          clientState: client.state,
          clientGstin: client.gstin,
          clientAddress: client.address,
          clientCountry: client.country,
          clientCity: client.city,
          clientPin: client.pin,
          clientEmail: client.email,
          clientPhone: client.phone,
          isSEZ: client.isSEZ,
          invoiceType,
          profileId: profile?.id || null,
          profileBusinessName: profile?.businessName || null,
          items: withLineFields(items, lineDefs).map(i => ({ ...i })), // v1.10.90 - with their Your fields to print
          customTerms,
          customNotes,
          extraSections,
          taxInclusive,
          invoiceOptions: { ...invoiceOptions, recurring: null, [START_KEY]: undefined }, // strip the recurring config (and v1.10.86 the new-invoice setting) from clones
        });
      } catch (err) {
        console.error('Failed to save recurring template:', err);
        toast('Invoice saved, but recurring template failed to save', 'warning');
      }
    }

    // v1.10.76 (#83) - converting a quotation / proforma / challan: once the new
    // invoice is saved, mark the original so its Convert button goes away and
    // it cannot be converted into a second invoice by mistake.
    // Written to a fresh copy of the original, not the one cloned when Convert
    // was clicked, so nothing done to it since is undone. Its stock record went
    // to the new invoice (stockStart), so its own is now empty.
    // v1.10.85 (#135) - except a sales order: it is sent in parts, and follows
    // the challans and invoices made from it (utils/salesOrders.js) instead.
    // Its "Invoice the rest" takes in the order's challans not yet invoiced
    // (_absorb, whose stock it took over through stockStart): those are
    // marked converted to this invoice, as a converted challan is.
    const markSources = editingBill?.invoiceType === 'sales-order' ? (editingBill._absorb || []) : [editingBill?.id];
    if (editingBill?._convertToType && markSources.length && !conversionMarked.current && savedNumber) {
      conversionMarked.current = true;
      try {
        const all = await getAllBills();
        for (const id of markSources) {
          const source = all.find((b) => b.id === id);
          if (source) {
            await saveBill({ ...source, convertedTo: savedNumber, ...(source.data ? { data: { ...source.data, stockApplied: {} } } : {}) }, { overwrite: true });
          }
        }
      } catch {
        // The invoice itself is saved. A challan not marked would count (and
        // hold its stock) as well: say so instead of leaving it silent.
        toast(`${savedNumber} is saved, but ${markSources.length === 1 ? 'the source document' : 'its challans'} could not be marked as converted. Check ${markSources.join(', ')} on the Dashboard.`, 'warning', 12000);
      }
    }

    // v1.10.76 (#80) - every save, auto-saves included, moves stock by the
    // difference between what this bill should do now and what it has done
    // (stockEffect: sales take stock out, credit notes put it back, quotes and
    // proformas do nothing). Editing 10 -> 15 takes 5 more; saving again moves
    // nothing. Saves run one at a time (saveInvoiceToDB), so two can never
    // start from the same record.
    const changes = stockDelta(stockFrom, bill.data.stockApplied);
    const moved = await applyStockChanges(changes);
    if (moved.length) {
      if (batchOn) reloadBatches(); // v1.10.88 (#229) - batch stock follows the saved bill
      setProducts(await getAllProducts());
      if (!skipStockDeduction) {
        for (const product of moved) {
          if (!(changes[product.id] < 0)) continue;
          if (product.stock <= 0) toast(`${product.name} is now out of stock!`, 'warning');
          else if (product.stock <= 5) toast(`${product.name} has only ${product.stock} left in stock`, 'warning');
        }
      }
    }
    // GSTR-1 refuses invoice and credit-note numbers over 16 characters
    // (letters, digits, - and /). Say so now rather than at filing time.
    if (['tax-invoice', 'credit-note'].includes(invoiceType) && savedNumber && !GST_DOC_NUMBER.test(savedNumber) && !warnedLongNumber.current) {
      warnedLongNumber.current = true;
      toast(`${savedNumber} has ${savedNumber.length} characters; GST allows 16, so GSTR-1 will refuse it. Shorten the format in Settings → Invoice Number Format.`, 'warning', 10000);
    }
    return savedNumber;
  };

  // v1.10.76 - one save at a time. An auto-save landing in the middle of a
  // manual save could otherwise start from the same stock record and move
  // the stock twice, or leave an older record on the server.
  const saveQueue = useRef(Promise.resolve());
  const saveInvoiceToDB = (...args) => {
    const run = saveQueue.current.then(() => saveInvoiceToDBNow(...args));
    saveQueue.current = run.catch(() => {});
    return run;
  };

  // Upload PDF to Google Drive if configured
  const uploadToGoogleDrive = async (pdfBlob, fileName) => {
    try {
      const latestProfile = await getProfile();
      const clientId = latestProfile.googleClientId;
      const folderName = latestProfile.googleDriveFolder || 'GST Billing Invoices';
      // v1.10.83 - Settings → Features → Google Drive off means no upload.
      if (!clientId || !isModuleEnabled('googleDrive', getEnabledModules())) return;
      if (isOfflineMode()) { toast('Offline mode is on, so the PDF was not sent to Google Drive. It is saved on this computer.', 'info', 6000); return; }

      const hasToken = await ensureToken(clientId);
      if (!hasToken) {
        toast('Google Drive: Please reconnect in Settings', 'warning');
        return;
      }

      const folderId = await findOrCreateFolder(folderName);
      await uploadPDF(fileName, pdfBlob, folderId);
      toast(`Saved to Google Drive → ${folderName}`, 'success');
    } catch (err) {
      console.error('Google Drive upload error:', err);
      toast('Google Drive upload failed: ' + err.message, 'warning');
    }
  };

  // Shared PDF generation helper. v1.10.3 — wraps the whole body in
  // try/finally so `scalerEl.style.transform` is always restored, even
  // if html2canvas or jsPDF throws mid-render. Prior code only restored
  // on the success path — an exception left the on-screen preview
  // stuck at scale 1.0 until the user navigated away.
  const buildPDF = async ({ archive = false, forPrint = false } = {}) => {
    const printSettings = getPrintSettings();
    const scalerEl = printRef.current.closest('.preview-scaler');
    const spacerFit = {};
    if (scalerEl) scalerEl.style.transform = 'none';
    try {
      return await __buildPDFInner(printSettings, archive, spacerFit, forPrint);
    } finally {
      spacerFit.restore?.();
      spacerFit.restoreWidth?.();
      if (scalerEl) scalerEl.style.transform = '';
    }
  };

  // archive: the copy kept in Saved Invoices, which carries no REPRINT stamp.
  const __buildPDFInner = async (printSettings, archive = false, spacerFit = {}, forPrint = false) => {

    // v1.10.46 — Hoisted from line ~2133 to fix the v1.10.45 regression
    // where `isHeaderOn` / `isFooterOn` (introduced in v1.10.45 for the
    // page-2+ header/footer reserves) referenced this constant BEFORE
    // its declaration → Temporal Dead Zone ReferenceError → every
    // buildPDF() call threw → both `Print` and `Save & Download PDF`
    // buttons silently failed with the generic "Print failed" /
    // "Failed to generate PDF" toasts (reported in issue #20). Every
    // subsequent guard in this function that already referenced
    // isThermalPdf keeps working — this is a pure hoist.
    const isThermalPdf = getPaperSize(invoiceOptions.paperSize, invoiceOptions).kind === 'thermal';

    // PDF quality / size trade-off:
    //   - `compress: true` deflate-compresses PDF streams (incl. embedded images).
    //     Adds ~50-150ms but typically shrinks output by 15-30%.
    //   - Render scale = max(3, devicePixelRatio * 2). Bumping from 2 to 3 makes text
    //     visibly sharper without much file-size increase, because JPEG compresses
    //     clean line-art / glyphs efficiently. On Retina/4K screens we go higher.
    //   - JPEG quality 0.95 vs old 0.92: gain in legibility for small text outweighs
    //     the modest size bump.
    // Paper size (v1.8.1) — read from invoiceOptions. A4 default; A5 uses
    // jsPDF's built-in format; thermal 80mm/58mm use custom [width, height].
    // Thermal formats use a tall single-column layout — the InvoicePreview
    // component branches on options.paperSize CSS class to render compact.
    const paperCfg = getPaperSize(invoiceOptions.paperSize, invoiceOptions);
    // jsPDF orientation defaults to 'portrait' if the paper config doesn't
    // specify it, so pre-v1.8.3 saved bills keep rendering portrait.
    // Note: `let pdf` (not const) so the thermal path can replace it with
    // a content-height-sized instance after html2canvas returns — thermal
    // receipts were previously always 297mm tall regardless of actual
    // content, wasting 15-20cm of blank paper per receipt when the PDF
    // was reprinted.
    let pdf = withPdfText(new jsPDF({
      orientation: paperCfg.jsPdfOrientation || 'portrait',
      unit: 'mm',
      format: paperCfg.jsPdfFormat,
      compress: true,
    }));
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfPageHeight = pdf.internal.pageSize.getHeight();
    const extraPages = printRef.current.querySelectorAll('[data-pdf-page]');
    // v1.9.1 — quality-driven render scale + JPEG quality:
    //   draft   → scale 2, JPEG 0.85 → ~50% smaller PDF, email-friendly
    //   standard→ scale 3, JPEG 0.95 → default (existing behaviour)
    //   hd      → scale max(4, dpr*3), JPEG 0.98 → archival quality, larger
    // v1.10.3 — Scale is now capped at 6× on any device. Prior code
    // `Math.max(4, dpr * 3)` on a 4× DPR Android phone hit 12× → an
    // A4 canvas at 100 megapixels → OOM crash before jsPDF ever ran.
    // Also: PNG for HD (crisp text edges — invoices are line-art),
    // JPEG for draft/standard (file size wins). Prior always-JPEG
    // smudged glyph edges on high-DPI screens.
    const capScale = (n) => Math.min(6, Math.max(2, Math.round(n)));
    const qualityCfg = {
      draft:    { scale: 2, imgFormat: 'JPEG', quality: 0.85 },
      standard: { scale: capScale(Math.max(3, (window.devicePixelRatio || 1) * 2)), imgFormat: 'JPEG', quality: 0.95 },
      hd:       { scale: capScale(Math.max(4, (window.devicePixelRatio || 1) * 2.5)), imgFormat: 'PNG', quality: 1.0 },
    };
    // v1.10.77 (#86) - printing always uses HD: a print is not emailed, so file
    // size does not matter, and the JPEG of "standard" (what most business
    // presets set) printed visibly softer than the downloaded PDF looked.
    const q = forPrint ? qualityCfg.hd : (qualityCfg[printSettings.pdfQuality] || qualityCfg.standard);
    const renderScale = q.scale;
    const jpegQuality = q.quality;
    const imgFormat = q.imgFormat;   // 'JPEG' or 'PNG'
    // v1.10.3 — Await webfonts before rasterising. On a cold load,
    // html2canvas fired before Inter finished downloading → the capture
    // used fallback fonts with wrong glyph metrics → table columns
    // overflowed. `document.fonts.ready` resolves once every declared
    // font has loaded (or failed).
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch { /* non-fatal */ }
    }

    // v1.10.60 — reported (#51, @sguptagzb): "when I try to print the
    // Invoice, the format is not coming as it comes in Preview", with a
    // sample PDF attached.
    //
    // Decoding that PDF showed the page rendered with NO layout CSS —
    // no table borders, no cards, no flex rows, so labels ran straight into
    // values ("Subtotal(rupee)1,78,000.00"). Inline styles survived, class
    // rules did not. Generating the same invoice here produced a correctly
    // styled PDF on the identical version, so the code was fine and their
    // environment was not.
    //
    // Root cause of the whole class: html2canvas clones the invoice into a
    // detached document, and that clone has to RE-FETCH the stylesheet by
    // URL. Any reason that fetch fails — a CSP source expression that does
    // not match the origin in use, a service worker (this is a PWA) serving
    // a stale or failed response, a clone document with a null origin —
    // produces a silently unstyled PDF. v1.10.48 widened the CSP, which
    // fixed one cause; this removes the dependency altogether.
    //
    // Now the document's own CSS rules are read out and injected into the
    // clone as a plain <style> element, so the clone never fetches anything.
    // The thermal print path has done exactly this since v1.10.42 — the PDF
    // path simply never adopted it.
    const collectDocumentStyles = () => {
      const parts = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = sheet.cssRules;
          if (!rules) continue;
          for (const rule of Array.from(rules)) parts.push(rule.cssText);
        } catch { /* cross-origin (Google Fonts) — skip; system fonts suffice */ }
      }
      return parts.join(String.fromCharCode(10));
    };

    const captureOptions = (el) => ({
      scale: renderScale,
      // v1.10.3 — useCORS was `true` but every image source is a base64
      // data URL (profile.logo, generated QR). `useCORS: true` triggers
      // a CORS preflight on any relative URL that slips in and silently
      // fails; today it's a dead flag but was flagged as fragile.
      useCORS: false,
      logging: false,
      letterRendering: true,
      backgroundColor: '#ffffff',
      // v1.10.3 — was `0` (disable). A broken image (bad logo, stale
      // QR) hung the capture indefinitely, giving the user a stuck
      // "Generating…" spinner. 15s is enough for real images + a
      // fallback for corrupt ones.
      imageTimeout: 15_000,
      width: el.scrollWidth,
      height: el.scrollHeight,
    });

    // Hide extra pages, capture main invoice.
    // v1.10.8 — audit M21 real fix. Prior code stamped the same tall
    // canvas at successive negative-Y offsets. Any row straddling a
    // pdfPageHeight boundary was cut mid-content on the PDF seam.
    // Now: pre-measure the DOM row boundaries so we can crop each
    // virtual page at a safe row-boundary instead of blindly slicing
    // every pdfPageHeight mm.
    //
    // Elements collected as "no-split-inside" anchors:
    //  • Every <tr> in the items table  → keep rows whole.
    //  • .inv-header / .inv-parties     → keep title + billing block whole.
    //  • .inv-footer-block              → keep bank / T&C / notes whole.
    //  • [data-pdf-page-boundary]       → escape hatch for future needs.
    //
    // The set collected here is DOM pixels relative to printRef.current.
    // We convert to canvas pixels below (× domToCanvasScale) once html2canvas
    // has returned and we know the true canvas.width.
    //
    // v1.10.70 - an edge is only offered if no row, footer block, signature
    // block or image straddles it (see safePageBoundaries). The footer is two
    // columns, and the gap between bank details and terms on the left ran
    // straight through the stamp on the right: the stamp printed half on
    // page 1 and half on page 2 (ERR-024).
    const collectRowBoundaries = (container) => {
      const top = container.getBoundingClientRect().top;
      const span = (el) => {
        const r = el.getBoundingClientRect();
        return [Math.max(0, r.top - top), Math.max(0, r.bottom - top)];
      };
      const edges = [0];
      container.querySelectorAll(
        '.inv-table tbody tr, .inv-table thead tr, .inv-header, .inv-parties, ' +
        '.inv-footer, .inv-footer-block, .inv-signature, .inv-totals, [data-pdf-page-boundary]'
      ).forEach(el => edges.push(...span(el)));
      // v1.10.86 (#188) - the whole <thead> too: its first row's edge ran
      // through the two-row header cells (Description, HSN, Qty span both rows
      // under CGST / SGST), and page 1 ended with the column titles cut in half.
      const keepWhole = [...container.querySelectorAll(
        '.inv-table tbody tr, .inv-table thead, .inv-table thead tr, .inv-header, .inv-parties, ' +
        // v1.10.73 - [data-pdf-page-boundary] too: the Boxed grid and Tally
        // designs mark every block with it (signature included), and a page
        // must end at those blocks' edges, never through one.
        '.inv-footer-block, .inv-signature, .inv-totals, [data-pdf-page-boundary], img'
      )].map(span);
      // ...and never end a page between the column titles and the first item.
      const head = container.querySelector('.inv-table thead');
      const firstRow = container.querySelector('.inv-table tbody tr');
      if (head && firstRow) keepWhole.push([span(head)[0], span(firstRow)[1]]);
      return safePageBoundaries(edges, keepWhole);
    };
    // v1.10.70 - hide the extra pages BEFORE measuring, not after. The
    // separate-terms page sits inside the footer row, so measuring with it
    // still visible laid the footer out differently from the capture.
    extraPages.forEach(el => el.style.display = 'none');
    // v1.10.86 (#188) - PDF font scale above 100% lays the invoice out on a
    // narrower sheet that then fills the paper width (larger text). It used to
    // enlarge the page picture past the paper: 140% cut 20% off each side.
    // v1.10.88 (#259) - below 100% a wider sheet, also filling the paper width.
    const rawScale = Number(printSettings.pdfFontScale);
    const requestedScale = isFinite(rawScale) && rawScale > 0
      ? Math.max(0.5, Math.min(1.4, rawScale))
      : 1.0;
    const scalePlan = paperCfg.kind === 'thermal'
      ? { layoutWidthMm: paperCfg.widthMm, placeScale: requestedScale }
      : pdfScalePlan(paperCfg.widthMm, requestedScale);
    if (scalePlan.layoutWidthMm !== paperCfg.widthMm) {
      const el = printRef.current;
      const prevWidth = el.style.width;
      el.style.width = `${scalePlan.layoutWidthMm}mm`;
      fitItemTable(el);
      spacerFit.restoreWidth = () => { el.style.width = prevWidth; fitItemTable(el); };
    }
    // v1.10.77 (#88) - trim the Tally / Boxed padding if it alone pushes the
    // invoice onto a second page; put back right after the capture.
    if (paperCfg.kind !== 'thermal') spacerFit.restore = fitSpacersToOnePage(printRef.current, pdfWidth, pdfPageHeight, printSettings);
    // v1.10.86 (#188) - where a page may end is measured on html2canvas's copy
    // (in onclone below), which is what gets drawn. Measured on the screen
    // copy, it was a few pixels off by the foot of page 1 (the copy is laid out
    // 2px wider, without the sheet's border), and in the Boxed design page 1
    // ended through the first line of the bank details / totals box. These
    // screen measurements are only the fallback.
    let domBoundariesPx = collectRowBoundaries(printRef.current);
    const domContainerWidth = printRef.current.getBoundingClientRect().width;
    const captureWidthPx = printRef.current.scrollWidth;
    let cloneLayoutHook = null;

    const mainCanvas = await html2canvas(printRef.current, {
      ...captureOptions(printRef.current),
      onclone: async (clonedDoc) => {
        showHiddenPaneInClone(clonedDoc);
        // v1.10.60 (#51) — embed the stylesheet rather than letting the
        // clone re-fetch it. Without this, any fetch failure yields a
        // completely unstyled PDF with no error shown to the user.
        try {
          const css = collectDocumentStyles();
          if (css) {
            const styleEl = clonedDoc.createElement('style');
            styleEl.setAttribute('data-fgsb-inlined', '1');
            styleEl.textContent = css;
            (clonedDoc.head || clonedDoc.documentElement).appendChild(styleEl);
          }
        } catch { /* never block the capture over styling */ }
        clonedDoc.querySelectorAll('*').forEach(n => { n.style.letterSpacing = '0px'; n.style.wordSpacing = '0px'; });
        const inv = clonedDoc.getElementById('invoice-preview');
        if (inv) {
          // Match the target paper width so html2canvas captures at the right
          // aspect ratio. jsPDF will scale to fit the page width; we set the
          // HTML width to widthMm so glyphs land where CSS put them.
          inv.style.width = `${scalePlan.layoutWidthMm}mm`;
          inv.style.overflow = 'visible'; inv.style.minHeight = 'unset';
          inv.style.border = 'none'; inv.style.boxShadow = 'none'; inv.style.borderRadius = '0';
          // v1.9.2 — add printing-mode class so CSS rules force darker colours
          // in the PDF capture. Fixes user complaint that A4/A5 output had
          // very-light gray text that faded on paper printers. Users can
          // turn this off in Print Settings if their printer is fine with
          // lighter greys.
          if (printSettings.pdfDarkenOnPrint !== false) {
            inv.classList.add('printing-mode');
          }
        }
        clonedDoc.querySelectorAll('[data-pdf-page]').forEach(el => el.style.display = 'none');
        if (inv) {
          try { if (clonedDoc.fonts?.ready) await clonedDoc.fonts.ready; } catch { /* non-fatal */ }
          domBoundariesPx = collectRowBoundaries(inv);
          cloneLayoutHook = pdfLayoutHook(inv);
          singleTableLines(inv);
        }
      }
    });
    extraPages.forEach(el => el.style.display = '');
    spacerFit.restore?.();
    spacerFit.restore = null;
    spacerFit.restoreWidth?.();
    spacerFit.restoreWidth = null;

    // v1.10.3 — Record each original page as a "recipe" so multi-copy
    // (GST Rule 48) can duplicate multi-page invoices correctly.
    // v1.10.8 — Each recipe is now its own cropped image (was: one
    // shared tall image with negative-Y offsets). See M21 note above.
    const pageRecipes = [];

    // v1.10.9 — Wire print margins. Prior code ignored `marginTop/Bottom/
    // Left/Right` from printSettings entirely — the UI existed, defaults
    // were in printSettings.js, but no consumer read them. Now: margins
    // shift the invoice image inside each PDF page. Useful for
    // pre-printed letterheads where content must clear the top logo,
    // or for printers with built-in edge margins.
    const mTop = Math.max(0, Number(printSettings.marginTop) || 0);
    const mBottom = Math.max(0, Number(printSettings.marginBottom) || 0);
    const mLeft = Math.max(0, Number(printSettings.marginLeft) || 0);
    const mRight = Math.max(0, Number(printSettings.marginRight) || 0);

    // v1.10.10 — PDF Font Scale now applies at the PDF-placement layer,
    // not just via CSS on the preview. Prior fix (v1.10.9) set an inline
    // `font-size: 80%` on the container, which correctly changed the
    // preview because parent-relative sizing cascaded to a few text
    // nodes — but html2canvas captures the DOM at its natural size, and
    // most children use `rem`/`px` (not `em`), so the raster came out
    // at 100% and the "80% compact" setting silently did nothing in the
    // real PDF. Now: multiply BOTH placement width AND height by the
    // scale. The invoice image lands smaller on the page → text is
    // proportionally smaller → more content fits per PDF page. This
    // matches how MS Word / LibreOffice "shrink to fit" works.
    const pdfScale = scalePlan.placeScale;
    // v1.10.45 — Reserve vertical space for page-2+ header band and the
    // page-number footer band, so content never overlaps them.
    // Reported: business name "Hem E..." collided with the "TERMS &
    // CONDITIONS" heading on page 2 of a multi-page invoice because
    // contentYOffset was `mTop` (usually 0) on every page while the
    // header was drawn at Y=6mm. Now: shrink the multi-page content
    // area by the header + footer bands and shift the image down on
    // page 2+ to sit BELOW the header. Single-page invoices are
    // unaffected — page-header + footer aren't drawn on page 1.
    //
    // 14mm ≈ 9pt bold text (2mm cap) + 2mm gap + 2mm underline offset
    //         + 8mm safety pad (glyph descenders + page-scale slop).
    //  9mm ≈ 8pt footer text at Y = pageHeight - 4mm + safety pad above.
    const isHeaderOn = !isThermalPdf && !!printSettings.pageHeaderEnabled;
    const isFooterOn = !isThermalPdf && !!printSettings.pageNumbersEnabled;
    const pageHeaderReserve = isHeaderOn ? 14 : 0;
    const pageFooterReserve = isFooterOn ? 9  : 0;

    const availWidth  = Math.max(20, pdfWidth      - mLeft - mRight);
    // "Full" = single-page availability (no reserve — page 1 has no header/footer bands).
    // "Multi" = per-page availability during pagination (reserves both bands).
    const availHeightFull  = Math.max(20, pdfPageHeight - mTop - mBottom);
    const availHeightMulti = Math.max(20, availHeightFull - pageHeaderReserve - pageFooterReserve);
    const contentWidth        = availWidth        * pdfScale;
    const contentHeightFull   = availHeightFull   * pdfScale;
    const contentHeightMulti  = availHeightMulti  * pdfScale;
    // Centre the scaled invoice inside the available margin box so
    // shrunk PDFs don't hug the left edge.
    const contentXOffset = mLeft + (availWidth - contentWidth) / 2;
    const contentYOffset = mTop; // top-aligned; bottom margin absorbs slack
    // Recompute the image's rendered height using the reduced content width
    // so aspect ratio stays correct after margins are applied.
    const scaledImgHeight = (mainCanvas.height * contentWidth) / mainCanvas.width;

    // Test hook for tests/smoke.mjs (ERR-024): where each PDF page ends, and
    // where the things a page must never cut through sit - all in the same
    // DOM pixels. Read-only, and costs nothing to anyone else.
    // v1.10.86 - measured on the copy that was drawn (see onclone).
    try {
      window.__lastPdfLayout = {
        pageHeight: contentHeightMulti * captureWidthPx / contentWidth,
        fullHeight: contentHeightFull * captureWidthPx / contentWidth,
        total: mainCanvas.height * captureWidthPx / mainCanvas.width,
        ends: [],
        ...(cloneLayoutHook || pdfLayoutHook(printRef.current)),
      };
    } catch { /* test hook only */ }

    // v1.10.77 (#88) - a page that is only slightly too tall (up to 6%) is
    // shrunk to fit, instead of sending the footer to a page of its own: a
    // 4px overflow used to move the terms, bank details and signature to page 2.
    const fitsOnePage = scaledImgHeight <= contentHeightFull + 2
      || (paperCfg.kind !== 'thermal' && scaledImgHeight <= contentHeightFull * 1.06);
    if (window.__lastPdfLayout) window.__lastPdfLayout.onePage = fitsOnePage;
    if (fitsOnePage) {
      // Single-page fits — no cropping needed. Page 1 has no header/footer
      // bands so we can use the full page height (no v1.10.45 reserve).
      const mainImg = mainCanvas.toDataURL(imgFormat === 'PNG' ? 'image/png' : 'image/jpeg', jpegQuality);
      const fit = paperCfg.kind === 'thermal' ? 1 : Math.min(1, contentHeightFull / scaledImgHeight);
      const finalH = paperCfg.kind === 'thermal' ? Math.min(scaledImgHeight, contentHeightFull) : scaledImgHeight * fit;
      const finalW = contentWidth * fit;
      const finalX = contentXOffset + (contentWidth - finalW) / 2;
      // v1.10.33 — Thermal receipts: replace the padded 72×297mm page
      // with one exactly tall enough for the actual receipt content.
      // Prior behaviour: a 40-line receipt on thermal80 produced a PDF
      // with the receipt in the top ~130mm and 165mm of blank paper
      // below — visible in Chrome's Save-as-PDF preview as the huge
      // dark area below the "cut here" line the user reported. Now
      // the PDF page height matches the receipt height (+ margins),
      // so the PDF looks like the on-screen preview.
      //
      // Only fires for the single-page path — multi-page thermal
      // (extremely long receipts) still uses paperCfg.heightMm as a
      // reasonable page-break unit.
      if (paperCfg.kind === 'thermal') {
        const thermalHeightMm = Math.max(30, Math.ceil(finalH + mTop + mBottom + 2));
        pdf = withPdfText(new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: [paperCfg.widthMm, thermalHeightMm],
          compress: true,
        }));
      }
      pdf.addImage(mainImg, imgFormat, finalX, contentYOffset, finalW, finalH, undefined, 'MEDIUM');
      pageRecipes.push({ img: mainImg, y: contentYOffset, h: finalH, x: finalX, w: finalW });
    } else {
      // v1.10.8 multi-page path — snap page breaks to safe DOM row boundaries.
      //
      // 1. Convert DOM-pixel boundaries → canvas-pixel boundaries.
      // html2canvas draws the copy at `scale` canvas px per CSS px.
      const domToCanvasScale = mainCanvas.width / (captureWidthPx || domContainerWidth);
      const canvasBoundariesPx = domBoundariesPx.map(y => y * domToCanvasScale);
      const totalCanvasHeightPx = mainCanvas.height;
      if (!canvasBoundariesPx.includes(totalCanvasHeightPx)) {
        canvasBoundariesPx.push(totalCanvasHeightPx);
      }
      canvasBoundariesPx.sort((a, b) => a - b);

      // 2. How many canvas pixels correspond to one CONTENT height?
      // v1.10.9 — was pdfPageHeight * (mainCanvas.width / pdfWidth). Now
      // uses contentHeight (page - top - bottom margins) so page breaks
      // respect the margin band.
      // v1.10.45 — uses contentHeightMulti so page splits also
      // reserve room for the header/footer bands drawn on page 2+.
      const pdfPageHeightCanvasPx = contentHeightMulti * (mainCanvas.width / contentWidth);

      // 3. Walk the canvas top-to-bottom, allocating pages. For each
      //    page: find the largest boundary ≤ naive end, but > current
      //    page start (progress guarantee).
      const pageSplits = [];
      let pageStart = 0;
      let safety = 0;
      while (pageStart < totalCanvasHeightPx && safety++ < 100) {
        const naiveEnd = pageStart + pdfPageHeightCanvasPx;
        if (naiveEnd >= totalCanvasHeightPx) {
          pageSplits.push({ start: pageStart, end: totalCanvasHeightPx });
          break;
        }
        // Prefer the LAST boundary at or before naiveEnd; must exceed pageStart.
        let safeEnd = null;
        for (let i = canvasBoundariesPx.length - 1; i >= 0; i--) {
          const b = canvasBoundariesPx[i];
          if (b <= naiveEnd + 1 && b > pageStart + 20) {   // +20px min progress
            safeEnd = b;
            break;
          }
        }
        // No safe boundary found in range (a single "row" bigger than a page,
        // e.g. a huge terms block). Fall back to a hard slice — but still
        // print SOMETHING rather than looping forever.
        if (safeEnd === null) safeEnd = naiveEnd;
        pageSplits.push({ start: pageStart, end: safeEnd });
        pageStart = safeEnd;
      }

      if (window.__lastPdfLayout) {
        window.__lastPdfLayout.ends = pageSplits.slice(0, -1).map(s => s.end / domToCanvasScale);
      }

      // 4. For each page, crop mainCanvas → temp canvas → data URL → PDF.
      // v1.10.9 — margins; v1.10.10 — pdfFontScale via centred placement.
      // v1.10.45 — page 2+ shifts down by pageHeaderReserve so the
      // business-name header drawn later never overlaps the invoice.
      for (let i = 0; i < pageSplits.length; i++) {
        const { start, end } = pageSplits[i];
        const cropHeight = end - start;
        if (cropHeight < 1) continue;
        const tmp = document.createElement('canvas');
        tmp.width = mainCanvas.width;
        tmp.height = cropHeight;
        const ctx = tmp.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tmp.width, cropHeight);
        ctx.drawImage(mainCanvas, 0, -start);
        const pageImg = tmp.toDataURL(imgFormat === 'PNG' ? 'image/png' : 'image/jpeg', jpegQuality);
        const pageMmHeight = (cropHeight * contentWidth) / mainCanvas.width;
        if (i > 0) pdf.addPage();
        const yForThisPage = contentYOffset + (i > 0 ? pageHeaderReserve : 0);
        pdf.addImage(pageImg, imgFormat, contentXOffset, yForThisPage, contentWidth, pageMmHeight, undefined, 'MEDIUM');
        pageRecipes.push({ img: pageImg, y: yForThisPage, h: pageMmHeight, x: contentXOffset, w: contentWidth });
      }
    }

    // Capture each extra section as a separate PDF page (also recipe-tracked).
    // v1.10.45 — Extra pages are always page 2+ so they must reserve room
    // for the header/footer bands too. Otherwise attached rich-text pages
    // hit the same "business name overlaps content" bug as multi-page
    // splits. yOffset shifts the image below the header band; the max
    // height clamps to the reduced available area.
    const extraYOffset = pageHeaderReserve;
    const extraMaxH = Math.max(20, pdfPageHeight - extraYOffset - pageFooterReserve);
    for (const pageEl of extraPages) {
      const c = await html2canvas(pageEl, {
        ...captureOptions(pageEl),
        onclone: (cd) => { showHiddenPaneInClone(cd); cd.querySelectorAll('*').forEach(n => { n.style.letterSpacing = '0px'; n.style.wordSpacing = '0px'; }); }
      });
      const extraImg = c.toDataURL(imgFormat === 'PNG' ? 'image/png' : 'image/jpeg', jpegQuality);
      const extraH = Math.min((c.height * pdfWidth) / c.width, extraMaxH);
      pdf.addPage();
      pdf.addImage(extraImg, imgFormat, 0, extraYOffset, pdfWidth, extraH, undefined, 'MEDIUM');
      pageRecipes.push({ img: extraImg, y: extraYOffset, h: extraH });
    }

    // v1.10.3 — scalerEl restoration moved to outer buildPDF's `finally`
    // block so it runs even if a later step throws.

    // ============================================================
    // v1.9.0 post-processing — every step below is toggleable via
    // printSettings. Priority order is:
    //   1. Add margins (visual white border, if user set them)
    //   2. Multi-copy expansion (Original / Duplicate / Triplicate)
    //   3. Watermark overlay
    //   4. Reprint indicator
    //   5. Barcode / QR of invoice number
    //   6. Feedback QR
    //   7. Page numbers + business header on subsequent pages
    // ============================================================
    const ps = printSettings; // captured from closure below

    // ----- Multi-copy (Original / Duplicate / Triplicate) -----
    // GST Rule 48 for goods: 3 copies. For services: 2 copies.
    // v1.10.3 — Rebuilt to correctly duplicate multi-page invoices. See
    // pageRecipes comment above for background.
    // v1.10.90 (#308) - not for a quotation, proforma or sales order.
    if (ps.multiCopyEnabled && ps.multiCopyCount > 1 && printsCopies(invoiceType)) {
      const labels = ps.multiCopyLabels || ['ORIGINAL', 'DUPLICATE', 'TRIPLICATE'];
      const originalPageCount = pageRecipes.length;   // correct: 1 recipe per original page
      // Replay every original page for each additional copy.
      for (let copyIdx = 1; copyIdx < ps.multiCopyCount; copyIdx++) {
        for (const recipe of pageRecipes) {
          pdf.addPage();
          // v1.10.9 — margins carry through to duplicated copies via
          // recipe.x/w (fallback to 0/pdfWidth for legacy shapes).
          pdf.addImage(recipe.img, imgFormat,
            recipe.x ?? 0, recipe.y,
            recipe.w ?? pdfWidth, recipe.h,
            undefined, 'MEDIUM');
        }
      }
      // Now stamp corner labels using a math that actually corresponds
      // to which copy each page belongs to (was wrong before too).
      const totalCopies = ps.multiCopyCount;
      for (let copyIdx = 0; copyIdx < totalCopies; copyIdx++) {
        const label = labels[Math.min(copyIdx, labels.length - 1)] || `COPY ${copyIdx + 1}`;
        for (let p = 1; p <= originalPageCount; p++) {
          const absolutePage = copyIdx * originalPageCount + p;
          pdf.setPage(absolutePage);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8);
          pdf.setTextColor(80, 80, 80);
          const labelWidth = pdf.getTextWidth(label) + 6;
          pdf.setDrawColor(80, 80, 80);
          pdf.setLineWidth(0.3);
          pdf.rect(pdfWidth - labelWidth - 4, 4, labelWidth, 6, 'S');
          pdf.text(label, pdfWidth - labelWidth - 1, 8);
          pdf.setTextColor(0);
        }
      }
    }

    // v1.10.3 — free the multi-megabyte base64 image strings once
    // multi-copy replay is done. Post-processing steps below only
    // mutate the PDF pages, they don't need the source images. Prior
    // code held mainImg + pageRecipes in closure through the whole
    // watermark/QR/page-number loop, doubling peak memory.
    pageRecipes.length = 0;

    // v1.10.12 — Gate the A4/A5-only post-processing on thermal paper.
    // Reports: (a) "watermark coming for thermal also — it should not
    // come", (b) page numbers "Page 2 of 3" don't make sense on a
    // continuous receipt roll, (c) invoice QR / feedback QR crowd out
    // the actual print on 58mm rolls. All post-processing steps below
    // are skipped when the paper is thermal.
    // v1.10.33 note: isThermalPdf is now hoisted to the top of
    // __buildPDFInner (see v1.10.46 comment). Original rationale
    // for the check: `.startsWith('thermal')` missed the `custom`
    // preset at sub-100mm widths, so a Custom 76mm PDF got the
    // sheet-only watermark / page numbers / QR overlays that
    // don't belong on a thermal roll.

    // ----- Watermark overlay -----
    // v1.10.12 — Cleaned up the preset ↔ custom decision:
    //   • Custom mode ON  + custom text FILLED   → use custom text.
    //   • Custom mode ON  + custom text EMPTY    → skip (no silent
    //     fallback to preset — that was the confusing behavior
    //     reported as "after selecting predefined then customer
    //     watermark or else it is not working").
    //   • Custom mode OFF → use preset.
    //   • Master toggle OFF or thermal paper       → skip entirely.
    let rawText = null;
    if (!isThermalPdf && ps.watermarkEnabled) {
      if (ps.watermarkUseCustomText) {
        rawText = ps.watermarkCustomText ? ps.watermarkCustomText : null;
      } else {
        rawText = ps.watermarkText || null;
      }
    }
    if (rawText) {
      const text = String(rawText).toUpperCase();
      const opacity = Math.max(0, Math.min(1, (Number(ps.watermarkOpacity) || 15) / 100));
      const angle = Number(ps.watermarkAngle) || -35;
      const size = Number(ps.watermarkFontSize) || 90;
      const finalPages = pdf.getNumberOfPages();
      for (let p = 1; p <= finalPages; p++) {
        pdf.setPage(p);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(size);
        // jsPDF opacity via GState (setGState)
        try {
          const gState = new pdf.GState({ opacity });
          pdf.setGState(gState);
        } catch { /* older jsPDF versions — fallback to grey text */ }
        pdf.setTextColor(200, 200, 200);
        // Center the watermark on the page
        const cx = pdfWidth / 2;
        const cy = pdfPageHeight / 2;
        pdf.text(text, cx, cy, { align: 'center', angle });
        try {
          const gState = new pdf.GState({ opacity: 1 });
          pdf.setGState(gState);
        } catch { /* no-op */ }
        pdf.setTextColor(0);
      }
    }

    // ----- Reprint indicator (automatic when this bill has been printed before) -----
    // v1.10.41 — Reported: "REPRINT · Copy #2" badge was overlapping the
    // business logo in the top-left of the PDF. Root cause: badge was
    // pinned at x=4, y=4 which is exactly where every template's logo
    // sits. Two fixes:
    //   1. Move the badge to the TOP-RIGHT corner (pageWidth - w - 4)
    //      so it never fights the logo for space.
    //   2. Default reprintLabelEnabled = false (see printSettings.js) so
    //      users don't get the surprise stamp on every second download.
    //      Only retail/restaurant users who genuinely need POS reprint
    //      tracking will turn it on — the Print Settings toggle is
    //      already gated to those business types.
    if (!archive && !isThermalPdf && ps.reprintLabelEnabled && Number(editingBill?.printedCount) > 0) {
      const label = `REPRINT · Copy #${(Number(editingBill.printedCount) || 0) + 1}`;
      const finalPages = pdf.getNumberOfPages();
      const pageWidthMm = pdf.internal.pageSize.getWidth();
      for (let p = 1; p <= finalPages; p++) {
        pdf.setPage(p);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(220, 38, 38);
        const w = pdf.getTextWidth(label) + 4;
        const x = pageWidthMm - w - 4;  // top-right corner
        pdf.setDrawColor(220, 38, 38);
        pdf.rect(x, 4, w, 6, 'S');
        pdf.text(label, x + 2, 8);
        pdf.setTextColor(0);
      }
    }

    // ----- Barcode / QR of invoice number -----
    if (!isThermalPdf && (ps.invoiceQrEnabled || ps.invoiceBarcodeEnabled)) {
      // Use the qrcode library that's already a dep for UPI QR
      const QRCode = (await import('qrcode')).default;
      const qrPayload = ps.invoiceQrUrl
        ? ps.invoiceQrUrl.replace(/\{invoice_number\}/g, encodeURIComponent(details.invoiceNumber))
        : details.invoiceNumber;
      if (ps.invoiceQrEnabled) {
        try {
          const qrDataUrl = await QRCode.toDataURL(qrPayload, { errorCorrectionLevel: 'M', margin: 0, width: 200 });
          pdf.setPage(pdf.getNumberOfPages());
          const size = 18; // mm
          pdf.addImage(qrDataUrl, 'PNG', pdfWidth - size - 6, pdfPageHeight - size - 12, size, size);
          pdf.setFontSize(6); pdf.setTextColor(80);
          pdf.text('Verify invoice', pdfWidth - size - 6, pdfPageHeight - 6);
          pdf.setTextColor(0);
        } catch { /* skip on error */ }
      }
      // "Barcode" — jsPDF can't render true Code128 without a lib, so we render
      // a big monospace text version of the invoice number that scans as OCR-able
      // and is legible for humans + warehouse workflows.
      if (ps.invoiceBarcodeEnabled) {
        pdf.setPage(pdf.getNumberOfPages());
        pdf.setFont('courier', 'bold');
        pdf.setFontSize(14);
        pdf.setTextColor(0);
        pdf.text(String(details.invoiceNumber), 8, pdfPageHeight - 6);
      }
    }

    // ----- Feedback / Review QR -----
    if (!isThermalPdf && ps.feedbackQrEnabled && ps.feedbackQrUrl) {
      const QRCode = (await import('qrcode')).default;
      try {
        const dataUrl = await QRCode.toDataURL(ps.feedbackQrUrl, { errorCorrectionLevel: 'M', margin: 0, width: 200 });
        pdf.setPage(pdf.getNumberOfPages());
        const size = 16;
        pdf.addImage(dataUrl, 'PNG', 6, pdfPageHeight - size - 12, size, size);
        pdf.setFontSize(6); pdf.setTextColor(80);
        pdf.text(ps.feedbackQrLabel || 'Rate us', 6, pdfPageHeight - 6);
        pdf.setTextColor(0);
      } catch { /* skip */ }
    }

    // ----- Page numbers + business header on subsequent pages -----
    if (!isThermalPdf && (ps.pageNumbersEnabled || ps.pageHeaderEnabled) && pdf.getNumberOfPages() > 1) {
      const finalPages = pdf.getNumberOfPages();
      for (let p = 2; p <= finalPages; p++) {
        pdf.setPage(p);
        if (ps.pageHeaderEnabled && profile?.businessName) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9);
          pdf.setTextColor(80);
          pdf.text(profile.businessName, 8, 6);
          pdf.setDrawColor(200); pdf.setLineWidth(0.2);
          pdf.line(8, 8, pdfWidth - 8, 8);
          pdf.setTextColor(0);
        }
        if (ps.pageNumbersEnabled) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(120);
          pdf.text(`Page ${p} of ${finalPages}`, pdfWidth - 8, pdfPageHeight - 4, { align: 'right' });
          pdf.setTextColor(0);
        }
      }
    }

    return pdf;
  };

  // Per-view keyboard shortcuts.
  //   Ctrl/Cmd+S       — save invoice (no PDF) if meaningful
  //   Ctrl/Cmd+P       — download PDF
  //   Ctrl/Cmd+Enter   — add a new line item (v1.10.22)
  //   Ctrl/Cmd+Shift+D — copy the line the cursor is in, else the last (v1.10.88)
  //   Ctrl/Cmd+Delete  — remove the line the cursor is in, with Undo (v1.10.88)
  //   Ctrl/Cmd+Shift+F — hide / show the live preview (v1.10.86, #211)
  //   Esc              — close the leave-guard modal (v1.10.22)
  useEffect(() => {
    const onKey = (e) => {
      // Esc closes the leave modal without needing Ctrl.
      if (e.key === 'Escape' && leaveModal) {
        e.preventDefault();
        setLeaveModal(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === 's' || e.key === 'S') {
        if (!isMeaningfulInvoice()) return; // nothing to save
        e.preventDefault();
        saveInvoiceToDB().then(async (no) => { if (no) { savedToast(); await refreshSavedPdf(no); } }).catch(() => toast('Save failed', 'error'));
      } else if ((e.key === 'p' || e.key === 'P') && !e.altKey) { // Ctrl+Alt+P opens Products (App.jsx)
        e.preventDefault();
        // Defer to the next tick so the keydown doesn't race the PDF render.
        setTimeout(() => generatePDF(), 0);
      } else if (e.key === 'Enter') {
        // Add a new line item. Doesn't fire when the user is inside a form
        // element that should get Enter (rich-text editor autofocus etc.) —
        // browsers dispatch Ctrl+Enter to the row-level input which won't
        // preventDefault by itself.
        e.preventDefault();
        addItem();
      } else if (e.shiftKey && (e.key === 'd' || e.key === 'D')) {
        // v1.10.88 - copy the line the cursor is in, just below it (the last
        // line when the cursor is in none).
        e.preventDefault();
        const here = cursorLineId();
        const copyId = Date.now().toString();
        setItems(prev => {
          if (prev.length === 0) return prev;
          const at = prev.findIndex((i) => i.id === here);
          const from = at >= 0 ? at : prev.length - 1;
          return [...prev.slice(0, from + 1), { ...prev[from], id: copyId }, ...prev.slice(from + 1)];
        });
        requestAnimationFrame(() => document.querySelector(`[data-item-id="${copyId}"] .line-item-name`)?.focus());
      } else if (e.key === 'Delete' && !e.shiftKey && !e.altKey) {
        // v1.10.88 - Ctrl+Delete removes the line the cursor is in (Undo in the message).
        const here = cursorLineId();
        if (!here) return;
        e.preventDefault();
        removeItem(here);
      } else if (e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        // v1.10.86 (#211) - hide or show the live preview (remembered, like the button).
        e.preventDefault();
        setPreviewCollapsed(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMeaningfulInvoice, leaveModal]);

  // v1.10.3 — Shared print-via-iframe helper. Prior code duplicated the
  // "createObjectURL + iframe + revoke on load" pattern in 3 places and
  // ALL 3 leaked the blob URL if `onload` never fired (broken PDF,
  // iframe blocked). Now: revoked in error handler AND unconditionally
  // on load. Iframe stays (reused by id) but does not accumulate.
  const printViaIframe = (blob) => {
    const url = URL.createObjectURL(blob);
    let cleaned = false;
    const cleanup = () => { if (!cleaned) { cleaned = true; URL.revokeObjectURL(url); } };
    // Belt: 90s hard timeout in case onload never fires.
    const timer = setTimeout(cleanup, 90_000);
    try {
      let frame = document.getElementById('fgsb-print-frame');
      if (!frame) {
        frame = document.createElement('iframe');
        frame.id = 'fgsb-print-frame';
        frame.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:0;height:0;border:0;';
        document.body.appendChild(frame);
      }
      frame.src = url;
      frame.onload = () => {
        try { frame.contentWindow.focus(); frame.contentWindow.print(); }
        catch { window.open(url, '_blank'); }
        // Give the print job ~60s to grab the buffer, then revoke.
        setTimeout(() => { clearTimeout(timer); cleanup(); }, 60_000);
      };
      frame.onerror = () => { clearTimeout(timer); cleanup(); };
    } catch (err) {
      clearTimeout(timer); cleanup(); throw err;
    }
  };

  // v1.10.42 — Vector-HTML thermal print (revived from v1.10.35). Clones
  // the on-screen invoice-preview element + the document's stylesheets
  // into a hidden iframe, sets @page: size WIDTHmm auto, and calls
  // iframe.contentWindow.print(). Text stays VECTOR all the way to the
  // printer driver — 203-dpi thermal rasterises at native resolution
  // → sharp glyphs regardless of font size, smaller print jobs, faster
  // buffer fill on cheap thermal printers with tiny buffers.
  //
  // This is what the v1.10.35 ThermalPreviewModal was doing before the
  // v1.10.36 revert. We lost it there because custom paper widths + a
  // separate modal-hosted <InvoicePreview> instance introduced CSS drift
  // vs the on-screen render. This revival uses the parent's existing
  // on-screen `printRef` (same DOM the user is seeing), avoiding that
  // drift class entirely.
  //
  // Returns true on success, false if the browser blocked programmatic
  // iframe print (rare — chrome/edge/safari all allow it from a user-
  // gesture click, which is our only caller). The false case lets the
  // caller fall back to the PDF path without a toast on the user.
  const printThermalViaHtml = async () => {
    if (!printRef.current) return false;
    const receipt = printRef.current.querySelector('#invoice-preview') || printRef.current;
    if (!receipt) return false;

    const paperCfg = getPaperSize(invoiceOptions.paperSize, invoiceOptions);
    const widthMm = paperCfg.widthMm || 80;

    // Collect the document's CSS text so the iframe renders identically.
    // Cross-origin stylesheets (Google Fonts, etc.) throw on cssRules
    // access — skip those; thermal renders fine with system fonts.
    const collectStyles = () => {
      const parts = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = sheet.cssRules;
          if (!rules) continue;
          for (const rule of Array.from(rules)) parts.push(rule.cssText);
        } catch { /* cross-origin, skip */ }
      }
      return parts.join('\n');
    };

    const doc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Print Receipt</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; }
    #invoice-preview {
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      box-shadow: none !important;
      background: #fff !important;
      color: #000 !important;
      min-height: 0 !important;
    }
    ${collectStyles()}
  </style>
</head>
<body>${receipt.outerHTML}</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;left:-99999px;top:0;width:0;height:0;border:0;';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    try {
      await new Promise((resolve) => {
        iframe.onload = resolve;
        iframe.srcdoc = doc;
      });
      // Wait for images (logo, QR) inside the iframe. 3s safety per image.
      const imgs = iframe.contentDocument?.querySelectorAll('img') || [];
      await Promise.all(Array.from(imgs).map(img => (
        img.complete
          ? Promise.resolve()
          : new Promise(r => { img.onload = r; img.onerror = r; setTimeout(r, 3000); })
      )));
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      // Give the driver ~8s to grab the buffer before we tear down.
      setTimeout(() => { try { iframe.remove(); } catch { /* ignore */ } }, 8000);
      return true;
    } catch (err) {
      console.warn('Direct thermal print failed, will fall back to PDF:', err);
      try { iframe.remove(); } catch { /* ignore */ }
      return false;
    }
  };

  // v1.10.3 — Thermal receipts (58mm / 80mm rolls) no longer go through
  // html2canvas → JPEG → jsPDF. That path was 100× the CPU/memory of
  // what's needed for a text-only receipt. Now: for thermal paper sizes
  // we hand the browser the invoice HTML directly via a print-focused
  // window.print() flow. Modern printer drivers handle 58/80mm rolls
  // natively when the CSS `@page size` matches.
  //
  // v1.10.33 — Bug fix: was `.startsWith('thermal')` which does NOT
  // match the `custom` preset even when its width is under 100mm
  // (getPaperSize returns kind='thermal' for those). So a user picking
  // Custom 76mm was routed through the sheet-print path — thick roll
  // wasted paper, watermark stamped on receipt, HSN/rate lines shown.
  // Now: single source of truth — getPaperSize().kind.
  const isThermalPaper = () => getPaperSize(invoiceOptions.paperSize, invoiceOptions).kind === 'thermal';

  // v1.10.84 (#161) - reported: with the preview hidden, Save / Download /
  // Print opened it and closed it again (v1.10.26 un-hid it for every
  // capture). Nothing needs it on screen: thermal printing builds its own
  // iframe from the receipt HTML (v1.10.42), and html2canvas captures a CLONE
  // of the page, in which showHiddenPaneInClone puts the hidden pane back at
  // left 0, fully opaque. The live pane keeps its real 794px layout
  // off-screen, so the page-break measurements are the same.

  // v1.10.36 — Print pipeline split into two functions:
  //   1. `executePrint` — the actual work (buildPDF → printViaIframe).
  //      This is the SAME code path that was working in v1.10.34 and
  //      after the v1.10.35 → v1.10.36 revert. Guaranteed reliable.
  //   2. `directPrint` — user-facing Print button click handler. For
  //      thermal invoices, opens the PrintPreviewModal first so the
  //      user sees exactly what will print before it goes. For A4/sheet,
  //      calls executePrint directly because the OS print dialog
  //      already shows a full page preview.
  //
  // The modal DOES NOT re-render or re-serialize anything for printing
  // — its Print button just calls executePrint, which uses the parent's
  // existing on-screen `printRef`. Both the modal's <InvoicePreview>
  // and the printed output come from the SAME component with the SAME
  // props → bit-for-bit identical. Zero CSS drift risk (this was the
  // v1.10.35 bug — a re-serialized iframe DOM diverged from the on-
  // screen render because of dropped cross-origin fonts + max-width
  // caps beating inline widths). See PrintPreviewModal.jsx for details.
  // Save before any PDF or print is made, counting it as printed once more.
  // A new invoice gets its real number here (the form only shows a peek until
  // the first save), so the PDF must be built AFTER this, once the preview has
  // re-rendered with that number. Returns the saved number, or null.
  const saveForOutput = async () => {
    if (readOnlyDoc) return details.invoiceNumber; // printed or downloaded as it is
    const prevPrinted = editingBill && !editingBill._isDuplicate ? Number(editingBill.printedCount) || 0 : 0;
    const no = await saveInvoiceToDB(false, {
      printedCount: prevPrinted + 1,
      lastPrintedAt: new Date().toISOString(),
    });
    if (!no) return null;
    hasOutput.current = true;
    clearDraft();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    return no;
  };

  // Prints what the preview shows. Returns true when it was sent to print.
  // savedNumber: the invoice's number, to keep a copy of the PDF printed (v1.10.90).
  const printPreview = async (savedNumber) => {
    try {
      // v1.10.42 — Thermal + user hasn't opted out of direct print?
      // Try the vector-HTML path first. If the browser blocks it
      // (returned false), silently fall through to the PDF path so
      // the user still gets a print — no surfaced error required.
      if (isThermalPaper() && (getPrintSettings().thermalPrintMode || 'direct') === 'direct') {
        const ok = await printThermalViaHtml();
        if (ok) return true;
      }
      const pdf = await buildPDF({ forPrint: true });
      const blob = pdf.output('blob');
      printViaIframe(blob);
      if (savedNumber) keepPdfCopy(blob, copyBill(savedNumber), { ask: false });
      return true;
    } catch (err) {
      console.error('Print failed', err);
      toast('Print failed — try Download PDF instead', 'error');
      return false;
    }
  };

  const executePrint = async () => {
    if (!printRef.current) return;
    setSaving(true);
    try {
      // Printing hands the client a numbered invoice, so it is saved first,
      // like Save & Download (it used to print without saving at all).
      const saved = await saveForOutput();
      if (!saved) return;
      await printPreview(saved);
    } catch (err) {
      console.error('Print failed', err);
      toast('Print failed — try Download PDF instead', 'error');
    } finally {
      setSaving(false);
    }
  };

  // v1.10.77 (#86) - opened by the Dashboard's Print button: print once the
  // preview has drawn, then go back to the Dashboard.
  // The timer only raises a flag: the print itself runs on the next render,
  // with the invoice loaded. (Calling the print from the timer used the first
  // render's empty form: 'Bill must have an id'.)
  const [printOnOpen, setPrintOnOpen] = useState(false);
  const printOnOpenDone = useRef(false);
  useEffect(() => {
    if (!editingBill?._printOnOpen) return undefined;
    const t = setTimeout(() => setPrintOnOpen(true), 1500);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!printOnOpen || printOnOpenDone.current) return;
    printOnOpenDone.current = true;
    // A saved invoice printed as it is: nothing in it is saved again (a full
    // save would refresh its business details and options from today's
    // settings); only the print count goes up on the stored copy.
    (async () => {
      setSaving(true);
      try {
        if (printRef.current && await printPreview(editingBill.invoiceNumber)) {
          const stored = (await getAllBills()).find((b) => b.id === editingBill.id);
          if (stored) {
            await saveBill({ ...stored, printedCount: (Number(stored.printedCount) || 0) + 1, lastPrintedAt: new Date().toISOString() }, { overwrite: true });
          }
        }
      } catch (err) {
        console.error('Print failed', err);
      } finally {
        setSaving(false);
      }
      clearDraft();
      onBack();
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printOnOpen]);

  const directPrint = async () => {
    if (!printRef.current) return;
    // v1.10.58 (#47) — same gate as Save: printing persists the bill and
    // reserves an invoice number, so a blank one must not get through here
    // either.
    const problem = validateForSave();
    if (problem) { showProblem(problem); return; }
    if (isThermalPaper()) {
      // Thermal → show the preview modal. Actual print fires from the
      // modal's Print button via executePrint. User can Cancel there
      // if the preview looks wrong.
      setShowPrintPreview(true);
      return;
    }
    // A4 / A5 / Letter / Legal — go straight to print. Chrome's own
    // dialog already shows a page-accurate preview, no in-app modal
    // needed for these.
    await executePrint();
  };

  // v1.10.83 - the preview window can now be opened any time (Full view), so
  // its Print button gets the same blank-invoice check as the Print button.
  const printFromPreview = async () => {
    const problem = validateForSave();
    if (problem) { showProblem(problem); return; }
    await executePrint();
  };

  // v1.10.90 - a copy in the app's "Saved Invoices" folder only when Settings
  // -> Print & PDF -> Invoice PDFs says so (asked the first time a PDF is
  // downloaded or shared; components/PdfCopies.jsx). This is the bill it is
  // filed under: Saved Invoices\<Company>\<YYYY>\<MM Month>\<TYPE>_<number>.pdf.
  const copyBill = (no) => ({
    invoiceNumber: no, invoiceType, invoiceDate: details.invoiceDate,
    status: editingBill && !editingBill._isDuplicate && !editingBill._convertToType ? editingBill.status : '',
    data: { profile, client },
  });

  // v1.10.76 (#83) - reported: editing an invoice and pressing Save updated
  // the invoice but left the old PDF in Saved Invoices. If this invoice was
  // ever downloaded or printed, Save now rebuilds that PDF too (no download).
  const refreshSavedPdf = async (savedNumber) => {
    if (!hasOutput.current || !printRef.current || pdfCopiesChoice() !== 'copy') return;
    const bill = copyBill(savedNumber);
    if (bill.status === 'cancelled') return;
    try {
      const pdf = await buildPDF({ archive: true });
      await savePdfCopy(pdf.output('blob'), bill);
      toast('The PDF in Saved Invoices is updated too', 'info');
    } catch (err) {
      console.error('Saved Invoices PDF refresh failed:', err);
      toast('Invoice saved, but its PDF in Saved Invoices could not be updated. Use Download PDF.', 'warning');
    }
  };

  const generatePDF = async () => {
    if (!printRef.current) return;
    // v1.10.58 (#47) — same gate as Save: printing persists the bill and
    // reserves an invoice number, so a blank one must not get through here
    // either.
    const problem = validateForSave();
    if (problem) { showProblem(problem); return; }
    try {
      setSaving(true);
      setPdfBusy(true);
      // Save first so the PDF shows the number the invoice was saved under.
      const savedNumber = await saveForOutput();
      if (!savedNumber) return;
      const pdf = await buildPDF();
      const fileName = pdfFileName(typeConfig.prefix, savedNumber);
      pdf.save(fileName);

      const pdfBlob = pdf.output('blob');
      toast('Invoice downloaded to your Downloads folder', 'success');
      // A cancelled invoice keeps its CANCELLED-stamped copy (and the original
      // kept for Undo); downloading it again leaves those alone.
      keepPdfCopy(pdfBlob, copyBill(savedNumber));
      uploadToGoogleDrive(pdfBlob, fileName);

      // v1.10.3 — auto-print via the shared printViaIframe helper.
      // v1.10.5 — also fire when the loaded client has autoPrint=true,
      // even if the app-wide autoPrintOnSave is off (per-client override).
      const ps = getPrintSettings();
      if (ps.autoPrintOnSave || invoiceOptions.clientAutoPrint) {
        try { printViaIframe(pdfBlob); }
        catch { /* non-fatal — user already has the PDF downloaded */ }
      }
    } catch (err) {
      console.error(err);
      toast('Failed to generate PDF.', 'error');
    } finally {
      setSaving(false);
      setPdfBusy(false);
    }
  };

  const shareWhatsApp = () => {
    // v1.10.29 — reported: "when i use whatsapp button it is sending
    // subtotal amount". Cause: this used `items.reduce((s, i) => s +
    // (i.quantity * i.rate), 0)` — that's the pre-tax subtotal, not the
    // invoice total. Now uses totals.total (post-tax, post-discount, with
    // round-off + TCS + invoice-level discount all applied) — the same
    // number that appears on the PDF and gets saved as bill.totalAmount.
    // v1.10.84 (#156) - the same full message as the Invoices list, built
    // from the form (payments and status from the saved invoice, if any).
    // v1.10.86 - the PDF goes along (copied for Ctrl+V in the chat on the PC,
    // the Share sheet on a phone). Like Save PDF, the invoice is saved first,
    // so the PDF and the message carry the number it was saved under.
    if (!printRef.current) return;
    const problem = validateForSave();
    if (problem) { showProblem(problem); return; }
    sendPdfOnWhatsApp({ phone: client?.phone, toast, prepare: async () => {
      setSaving(true);
      try {
        const savedNumber = await saveForOutput();
        if (!savedNumber) return null;
        const bill = {
          invoiceNumber: savedNumber, invoiceDate: details.invoiceDate, clientName: client?.name, invoiceType,
          totalAmount: totals.total, currency: invoiceOptions.currency || 'INR',
          payments: editingBill?._isDuplicate ? [] : editingBill?.payments,
          paidAmount: editingBill?._isDuplicate ? 0 : editingBill?.paidAmount,
          status: editingBill?._isDuplicate ? '' : editingBill?.status,
          data: { details, invoiceOptions, totals },
        };
        const pdf = await buildPDF();
        keepPdfCopy(pdf.output('blob'), copyBill(savedNumber));
        // v1.10.87 (#226, review) - total due with their other unpaid invoices and
        // the opening balance still owed, as the Invoices list and Clients page count it.
        const receiptsNow = savedClientNow ? await getAllReceipts().catch(() => []) : [];
        const opening = savedClientNow ? openingDue(savedClientNow, allBillsForCredit, receiptsNow || [], profile).due : 0;
        return { blob: pdf.output('blob'), fileName: pdfFileName(typeConfig.prefix, savedNumber), message: invoiceShareMessage(bill, profile, clientTotalDue(bill, allBillsForCredit, profile, opening).earlier) };
      } finally { setSaving(false); }
    } });
  };

  const exportEWayBill = () => {
    if (!profile?.gstin) { toast('Set your GSTIN in Settings first', 'warning'); return; }
    // v1.10.74 - a blank invoice made an E-Way Bill JSON the portal rejects.
    if (!items.some(i => (i.name || '').trim() && (i.quantity || 0) * (i.rate || 0) > 0)) {
      toast('Add at least one item with a quantity and rate first.', 'warning');
      return;
    }
    // v1.10.1 — Pass taxInclusive so back-calc taxable value on line items.
    // Otherwise E-Way Bill portal rejects with `amount_mismatch` on MRP-inclusive invoices.
    // A missing PIN code (or a non-Indian business) throws with what to fill
    // and where; uncaught, the click used to do nothing at all.
    let ewb;
    try {
      ewb = generateEWayBillJSON(profile, client, details, billItems, totals, invoiceType, { taxInclusive, dispatchFrom: details.dispatchFrom });
    } catch (err) {
      toast(err.message || 'Could not make the E-Way Bill file', 'warning', 8000);
      return;
    }
    const blob = new Blob([JSON.stringify(ewb, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EWB-${details.invoiceNumber?.replace(/\//g, '-') || 'draft'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('E-Way Bill JSON downloaded', 'success');
  };

  // v1.10.83 (#111) - store (or remove) the IRN on the saved invoice. Only the
  // einvoice field changes: the stored copy is read fresh and written back
  // with it, whatever is still being edited on screen.
  const einvoiceOn = isModuleEnabled('einvoice', getEnabledModules());
  // v1.10.83 - these switches in Settings → Features used to do nothing.
  // An invoice that already has TDS / TCS keeps its box, so it can be edited.
  const tdsTcsOn = isModuleEnabled('tdsTcs', getEnabledModules());
  const ewayOn = isModuleEnabled('ewayBill', getEnabledModules());
  const phoneFirstOn = isModuleEnabled('phoneFirst', getEnabledModules());
  const agentsOn = isModuleEnabled('agents', getEnabledModules()); // v1.10.90 (#265)
  const orderInfo = isIssuedInvoice && invoiceType === 'sales-order' ? orderSummary(editingBill, allBillsForCredit) : null;
  // v1.10.86 (#147, #189) - the totals while typing, beside Save: the same
  // `totals` the preview prints and Save stores. Received is "Received now"
  // on a new or unpaid sale, else what was already paid on this invoice.
  const money = (n) => formatCurrency(Number(n) || 0, invoiceOptions.currency || 'INR');
  const itemCount = items.filter((i) => String(i.name || '').trim()).length;
  const receivedShown = canReceiveNow ? Math.max(0, Number(receivedNow.amount) || 0) + (splitNow.shown ? Math.max(0, Number(splitNow.amount) || 0) : 0) : paidSoFar;
  const balanceShown = Math.max(0, Math.round((receivableNow - receivedShown) * 100) / 100);
  // v1.10.86 - the short words a folded section shows while closed.
  const clientSummary = [
    [client.city || client.address, client.state].filter(Boolean).join(', '),
    client.gstin && `${getCountryConfig(client.country || profile?.country).taxIdLabel} ${client.gstin}`,
    client.phone,
    details.shipToSameAsBilling === false && 'ships to another address',
  ].filter(Boolean).join(' · ');
  const termsLines = htmlLineCount(customTerms);
  const termsName = (termsLast === 'preset' && TERMS_PRESETS.find((p) => p.id === termsPresetId)?.label) || termsTemplates.find((t) => t.id === selectedTermsId)?.name || TERMS_PRESETS.find((p) => p.id === termsPresetId)?.label || 'Custom';
  // v1.10.86 - the line each card of this screen shows while it is closed.
  const shortDate = (d) => {
    const at = d ? parseLocalDate(d) : null;
    // Kept on one line (no-break spaces) when the summary wraps.
    return at && !isNaN(at.getTime()) ? at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ /g, '\u00a0') : '';
  };
  const notesLines = htmlHasText(customNotes) ? Math.max(1, htmlLineCount(customNotes)) : 0;
  // v1.10.86 - each line's amount, from the same per-line figures the totals add up.
  const lineAmountOf = (idx) => { const l = totals.lines?.[idx]; return l ? Math.round((l.taxable + l.tax + l.cess) * 100) / 100 : 0; };
  const lineTaxOf = (idx) => { const l = totals.lines?.[idx]; return l ? Math.round((l.tax + l.cess) * 100) / 100 : 0; };
  const cardSummary = {
    type: [typeConfig?.label || invoiceType, { goods: 'Goods', services: 'Services', mixed: 'Mixed' }[invoiceOptions.invoiceMode || 'goods']].join(' · '),
    client: client.name?.trim() ? [client.name.trim(), clientSummary].filter(Boolean).join(' · ') : 'No client yet',
    items: itemCount ? `${itemCount} item${itemCount === 1 ? '' : 's'} · ${money(totals.total)}` : 'No items yet',
    details: [details.invoiceNumber, shortDate(details.invoiceDate), details.dueDate && `due ${shortDate(details.dueDate)}`].filter(Boolean).join(' · '),
    terms: [
      `Terms: ${termsLines ? termsName : 'none'}`,
      notesLines > 0 && `Notes: ${notesLines} line${notesLines === 1 ? '' : 's'}`,
      internalNote.trim() && 'Private note',
      extraSections.length > 0 && `${extraSections.length} extra page${extraSections.length === 1 ? '' : 's'}`,
    ].filter(Boolean).join(' · '),
  };
  const notPrinted = (key) => (invoiceOptions[key] === false ? ' · not printed' : '');
  const saveEinvoice = async (value) => {
    try {
      const stored = (await getAllBills()).find((b) => b.id === savedId.current);
      if (!stored) { toast('Save the invoice first.', 'warning'); return false; }
      const { einvoice: _old, ...rest } = stored;
      await saveBill(value ? { ...rest, einvoice: value } : rest, { overwrite: true });
      setEinvoice(value);
      toast(value ? 'IRN saved. It now prints on the invoice.' : 'IRN removed', 'success');
      return true;
    } catch (err) {
      console.error('Saving the IRN failed', err);
      toast('Could not save the IRN. Try again.', 'error');
      return false;
    }
  };

  // v1.10.90 (#317) - under "Round-off line": how this invoice rounds (nearest,
  // up, down) or a round-off typed by hand. The default is in Settings.
  const manualRound = manualRoundOff(invoiceOptions);
  const roundOffControls = invoiceOptionOn(invoiceOptions, 'showRoundOff') && (
    <div className="round-off-choice" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.45rem', fontSize: '0.8rem' }}>
      <label htmlFor="round-off-mode">Rounding</label>
      <select id="round-off-mode" className="form-input" style={{ width: 'auto', fontSize: '0.8rem' }}
        value={invoiceOptions.roundOffManual != null ? 'manual' : (invoiceOptions.roundOffMode || 'nearest')}
        onChange={(e) => {
          const v = e.target.value;
          setInvoiceOptions((prev) => (v === 'manual'
            ? { ...prev, roundOffManual: String(totals.roundOff || 0) }
            : { ...prev, roundOffMode: v, roundOffManual: undefined }));
        }}>
        {ROUND_OFF_MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        <option value="manual">Type the amount</option>
      </select>
      {invoiceOptions.roundOffManual != null && (
        <input type="number" step="0.01" className="form-input" style={{ width: 100, fontSize: '0.8rem' }}
          aria-label="Round-off amount (minus to take off)" title="Add (or take off with a minus) this amount to the total"
          value={invoiceOptions.roundOffManual}
          onChange={(e) => setInvoiceOptions((prev) => ({ ...prev, roundOffManual: e.target.value }))} />
      )}
      {manualRound !== null && Math.abs(manualRound) >= 1 && (
        <span className="text-muted" style={{ fontSize: '0.72rem' }}>A round-off is usually less than 1.</span>
      )}
    </div>
  );

  // Field-level toggles, grouped: which of them belong to which panel (tab).
  // Any default field can be left off the PDF without losing its data.
  const optionGroups = (tab) => (
    [
        // The paper-size drop-down is drawn by the .map() below.
        { group: '__PAPER_SIZE__', tab: 'look', items: [] },
        { group: 'Header & branding', tab: 'look', items: [
          ['showLogo', 'Logo'],
          ['showBusinessName', 'Business name'],
          ['showBusinessAddress', 'Business address'],
          ['showBusinessPhone', 'Business phone'],
          ['showBusinessEmail', 'Business email'],
          ['showState', 'Business state'],
          ['showGSTIN', 'Tax ID (GSTIN/VAT/etc.)'],
        ]},
        { group: 'Client / Bill-to', tab: 'client', items: [
          ['showClientAddress', 'Client address'],
          ['showClientPhone', 'Client phone'],
          ['showClientEmail', 'Client email'],
          ['showPlaceOfSupply', 'Place of Supply'],
        ]},
        { group: 'Invoice meta', tab: 'details', items: [
          ['showInvoiceNumber', 'Invoice number'],
          ['showInvoiceDate', 'Invoice date'],
          ['showDueDate', 'Due date'],
          // v1.10.87 (#230) - when the invoice was first saved (a new one: now).
          ['showTime', 'Date & time it was made (e.g. 28 Nov 2026, 3:12 pm)'],
        ]},
        // v1.10.84 (#152, #138) - showGST was labelled "Tax % column" but
        // has always switched GST off for the whole invoice. It gets
        // its own group and a name that says so; hiding the columns
        // alone is showTaxColumns below.
        { group: 'Tax', tab: 'items', items: [
          ['showGST', 'Charge GST on this invoice (GST/VAT/etc.) - untick for no tax at all'],
        ]},
        { group: 'Items table', tab: 'items', items: [
          ['showHSN', 'HSN/SAC column'],
          ['showItemQty', 'Qty column'],
          // v1.10.33 — Renamed from "Unit column" to match
          // reality: InvoicePreview renders the unit INSIDE the
          // Qty cell ("5 Nos", not a separate column). Prior
          // label misled users into unticking Qty and expecting
          // Unit to survive as its own column — it just vanished
          // instead. Label now describes what actually happens.
          // v1.10.83 - off by itself in Services mode (see the mode chips).
          ['showItemUnit', 'Unit (Hrs, Nos...) next to Qty'],
          // v1.10.86 - (#189, #192) information only: never changes the rate or totals.
          ['showMRP', 'MRP column (printed price; does not change the bill)'],
          // v1.10.88 (#229) - only with Batch and expiry on; printed only when a line has a batch.
          ...(batchesOn() ? [['showBatch', 'Batch and Exp. columns (lines with a batch)']] : []),
          ['showRateColumn', 'Rate column'],
          ['showDiscount', 'Discount column'],
          ['showTaxColumns', 'Tax % columns (rate and tax on each line; GST is still charged)'],
          ['showCess', 'GST Cess % column (India — tobacco/auto/coal)'],
          // v1.10.88 (#253) - printed only while GST is shown; the Amount (taxable) column stays.
          ['showTotalInclGst', 'Total incl. GST column', "Adds each item's full price with GST, so buyers see what one line really costs. Taxable value and GST stay on the bill."],
        ]},
        { group: 'Totals', tab: 'items', items: [
          ['showSubtotal', 'Subtotal row'],
          ['showAmountWords', 'Amount in words'],
          ['showRoundOff', 'Round-off line'],
          // v1.10.90 (#314) - idea from PR #314 by @00Abid; the Tally and Boxed designs only (InvoiceGridLayout.jsx).
          ...(showGST ? [['chargesBelowTaxes', 'Show 0% charges below the taxes (Tally / Boxed grid)', 'Tally and Boxed designs: 0% lines with no HSN/SAC (packing, freight) and the delivery charges line at 0% print under CGST / SGST instead of in the item table. The total does not change.']] : []),
          ['showHsnSummary', 'HSN/SAC tax summary table'],
          ['showTaxInWords', 'Tax amount in words'],
          // v1.10.89 (#271) - printed only once money is received.
          // v1.10.90 (#318) - on every paper size: A4 prints Paid and Balance due.
          getPaperSize(invoiceOptions.paperSize, invoiceOptions).kind === 'thermal'
            ? ['showPaidBy', 'Paid by (Cash, UPI...) on the receipt']
            : ['showPaidBy', 'Paid (Cash, UPI...) and balance due, once money is received'],
        ]},
        { group: 'Compliance flags (India)', tab: 'details', items: [
          ['reverseCharge', 'Reverse Charge applies (Section 9(3)/9(4)) — recipient pays GST'],
          // v1.10.88 (#246) - hides "Reverse Charge: No" only; Yes always prints.
          ['showReverseChargeLine', 'Reverse charge line ("Reverse Charge: No"; Yes always prints)', 'GST Rule 46(p) asks a tax invoice to say whether reverse charge applies. Hide only if your CA agrees.'],
        ]},
        { group: 'Footer', tab: 'terms', items: [
          ['showBankDetails', 'Bank details'],
          ['showAccountLabel', 'Show "Pay via: <account>" label above bank block'],
          // v1.10.74 - the QR needs a rupee invoice with a UPI ID, not an Indian business.
          ['showUPI', 'UPI QR (rupee invoices)'],
          ['showSignature', 'Signature block'],
          ['showSignatoryText', 'Show "Authorized Signatory" caption'],
          ['showTerms', 'Terms & Conditions'],
          ['showNotes', 'Notes / Remarks'],
          // v1.10.84 - GST rules want it on export / SEZ invoices: hide only if it is in your terms.
          ['showExportDeclaration', 'Export / LUT declaration (exports and SEZ; GST rules want it on the invoice)'],
          ['showSystemGeneratedNote', 'Note: system-generated invoice, no signature or stamp required'],
          // v1.10.89 (#285) - only with the note on.
          ...(invoiceOptionOn(invoiceOptions, 'showSystemGeneratedNote') ? [['signatureWithNote', 'Print your uploaded signature and stamp with that note', 'Unticked, only the note prints.']] : []),
          ['showDeclaration', 'Declaration'],
          ['showCustomerSeal', "\"Customer's Seal and Signature\" box (Boxed grid / Tally style)"],
        ]},
      ].filter((section) => section.tab === tab).map((section) => {
        if (section.group === '__PAPER_SIZE__') {
          return (
            <div key="paper-size" style={{ marginBottom: '0.6rem' }}>
              <div className="panel-settings-label">Paper / print size <HelpButton title="Paper size" doc="invoice-options#paper-size" size={16} /></div>
              <select className="form-input" style={{ fontSize: '0.85rem' }}
                value={invoiceOptions.paperSize || 'a4'}
                onChange={e => setInvoiceOptions(prev => ({ ...prev, paperSize: e.target.value }))}>
                {Object.entries(PAPER_SIZES).map(([key, ps]) => (
                  <option key={key} value={key}>{ps.label}</option>
                ))}
              </select>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0.3rem 0 0' }}>
                {getPaperSize(invoiceOptions.paperSize, invoiceOptions).hint}
              </p>

              {/* Custom size inputs — shown only when Custom preset picked */}
              {invoiceOptions.paperSize === 'custom' && (
                <div style={{ marginTop: '0.5rem', padding: '0.55rem 0.65rem', background: 'var(--bg-secondary)', borderRadius: 6, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 600, display: 'block', marginBottom: 3 }}>Width (mm)</label>
                    <input type="number" min="30" max="500" step="1"
                      value={invoiceOptions.customPaperWidth || 80}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, customPaperWidth: parseInt(e.target.value, 10) || 80 }))}
                      className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 600, display: 'block', marginBottom: 3 }}>Height (mm)</label>
                    <input type="number" min="50" max="1200" step="1"
                      value={invoiceOptions.customPaperHeight || 297}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, customPaperHeight: parseInt(e.target.value, 10) || 297 }))}
                      className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }} />
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', gridColumn: 'span 2', margin: 0 }}>
                    Tip: enter your printer's <strong>printable</strong> width, not the roll width. Most 58mm thermals print at 48mm; 80mm print at 72mm. <strong>Below 100mm width auto-switches to thermal receipt layout</strong> — same rendering as the 58/80mm presets, just at your exact size.
                  </p>
                  {/* v1.10.30 — quick-pick chips for uncommon thermal rolls. */}
                  <div style={{ gridColumn: 'span 2', display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', alignSelf: 'center' }}>Quick-pick:</span>
                    {[
                      { label: '40mm', w: 32 },
                      { label: '76mm', w: 68 },
                      { label: '90mm', w: 80 },
                      { label: '110mm', w: 102 },
                    ].map(p => (
                      <button type="button" key={p.label}
                        onClick={() => setInvoiceOptions(prev => ({ ...prev, customPaperWidth: p.w, customPaperHeight: 297 }))}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}
                        title={`Set to ${p.label} roll (${p.w}mm printable × auto height)`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Thermal-only extra settings — only shown when a
                  thermal paper size is picked. Each control maps
                  to an invoiceOptions field consumed by the
                  thermal render path in InvoicePreview. */}
              {getPaperSize(invoiceOptions.paperSize, invoiceOptions).kind === 'thermal' && (
                <div style={{ marginTop: '0.6rem', padding: '0.6rem', background: 'var(--bg-secondary)', borderRadius: 6 }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>
                    Thermal printer settings <HelpButton title="Thermal printer settings" doc="invoice-options#thermal-options" size={16} />
                  </div>

                  <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '0.35rem' }}>
                    <span style={{ fontWeight: 600 }}>Font size</span>
                    <select className="form-input"
                      style={{ fontSize: '0.78rem', marginTop: 2 }}
                      value={invoiceOptions.thermalFontSize || 'medium'}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, thermalFontSize: e.target.value }))}>
                      <option value="small">Small (fits more per page)</option>
                      <option value="medium">Medium (recommended)</option>
                      <option value="large">Large (easier to read)</option>
                    </select>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', marginTop: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!invoiceOptions.thermalCompact}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, thermalCompact: e.target.checked }))}
                      style={{ marginTop: 2, accentColor: 'var(--primary)' }} />
                    <span>
                      <strong>Compact mode</strong>
                      <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        Tighter item rows, to save paper on long orders. Whether HSN and the quantity × rate line print is set in Print Settings.
                      </span>
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', marginTop: '0.4rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={invoiceOptions.thermalCutMark !== false}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, thermalCutMark: e.target.checked }))}
                      style={{ marginTop: 2, accentColor: 'var(--primary)' }} />
                    <span>
                      <strong>Cut mark at bottom</strong>
                      <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        Prints a CUT HERE line to tear against. Turn it off if your printer cuts the paper itself.
                      </span>
                    </span>
                  </label>
                </div>
              )}
            </div>
          );
        }
        return (
          <div key={section.group} style={{ marginBottom: '0.6rem' }}>
            <div className="panel-settings-label">{section.group} <HelpButton title={section.group} doc={OPTION_GROUP_HELP[section.group]} size={16} /></div>
            <div className="options-grid" style={section.items.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}>
              {section.items.map(([key, label, hint]) => {
                // These default to OFF; everything else defaults to ON.
                // v1.10.70 - showSystemGeneratedNote added: without it the box
                // showed ticked while the invoice printed no note.
                const checked = invoiceOptionOn(invoiceOptions, key);
                // v1.10.88 - the system-generated note can stand in for the signatory block.
                const noSig = SIGNATORY_KEYS.includes(key) && invoiceOptionOn(invoiceOptions, 'showSystemGeneratedNote') && !invoiceOptionOn(invoiceOptions, 'signatureWithNote');
                return (
                  <label key={key} className="option-toggle" title={noSig ? 'Hidden: this invoice prints only the note' : hint}
                    style={noSig ? { opacity: 0.55 } : undefined}>
                    <input type="checkbox" checked={checked} disabled={noSig} onChange={() => toggleOption(key)} />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
            {section.group === 'Totals' && roundOffControls}
          </div>
        );
      })
  );

  // v1.10.89 - More invoice details: the boxes this kind of business uses.
  const detailArgs = { typeId: getBusinessType(), services: servicesMode, used: detailsUsed, details };
  const detailShown = shownDetailFields({ ...detailArgs, own: invoiceOptions.detailFields });

  const openSettings = (tab) => { setSettingsBefore({ options: invoiceOptions, taxInclusive }); setSettingsTab(tab); };
  const closeSettings = () => setSettingsTab('');
  // What the settings window previews: this invoice, or sample items while it has none.
  const settingsSample = !!settingsTab && !items.some((i) => String(i.name || '').trim());
  const settingsPreview = settingsTab ? (() => {
    const shown = { profile, client, details, items: billItems, totals, invoiceType, customTerms, customNotes, extraSections, options: invoiceOptions, einvoice, madeAt, payments: printedPayments };
    if (!settingsSample) return shown;
    const lines = sampleLines(items[0]?.taxPercent ?? 18);
    const buyer = client.name ? client : { ...client, ...sampleBuyer(profile?.state) };
    const when = { ...details, dueDate: details.dueDate || details.invoiceDate };
    return { ...shown, client: buyer, details: when, items: lines, totals: computeInvoiceTotals({ items: lines, profile, client: buyer, details: when, showGST, taxInclusive, invoiceOptions }) };
  })() : null;

  return (
    <div className="generator-container">
      {readOnlyDoc && (
        <div className="notice notice-info" role="status" style={{ marginBottom: '0.75rem' }}>
          {readOnlyByLogin ? NO_EDIT : editingBill.convertedTo
            ? `Converted to ${editingBill.convertedTo}. This copy is read-only; you can still download or print it.`
            : 'This invoice is cancelled and read-only; you can still download or print it. Undo the cancel on the Dashboard to change it.'}
          <HelpButton title="When an invoice cannot be changed" doc="invoices#read-only" size={16} />
        </div>
      )}
      {einvoice?.irn && !readOnlyDoc && (
        <div className="notice notice-warn" role="status" style={{ marginBottom: '0.75rem' }}>
          This invoice has an IRN. Changes made here are not sent to the e-invoice portal. To correct an e-invoice, cancel it on the portal (within 24 hours) and issue a new one, or issue a credit note.
          <HelpButton title="E-invoicing" doc="gst-returns#e-invoice" size={16} />
        </div>
      )}
      {showEinvoice && (
        <EInvoiceEditorModal
          bill={{
            invoiceNumber: details.invoiceNumber, invoiceDate: details.invoiceDate, invoiceType,
            status: editingBill && !editingBill._isDuplicate ? editingBill.status : 'unpaid',
            currency: invoiceOptions.currency || 'INR', einvoice,
            data: { profile, client, details, items: billItems, totals, invoiceType, customTerms, invoiceOptions, taxInclusive },
          }}
          profile={profile} bills={allBillsForCredit} saved={showEinvoice.saved}
          onSaveIrn={saveEinvoice} onClose={() => setShowEinvoice(false)} />
      )}
      <div className="generator-toolbar" ref={toolbarRef}>
        <div className="flex gap-2 items-center">
          <button title="Go back to the invoices list" className="btn btn-secondary" onClick={handleBack}><ArrowLeft size={18} /> Back</button>
          <HelpButton title="Invoice Generator — how to use" doc="invoices" />
          {/* v1.10.37 — Auto-save status pill. Reported: prior plain
              grey text next to Back button looked unstyled. Now it's a
              proper chip with a coloured dot indicator that matches
              state (blue-pulse saving, green saved, amber draft) and
              CLICKS to focus the first missing field on the draft
              state so users can fix what's blocking auto-save. */}
          {(() => {
            const saving = autoSaveStatus === 'saving';
            const saved = autoSaveStatus === 'saved';
            const isDraft = autoSaveStatus === 'idle' && !isMeaningfulInvoice();
            const color = saving ? '#3b82f6' : saved ? '#059669' : isDraft ? '#d97706' : '#94a3b8';
            const bg = saving ? 'rgba(59, 130, 246, 0.12)'
              : saved ? 'rgba(5, 150, 105, 0.12)'
              : isDraft ? 'rgba(217, 119, 6, 0.12)'
              : 'var(--bg-secondary)';
            const label = saving ? 'Saving…'
              : saved ? 'All changes saved'
              : isDraft ? 'Draft'
              : ((!editingBill || editingBill._isDuplicate) && !hasBeenSaved.current) ? 'Not saved yet'
              : 'Ready';
            // Focus the first missing input to accelerate the "make it
            // saveable" path (v1.10.86: opening its card first if it is closed).
            const onClick = () => { if (isDraft) focusMissing(); };
            return (
              <button type="button" onClick={onClick} disabled={!isDraft}
                title={isDraft ? 'Not saved yet: something is missing. Click to go to it.' : `${label}. Saved by itself as you type.`}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  fontSize: '0.75rem', fontWeight: 600,
                  padding: '0.35rem 0.7rem',
                  borderRadius: 999,
                  background: bg,
                  border: `1px solid ${color}55`,
                  color: color,
                  cursor: isDraft ? 'pointer' : 'default',
                }}>
                {saving && <Loader size={12} className="spin" />}
                {saved && <Check size={12} />}
                {!saving && !saved && (
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: color,
                    boxShadow: isDraft ? `0 0 0 3px ${color}33` : 'none',
                  }} />
                )}
                {label}
              </button>
            );
          })()}
        </div>
        {/* v1.10.86 (#147, #189) - the total while typing, in the bar that stays on screen.
            v1.10.89 - on a computer only the total (and balance), so the bar is one
            row; the rest is in its tooltip and in the preview. A phone shows all. */}
        <div className="invoice-total-bar" data-testid="invoice-total-bar" role="group" aria-label="Invoice totals"
          title={[`${itemCount} item${itemCount === 1 ? '' : 's'}`, `Taxable ${money(totals.taxableAmount)}`, showGST && `${taxLabel} ${money(totals.totalTaxAmount)}`,
            receivedShown > 0.005 && `${canReceiveNow ? 'Received' : 'Paid'} ${money(receivedShown)}`].filter(Boolean).join(' · ')}>
          <span className="itb-cell itb-more"><strong>{itemCount}</strong> item{itemCount === 1 ? '' : 's'}</span>
          <span className="itb-cell itb-more">Taxable <strong>{money(totals.taxableAmount)}</strong></span>
          {showGST && <span className="itb-cell itb-more">{taxLabel} <strong>{money(totals.totalTaxAmount)}</strong></span>}
          <span className="itb-cell itb-total">Total <strong>{money(totals.total)}</strong></span>
          {receivedShown > 0.005 && (
            <>
              <span className="itb-cell itb-more">{canReceiveNow ? 'Received' : 'Paid'} <strong>{money(receivedShown)}</strong></span>
              <span className="itb-cell itb-balance">Balance <strong>{money(balanceShown)}</strong></span>
            </>
          )}
        </div>
        {/* v1.10.83 - wraps onto a second line on a narrower screen; it ran off
            the right edge at 900-1100px and hid Customize and the preview button. */}
        <div className="flex gap-2 generator-actions">
          {/* v1.10.37 — Explicit Save button. Reported: "invoice page
              needs a Save button". Previously only Download PDF was
              the primary action, forcing users who wanted to save
              without downloading to know Ctrl+S. Now: Save is the
              PRIMARY action, Download PDF is secondary. */}
          <button className="btn btn-primary" onClick={async () => {
            // v1.10.58 (#47) — refuse a blank invoice. Saving reserves an
            // invoice number, so an empty save leaves a permanent gap in a
            // sequence GST expects to be gapless.
            const problem = validateForSave();
            if (problem) { showProblem(problem); return; }
            try {
              setSaving(true);
              const no = await saveInvoiceToDB();
              if (!no) return;
              clearDraft();
              savedToast();
              await refreshSavedPdf(no);
            } catch (err) {
              if (err?.status !== 409) {  // 409 already handled by retry inside saveInvoiceToDB
                console.error('Save failed', err);
                toast('Save failed — try again', 'error');
              }
            } finally {
              setSaving(false);
            }
          }} disabled={saving}
          title="Save the invoice without downloading (Ctrl+S)">
            <Check size={18} /> {saving ? 'Saving…' : 'Save'}
          </button>
          <button className={`btn btn-secondary${pdfBusy ? ' btn-progress' : ''}`} onClick={generatePDF} disabled={saving}
            aria-busy={pdfBusy || undefined} title="Saves the invoice and downloads its PDF (Ctrl+P)">
            <Download size={18} /> {pdfBusy ? 'Generating...' : 'Save PDF'}
          </button>
          <button className="btn btn-secondary" onClick={directPrint} disabled={saving}
            title={
              isThermalPaper()
                ? 'Send directly to your thermal printer'
                : 'Open browser print dialog (skip the PDF download)'
            }>
            <Printer size={18} /> Print
          </button>
          <button title={saving ? 'Saving…' : 'Send this invoice to the client on WhatsApp'} className="btn btn-secondary" onClick={shareWhatsApp} disabled={saving} style={{ background: '#25d366', color: '#fff', borderColor: '#25d366' }}>
            <MessageCircle size={18} /> WhatsApp
          </button>
          {ewayOn && (invoiceType === 'tax-invoice' || invoiceType === 'delivery-challan') && (
            <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              {/* #241 - with a godown in Settings, this bill's goods can still leave from the office. Kept with the invoice. */}
              {profile?.useWarehouse && (
                <select className="form-input" aria-label="Dispatch from" style={{ width: 'auto', fontSize: '0.82rem' }}
                  value={details.dispatchFrom === 'office' ? 'office' : 'godown'}
                  onChange={(e) => setDetails({ ...details, dispatchFrom: e.target.value })}
                  title="Where the goods on this bill leave from. The e-way bill file uses that address as Dispatch From.">
                  <option value="godown">Dispatch from: Godown{profile.warehouseCity ? ` (${profile.warehouseCity})` : ''}</option>
                  <option value="office">Dispatch from: Office</option>
                </select>
              )}
              <button className="btn btn-secondary" onClick={exportEWayBill} disabled={saving} title="Download E-Way Bill JSON for NIC portal upload">
                <Truck size={18} /> E-Way Bill
              </button>
            </span>
          )}
          {einvoiceOn && (invoiceType === 'tax-invoice' || invoiceType === 'credit-note') && (
            <button className="btn btn-secondary" onClick={() => setShowEinvoice({ saved: !!savedId.current })} disabled={saving}
              title="Download the e-invoice JSON, or paste the IRN the portal gave">
              <QrCode size={18} /> E-invoice{einvoice?.irn ? ' ✓' : ''}
            </button>
          )}
          {/* v1.10.65 — requested (#58 item 2, @sangwanmail-eng): "to access
              show preview and hide preview button once you are at the bottom
              of the page, you have to scroll all page."
              Moved here beside E-Way Bill, and this whole toolbar is now
              sticky (see .generator-toolbar), so it — and Save, Print and the
              rest — stay reachable from anywhere on a long invoice. */}
          {/* v1.10.89 - the one settings button of this screen, always in sight
              (maintainer, 13 Dec 2026: one button instead of one on every
              card). Its window has a tab for each card; a card's ⋯ menu opens
              it at that card. */}
          <button className="btn btn-secondary" type="button" aria-haspopup="dialog" onClick={() => openSettings('look')}
            aria-label="Customise invoice" title="Design, colours, paper size, columns and everything else this invoice shows, with a small preview">
            <Settings size={18} /> Customise
          </button>
          <button className="btn btn-secondary" type="button"
            onClick={() => setPreviewCollapsed(v => !v)}
            aria-label={previewCollapsed ? 'Show Preview' : 'Hide Preview'}
            title={previewCollapsed ? 'Show the live preview (Ctrl+Shift+F)' : 'Hide the preview and use the full width for entry (Ctrl+Shift+F)'}>
            {previewCollapsed ? <><Eye size={18} /> <span className="tb-label">Show Preview</span></> : <><EyeOff size={18} /> <span className="tb-label">Hide Preview</span></>}
          </button>
        </div>
      </div>

      <div className={`split-view ${previewCollapsed ? 'split-view-focus' : ''}`}>
        <div className="editor-pane">
          {/* v1.10.67 (#66 item 6) — the "Billing From (Business Profile)"
              card was removed. The company picker at the top of the sidebar
              already sets which business an invoice belongs to; a second
              picker here only made it possible to issue the invoice from a
              company other than the one on screen. */}
          {/* Client Modal */}
          <ClientModal show={showClientModal} onClose={() => setShowClientModal(false)} onSave={handleClientModalSave} client={modalClient} isEditing={isEditingClient} defaultCountry={profile?.country} businessKey={businessKeyOf(profile)} clients={savedClients} />
          {lineToSave && <SaveLineProduct line={lineToSave} units={filterUnitsByMode(units, invoiceOptions.invoiceMode)} saving={savingLine}
            onSave={saveLineProduct} onClose={() => setLineToSave(null)} />}

          {/* v1.10.86 - the cards, in the order this browser keeps (InvoiceCards.jsx). */}
          {cards.order.map((cardId) => {
          // Invoice Type
          if (cardId === 'type') return (
          <InvoiceCard key="type" id="type" cards={cards} title="Document type" onSettings={() => openSettings('look')} summary={cardSummary.type}
            help={<HelpButton title="Invoice Type" doc="invoices#invoice-types" size={16} />}>
            {/* v1.10.86 (#147) - the type is one drop-down (seven chips took
                half a phone screen) beside Goods / Services; a new invoice
                starts as the last type used, or as Settings says. */}
            <div className="invoice-type-row">
              <div className="invoice-type-field invoice-type-grow">
                {/* v1.10.86 - "Document type" is the card's title now. */}
                <label className="form-label" htmlFor="invoice-type">Type</label>
                <select id="invoice-type" className="form-input type-select" value={invoiceType}
                  disabled={isIssuedInvoice || readOnlyDoc}
                  title={isIssuedInvoice ? 'The type cannot change once an invoice is saved. Duplicate it to make a different document.' : typeConfig?.description}
                  onChange={(e) => handleTypeChange(e.target.value)}>
                  {/* v1.10.85 (#135) - Sales Order only with the feature on (or on one already made). */}
                  {Object.entries(INVOICE_TYPES).filter(([key]) => typeAllowed(key) || invoiceType === key).map(([key, val]) => (
                    <option key={key} value={key} disabled={absorbLocked(key)}>{val.label}</option>
                  ))}
                </select>
              </div>
              {/* Goods / Services / Mixed selector — drives default line-item unit
                  (Hrs vs Nos) and filters the unit dropdown. Stays out of the way
                  for users who never touch services. */}
              <div className="invoice-type-field">
                <span className="form-label">This invoice is for <HelpButton title="Goods, services or both" doc="invoices#goods-services" size={16} /></span>
                <div className="segmented" role="group" aria-label="This invoice is for">
                  {[
                    { id: 'goods',    label: 'Goods',    desc: 'Physical products — defaults to Nos / Kg / Pcs units' },
                    { id: 'services', label: 'Services', desc: 'Time / work-based — defaults to Hrs and surfaces Session / Visit / Month units' },
                    { id: 'mixed',    label: 'Mixed',   desc: 'Both — full unit list available, no filtering' },
                  ].map(opt => {
                    const on = (invoiceOptions.invoiceMode || 'goods') === opt.id;
                    return (
                      <button key={opt.id} type="button" aria-pressed={on}
                        className={`segmented-btn ${on ? 'segmented-btn-active' : ''}`}
                        // v1.10.83 - a service has no unit to print, unless the unit was set by hand.
                        onClick={() => setInvoiceOptions(prev => ({ ...prev, invoiceMode: opt.id, ...(prev.showItemUnitManual ? {} : { showItemUnit: opt.id !== 'services' }) }))}
                        title={opt.desc}>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            {isIssuedInvoice && (
              <p className="type-desc" style={{ color: 'var(--text-muted)' }}>
                Saved as a {typeConfig?.label || invoiceType}. The type stays fixed so the number series and tax treatment keep matching what the customer already has - use Duplicate to raise a different document.
              </p>
            )}
            <p className="type-desc">
              {typeConfig?.description}
              {invoiceOptions.invoiceMode === 'services' && <> · 💡 Use a <strong>SAC code</strong> (services accounting code) in the HSN field</>}
            </p>
            {/* v1.10.85 (#135) - a saved sales order: how far it has gone. */}
            {orderInfo && (
              <p className="type-desc" role="status" style={{ color: 'var(--text)' }}>
                <strong>{SO_STATUS_LABELS[orderInfo.status]}</strong> - {orderInfo.dispatched} of {orderInfo.ordered} dispatched, {orderInfo.invoiced} invoiced
                {orderInfo.docs.length > 0 && <> ({orderInfo.docs.map((x) => x.number).join(', ')})</>}. Make delivery challans or invoices from it on the Dashboard, Sales orders tab.
              </p>
            )}
            {salesOrderOf({ data: { details } }) && invoiceType !== 'sales-order' && (
              <p className="type-desc" style={{ color: 'var(--text)' }}>Made from sales order <strong>{details.salesOrderNo}</strong>.</p>
            )}

          </InvoiceCard>
          );

          // Client Details
          if (cardId === 'client') return (
          <InvoiceCard key="client" id="client" cards={cards} title="Billed To" onSettings={() => openSettings('client')} summary={cardSummary.client}
            help={<HelpButton title="Billed To" doc="invoices#billed-to" size={16} />}>

            {/* v1.10.24 — Client credit banner. Shows when the picked
                client has overpayment sitting unused on prior bills;
                lets the user apply it as advance on this invoice. */}
            {!editingBill && clientCredit.available > 0.005 && SALES_INVOICE_TYPES.includes(invoiceType) && (
              <div style={{
                marginBottom: '1rem', padding: '0.75rem 1rem',
                background: 'rgba(3, 105, 161, 0.08)',
                border: '1px solid rgba(3, 105, 161, 0.3)',
                borderRadius: 8, fontSize: '0.85rem',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong style={{ color: '#0369a1' }}>💳 Client has {formatCurrency(clientCredit.available, invoiceOptions.currency || 'INR')} credit</strong>
                    <HelpButton title="Using a client's credit" doc="invoices#client-credit" size={16} />
                    <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                      {/* v1.10.90 (#304) - credit notes not refunded or used are credit too. */}
                      from {clientCredit.sources.map(s => `${s.creditNote ? 'credit note ' : ''}${s.invoiceNumber}`).slice(0, 3).join(', ')}
                      {clientCredit.sources.length > 3 ? '…' : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input type="number" min="0" step="any" className="form-input"
                      value={creditToApply || ''} placeholder="0"
                      onChange={e => {
                        const v = Math.max(0, Number(e.target.value) || 0);
                        const cap = Math.min(clientCredit.available, Number(totals.total) || Infinity);
                        setCreditToApply(Math.min(v, cap));
                      }}
                      style={{ width: 100, fontSize: '0.82rem', padding: '0.3rem 0.5rem' }} />
                    <button title="Use as much of the client's credit as this bill allows" type="button" className="btn btn-secondary"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={() => setCreditToApply(Math.min(clientCredit.available, Number(totals.total) || 0))}>
                      Apply full
                    </button>
                    {creditToApply > 0 && (
                      <button title="Don't use the client's credit on this bill" type="button" className="btn btn-secondary"
                        style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem', color: '#dc2626', borderColor: '#fca5a5' }}
                        onClick={() => setCreditToApply(0)}>
                        Skip
                      </button>
                    )}
                  </div>
                </div>
                {creditToApply > 0.005 && (
                  <div style={{ marginTop: 6, fontSize: '0.78rem', color: '#0369a1' }}>
                    → Will apply {formatCurrency(creditToApply, invoiceOptions.currency || 'INR')} of the client's credit
                    {creditToApply < clientCredit.available ? ` (${formatCurrency(clientCredit.available - creditToApply, invoiceOptions.currency || 'INR')} credit will remain)` : ''}.
                  </div>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <input type="checkbox" checked={!!invoiceOptions.autoApplyClientCredit}
                    onChange={e => setInvoiceOptions(prev => ({ ...prev, autoApplyClientCredit: e.target.checked }))} />
                  Auto-apply available client credit on future invoices
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {phoneFirstOn && (
                <div className="form-group full-width">
                  <label className="form-label" htmlFor="phone-first">Customer phone</label>
                  <input id="phone-first" type="tel" inputMode="tel" className="form-input" value={phoneQuery}
                    onChange={(e) => onPhoneChange(e.target.value)}
                    placeholder="Type the phone number: finds the customer, or adds a new one" autoComplete="off" />
                  {phoneIsNew && (
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                      <input type="text" className="form-input" style={{ flex: '1 1 12rem' }} value={newPhoneName}
                        aria-label="New customer's name"
                        onChange={(e) => setNewPhoneName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPhoneCustomer(); } }}
                        placeholder="New customer: their name (optional)" />
                      <button title="Save this phone number as a new customer" type="button" className="btn btn-primary" onClick={addPhoneCustomer}>
                        <UserPlus size={14} /> Add customer
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="form-group full-width" style={{ position: 'relative' }}>
                <div className="label-with-toggle">
                  <label className="form-label">Client Name</label>
                  {/* v1.10.86 - add a client in the window any time, not only from the suggestions. */}
                  {!readOnlyDoc && (
                    <button title="Add a new client to your saved clients" type="button" className="btn btn-primary" data-testid="add-client-btn"
                      style={{ fontSize: '0.75rem', padding: '0.15rem 0.55rem', marginBottom: '0.4rem' }}
                      onClick={() => {
                        // v1.10.86 (#202) - a typed name that is already a saved client is not offered as a new one.
                        if (!selectedClientId && !savedClientNow) return openAddClientModal();
                        setModalClient({ name: '', country: '' });
                        setIsEditingClient(false);
                        setShowClientModal(true);
                      }}>
                      <UserPlus size={13} /> New client
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input type="text" className="form-input" style={{ flex: 1 }} value={client.name} ref={clientNameRef}
                    onChange={(e) => {
                      const { drugLicence: _dl, printFields: _pf, ...rest } = client; // the picked client's own (#277; v1.10.90 Your fields)
                      setClient({ ...rest, name: e.target.value });
                      setSelectedClientId(null);
                      setShowClientSuggestions(true);
                      setClientPickerIdx(-1);
                    }}
                    onFocus={() => { if (savedClients.length > 0) setShowClientSuggestions(true); }}
                    onKeyDown={(e) => {
                      // v1.10.37 — Arrow keys / Enter / Escape on the client
                      // picker. Reported: "20 invoices/day forces mouse on
                      // the client autocomplete." Now: keyboard-only path.
                      if (!showClientSuggestions || !filteredClients.length) return;
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setClientPickerIdx(i => (i + 1) % filteredClients.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setClientPickerIdx(i => (i <= 0 ? filteredClients.length - 1 : i - 1));
                      } else if (e.key === 'Enter') {
                        // Only intercept Enter when the user has actually
                        // arrow-nav'd to a suggestion; otherwise let Enter
                        // fall through to the form for the "Add new client"
                        // path via openAddClientModal.
                        if (clientPickerIdx >= 0 && filteredClients[clientPickerIdx]) {
                          e.preventDefault();
                          selectSavedClient(filteredClients[clientPickerIdx]);
                        }
                      } else if (e.key === 'Escape') {
                        setShowClientSuggestions(false);
                      }
                    }}
                    placeholder="Type client name to search or add new" autoComplete="off" />
                  {selectedClientId && (
                    <button type="button" className="btn-client-edit" onClick={() => openEditClientModal(savedClients.find(c => c.id === selectedClientId))} title="Edit saved client">
                      <Pencil size={14} />
                    </button>
                  )}
                </div>
                {/* v1.10.88 - what this client already owes (only when they owe something). */}
                {SALES_INVOICE_TYPES.includes(invoiceType) && !showClientSuggestions && (
                  <ClientDues clientName={client.name} savedClient={savedClientNow} bills={allBillsForCredit} profile={profile}
                    excludeId={editingSaved ? editingBill.id : null} />
                )}
                {showClientSuggestions && savedClients.length > 0 && (
                  <div className="client-suggestions" ref={clientSuggestionsRef}>
                    {filteredClients.length > 0 && filteredClients.map((cli, i) => (
                      <div key={cli.id} className="client-suggestion-row"
                        style={i === clientPickerIdx ? { background: 'var(--primary-light, rgba(30,64,175,0.12))' } : undefined}>
                        <button title={`Fill in ${cli.name} on this invoice`} type="button" className="client-suggestion-item"
                          onMouseEnter={() => setClientPickerIdx(i)}
                          onClick={() => selectSavedClient(cli)}>
                          <div className="client-suggestion-main">
                            <strong>{cli.name}</strong>
                            {(cli.city || cli.address) && <small className="client-suggestion-addr">{cli.city || cli.address.substring(0, 30)}{!cli.city && cli.address.length > 30 ? '...' : ''}</small>}
                          </div>
                          <span>{cli.state}{cli.gstin ? ` · ${cli.gstin}` : ''}</span>
                        </button>
                        <button type="button" className="client-suggestion-edit" onClick={() => { openEditClientModal(cli); setShowClientSuggestions(false); }} title="Edit client">
                          <Pencil size={12} />
                        </button>
                      </div>
                    ))}
                    {client.name.trim() && (
                      <button title="Save this name as a new client" type="button" className="client-suggestion-save" onClick={openAddClientModal}>
                        <UserPlus size={14} /> Save "{client.name.trim()}" as new client
                      </button>
                    )}
                    {filteredClients.length === 0 && !client.name.trim() && (
                      <div className="client-picker-empty">Type to search clients</div>
                    )}
                  </div>
                )}
              </div>
            </div>
            {/* v1.10.86 (#147) - address, city, PIN, state, GSTIN and ship-to
                fold under the name; a saved client fills them, and the line
                shows what is there. */}
            <FoldSection title="More client details" testId="more-client-details"
              help={<HelpButton title="Billed To" doc="invoices#billed-to" size={16} />}
              summary={clientSummary || 'address, state, GSTIN, ship-to'}
              open={clientMoreOpen} onToggle={setClientMoreOpen}>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group full-width">
                <div className="label-with-toggle"><label className="form-label">Billing Address</label><PrintToggle optKey="showClientAddress" label="Print" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></div>
                <input type="text" className="form-input" value={client.address}
                  onChange={(e) => setClient({ ...client, address: e.target.value })} placeholder="Street address, locality" />
              </div>
              {/* v1.10.86 - Country, City and State on one row; PIN and GSTIN last. */}
              <div className="form-group full-width inv-row3">
                <div className="form-group">
                  <label className="form-label" htmlFor="client-country">Country</label>
                  <select id="client-country" className="form-input" value={client.country || profile?.country || 'India'}
                    onChange={(e) => {
                      setClient({ ...client, country: e.target.value, state: '' });
                      // v1.10.83 - a client abroad: their currency, on a new invoice.
                      if (!editingSaved) setCurrency(currencyForClient({ country: e.target.value }, profile, { lastForeign: invoiceOptions.lastForeignCurrency }));
                    }}>
                    {(() => {
                      const visible = getCountriesForRegion(getRegionMode());
                      const cur = client.country || profile?.country;
                      const out = [];
                      if (cur && !visible.some(c => c.name === cur)) {
                        out.push(<option key={cur} value={cur}>{cur}</option>);
                      }
                      return out.concat(visible.map(c => <option key={c.code} value={c.name}>{c.name}</option>));
                    })()}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input type="text" className="form-input" value={client.city}
                    onChange={(e) => setClient({ ...client, city: e.target.value })} placeholder="e.g. Mumbai" />
                </div>
                {invoiceOptions.showState && (() => {
                  const cc = getCountryConfig(client.country || profile?.country);
                  const stateOpts = getStatesForCountry(client.country || profile?.country);
                  return (
                    <div className="form-group">
                      <label className="form-label">{cc.stateLabel}</label>
                      {stateOpts.length > 0 ? (
                        <select className="form-input" value={client.state} onChange={(e) => setClient({ ...client, state: e.target.value })}>
                          <option value="">Select {cc.stateLabel}</option>
                          {stateOpts.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <input type="text" className="form-input" value={client.state}
                          onChange={(e) => setClient({ ...client, state: e.target.value })} placeholder={cc.stateLabel} />
                      )}
                    </div>
                  );
                })()}
              </div>
              <div className="form-group full-width inv-row3">
                <div className="form-group">
                  {(() => { const cc = getCountryConfig(client.country || profile?.country); return <label className="form-label">{cc.postalLabel}</label>; })()}
                  <input type="text" className="form-input" value={client.pin}
                    onChange={(e) => setClient({ ...client, pin: e.target.value })} placeholder="Postal / PIN code" />
                </div>
                {invoiceOptions.showGSTIN && (() => {
                  const cc = getCountryConfig(client.country || profile?.country);
                  return (
                    <div className="form-group">
                      <label className="form-label">{cc.taxIdLabel}</label>
                      <input type="text" className="form-input" value={client.gstin}
                        // v1.10.74 - drop the old hint on edit; it is re-checked on blur.
                        onChange={(e) => { setClient({ ...client, gstin: e.target.value.toUpperCase() }); setGstinHint(null); }}
                        onBlur={handleClientGstinBlur} placeholder="Optional" maxLength={20} />
                      {gstinHint && (
                        <small style={{ color: gstinHint.tone === 'warn' ? '#d97706' : '#16a34a', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>
                          {gstinHint.tone === 'warn' ? '⚠' : '✓'} {gstinHint.message}
                          <HelpButton title="What the GSTIN check tells you" doc="invoices#gstin-check" size={16} />
                        </small>
                      )}
                    </div>
                  );
                })()}
              </div>
              {/* v1.10.11 — Ship-to = Bill-to checkbox. When unchecked,
                   4 shipping fields appear. Rendered next to the billing
                   block in the PDF preview. */}
              {(!servicesMode || details.shipToSameAsBilling === false) && <div className="form-group full-width" style={{ marginTop: '0.5rem', padding: '0.6rem 0.85rem', background: 'var(--bg-secondary)', borderRadius: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', userSelect: 'none', fontSize: '0.88rem' }}>
                  <input type="checkbox" checked={details.shipToSameAsBilling !== false}
                    onChange={e => setDetails({ ...details, shipToSameAsBilling: e.target.checked })}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                  <span><strong>Ship to</strong> same as bill-to address <HelpButton title="Ship to" doc="invoices#ship-to" size={16} /></span>
                </label>
                {details.shipToSameAsBilling === false && (
                  <div className="grid grid-cols-2 gap-3" style={{ marginTop: '0.6rem' }}>
                    <div className="form-group full-width">
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Shipping Address</label>
                      <textarea className="form-input" rows={2} value={details.shippingAddress || ''}
                        onChange={e => setDetails({ ...details, shippingAddress: e.target.value })}
                        placeholder="Delivery address / warehouse / consignee location" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Shipping City</label>
                      <input type="text" className="form-input" value={details.shippingCity || ''}
                        onChange={e => setDetails({ ...details, shippingCity: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Shipping PIN</label>
                      <input type="text" className="form-input" value={details.shippingPin || ''}
                        onChange={e => setDetails({ ...details, shippingPin: e.target.value })}
                        placeholder="6-digit PIN" maxLength={6} />
                    </div>
                    <div className="form-group full-width">
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Shipping State</label>
                      {(() => {
                        const posOpts = getStatesForCountry(profile?.country);
                        return posOpts.length > 0 ? (
                          <select className="form-input" value={details.shippingState || ''}
                            onChange={e => setDetails({ ...details, shippingState: e.target.value })}>
                            <option value="">Same as billing state</option>
                            {posOpts.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        ) : (
                          <input type="text" className="form-input" value={details.shippingState || ''}
                            onChange={e => setDetails({ ...details, shippingState: e.target.value })}
                            placeholder="Delivery state / region" />
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>}
            </div>
            </FoldSection>
          </InvoiceCard>
          );

          // Line Items - v1.10.86 (#147): right under Billed To, before the invoice details
          if (cardId === 'items') return (
          <InvoiceCard key="items" id="items" cards={cards} title="Line Items" onSettings={() => openSettings('items')} summary={cardSummary.items}
            help={<HelpButton title="Line Items" doc="invoices#items" size={16} />}>
            {/* v1.10.86 - moved from the title row, which now opens and closes the card. */}
            {showGST && (taxInclusive || showsExtra('taxInclusive')) && (
              <div className="inv-items-opts">
              {showGST && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer', userSelect: 'none' }}>
                  <input type="checkbox" checked={taxInclusive} onChange={e => setTaxInclusive(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                  <span style={{ fontWeight: 500 }}>Prices include tax</span>
                  <HelpButton title="Prices that already include GST" doc="invoices#tax-inclusive" size={16} />
                </label>
              )}
              </div>
            )}
            {barcodesOn && !servicesMode && !readOnlyDoc && products.some((p) => p.barcode) && (
              <ScanBarcodeBox onScan={scanBarcode} />
            )}
            {items.map((item, idx) => (
              <LineItem
                key={item.id}
                item={item}
                invoiceOptions={invoiceOptions}
                taxInclusive={taxInclusive}
                showGST={showGST}
                taxLabel={taxLabel}
                units={units}
                countryTaxRates={countryTaxRates}
                filterUnitsByMode={filterUnitsByMode}
                invoiceMode={invoiceOptions.invoiceMode}
                currency={invoiceOptions.currency}
                profileCountry={profile?.country}
                suggestions={getProductSuggestions(item.id)}
                onFieldChange={handleItemChange}
                onSelectProduct={selectProduct}
                onSetProductSearch={setProductSearch}
                onAddCustomUnit={handleAddCustomUnit}
                onRemoveCustomUnit={handleRemoveCustomUnit}
                onRemove={removeItem}
                clampNonNeg={clampNonNeg}
                isLastRow={idx === items.length - 1}
                isOnlyRow={items.length === 1}
                onAddRow={addItem}
                onSizeChange={handleSizeChange}
                sizeLines={item.rft ? sizeLines : undefined}
                onRftChange={handleRftChange}
                notInProducts={isUnknownItem(item)}
                onSaveAsProduct={saveLineAsProduct}
                lineAmount={lineAmountOf(idx)}
                lineTax={lineTaxOf(idx)}
                rateNote={showGST && sellerInIndia && !readOnlyDoc ? lineRateNote(item, details.invoiceDate) : ''}
                batchRows={batchRows && item.productId ? batchRows.get(item.productId) || null : null}
                batchAll={invoiceType === 'credit-note'}
                onBatchPick={pickLineBatch}
                batchWarn={batchWarnings[item.id] || ''}
                showCondition={invoiceType === 'credit-note' && !item.isCharge && !!item.productId}
                lastBilled={item.productId ? lastBilledMap[`${item.productId}|${item.unit || ''}`] || null : null}
                pastPrices={item.productId ? pastPricesMap[`${item.productId}|${item.unit || ''}`] || null : null}
                stockInfo={item.productId && !readOnlyDoc ? lineStock({ item, product: products.find((p) => p.id === item.productId), products, invoiceType, applied: appliedOnOpen }) : null}
                lineNo={idx + 1}
                grip={lineDrag.grip}
                onMoveBy={moveLineBy}
                dragMark={lineDragMark(item.id, idx)}
                anyDiscount={anyLineDiscount}
                freeOn={freeOnLines && !item.isCharge}
                serialOn={serialOnLines && !item.isCharge}
                serialChoices={cnFromSerials ? returnSerialChoices(cnFromSerials.get(item.id), item) : serialIdx && !item.isCharge ? serialChoicesFor(serialIdx, item, serialCounts) : null}
                serialWarn={invoiceType === 'credit-note' ? returnSerialWarning(item) : serialIdx && !item.isCharge ? serialWarning(serialIdx, item, serialCounts) : ''}
                serialFromInvoice={!!cnFromSerials}
                lineFields={item.isCharge ? null : lineDefs}
              />
            ))}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {/* v1.10.86 - a clearer Add Item, under the rows. */}
              <button title="Add a new item line to the invoice" type="button" className="btn btn-secondary add-item-btn" onClick={addItem}><Plus size={18} /> Add Item</button>
              {!hasDeliveryCharge && showsExtra('delivery') && (
                <button type="button" className="btn btn-secondary" onClick={addDeliveryCharge}
                  title="Adds a 'Delivery charges' line, taxed at the goods' GST rate (composite supply)">
                  <Truck size={16} /> Delivery charges
                </button>
              )}
              {hasDeliveryCharge && showGST && (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Delivery is taxed like the goods it ships with (composite supply), so it starts at the highest GST rate on this invoice. Change it if needed.
                </span>
              )}
            </div>
            {/* v1.10.22 — invoice-level (whole-bill) discount. Sits below
                the line items so it reads as "…and then take X off the
                whole bill". Zero value = no line renders in the preview. */}
            {/* v1.10.83 - behind one click until used (v1.10.89: on every invoice, not only services). */}
            {!wholeDiscountOpen && !Number(invoiceOptions.invoiceDiscountValue) ? (
              <button title="Give a discount on the whole bill" type="button" className="btn-link" onClick={() => setWholeDiscountOpen(true)}
                style={{ marginTop: '0.75rem', background: 'none', border: 0, padding: 0, cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                + Discount on the whole bill
              </button>
            ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Discount on total (whole bill) <HelpButton title="Discounts" doc="invoices#discounts" size={16} /></label>
              <input type="number" min="0" step="any" className="form-input"
                value={invoiceOptions.invoiceDiscountValue || ''}
                onFocus={(e) => { setWholeDiscountOpen(true); e.target.select(); }}
                onChange={(e) => setInvoiceOptions(prev => ({ ...prev, invoiceDiscountValue: clampNonNeg(e.target.value) }))}
                style={{ width: 100 }} placeholder="0" />
              <select className="form-input"
                value={invoiceOptions.invoiceDiscountType === 'percent' ? 'percent' : 'fixed'}
                onChange={(e) => setInvoiceOptions(prev => ({ ...prev, invoiceDiscountType: e.target.value }))}
                style={{ width: 128 }}>
                <option value="fixed">{currencySymbolFor(invoiceOptions.currency)} (fixed)</option>
                <option value="percent">{invoiceOptions.invoiceDiscountBeforeGst ? '% of value' : '% of total'}</option>
              </select>
              {/* v1.10.85 (#190) - Before GST: a trade discount, GST on the reduced value. */}
              {showGST && (
                <select className="form-input" aria-label="When the discount is taken"
                  value={invoiceOptions.invoiceDiscountBeforeGst ? 'before' : 'after'}
                  onChange={(e) => setInvoiceOptions(prev => ({ ...prev, invoiceDiscountBeforeGst: e.target.value === 'before' }))}
                  style={{ width: 200 }}>
                  <option value="after">After GST (cash discount)</option>
                  <option value="before">Before GST (trade discount)</option>
                </select>
              )}
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                {invoiceOptions.invoiceDiscountBeforeGst && showGST
                  ? 'Shared over the lines before GST, so GST is worked out on the reduced value.'
                  : 'Taken off the total after GST.'}
              </span>
            </div>
            )}
            {/* v1.10.85 (#185) - payment received with the invoice (a cash sale). */}
            {SALES_INVOICE_TYPES.includes(invoiceType) && paidWhenOpened.length > 0 && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Paid so far <strong>{formatCurrency(paidSoFar, invoiceOptions.currency || 'INR')}</strong>. Payments are recorded and changed on the Dashboard.
              </div>
            )}
            {canReceiveNow && (Number(receivedNow.amount) > 0 || splitNow.shown || showsExtra('receivedNow')) && (
              <div data-testid="received-now" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '0.75rem', flexWrap: 'wrap' }}>
                <label htmlFor="received-now-amount" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Received now <HelpButton title="Payment received with the invoice" doc="invoices#received-now" size={16} /></label>
                <input id="received-now-amount" type="number" min="0" step="any" className="form-input"
                  value={receivedNow.amount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setReceivedNow(prev => ({ ...prev, amount: e.target.value }))}
                  style={{ width: 110 }} placeholder="0" />
                <button type="button" className="btn btn-secondary" title="Fill in the balance of this invoice"
                  onClick={() => setReceivedNow(prev => ({ ...prev, amount: String(receivableNow) }))}
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Full</button>
                <select className="form-input" aria-label="How it was paid"
                  value={receivedNow.mode}
                  onChange={(e) => { rememberPaidMode(e.target.value); setReceivedNow(prev => ({ ...prev, mode: e.target.value })); }}
                  style={{ width: 150 }}>
                  {PAID_MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
                {/* v1.10.90 (#284) - paid two ways: part cash, part UPI. */}
                {!splitNow.shown && (
                  <button type="button" className="btn btn-secondary" title="Paid two ways, for example part cash and part UPI"
                    onClick={() => setSplitNow(prev => ({ ...prev, shown: true, amount: String(restAfter(receivableNow, receivedNow.amount)) }))}
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Split</button>
                )}
                {splitNow.shown && (
                  <span data-testid="received-split" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>and</span>
                    <input type="number" min="0" step="any" className="form-input" aria-label="Second part received now"
                      value={splitNow.amount} onFocus={(e) => e.target.select()}
                      onChange={(e) => setSplitNow(prev => ({ ...prev, amount: e.target.value }))}
                      style={{ width: 110 }} placeholder="0" />
                    <button type="button" className="btn btn-secondary" title="Fill in what is left after the first part"
                      onClick={() => setSplitNow(prev => ({ ...prev, amount: String(restAfter(receivableNow, receivedNow.amount)) }))}
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Rest</button>
                    <select className="form-input" aria-label="How the second part was paid" value={splitNow.mode}
                      onChange={(e) => setSplitNow(prev => ({ ...prev, mode: e.target.value }))} style={{ width: 150 }}>
                      {PAID_MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                    <button type="button" className="icon-btn" title="Remove the second part" aria-label="Remove the second part"
                      onClick={() => setSplitNow(prev => ({ ...prev, shown: false, amount: '' }))}><X size={15} /></button>
                  </span>
                )}
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  {receivedShown > receivableNow + 0.01
                    ? 'More than the balance: the extra is kept as the client\'s credit.'
                    : 'Saved as a payment with the invoice. Cash also goes into the Cash book.'}
                </span>
              </div>
            )}
            {/* v1.10.85 (#189, #147) - profit on this bill: on screen only, never printed. */}
            {billProfit && (
              <div data-testid="bill-profit" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '0.6rem', fontSize: '0.82rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                {profitShown ? (
                  <>
                    <span>Profit on this bill: <strong style={{ color: billProfit.profit >= 0 ? 'var(--success, #16a34a)' : 'var(--danger)' }}>{formatCurrency(billProfit.profit, baseCurrency)}</strong>
                      {billProfit.margin !== null && <> ({billProfit.margin}%)</>}</span>
                    {billProfit.missing > 0 && (
                      <span style={{ fontSize: '0.72rem', fontStyle: 'italic' }}>{billProfit.missing} item{billProfit.missing !== 1 ? 's have' : ' has'} no purchase price (counted at 0)</span>
                    )}
                    <button type="button" className="btn btn-secondary" onClick={() => setProfitShown(false)} title="Hide it (for example when the customer can see the screen)"
                      style={{ padding: '0.15rem 0.5rem', fontSize: '0.72rem' }}><EyeOff size={12} /> Hide</button>
                  </>
                ) : (
                  <button title="Show the profit you make on this invoice" type="button" className="btn btn-secondary" onClick={() => setProfitShown(true)}
                    style={{ padding: '0.15rem 0.5rem', fontSize: '0.72rem' }}><Eye size={12} /> Show profit</button>
                )}
              </div>
            )}
            <CreditLimitWarning savedClient={savedClientNow} bills={allBillsForCredit} profile={profile}
              excludeId={editingBill && !editingBill._isDuplicate ? editingBill.id : null} invoiceType={invoiceType} totals={totals}
              currency={invoiceOptions.currency} exchangeRate={invoiceOptions.exchangeRate}
              paid={editingBill && !editingBill._isDuplicate ? paidTowards(editingBill) : 0} creditApplied={editingBill ? 0 : creditToApply} />
          </InvoiceCard>
          );

          // Invoice Details
          if (cardId === 'details') return (
          <InvoiceCard key="details" id="details" cards={cards} title="Invoice Details" onSettings={() => openSettings('details')} summary={cardSummary.details}
            help={<HelpButton title="Invoice Details" doc="invoices#details" size={16} />}>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Invoice Number</label>
                {/* v1.10.86 - GST (Rule 46): with a GSTIN, a tax invoice or credit
                    note number is at most 16 letters, digits, - and /. The box
                    takes no more, so GSTR-1 never refuses it. */}
                {(() => {
                  const gstLimit = !!profile?.gstin && ['tax-invoice', 'credit-note'].includes(invoiceType);
                  const len = String(details.invoiceNumber || '').length;
                  return (<>
                    <input type="text" className="form-input" value={details.invoiceNumber}
                      maxLength={gstLimit ? 16 : undefined} data-testid="invoice-number"
                      onChange={(e) => setDetails({ ...details, invoiceNumber: gstLimit ? e.target.value.replace(/[^A-Za-z0-9\-/]/g, '') : e.target.value })} />
                    {gstLimit && (
                      <small style={{ display: 'block', marginTop: '0.3rem', fontSize: '0.72rem', color: len > 16 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {len}/16 · GST allows letters, digits, - and /
                      </small>
                    )}
                  </>);
                })()}
              </div>
              <div className="form-group">
                <label className="form-label">Invoice Date</label>
                <input type="date" className="form-input" value={details.invoiceDate}
                  onChange={(e) => setDetails({ ...details, invoiceDate: e.target.value })} />
              </div>
              {/* v1.10.86 - Due date, Currency and Place of supply on one row (two or one when narrow). */}
              <div className="form-group full-width inv-row3">
                <div className="form-group">
                  <div className="label-with-toggle"><label className="form-label">Due Date</label><PrintToggle optKey="showDueDate" label="Print" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></div>
                  <input type="date" className="form-input" value={details.dueDate}
                    onChange={(e) => { dueByHand.current = true; setDetails({ ...details, dueDate: e.target.value }); }} />
                  {/* v1.10.83 - payment terms in one click: due N days after the invoice date. */}
                  <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Due in</span>
                    {[7, 15, 30].map(n => (
                      <button title={`Make the due date ${n} days after the invoice date`} key={n} type="button" className="btn btn-secondary" style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem' }}
                        onClick={() => {
                          const d = parseLocalDate(details.invoiceDate || localToday());
                          dueByHand.current = true;
                          setDetails({ ...details, dueDate: toLocalIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)) });
                        }}>{n} days</button>
                    ))}
                  </div>
                </div>
                {/* v1.10.83 - the currency where the amounts are typed: shown when
                    the business bills abroad (Region: International or Both), the
                    client is abroad, or the invoice is already in another currency.
                    An India-only business billing an Indian client in rupees keeps
                    it in Customize only. */}
                {(getRegionMode() !== 'india' || isForeignClient(client, profile) || (invoiceOptions.currency || baseCurrency) !== baseCurrency) && (
                  <InvoiceCurrency options={invoiceOptions} baseCurrency={baseCurrency} regionMode={getRegionMode()}
                    invoiceDate={details.invoiceDate} total={totals.total} onCurrency={setCurrency} onRate={setExchangeRate} disabled={readOnlyDoc} />
                )}
                {/* v1.10.84 - shown while GST is on even when not printed: it decides
                    CGST + SGST or IGST, and its Print switch must stay reachable. */}
                {(showGST || invoiceOptions.showPlaceOfSupply) && (() => {
                  const posOpts = getStatesForCountry(profile?.country);
                  return (
                    <div className="form-group">
                      <div className="label-with-toggle"><label className="form-label">Place of Supply</label><PrintToggle optKey="showPlaceOfSupply" label="Print" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></div>
                      {posOpts.length > 0 ? (
                        <select className="form-input" value={details.placeOfSupply}
                          onChange={(e) => setDetails({ ...details, placeOfSupply: e.target.value })}>
                          {/* v1.10.83 - an export's place of supply is outside India. */}
                          <option value="">{isForeignClient(client, profile) ? 'Outside India (export)' : 'Defaults to Client State'}</option>
                          {posOpts.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <input type="text" className="form-input" value={details.placeOfSupply}
                          onChange={(e) => setDetails({ ...details, placeOfSupply: e.target.value })} placeholder="State / Region" />
                      )}
                    </div>
                  );
                })()}
              </div>
              {lutEligible && (() => {
                const savedArn = normaliseLutArn(profile?.lutArn);
                const invFy = fyOf(details.invoiceDate);
                return (
                  <div className={`form-group full-width notice ${invoiceOptions.isLUT ? 'notice-info' : 'notice-warn'}`} style={{ padding: '0.6rem 0.85rem', borderRadius: 6, display: 'block' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', cursor: 'pointer', fontSize: '0.88rem' }}>
                      <input type="checkbox" checked={!!invoiceOptions.isLUT} disabled={readOnlyDoc}
                        onChange={e => toggleLut(e.target.checked)}
                        style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                      <strong>{client?.isSEZ ? 'SEZ supply' : 'Export'} under LUT (no IGST)</strong>
                      <HelpButton title="Exports and SEZ supplies under a LUT" doc="invoices#lut" size={16} />
                    </label>
                    <div style={{ marginTop: '0.3rem' }}><PrintToggle optKey="showExportDeclaration" label="Print the declaration on the invoice" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></div>
                    <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', lineHeight: 1.5 }}>
                      {invoiceOptions.isLUT
                        ? <>No IGST is charged (zero-rated). The invoice prints the Rule 46 declaration{invoiceOptions.lutArn ? <> with LUT ARN <strong>{invoiceOptions.lutArn}</strong>{invoiceOptions.lutFy ? ` (FY ${invoiceOptions.lutFy})` : ''}</> : ''}.</>
                        : <>IGST is charged on this {client?.isSEZ ? 'SEZ supply' : 'export'} (with payment of IGST, claimed back later as a refund).</>}
                    </p>
                    {!savedArn && (
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', lineHeight: 1.5 }}>
                        <strong>Have a LUT?</strong> Exports and SEZ supplies under a LUT are billed without IGST, so you don't pay tax and wait for a refund. File it free on the GST portal each financial year (Form GST RFD-11), then add its ARN in Settings → Business.
                        <HelpButton title="LUT for exports" doc="gst-basics#lut" size={14} />
                      </p>
                    )}
                    {savedArn && invFy && profile?.lutFy !== invFy && (
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', lineHeight: 1.5, color: 'var(--warn-text)' }}>
                        ⚠ Your saved LUT is for FY {profile?.lutFy || '(year not set)'}, but this invoice is dated in FY {invFy}. A LUT covers one financial year: file one for FY {invFy} on the GST portal and update it in Settings → Business.
                      </p>
                    )}
                  </div>
                );
              })()}
              {/* v1.10.83 - a foreign currency but the client is saved in India
                  (the client form starts on India): the invoice is then billed as
                  domestic, with no LUT. Say so, and take them to the Country box. */}
              {currencyCountryMismatch({ currency: invoiceOptions.currency, client, profile }) && !readOnlyDoc && (
                <div className="form-group full-width notice notice-warn" style={{ padding: '0.6rem 0.85rem', borderRadius: 6, display: 'block', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  <strong>Export under LUT? First set the client&apos;s country.</strong> You are billing in {invoiceOptions.currency}, but {client?.name || 'this client'} is saved in India, so this is billed as a sale in India: no LUT, and IGST is charged. If they are abroad, set their country. The invoice then becomes an export: the place of supply prints &quot;Outside India&quot;, the LUT box appears here (no IGST, and the LUT line prints on the PDF), and your SWIFT and purpose code print.{' '}
                  <button title="Go to the client's country field to fill it in" type="button" className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', marginTop: 4 }}
                    onClick={() => { cards.open('client'); setClientMoreOpen(true); setTimeout(() => { const el = document.getElementById('client-country'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus(); }, 50); }}>
                    Set the client's country
                  </button>
                </div>
              )}
              {/* v1.10.83 - a client abroad, but Place of supply is an Indian state
                  (picked by hand, or kept from a copied invoice): not an export, so
                  no LUT. Say so, with one click back to "Outside India". */}
              {showGST && isForeignClient(client, profile) && !client?.isSEZ && !readOnlyDoc
                && (profile?.country || 'India') === 'India' && getStateCode(String(details.placeOfSupply || '').trim()) && (
                <div className="form-group full-width notice notice-warn" style={{ padding: '0.6rem 0.85rem', borderRadius: 6, display: 'block', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  <strong>Export under LUT? Place of supply is {details.placeOfSupply}.</strong> {client?.name || 'This client'} is in {client.country}, but the place of supply is an Indian state, so this is billed as a sale in India: no LUT, and IGST is charged. For an export, the place of supply is outside India.{' '}
                  <button title="Clear the place of supply so this is billed as an export" type="button" className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', marginTop: 4 }}
                    onClick={() => setDetails({ ...details, placeOfSupply: '' })}>
                    Make it an export
                  </button>
                </div>
              )}
              {/* v1.10.83 - GST switched off (Customize → Charge GST on this invoice) on a tax
                  invoice to a client abroad or in an SEZ: no place of supply, no
                  LUT box and no LUT line, with nothing saying why. */}
              {!showGST && INVOICE_TYPES[invoiceType]?.showGST && profile?.gstin && (profile?.country || 'India') === 'India'
                && (isForeignClient(client, profile) || client?.isSEZ) && !readOnlyDoc && (
                <div className="form-group full-width notice notice-warn" style={{ padding: '0.6rem 0.85rem', borderRadius: 6, display: 'block', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  <strong>Export under LUT? GST is turned off on this invoice.</strong> Without it (Customise invoice → Charge GST on this invoice), there is no LUT box and the LUT line is not printed. A GST-registered business needs it on an export or SEZ invoice; under the LUT the tax is still 0.{' '}
                  <button title="Charge GST on this invoice" type="button" className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', marginTop: 4 }}
                    onClick={() => setInvoiceOptions(prev => ({ ...prev, showGST: true, showPlaceOfSupply: true }))}>
                    Turn GST on
                  </button>
                </div>
              )}
              {invoiceType === 'credit-note' && (
                <div className="form-group full-width">
                  <label className="form-label">Original Invoice Reference</label>
                  <input type="text" className="form-input" value={details.originalInvoiceRef}
                    onChange={(e) => setDetails({ ...details, originalInvoiceRef: e.target.value })} placeholder="e.g. INV/2025-26/0001" />
                </div>
              )}

              {/* v1.10.90 (#321) - shipping bill, ports, Incoterms and packing on an export. */}
              <ExportDetailsFields details={details} setDetails={setDetails} disabled={readOnlyDoc}
                isExport={(profile?.country || 'India') === 'India' && isForeignClient(client, profile)} iec={String(profile?.iecCode || '').trim()} />
              {/* v1.10.73 - order, dispatch and reference details: the boxes on a
                  Tally-style invoice. Optional; closed unless one is filled.
                  v1.10.86 (#147) - with the payment-details switches, cost centre
                  and purpose code, one fold that says what is filled. */}
              {(() => {
                const filled = ORDER_DETAIL_FIELDS.filter(f => String(details[f.key] || '').trim()).length
                  + invoiceDefs.filter(f => String(invoiceValues(invoiceDefs, details)[f.id] ?? '').trim()).length
                  + oldRowsLeft(invoiceDefs, details).filter(f => f.label && f.value).length;
                const ownFieldNames = invoiceDefs.length > 0; // #126: open when the user has their own fields
                const fields = ORDER_DETAIL_FIELDS.filter((f) => detailsAll || detailShown.includes(f.key));
                const hiddenCount = DETAIL_CHOICES.filter((f) => !detailShown.includes(f.key)).length;
                const periodBackwards = details.periodFrom && details.periodTo && details.periodTo < details.periodFrom;
                const hasAccounts = getActiveAccounts(profile).length > 0;
                const said = [
                  filled > 0 && `${filled} order / dispatch detail${filled === 1 ? '' : 's'}`,
                  ccOn && details.costCentreName && `cost centre ${details.costCentreName}`,
                  details.agentName && `agent ${details.agentName}`,
                  details.ecoGstin && 'e-commerce operator GSTIN',
                  invoiceOptions.purposeCode && `purpose code ${invoiceOptions.purposeCode}`,
                  hasAccounts && invoiceOptions.showBankDetails === false && 'bank details not printed',
                  hasAccounts && invoiceOptions.showUPI === false && 'UPI QR not printed',
                ].filter(Boolean).join(' · ');
                return (
                  <div className="form-group full-width">
                    <FoldSection title="More invoice details" defaultOpen={ownFieldNames} testId="more-invoice-details"
                      help={<HelpButton title="Order, dispatch and reference details" doc="invoices#order-details" size={16} />}
                      summary={said || DETAIL_CHOICES.filter((f) => detailShown.includes(f.key)).slice(0, 3).map((f) => f.label).join(', ')}>
                      <div className="grid grid-cols-2 gap-3">
                        {/* v1.10.90 (#265) - agent / executive, from the client; printed when set. */}
                        {(agentsOn || details.agentName) && (
                          <>
                            <div className="form-group">
                              <label className="form-label" htmlFor="inv-agent">Agent <HelpButton title="Agents and commission" doc="clients#agents" size={14} /></label>
                              <input id="inv-agent" type="text" className="form-input" maxLength={80} disabled={readOnlyDoc} value={details.agentName || ''} placeholder="None"
                                onChange={(e) => setDetails((prev) => ({ ...prev, agentName: e.target.value }))} />
                            </div>
                            <div className="form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                              <div>
                                <label className="form-label" htmlFor="inv-agent-phone">Agent phone</label>
                                <input id="inv-agent-phone" type="tel" className="form-input" maxLength={20} disabled={readOnlyDoc} value={details.agentPhone || ''}
                                  onChange={(e) => setDetails((prev) => ({ ...prev, agentPhone: e.target.value }))} />
                              </div>
                              <div>
                                <label className="form-label" htmlFor="inv-agent-commission">Commission %</label>
                                <input id="inv-agent-commission" type="number" min="0" max="100" step="any" className="form-input" disabled={readOnlyDoc} value={details.agentCommission || ''}
                                  title="Of the sales value before GST. Not printed." placeholder="None"
                                  onChange={(e) => setDetails((prev) => ({ ...prev, agentCommission: e.target.value }))} />
                              </div>
                            </div>
                          </>
                        )}
                        {ccOn && (
                          <div className="form-group">
                            <label className="form-label" htmlFor="cost-centre">Cost centre</label>
                            <CostCentreSelect centres={centres} value={details.costCentre || ''} name={details.costCentreName || ''}
                              onChange={(id, name) => setDetails((prev) => {
                                const { costCentre: _id, costCentreName: _name, ...rest } = prev;
                                return { ...rest, ...centreFields(id, name) };
                              })} />
                          </div>
                        )}
                        {/* v1.10.83 - the RBI purpose code the client quotes on the wire;
                            blank uses the payment account's (Settings → Payment accounts). */}
                        {(isForeignClient(client, profile) || (invoiceOptions.currency || baseCurrency) !== baseCurrency) && baseCurrency === 'INR' && (() => {
                          const accountCode = getAccountById(profile, invoiceOptions.selectedAccountId)?.purposeCode || '';
                          return (
                            <div className="form-group">
                              <label className="form-label" htmlFor="purpose-code">Purpose code (RBI) <HelpButton title="Purpose codes" doc="settings#paid-from-abroad" size={14} /></label>
                              <ComboInput id="purpose-code" type="text" className="form-input" options={PURPOSE_CODE_OPTIONS} listLabel="Purpose codes" disabled={readOnlyDoc}
                                value={invoiceOptions.purposeCode || ''}
                                onChange={(e) => setInvoiceOptions(prev => ({ ...prev, purposeCode: e.target.value.toUpperCase().trim() }))}
                                placeholder={accountCode ? `${accountCode} (from your bank account)` : 'e.g. P0802 software, P1006 consulting'} />
                            </div>
                          );
                        })()}
                        {/* v1.10.86 (#209) - the operator (Flipkart, Amazon...) that
                            collects TCS on this sale: GSTR-1 Table 14. Not printed
                            on the invoice, so it is not one of ORDER_DETAIL_FIELDS. */}
                        {(detailsAll || detailShown.includes('ecoGstin')) && ['tax-invoice', 'credit-note'].includes(invoiceType) && (profile?.country || 'India') === 'India' && (() => {
                          const eco = details.ecoGstin || '';
                          const ok = !eco || decodeGstin(eco)?.checksumOk;
                          return (
                            <div className="form-group">
                              <label className="form-label" htmlFor="eco-gstin" style={{ fontSize: '0.78rem' }}>E-commerce operator GSTIN <HelpButton title="E-commerce operator GSTIN" doc="gst-returns#table-14" size={14} /></label>
                              <input id="eco-gstin" type="text" className="form-input" maxLength={15} value={eco}
                                placeholder="Only for a sale through Flipkart, Amazon..."
                                style={ok ? undefined : { borderColor: '#f59e0b' }}
                                onChange={e => setDetails({ ...details, ecoGstin: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '') })} />
                              {!ok && (
                                <small style={{ color: '#d97706', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>
                                  ⚠ {eco.length !== 15 ? 'A GSTIN has 15 letters and digits.' : 'This GSTIN fails its own checksum. Check for a typo.'}
                                </small>
                              )}
                            </div>
                          );
                        })()}
                        {fields.map(f => (
                          <div key={f.key} className={`form-group${f.wide ? ' full-width' : ''}`}>
                            <label className="form-label" style={{ fontSize: '0.78rem' }}>{f.label}</label>
                            <input type={f.type || 'text'} className="form-input" value={details[f.key] || ''}
                              placeholder={f.placeholder || ''}
                              onChange={e => setDetails({ ...details, [f.key]: e.target.value })} />
                          </div>
                        ))}
                      </div>
                      {/* v1.10.89 - the boxes follow the business type; the rest are one click away. */}
                      {(hiddenCount > 0 || detailsAll) && (
                        <button type="button" className="btn-link" data-testid="details-all" onClick={() => setDetailsAll((v) => !v)}
                          title={detailsAll ? 'Show only the boxes your business uses' : 'Show every box on this invoice. To keep some for good, tick them in Settings on this card.'}
                          style={{ margin: '0.25rem 0 0.5rem', background: 'none', border: 0, padding: 0, cursor: 'pointer', fontSize: '0.82rem', color: 'var(--primary)' }}>
                          {detailsAll ? 'Show fewer boxes' : `Show ${hiddenCount} more box${hiddenCount === 1 ? '' : 'es'}`}
                        </button>
                      )}
                      <InvoiceFields defs={invoiceDefs} details={details} setDetails={setDetails} disabled={readOnlyDoc} />
                      {periodBackwards && (
                        <p style={{ margin: '0.4rem 0 0', fontSize: '0.78rem', color: 'var(--warn-text, #b45309)' }}>
                          ⚠ The service period ends before it starts. Check the two dates.
                        </p>
                      )}
                    </FoldSection>
                  </div>
                );
              })()}
            </div>
          </InvoiceCard>
          );

          // v1.10.86 (#147, #189) - Terms, notes, the private note and extra
          // pages: each opens on click and, while closed, says what is in it
          // ("Standard (5 lines)"). Nothing in them moved or changed.
          // v1.10.86 - the card around them has a title and closes too.
          if (cardId === 'terms') return (
          <InvoiceCard key="terms" id="terms" cards={cards} title="Terms & notes" onSettings={() => openSettings('terms')} summary={cardSummary.terms}
            help={<HelpButton title="Terms & Conditions" doc="invoices#terms-notes" size={16} />}>
            <FoldSection title="Terms & Conditions" testId="fold-terms"
              help={<HelpButton title="Terms & Conditions" doc="invoices#terms-notes" size={16} />}
              summary={termsLines ? `${termsName} (${termsLines} line${termsLines === 1 ? '' : 's'})${notPrinted('showTerms')}` : 'none'}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                {/* v1.10.84 - the same switch as Customize → Terms & Conditions, where people look for it. */}
                <PrintToggle optKey="showTerms" label="Print on invoice" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} />
                </div>
              <div style={{ display: 'grid', gridTemplateColumns: termsTemplates.length > 0 ? '1fr 1fr' : '1fr', gap: '0.75rem', marginBottom: '0.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Insert preset (by business type)</label>
                  <select className="form-input" value={termsPresetId}
                    title="Fills the Terms box with ready wording for this kind of business. Shows (edited) once you change the text."
                    onChange={async (e) => {
                      if (!e.target.value) return;
                      const preset = TERMS_PRESETS.find(p => p.id === e.target.value);
                      if (!preset) return;
                      // P2 #33 — "never ask again" via sessionStorage flag.
                      // Users iterating through 3 presets to compare shouldn't
                      // see 3 confirm dialogs. Ask once per session; subsequent
                      // presets swap silently until they close the tab.
                      if (htmlHasText(customTerms)) {
                        const skipConfirm = sessionStorage.getItem('gst_termsPresetConfirmed') === '1';
                        if (!skipConfirm) {
                          const proceed = await confirmAction({
                            title: 'Replace current Terms?',
                            message: 'Your existing Terms text will be lost. Subsequent preset swaps this session will happen silently — this confirmation is shown once.',
                            confirmLabel: 'Replace',
                            tone: 'warning',
                          });
                          if (!proceed) return;
                          try { sessionStorage.setItem('gst_termsPresetConfirmed', '1'); } catch { /* ignore */ }
                        }
                      }
                      setCustomTerms(preset.body);
                      setTermsPresetId(preset.id);
                      setTermsLast('preset');
                      if (!savedOptions) setLastTermsPreset({ id: preset.id, used: true }, optionsBiz.current || undefined).catch((err) => console.error('Terms choice not remembered:', err));
                      if (preset.body) toast(`Inserted "${preset.label}" preset`, 'success');
                    }}>
                    <option value="">— Pick a business type —</option>
                    {TERMS_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}{p.id === termsPresetId && termsLast !== 'template' && customTerms !== p.body ? ' (edited)' : ''}</option>)}
                  </select>
                  <small style={{ color: '#94a3b8', fontSize: '0.7rem' }}>India-specific starter wording. Edit freely.</small>
                </div>
                {termsTemplates.length > 0 && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Load saved template</label>
                    <select className="form-input" value={selectedTermsId} onChange={(e) => handleTermsSelect(e.target.value)}
                      title="Fills the Terms box with one of your saved Terms templates (Settings). Shows (edited) once you change the text.">
                      <option value="">— Custom —</option>
                      {termsTemplates.map(t => <option key={t.id} value={t.id}>{t.name}{t.id === selectedTermsId && termsLast !== 'preset' && customTerms !== t.content ? ' (edited)' : ''}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Terms (appears on invoice — supports rich formatting)</label>
                <RichEditor toolbar value={customTerms}
                  onChange={(v) => setCustomTerms(v)}
                  placeholder="Enter or paste your terms & conditions..." />
              </div>
              {(termsUnsaved || (loadedTerms && loadedTerms.content === customTerms && loadedTerms.id !== startTermsId)) && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {termsUnsaved && (
                    <button type="button" className="btn btn-secondary" data-testid="save-terms" onClick={saveTermsAsNew}
                      title="Keep this text under a name of your own, to use on any invoice later">Save these terms for later</button>
                  )}
                  {termsUnsaved && loadedTerms && termsLast !== 'preset' && (
                    <button type="button" className="btn btn-secondary" data-testid="update-terms" onClick={() => keepTerms(loadedTerms)}
                      title="Change the saved template to this text. Invoices already made keep their own terms.">Update &quot;{loadedTerms.name}&quot;</button>
                  )}
                  {!termsUnsaved && (
                    <button type="button" className="btn btn-secondary" data-testid="start-terms" onClick={startWithTheseTerms}
                      title="Every new invoice of this business starts with these terms">Use for new invoices</button>
                  )}
                </div>
              )}
            </FoldSection>
            <FoldSection title="Notes / Remarks" testId="fold-notes"
              help={<HelpButton title="Notes / Remarks" doc="invoices#terms-notes" size={16} />}
              summary={htmlHasText(customNotes) ? `${htmlFirstWords(customNotes)}${notPrinted('showNotes')}` : 'none'}>
              <div className="form-group">
                <div className="label-with-toggle"><label className="form-label">Notes (supports rich formatting)</label><PrintToggle optKey="showNotes" label="Print on invoice" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></div>
                <RichEditor toolbar value={customNotes}
                  onChange={(v) => setCustomNotes(v)}
                  placeholder="Project details, special instructions, additional notes..." />
              </div>
            </FoldSection>
            <FoldSection title="Private note" testId="fold-private-note"
              help={<HelpButton title="Private Note" doc="invoices#private-note" size={16} />}
              summary={internalNote.trim() ? htmlFirstWords(internalNote) : 'none (never printed)'}>
              {/* v1.10.86 - colours in index.css (.private-note-box), readable in dark mode too. */}
              <div className="form-group private-note-box">
                <label className="form-label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v4m0 4h.01"/></svg>
                  Only you see this: it is never printed or sent
                </label>
                <textarea rows="2" className="form-input note-textarea" value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  style={{ fontSize: '0.82rem' }}
                  placeholder="e.g. Client asked for 15-day credit, follow up on 20th, referred by Ravi..." />
              </div>
            </FoldSection>
            <FoldSection title="Additional pages / sections" testId="fold-extra-sections"
              help={<HelpButton title="Additional Pages / Sections" doc="invoices#extra-pages" size={16} />}
              summary={extraSections.length ? `${extraSections.length} section${extraSections.length === 1 ? '' : 's'}${extraSections.some(s => s.title) ? `: ${extraSections.map(s => s.title).filter(Boolean).join(', ')}` : ''}` : 'none'}>
              <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '1rem' }}>
                Add extra sections that appear after the invoice footer. You can paste formatted HTML content (bold, lists, tables, etc.).
              </p>
              {extraSections.map((section, idx) => (
                <div key={section.id} className="extra-section-editor">
                  <div className="flex gap-2 items-center mb-2">
                    <input type="text" className="form-input" value={section.title}
                      onChange={(e) => setExtraSections(prev => prev.map(s => s.id === section.id ? { ...s, title: e.target.value } : s))}
                      placeholder="Section title (e.g. Scope of Work, Delivery Timeline)" style={{ flex: 1 }} />
                    <button className="icon-btn" onClick={() => {
                      if (idx > 0) setExtraSections(prev => { const arr = [...prev]; [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]; return arr; });
                    }} title="Move up" disabled={idx === 0}><ChevronUp size={14} /></button>
                    <button className="icon-btn" onClick={() => {
                      if (idx < extraSections.length - 1) setExtraSections(prev => { const arr = [...prev]; [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]; return arr; });
                    }} title="Move down" disabled={idx === extraSections.length - 1}><ChevronDown size={14} /></button>
                    <button className="icon-btn icon-btn-red" onClick={() => setExtraSections(prev => prev.filter(s => s.id !== section.id))} title="Remove"><Trash2 size={14} /></button>
                  </div>
                  <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                    <RichEditor
                      value={section.content}
                      onChange={(html) => setExtraSections(prev => prev.map(s => s.id === section.id ? { ...s, content: html } : s))}
                      placeholder="Type or paste formatted content here (supports bold, lists, tables from Word/Docs)..." />
                  </div>
                </div>
              ))}
              <button title="Add a section of your own to this invoice" type="button" className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
                onClick={() => setExtraSections(prev => [...prev, { id: Date.now().toString(), title: '', content: '' }])}>
                <Plus size={15} /> Add Section
              </button>
            </FoldSection>
          </InvoiceCard>
          );
          return null;
          })}
        </div>

        {/* Live Preview — visually hidden in focus mode (v1.10.22) but
            kept in the DOM so printRef stays live for PDF generation.
            v1.10.26 — reported: "in this mode print not working" for focus
            mode. Root cause: `display: none` removes the element from
            layout entirely, so html2canvas renders a 0×0 canvas → blank
            PDF and blank print. Fix: move the pane off-screen (position:
            absolute, left: -99999px) instead. The element keeps real
            dimensions so html2canvas can snapshot it, but it's invisible
            to the user and out of the flex flow (so the editor still
            takes the full viewport width in focus mode). */}
        <div ref={previewPaneRef} className="preview-pane" style={previewCollapsed
          ? { position: 'absolute', left: '-99999px', top: 0, width: '794px', pointerEvents: 'none', opacity: 0 }
          : undefined}>
          {/* v1.10.37 — Preview label + zoom control bar redesign.
              Reported: prior label was a plain span with tiny black
              zoom buttons squeezed on the right — visually unfinished.
              Now: single-line pill bar with a preview icon + short
              label, a proper segmented zoom cluster (− / % / +) and
              a dedicated Fit button, all styled consistently with
              the rest of the panel's design language. */}
          <div className="preview-pane-label" style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '0.55rem 0.85rem',
            background: 'var(--card-bg)',
            border: '1px solid var(--border)',
            borderRadius: 999,
            marginBottom: '0.5rem',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
            gap: '0.75rem',
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <span style={{ fontSize: '0.85rem' }}>👁</span>
              Live preview
              <HelpButton title="The live preview" doc="invoices#preview" size={16} />
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              {/* Segmented zoom cluster — three cells welded into one pill */}
              <div style={{
                display: 'inline-flex', alignItems: 'center',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                overflow: 'hidden',
              }}>
                <button type="button" title="Zoom out"
                  onClick={() => zoomBy(-10)}
                  style={{ padding: '0.25rem 0.7rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>−</button>
                <span style={{ padding: '0.25rem 0.55rem', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text)', minWidth: 42, textAlign: 'center', borderLeft: '1px solid var(--border)', borderRight: '1px solid var(--border)' }}>{previewZoom}%</span>
                <button type="button" title="Zoom in"
                  onClick={() => zoomBy(10)}
                  style={{ padding: '0.25rem 0.7rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>+</button>
              </div>
              {/* v1.10.33 — REAL fit-to-width. Prior code was
                  setPreviewZoom(100), which just set 100%, not "fit". */}
              {/* v1.10.86 - lit only while the preview keeps itself fitted. */}
              <button type="button" aria-pressed={previewFit}
                title={previewFit ? 'The preview fits the pane (− or + to zoom by hand)' : 'Fit the preview to the pane, and keep it fitted'}
                onClick={() => { setPreviewFit(true); handleFitToWidth(); }}
                style={{
                  padding: '0.28rem 0.75rem',
                  border: previewFit ? '1px solid var(--primary)' : '1px solid var(--border)',
                  background: previewFit ? 'var(--primary-light, rgba(30,64,175,0.08))' : 'var(--card-bg)',
                  color: previewFit ? 'var(--primary)' : 'var(--text)',
                  cursor: 'pointer',
                  fontSize: '0.72rem', fontWeight: 700,
                  borderRadius: 999,
                  letterSpacing: '0.02em',
                }}>Fit</button>
              {/* v1.10.83 - the full-size print preview while making the invoice. */}
              <button type="button" title="See the whole page as it will print"
                onClick={() => setShowPrintPreview(true)}
                style={{
                  padding: '0.28rem 0.75rem',
                  border: '1px solid var(--border)',
                  background: 'var(--card-bg)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                  fontSize: '0.72rem', fontWeight: 700,
                  borderRadius: 999,
                  display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                }}><Maximize2 size={12} /> Full view</button>
            </span>
          </div>
          {/* v1.10.48 — The frame reserves the SCALED size (natural × zoom)
              so the pane's layout matches what is painted. See the
              previewNatural measurement above for why.

              This also subsumes the v1.10.46 thermal-centering hack: that
              used `transform-origin: top center` to stop a 58/80mm receipt
              hugging the left edge, which worked visually but left the
              layout box at full sheet width. Now the frame is exactly the
              receipt's scaled width and .preview-pane centres it, so
              thermal and sheet both land correctly with one origin. */}
          <div className="preview-scaler-frame" style={previewNatural.w ? {
            width: previewNatural.w * (previewZoom / 100),
            height: previewNatural.h * (previewZoom / 100),
          } : undefined}>
            <div className="preview-scaler" style={{
              transform: `scale(${previewZoom / 100})`,
              transformOrigin: 'top left',
            }}>
              <InvoicePreview ref={printRef} profile={profile} client={client} details={details}
                items={billItems} totals={totals} invoiceType={invoiceType} customTerms={customTerms}
                customNotes={customNotes} extraSections={extraSections} options={invoiceOptions}
                cancelled={editingBill?.status === 'cancelled'} einvoice={einvoice} madeAt={madeAt} payments={printedPayments} />
            </div>
          </div>
        </div>
      </div>

      {/* v1.10.89 - the panels' settings, with a small live preview. */}
      {settingsTab && (
        <InvoicePanelSettings tab={settingsTab} onTab={setSettingsTab} onClose={closeSettings}
          canUndo={settingsBefore.options !== invoiceOptions || settingsBefore.taxInclusive !== taxInclusive}
          onUndo={() => { setInvoiceOptions(settingsBefore.options); setTaxInclusive(settingsBefore.taxInclusive); }}
          sample={settingsSample} preview={settingsPreview}
          actions={<>
                  <button title="Put all display options back to the default" type="button" className="btn btn-secondary"
                    onClick={() => setInvoiceOptions(prev => ({
                      ...DEFAULT_OPTIONS,
                      // v1.10.33 — Preserve per-bill data that lives inside
                      // invoiceOptions but is NOT a "display option" the
                      // reset button should touch. Prior code was a raw
                      // setInvoiceOptions(DEFAULT_OPTIONS) which nulled
                      // paymentAccountSnapshot (bank details frozen at save
                      // time, v1.10.20 invariant) and selectedAccountId
                      // (the account picked for THIS bill) — so an edit-
                      // then-reset silently repointed the bank block to the
                      // legacy profile bank.
                      paymentAccountSnapshot: prev.paymentAccountSnapshot,
                      selectedAccountId: prev.selectedAccountId,
                    }))}
                    style={{ fontSize: '0.72rem', padding: '0.3rem 0.6rem' }}>
                    Reset to default
                  </button>
                  {/* v1.10.87 (#237) - these columns and print choices become the defaults new invoices start with. */}
                  <button type="button" className="btn btn-secondary" data-testid="options-for-new"
                    onClick={async () => {
                      const saved = await patchInvoiceDefaults(displayOptionsOf(invoiceOptions));
                      if (saved) toast('Saved: new invoices start with these options', 'success');
                      else toast('Saved on this computer only: the app could not be reached. Try again when it is running.', 'warning');
                    }}
                    title="New invoices start with these columns, print choices, paper size and design. Not GST, round-off, currency or bank account."
                    style={{ fontSize: '0.72rem', padding: '0.3rem 0.6rem' }}>
                    Use these for new invoices
                  </button>
                  <HelpButton title="Use these for new invoices" doc="invoice-options#use-for-new" size={16} />
          </>}>
          {settingsTab === 'look' && (<>
                <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="form-label">Invoice Title <HelpButton title="Title, currency and exchange rate" doc="invoice-options#title-currency" size={16} /></label>
                  <input type="text" className="form-input" value={invoiceOptions.customTitle}
                    onChange={(e) => setInvoiceOptions(prev => ({ ...prev, customTitle: e.target.value }))}
                    placeholder={typeConfig?.title || 'TAX INVOICE'} />
                </div>
                <InvoiceCurrency options={invoiceOptions} baseCurrency={baseCurrency} regionMode={getRegionMode()} compact
                  invoiceDate={details.invoiceDate} total={totals.total} onCurrency={setCurrency} onRate={setExchangeRate} disabled={readOnlyDoc} />

                <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="form-label">PDF Style <HelpButton title="PDF Style" doc="invoice-options#style" size={16} /></label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {PDF_STYLES.map(s => (
                      <button key={s.id} type="button"
                        className={`type-chip ${(invoiceOptions.pdfStyle || getPrintSettings().pdfTemplate || 'classic') === s.id ? 'type-chip-active' : ''}`}
                        onClick={() => setInvoiceOptions(prev => ({ ...prev, pdfStyle: s.id }))}
                        title={s.desc}>{s.label}</button>
                    ))}
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="form-label">Accent Color <HelpButton title="Accent Color" doc="invoice-options#accent-colour" size={16} /></label>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button type="button" title="Auto (match invoice type)"
                      style={{ width: '28px', height: '28px', borderRadius: '50%', border: !invoiceOptions.accentColor ? '2.5px solid #334155' : '2px solid #cbd5e1', background: 'conic-gradient(#1e40af, #7c3aed, #0f766e, #be123c, #1e40af)', cursor: 'pointer', position: 'relative' }}
                      onClick={() => setInvoiceOptions(prev => ({ ...prev, accentColor: '' }))}>
                      {!invoiceOptions.accentColor && <span style={{ position: 'absolute', inset: '3px', borderRadius: '50%', border: '2px solid white' }} />}
                    </button>
                    {ACCENT_PRESETS.map(p => (
                      <button key={p.color} type="button" title={p.label}
                        style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: p.color, border: invoiceOptions.accentColor === p.color ? '2.5px solid #334155' : '2px solid #cbd5e1', cursor: 'pointer', position: 'relative' }}
                        onClick={() => setInvoiceOptions(prev => ({ ...prev, accentColor: p.color }))}>
                        {invoiceOptions.accentColor === p.color && <span style={{ position: 'absolute', inset: '3px', borderRadius: '50%', border: '2px solid white' }} />}
                      </button>
                    ))}
                  </div>
                </div>
                {optionGroups('look')}
                  <button title="Hide every printed detail on this invoice" type="button" className="btn btn-secondary"
                    onClick={() => {
                      // v1.10.84 - display only: Charge GST (showGST) and the round-off
                      // line change the money, so Hide all leaves them alone.
                      const allKeys = ['showLogo','showBusinessName','showBusinessAddress','showBusinessPhone','showBusinessEmail','showState','showGSTIN','showClientAddress','showClientPhone','showClientEmail','showPlaceOfSupply','showInvoiceNumber','showInvoiceDate','showDueDate','showHSN','showItemQty','showItemUnit','showRateColumn','showDiscount','showTaxColumns','showSubtotal','showAmountWords','showBankDetails','showAccountLabel','showUPI','showSignature','showSignatoryText','showTerms','showNotes','showExportDeclaration'];
                      setInvoiceOptions(prev => { const out = { ...prev }; allKeys.forEach(k => { out[k] = false; }); return out; });
                    }}
                    style={{ fontSize: '0.72rem', padding: '0.3rem 0.6rem' }}>
                    Hide all
                  </button>
          </>)}
          {settingsTab === 'client' && optionGroups('client')}
          {settingsTab === 'items' && (<>
                <div style={{ marginBottom: '0.9rem' }}>
                  <div className="panel-settings-label">Name and description text <HelpButton title="Name and description text" doc="invoice-options#item-text" size={16} /></div>
                  <ItemTextControls options={invoiceOptions} setOptions={setInvoiceOptions} thermal={getPaperSize(invoiceOptions.paperSize, invoiceOptions).kind === 'thermal'} />
                </div>
                {showGST && (
                  <div style={{ marginBottom: '0.6rem' }}>
                    <div className="panel-settings-label">Prices</div>
                    <div className="options-grid">
                      <label className="option-toggle" title="The rates you type already have GST in them">
                        <input type="checkbox" checked={taxInclusive} onChange={(e) => setTaxInclusive(e.target.checked)} />
                        <span>Prices include tax</span>
                      </label>
                      {/* v1.10.84 (#164) - printing only: the totals stay the same. */}
                      {taxInclusive && (
                        <label className="option-toggle" title="The Rate column prints each price without GST (rate / (1 + GST%)), so Qty x Rate matches the Amount. The totals do not change.">
                          <input type="checkbox" checked={!!invoiceOptions.rateBeforeTax}
                            onChange={(e) => setInvoiceOptions((prev) => ({ ...prev, rateBeforeTax: e.target.checked }))} />
                          <span>Print rates before GST</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}
                <div style={{ marginBottom: '0.6rem' }} data-testid="line-extras">
                  <div className="panel-settings-label">While adding items <HelpButton title="What shows while adding items" doc="invoices#line-extras" size={16} /></div>
                  <p className="text-muted" style={{ fontSize: '0.75rem', margin: '0 0 0.3rem' }}>Set by your business type. Tick what you need.</p>
                  <div className="options-grid">
                  {LINE_EXTRAS.map(([key, label]) => (
                    <label key={key} className="option-toggle">
                      <input type="checkbox" checked={showsExtra(key)}
                        onChange={(e) => setInvoiceOptions((prev) => ({ ...prev, lineExtras: { ...prev.lineExtras, [key]: e.target.checked } }))} />
                      <span>{label}</span>
                    </label>
                  ))}
                  {invoiceOptions.showDiscount && (
                    <label className="option-toggle" title="Unticked, a line shows + Discount and the box opens when you click it">
                      <input type="checkbox" checked={!!invoiceOptions.discountOnEveryLine}
                        onChange={(e) => setInvoiceOptions((prev) => ({ ...prev, discountOnEveryLine: e.target.checked }))} />
                      <span>Show the Discount box on every line</span>
                    </label>
                  )}
                  </div>
                </div>
                {optionGroups('items')}
          </>)}
          {settingsTab === 'details' && (<>
                {optionGroups('details')}
                <div style={{ marginBottom: '0.9rem' }} data-testid="detail-boxes">
                  <div className="panel-settings-label">Boxes in More invoice details <HelpButton title="Boxes in More invoice details" doc="invoices#order-details" size={16} /></div>
                  <p className="text-muted" style={{ fontSize: '0.75rem', margin: '0 0 0.3rem' }}>
                    {Array.isArray(invoiceOptions.detailFields) ? 'Your own choice. ' : 'Set by your business type and what you filled before. '}A box with something in it always shows.
                    {Array.isArray(invoiceOptions.detailFields) && (<>{' '}
                      <button type="button" className="link-btn" style={LINK_STYLE} title="Go back to the boxes of your business type"
                        onClick={() => setInvoiceOptions((prev) => ({ ...prev, detailFields: null }))}>Use my business type&apos;s boxes</button>
                    </>)}
                  </p>
                  <div className="options-grid">
                    {DETAIL_CHOICES.map((f) => {
                      const on = shownDetailFields({ ...detailArgs, details: null, own: invoiceOptions.detailFields });
                      return (
                        <label key={f.key} className="option-toggle">
                          <input type="checkbox" checked={on.includes(f.key)}
                            onChange={(e) => setInvoiceOptions((prev) => ({ ...prev, detailFields: e.target.checked ? [...on, f.key] : on.filter((k) => k !== f.key) }))} />
                          <span>{f.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                {/* Payment account picker — lists the active business profile's active
                    accounts. Hidden when the profile has 0 accounts (preserves v1.4.3
                    "no bank block" behaviour). Stored as invoiceOptions.selectedAccountId
                    so re-opening the invoice produces the same PDF. */}
                {(() => {
                  const accounts = getActiveAccounts(profile);
                  if (accounts.length === 0) return null;
                  const resolved = getAccountById(profile, invoiceOptions.selectedAccountId);
                  return (
                    <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                      <div className="label-with-toggle">
                        <label className="form-label">Payment account on this invoice <HelpButton title="Payment account on this invoice" doc="invoice-options#payment-account" size={16} /></label>
                        <span><PrintToggle optKey="showBankDetails" label="Bank details" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /><PrintToggle optKey="showUPI" label="UPI QR" options={invoiceOptions} setOptions={setInvoiceOptions} disabled={readOnlyDoc} /></span>
                      </div>
                      <select className="form-input" value={resolved?.id || ''}
                        onChange={(e) => {
                          // v1.10.21 — reported: "working but on select it is not
                          // changing have to save and reopen it". Cause: the
                          // preview reads options.paymentAccountSnapshot first
                          // (bank frozen at the last save). Picking a new
                          // account from the dropdown only updated
                          // selectedAccountId, so the preview kept showing the
                          // old snapshot until save+reopen re-snapshotted. Fix:
                          // resnap immediately from the LIVE profile when the
                          // user picks a different account so the preview
                          // reflects the new bank without a round trip.
                          const newId = e.target.value || null;
                          const newSnap = newId ? getAccountById(profile, newId) : null;
                          setInvoiceOptions(prev => ({ ...prev, selectedAccountId: newId, paymentAccountSnapshot: newSnap }));
                        }}>
                        {accounts.map(a => (
                          <option key={a.id} value={a.id}>
                            {a.isDefault ? '⭐ ' : ''}{a.label || a.bankName || 'Untitled account'}
                            {a.bankName && a.label !== a.bankName ? ` — ${a.bankName}` : ''}
                          </option>
                        ))}
                      </select>
                      <small style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                        Bank details and UPI QR on the PDF come from the selected account.
                        Manage accounts in Settings → Payment Accounts.
                      </small>
                      {bankDetailsChanged(invoiceOptions.paymentAccountSnapshot, resolved) && (
                        <small style={{ display: 'block', marginTop: 4, fontSize: '0.75rem' }}>
                          This invoice keeps the bank details it was saved with.{' '}
                          <button type="button" style={{ ...LINK_STYLE, fontSize: '0.75rem' }} title="Put the bank details and UPI ID now in Settings on this invoice"
                            onClick={() => setInvoiceOptions((prev) => ({ ...prev, paymentAccountSnapshot: resolved }))}>Use the details now in Settings</button>
                        </small>
                      )}
                    </div>
                  );
                })()}
                {/* Inline recurring — turn any invoice into a recurring template
                    without leaving the form. On save, this writes both the
                    invoice AND a recurring template the server auto-fires on
                    schedule. Edit/cancel the template later via the Recurring
                    Invoices view in the sidebar. */}
                {(() => {
                  const rec = invoiceOptions.recurring;
                  const isOn = !!rec?.enabled;
                  const toggle = () => {
                    if (isOn) {
                      setInvoiceOptions(prev => ({ ...prev, recurring: { ...prev.recurring, enabled: false } }));
                    } else {
                      // One month after the invoice date, kept inside the
                      // month (31 Jan -> 28 Feb, not 3 Mar) and as a local date.
                      const from = parseLocalDate(details.invoiceDate || localToday());
                      const next = new Date(from.getFullYear(), from.getMonth() + 1, 1);
                      next.setDate(Math.min(from.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
                      setInvoiceOptions(prev => ({
                        ...prev,
                        recurring: {
                          enabled: true,
                          frequency: 'monthly',
                          interval: 1,
                          nextDate: toLocalIsoDate(next),
                          endMode: 'never',
                          endDate: '',
                          maxOccurrences: '',
                        },
                      }));
                    }
                  };
                  const set = (key, val) => setInvoiceOptions(prev => ({
                    ...prev, recurring: { ...prev.recurring, [key]: val },
                  }));
                  return (
                    <div className={`form-group${isOn ? ' notice notice-info' : ''}`} style={{ marginBottom: '0.75rem', padding: '0.6rem', borderRadius: '6px', display: 'block' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.82rem', cursor: 'pointer' }}>
                        <input type="checkbox" checked={isOn} onChange={toggle}
                          style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                        <strong>🔁 Make this a recurring invoice</strong>
                        <HelpButton title="Recurring invoice" doc="invoice-options#recurring" size={16} />
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          (auto-generate a new invoice on schedule, same items, new number)
                        </span>
                      </label>
                      {isOn && (
                        <div style={{ marginTop: '0.6rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label">Frequency</label>
                            <select className="form-input" value={rec.frequency}
                              onChange={e => set('frequency', e.target.value)}>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                              <option value="quarterly">Quarterly</option>
                              <option value="yearly">Yearly</option>
                            </select>
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label">Every N (interval)</label>
                            <input type="number" min="1" max="12" className="form-input"
                              value={rec.interval || 1}
                              onChange={e => set('interval', parseInt(e.target.value) || 1)} />
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label">Next invoice date</label>
                            <input type="date" className="form-input" value={rec.nextDate || ''}
                              onChange={e => set('nextDate', e.target.value)} />
                          </div>
                          <div className="form-group" style={{ margin: 0 }}>
                            <label className="form-label">End condition</label>
                            <select className="form-input" value={rec.endMode || 'never'}
                              onChange={e => set('endMode', e.target.value)}>
                              <option value="never">Never (until I stop it)</option>
                              <option value="onDate">On a specific date</option>
                              <option value="afterN">After N invoices</option>
                            </select>
                          </div>
                          {rec.endMode === 'onDate' && (
                            <div className="form-group" style={{ margin: 0, gridColumn: 'span 2' }}>
                              <label className="form-label">Stop generating after this date</label>
                              <input type="date" className="form-input" value={rec.endDate || ''}
                                onChange={e => set('endDate', e.target.value)} />
                            </div>
                          )}
                          {rec.endMode === 'afterN' && (
                            <div className="form-group" style={{ margin: 0, gridColumn: 'span 2' }}>
                              <label className="form-label">Stop after this many invoices have been generated</label>
                              <input type="number" min="1" className="form-input"
                                value={rec.maxOccurrences || ''}
                                onChange={e => set('maxOccurrences', parseInt(e.target.value) || '')}
                                placeholder="e.g. 12 for a 1-year monthly contract" />
                            </div>
                          )}
                          <div style={{ gridColumn: 'span 2', fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                            Auto-generation fires every time you open the app (or daily if it stays running).
                            Future invoices get fresh sequential numbers, today's date as their invoice date,
                            and the same client + items + amounts as this one. Edit or pause the template any
                            time via <strong>Recurring</strong> in the sidebar.
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* TCS — collected by seller, ADDS to total (Section 206C, Income Tax Act) */}
                {(profile?.country || 'India') === 'India' && (tdsTcsOn || invoiceOptions.showTCS) && (
                  <div className={`form-group${invoiceOptions.showTCS ? ' notice notice-warn' : ''}`} style={{ marginBottom: '0.75rem', padding: '0.6rem', borderRadius: '6px', display: 'block' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.82rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!!invoiceOptions.showTCS}
                        onChange={() => setInvoiceOptions(prev => {
                          // Turning TCS on for an invoice whose remembered section can no
                          // longer be chosen (206C(1H)) starts from the first current one.
                          const turningOn = !prev.showTCS;
                          const valid = tcsList.some(s => s.code === prev.tcsSection);
                          return turningOn && !valid
                            ? { ...prev, showTCS: true, tcsSection: tcsList[0].code, tcsRate: tcsList[0].rate }
                            : { ...prev, showTCS: turningOn };
                        })}
                        style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                      <strong>TCS — Tax Collected at Source</strong>
                      <HelpButton title="TCS" doc="invoices#tcs" size={16} />
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>(Adds to invoice total)</span>
                    </label>
                    {invoiceOptions.showTCS && (
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <select className="form-input" value={invoiceOptions.tcsSection || tcsList[0].code}
                          onChange={(e) => {
                            const code = e.target.value;
                            const section = tcsList.find(s => s.code === code);
                            setInvoiceOptions(prev => ({ ...prev, tcsSection: code, tcsRate: code === 'custom' ? prev.tcsRate : section?.rate ?? prev.tcsRate }));
                          }}>
                          {/* #180 - a saved invoice keeps its section, even one this date's list no longer has */}
                          {invoiceOptions.tcsSection && !tcsList.some(s => s.code === invoiceOptions.tcsSection) && (
                            <option value={invoiceOptions.tcsSection} disabled>{sectionOptionLabel(invoiceOptions.tcsSection)}</option>
                          )}
                          {tcsList.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
                        </select>
                        <input type="number" step="any" min="0" max="100" className="form-input"
                          value={invoiceOptions.tcsRate}
                          title="TCS rate in %. Filled in from the section; type a different rate if yours is not the same."
                          onChange={(e) => setInvoiceOptions(prev => ({ ...prev, tcsRate: e.target.value }))}
                          placeholder="Rate %" />
                      </div>
                    )}
                    {tcsNoPan && (
                      <p className="tcs-no-pan-note" style={{ margin: '0.4rem 0 0', fontSize: '0.75rem' }}
                        title="The buyer has no PAN on their client details or GSTIN, so TCS is twice the usual rate, at least 5% and at most 20%. Add their PAN to the client and the usual rate comes back. You can still type a rate.">
                        No PAN: higher TCS rate (s.397(2), old 206CC): {tcsRule.rate}%.
                      </p>
                    )}
                  </div>
                )}

                {/* TDS — deducted by buyer from payment, INFORMATIONAL on invoice */}
                {(profile?.country || 'India') === 'India' && (tdsTcsOn || invoiceOptions.showTDS) && (
                  <div className={`form-group${invoiceOptions.showTDS ? ' notice notice-info' : ''}`} style={{ marginBottom: '0.75rem', padding: '0.6rem', borderRadius: '6px', display: 'block' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.82rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!!invoiceOptions.showTDS}
                        onChange={() => setInvoiceOptions(prev => ({ ...prev, showTDS: !prev.showTDS }))}
                        style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                      <strong>TDS — Tax Deducted at Source</strong>
                      <HelpButton title="TDS" doc="invoices#tds" size={16} />
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>(Buyer deducts; informational)</span>
                    </label>
                    {invoiceOptions.showTDS && (
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <select className="form-input" value={invoiceOptions.tdsSection || tdsList[0].code}
                          onChange={(e) => {
                            const code = e.target.value;
                            const section = tdsList.find(s => s.code === code);
                            setInvoiceOptions(prev => ({ ...prev, tdsSection: code, tdsRate: code === 'custom' ? prev.tdsRate : section?.rate ?? prev.tdsRate }));
                          }}>
                          {invoiceOptions.tdsSection && !tdsList.some(s => s.code === invoiceOptions.tdsSection) && (
                            <option value={invoiceOptions.tdsSection} disabled>{sectionOptionLabel(invoiceOptions.tdsSection)}</option>
                          )}
                          {tdsList.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
                        </select>
                        <input type="number" step="any" min="0" max="100" className="form-input"
                          value={invoiceOptions.tdsRate}
                          onChange={(e) => setInvoiceOptions(prev => ({ ...prev, tdsRate: e.target.value }))}
                          placeholder="Rate %" />
                      </div>
                    )}
                  </div>
                )}
          </>)}
          {settingsTab === 'terms' && (<>
                {/* v1.10.37 — Terms rendering mode picker. Reported: PDF was
                    showing terms as compact all-caps run-together block —
                    users wanted an option for normal formatted output too.
                    Compact = tiny 0.6rem, honours global allCaps, saves
                    paper on invoices where terms are boilerplate.
                    Formatted = 0.78rem, mixed case, list styles preserved,
                    reads like a document paragraph. */}
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <span className="panel-settings-label" style={{ margin: 0 }}>Terms layout <HelpButton title="PDF layout: Compact or Formatted" doc="invoices#terms-layout" size={16} /></span>
                  {[
                    { id: 'compact', label: 'Compact', hint: 'Tiny footer text — saves paper' },
                    { id: 'formatted', label: 'Formatted', hint: 'Larger readable paragraphs' },
                  ].map(mode => {
                    // v1.10.74 - same rule InvoicePreview prints with: per-invoice
                    // choice, then Print Settings, then services -> formatted.
                    const effectiveMode = invoiceOptions.termsFormatMode || _psPrintForRates.termsFormatMode
                      || ((invoiceOptions.invoiceMode || 'goods') === 'services' ? 'formatted' : 'compact');
                    const active = effectiveMode === mode.id;
                    return (
                      <button key={mode.id} type="button"
                        onClick={() => setInvoiceOptions(prev => ({ ...prev, termsFormatMode: mode.id }))}
                        title={mode.hint}
                        style={{
                          fontSize: '0.72rem', fontWeight: 600,
                          padding: '0.28rem 0.65rem', borderRadius: 999,
                          background: active
                            ? 'linear-gradient(135deg, var(--primary), var(--primary-darker))'
                            : 'var(--bg-secondary)',
                          color: active ? '#fff' : 'var(--text)',
                          border: active ? '1px solid transparent' : '1px solid var(--border)',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}>
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
                {optionGroups('terms')}
                {invoiceOptionOn(invoiceOptions, 'showDeclaration') && (
                  <div className="form-group" style={{ marginTop: '0.4rem' }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Declaration text</label>
                    <textarea className="form-input" rows={2}
                      value={invoiceOptions.declarationText ?? DEFAULT_DECLARATION}
                      onChange={e => setInvoiceOptions(prev => ({ ...prev, declarationText: e.target.value }))} />
                  </div>
                )}
          </>)}
        </InvoicePanelSettings>
      )}

      {/* v1.10.36 — Portal print preview modal for thermal invoices.
          Renders the SAME <InvoicePreview> component with the SAME
          props as the on-screen preview → identical output. The Print
          button calls executePrint which uses the parent's printRef
          (the on-screen preview), so what the user sees IS what the
          printer receives. See PrintPreviewModal.jsx for the "why not
          re-serialize" rationale. */}
      <PrintPreviewModal
        isOpen={showPrintPreview}
        onClose={() => setShowPrintPreview(false)}
        onPrint={printFromPreview}
        onDownloadPdf={generatePDF}
        cancelled={editingBill?.status === 'cancelled'}
        einvoice={einvoice}
        profile={profile}
        client={client}
        details={details}
        items={billItems}
        totals={totals}
        invoiceType={invoiceType}
        customTerms={customTerms}
        customNotes={customNotes}
        extraSections={extraSections}
        invoiceOptions={invoiceOptions}
        madeAt={madeAt}
        payments={printedPayments}
      />

      {/* P2 #32 — 3-option leave modal. Replaces the previous confusing
          browser confirm() where OK=save was counterintuitive. */}
      {leaveModal && (
        <div className="modal-overlay" onClick={leaveActions.cancel}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <h3 style={{ marginTop: 0 }}>Unsaved changes <HelpButton title="Leaving with unsaved changes" doc="invoices#leaving" size={16} /></h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
              This invoice has changes that haven't been saved yet. What do you want to do?
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button title="Stay on this invoice and keep working" className="btn btn-secondary" onClick={leaveActions.cancel}>
                Keep editing
              </button>
              <button title="Leave without saving your changes" className="btn btn-secondary" style={{ color: '#dc2626', borderColor: '#fca5a5' }} onClick={leaveActions.discardAndExit}>
                Discard &amp; leave
              </button>
              <button title="Save your changes, then leave" className="btn btn-primary" onClick={leaveActions.saveAndExit}>
                Save &amp; leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
