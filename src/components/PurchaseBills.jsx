import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { ShoppingCart, Plus, Edit3, Trash2, Search, X, Save, Download, Wand2, Eye, ClipboardList, IndianRupee, RotateCcw, FileText, CheckCircle, UserPlus, ArrowLeft, Truck } from 'lucide-react';
import HelpButton from './HelpButton';
import PageHeader, { BarButton } from './PageHeader';
import { getAllPurchases, savePurchase, deletePurchase, getAllProducts, saveProduct, getProfile, getEnabledModules, getAllPurchaseOrders, savePurchaseOrder, getNextPoNumber, getAllDebitNotes, saveDebitNote } from '../store';
import { formatCurrency, getFYOptions, belongsToProfile, isUnassignedToBusiness, isInterstateSupply, localToday, roundQty, splitPurchaseTax, isModuleEnabled, businessKeyOf, getAllUnits, TDS_SECTIONS_2025, tdsSectionsFor, movedSection, sectionShort } from '../utils';
import { purchaseTdsFor } from '../utils/tdsRules';
import PurchaseTdsFields from './PurchaseTdsFields';
import { purchaseTotals as calcPurchaseTotal, billFormFromPo, purchaseLineTax, lineDiscountFields, purchaseHasSerial, withBillDiscount } from '../utils/purchaseOrders';
import PurchaseOrders from './PurchaseOrders';
import TableExport from './TableExport';
import ActionsMenu from './ActionsMenu';
import BulkCsvImport from './BulkCsvImport';
import UnassignedBanner from './UnassignedBanner';
import { getPrintSettings } from '../utils/printSettings';
import { takeNewPurchase, NEW_PURCHASE_EVENT } from '../utils/newPurchase';
import { toast } from './Toast';
import { confirmAction, promptAction } from './ConfirmModal';
import { useCostCentres } from './useCostCentres';
import { CostCentreSelect, CostCentreFilter } from './CostCentrePicker';
import { matchesCentre, centreFields } from '../utils/costCentres';
import { PURCHASE_STATUS_LABEL, OVERPAY_SLACK, purchaseStatus, purchaseBalance, purchasePaid, purchaseOwed, purchaseRcmTax, hasPurchasePayments, withPurchasePayments, markPurchasePaid, markPurchaseUnpaid, purchasePaymentModeName, purchasePaymentDue, supplierOpeningDue } from '../utils/purchasePayments';
import PurchasePaymentModal from './PurchasePaymentModal';
import DebitNotesList, { ReturnToSupplierModal } from './DebitNotes';
import { askPaidMode } from './askPaidMode';
// v1.10.88 - Undo after a delete, and tick boxes with a bar of bulk actions.
import { toastUndo } from './undoToast';
import BulkBar, { useTicks, bulkBtn, TickAllTh, TickTd } from './BulkBar';
import { withReturns, returnableLines, debitNoteTotals, editProblem, notesToRestamp } from '../utils/debitNotes';
// v1.10.85 (#137, #158) - barcodes: labels for a bill, and a scanned code in
// the item name box. Kept to these imports, one state, one button, one modal
// and one onKeyDown, marked "#137 barcodes" below.
import { Barcode } from 'lucide-react';
import BarcodeLabels from './BarcodeLabels';
import { findByBarcode } from '../utils/barcode';
// v1.10.85 (#148) - alternate units on a purchase line, and the low-stock PO
// handed over from Products or the Dashboard.
import { lineFactor, altLineFields, freeQtyOf, deliveryChargeLine } from '../utils';
import { hasAltUnit, lineInUnit } from '../utils/stock';
import { takeReorderDraft } from '../utils/reorderDraft';
// v1.10.86 - sort by a column header, remembered in this browser.
import { useListSort, sortRows } from '../utils/listPrefs';
import SortTh from './SortTh';

const SORT_GETTERS = {
  date: (p) => p.date,
  supplier: (p) => p.supplierName,
  invoice: (p) => p.invoiceNumber,
  taxable: (p) => calcPurchaseTotal(p.items, !!p.applyRoundOff).taxable,
  tax: (p) => calcPurchaseTotal(p.items, !!p.applyRoundOff).tax,
  total: (p) => calcPurchaseTotal(p.items, !!p.applyRoundOff).finalTotal,
  balance: (p) => purchaseBalance(p),
  status: (p) => purchaseStatus(p),
};
// v1.10.86 - (#148, #194) a supplier's statement, from the Purchase Records header.
import SupplierStatement from './SupplierStatement';
import ComboInput from './ComboInput';
// v1.10.86 - (#175) a bill handed over from GST Returns -> GSTR-2B ("2B only").
import { takeTwoBDraft, markBackToTwoB } from '../utils/gstr2bBill';
import { productKey, findLineProduct, purchaseStockPlan, purchaseStockReversal, lineProductHint } from '../utils/purchaseStock';
// v1.10.87 (#194) - our own purchase number (PUR/26-27/0001) beside the
// supplier's bill number, the duplicate bill warning, and saved suppliers.
import { Users } from 'lucide-react';
import { getAllSuppliers, saveSupplier } from '../store';
import { getStateCode, COUNTRIES } from '../utils';
import { orderRates, rateLabel, rateTitle } from '../utils/gstRateRules';
import { nextVoucherNumber, findDuplicateBill, mergeSuppliers } from '../utils/purchaseNumbers';
import SuppliersTab, { gstinState } from './SuppliersTab';
// v1.10.88 (#229) - Batch and expiry (Settings -> Features); nothing shows while it is off.
import { batchesOn } from './useBatchStock';
import { ExpiryInput } from './BatchFields';
import { batchLineFields, batchNote, tracksBatches } from '../utils/batches';
// v1.10.90 - Your fields for purchase bills (Settings -> Your fields). Not printed.
import CustomFieldInputs from './CustomFieldInputs';
import { useFieldDefs } from './useFieldDefs';
import { fieldsFor, firstProblem } from '../utils/customFields';
import { mergeValues } from '../utils/lineFields';
import { liveBusiness } from '../utils/bizKeys';
import { withPdfText } from '../utils/pdfText';
// v1.10.88 - the India quick-pick rates, the old 12% and 28% last.
const PURCHASE_RATES = orderRates(COUNTRIES[0].taxRates);

// v1.10.31 — UI-C3: Same accent-color helper as ClientsView so the
// Purchase Bill PDF header rule + totals line pick up the user's brand.
function getAccentRGB() {
  try {
    const ps = getPrintSettings();
    if (ps.userColorsEnabled && ps.pdfAccent) {
      const hex = String(ps.pdfAccent).replace('#', '');
      if (/^[0-9a-f]{6}$/i.test(hex)) {
        return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      }
    }
  } catch { /* ignore */ }
  return [30, 64, 175];
}

// v1.10.22 — Purchase-bill OCR modal. Lazy-loaded because tesseract.js is
// ~2MB gzipped; we only pay the download cost when the user actually
// opens the OCR flow.
const BillOCR = lazy(() => import('./BillOCR'));

const PAYMENT_STATUSES = ['Unpaid', 'Paid', 'Partial'];

// v1.10.69 (#71 item 3) - the same three colours the pill used, now shared
// with the dropdown in the records table.
const PAYMENT_STATUS_COLORS = {
  Unpaid:  { bg: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b' },
  Paid:    { bg: 'rgba(5, 150, 105, 0.14)',  color: '#059669' },
  Partial: { bg: 'rgba(139, 92, 246, 0.14)', color: '#8b5cf6' },
};

// cessPercent added in v1.6.8 (P1 #16) — suppliers of tobacco / aerated
// drinks / motor vehicles / coal charge GST + Cess. Without a slot for it,
// we couldn't reclaim ITC on the cess in GSTR-3B Table 4(A).
// v1.10.83 (#112) - unit is shown on purchase orders only; a bill made from
// a PO keeps it for the products it adds.
// _auto marks the 18% default as not typed by the user (see isOursToReplace),
// so picking a 12% product sets 12%. Before, the default was never replaced
// and every product picked on a new row came in at 18%.
// v1.10.86 (#199) - a new product's id, made here so the bill's line can keep it.
const newProductId = () => 'prod_' + Date.now() + Math.random().toString(16).slice(2, 8);

const emptyItem = { name: '', hsn: '', quantity: 1, unit: '', rate: 0, taxPercent: 18, cessPercent: 0, _auto: { taxPercent: 18 } };


const emptyForm = {
  date: '', // v1.10.74 - set to localToday() when the form opens
  supplierName: '',
  // v1.10.29 — supplier address for the PDF header. Optional; blank
  // pre-v1.10.29 records fall through gracefully.
  supplierAddress: '',
  supplierGstin: '',
  invoiceNumber: '', // the supplier's bill number (GST returns use this one)
  voucherNumber: '', // v1.10.87 (#194) - our own purchase number, PUR/26-27/0001
  items: [{ ...emptyItem }],
  paymentStatus: 'Unpaid',
  interstate: false, // true ⇒ supplier charged IGST; false ⇒ CGST + SGST. Routes ITC correctly in GSTR-3B.
  reverseCharge: false, // v1.10.86 - you pay the GST yourself (GSTR-3B 3.1(d)); off for every older bill
  applyRoundOff: false, // off by default — purchase bill totals are usually pre-rounded by the supplier. Users with suppliers that don't pre-round can opt in here.
  note: '',
  custom: {}, // v1.10.90 - Your fields: { [fieldId]: value }
  // v1.10.83 (#112) - the same form edits purchase orders (kind 'po'): it
  // already knows suppliers, products and the GST split. fromPo links a bill
  // to the order it was made from.
  kind: 'bill',
  poNumber: '',
  expectedDate: '',
  fromPo: '',
  // v1.10.83 (#112) - optional; see utils/costCentres.js
  costCentre: '',
  costCentreName: '',
  // v1.10.83 - TDS you deduct from the supplier (194C, 194J...): worked out on
  // the value before GST at tdsRate, or the amount typed in tdsAmountManual.
  tdsOn: false,
  tdsSection: '194C',
  tdsRate: 1,
  tdsAmountManual: '',
  // v1.10.88 (#180 part 2) - "Payment for" (utils/tdsRules.js TDS_KINDS), the
  // supplier type for a contractor ('ind' / 'other') and a PAN typed in.
  tdsKind: '',
  tdsPayee: '',
  supplierPan: '',
  // v1.10.86 - a discount on the whole bill, before GST (see withBillDiscount).
  billDiscountValue: '',
  billDiscountType: 'fixed',
};

// v1.10.86 - the bill discount's line on the view and the PDF.
const billDiscLabel = (p) => `Less: discount on bill${p?.billDiscountType === 'percent' && p?.billDiscountValue ? ` (${p.billDiscountValue}%)` : ''}`;

// v1.10.83 (#112) - calcItemTax / calcPurchaseTotal moved to
// utils/purchaseOrders.js unchanged, shared with purchase orders.

// v1.10.6 — audit L4: local copy removed, imported from utils above.

// v1.10.85 (#171, #160) - the small print under a line's name: its discount
// and its serial numbers / IMEI.
const lineNote = (it) => [
  freeQtyOf(it) > 0 ? `Free ${roundQty(freeQtyOf(it))}` : '', // v1.10.90 (#277) - units of a scheme, no value
  (Number(it?.discount) || 0) > 0 ? `Discount ${it.discountType === 'percent' ? `${it.discount}%` : formatCurrency(it.discount)}` : '',
  String(it?.serialNo || '').trim() ? `S/N: ${String(it.serialNo).trim()}` : '',
  batchesOn() ? batchNote(it) : '', // v1.10.88 (#229) - "Batch B12 · Exp 03/2027", while the switch is on
].filter(Boolean).join(' · ');
// v1.10.85 - the Discount and Serial No. columns of the form: shown when
// switched on (remembered in this browser) or when a line already has one.
const COLS_KEY = 'fgsb_purchaseLineCols';
const savedCols = () => { try { return JSON.parse(localStorage.getItem(COLS_KEY) || '{}') || {}; } catch { return {}; } };

// The TDS fields stored on a purchase bill (cleared when TDS is off).
// v1.10.88 - with "Payment for" chosen, the yearly limits decide the amount
// (purchaseTdsFor); tdsBase is what it was worked out on.
const purchaseTdsFields = (form, taxable, purchases = [], editingId = null) => {
  if (!form.tdsOn) return { tdsAmount: 0, tdsSection: '', tdsRate: 0, tdsManual: false };
  const tds = purchaseTdsFor(form, taxable, purchases, editingId);
  const pan = String(form.supplierPan || '').trim().toUpperCase();
  return {
    tdsSection: form.tdsSection || '194C',
    tdsRate: parseFloat(form.tdsRate) || 0,
    tdsAmount: tds.amount,
    tdsManual: tds.manual,
    ...(form.tdsKind ? { tdsKind: form.tdsKind, tdsBase: tds.base } : {}),
    ...(form.tdsKind && form.tdsPayee ? { tdsPayee: form.tdsPayee } : {}),
    ...(pan ? { supplierPan: pan } : {}),
  };
};

// v1.10.88 - startTab: 'suppliers' when opened from Suppliers in the menu
// (App remounts the screen when the menu item changes).
export default function PurchaseBills({ onOpenGstReturns, startTab = 'bills' } = {}) {
  const [purchases, setPurchases] = useState([]);
  // v1.10.65 (#58 item 3) — the business these records belong to.
  const [ownerProfile, setOwnerProfile] = useState(null);
  // v1.10.54 (#42) — the Products & Services master, used to seed item
  // suggestions. Loaded on mount alongside purchases.
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [fyFilter, setFyFilter] = useState('');
  const [centreFilter, setCentreFilter] = useState('');
  const { on: ccOn, centres } = useCostCentres(ownerProfile);
  const purchaseFieldDefs = fieldsFor(useFieldDefs(), 'purchase', { businessKey: businessKeyOf(ownerProfile) || liveBusiness() });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...emptyForm, items: [{ ...emptyItem }] });
  // v1.10.85 (#171, #160) - optional Discount and Serial No. columns.
  const [lineCols, setLineCols] = useState(savedCols);
  const toggleLineCol = (key) => setLineCols(prev => {
    const next = { ...prev, [key]: !prev[key] };
    try { localStorage.setItem(COLS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  });
  const showDiscountCol = !!lineCols.discount || form.items.some(i => (Number(i.discount) || 0) > 0);
  const showSerialCol = !!lineCols.serial || form.items.some(i => String(i.serialNo || '').trim());
  // v1.10.22 — OCR modal state.
  const [showOCR, setShowOCR] = useState(false);
  // v1.10.30 — reported: "add a view only option modal type so can user
  // check the price without downloading the file every time". Holds the
  // purchase being previewed; modal has a Download PDF button inside.
  const [viewPurchase, setViewPurchase] = useState(null);
  // #137 barcodes - the bill whose labels are being printed.
  const [labelBill, setLabelBill] = useState(null);
  // v1.10.83 (#123) - the bill whose supplier payments are open, and the
  // status filter ('' all, 'due' unpaid or partly paid, 'Paid').
  const [payPurchase, setPayPurchase] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  // v1.10.83 (#112) - purchase orders, when switched on in Settings -> Features.
  const [poEnabled] = useState(() => isModuleEnabled('purchaseOrders', getEnabledModules()));
  const [tab, setTab] = useState(startTab);
  const [orders, setOrders] = useState([]);
  // v1.10.85 (#168) - purchase returns, and the bill being returned.
  const [debitNotes, setDebitNotes] = useState([]);
  const [returnBill, setReturnBill] = useState(null);
  const [statementFor, setStatementFor] = useState(null); // v1.10.86 - (#194) '' or a supplier name: statement open
  // The number shown on a new PO; only that one is swapped for a reserved
  // number on save, so a number the user typed is kept.
  const previewedPoRef = useRef('');
  // v1.10.87 (#194) - saved suppliers (Suppliers tab), and the purchase number
  // filled in on a new bill: only that one is worked out again on Save (for the
  // bill's date), so a number the user typed is kept.
  const [suppliers, setSuppliers] = useState([]);
  const previewedVoucherRef = useRef('');
  const freshVoucher = (date) => {
    previewedVoucherRef.current = nextVoucherNumber(purchases, date);
    return previewedVoucherRef.current;
  };
  // v1.10.88 (#255) - the bill (or order) opens as a full page. Every way in
  // comes through here: the form as it opened is kept, so leaving asks only
  // when something was changed. The PO number filled in a moment later is not
  // a change.
  const formStartRef = useRef('');
  const formRef = useRef(form);
  formRef.current = form;
  const formSnap = (f) => JSON.stringify({ ...f, poNumber: f.poNumber === previewedPoRef.current ? '' : f.poNumber });
  const openForm = (next, id = null) => {
    setForm(next);
    setEditingId(id);
    setShowForm(true);
    formStartRef.current = formSnap(next);
    requestAnimationFrame(() => document.querySelector('.main-content')?.scrollTo?.(0, 0));
  };
  const applyOCR = (extracted) => {
    // v1.10.35 — Now consumes the richer payload from BillOCR:
    // extracted.items[] with name/hsn/qty/rate/taxPercent/amount, and
    // extracted.taxBreakdown with cgst/sgst/igst/cess. Falls back to
    // the old single-line-from-grand-total behaviour only if no line
    // items were detected at all.
    let items;
    if (Array.isArray(extracted.items) && extracted.items.length > 0) {
      // Trust the OCR-extracted line items. Strip the internal match
      // metadata (_matchedProductId etc.) since the purchase form
      // doesn't consume it.
      items = extracted.items.map(it => ({
        name: it.name || '',
        hsn: it.hsn || '',
        quantity: Number(it.quantity) || 1,
        rate: Number(it.rate) || 0,
        taxPercent: Number(it.taxPercent) || 0,
        cessPercent: 0,
      }));
    } else if (extracted.grandTotal > 0) {
      // Legacy fallback — no line items detected, seed a single-row
      // placeholder from the grand total so the user has something to
      // split.
      items = [{ name: 'From OCR — split into real items', hsn: '', quantity: 1, rate: extracted.grandTotal, taxPercent: 0, cessPercent: 0 }];
    } else {
      items = [{ ...emptyItem }];
    }
    // v1.10.74 - IGST on the bill and no CGST means the supplier is in
    // another state, so open the form with Inter-state ticked.
    const tb = extracted.taxBreakdown || {};
    const date = extracted.date || localToday();
    openForm({
      ...emptyForm,
      date,
      supplierName: extracted.supplierName || '',
      supplierGstin: extracted.supplierGstin || '',
      invoiceNumber: extracted.invoiceNumber || '',
      voucherNumber: freshVoucher(date), // v1.10.87 (#194)
      items,
      interstate: Number(tb.igst) > 0 && !Number(tb.cgst),
    });
    setShowOCR(false);
    const msg = Array.isArray(extracted.items) && extracted.items.length > 0
      ? `OCR loaded ${extracted.items.length} line item${extracted.items.length === 1 ? '' : 's'} — review HSN + tax rates before saving.`
      : 'OCR values loaded — please review, then break the total into line items with correct GST.';
    toast(msg, 'info');
  };

  const fyOptions = getFYOptions();


  // v1.10.65 (#58 item 3) — assign records saved before businesses were kept
  // separate. Never automatic: only the user knows which business an old
  // record belonged to, so guessing would file it into the wrong books.
  const unassignedPurchases = purchases.filter(isUnassignedToBusiness);
  const assignUnassignedPurchases = async () => {
    const assigned = unassignedPurchases.map(r => ({
      ...r,
      ownerGstin: ownerProfile?.gstin || '',
      ownerName: ownerProfile?.businessName || '',
    }));
    await Promise.all(assigned.map(r => savePurchase(r)));
    await restampDebitNotes(assigned);
    loadPurchases();
  };
  // v1.10.85 (#168) - a bill's debit notes follow it to its business, so they
  // never show under every company. Loads every note: one under another
  // business (or none) is exactly the one to fix.
  const restampDebitNotes = async (bills) => {
    try {
      const all = await getAllDebitNotes();
      await Promise.all(notesToRestamp(bills, all).map(dn => saveDebitNote(dn)));
    } catch { /* shown again next time; the bills are saved */ }
  };

  const loadPurchases = async () => {
    try {
      const [rows, prof, pos, dns, sups] = await Promise.all([
        getAllPurchases(),
        getProfile().catch(() => null),
        poEnabled ? getAllPurchaseOrders().catch(() => []) : [],
        getAllDebitNotes().catch(() => []),
        getAllSuppliers().catch(() => []), // v1.10.87 (#194)
      ]);
      setSuppliers((sups || []).filter(r => belongsToProfile(r, prof)));
      setOwnerProfile(prof);
      // v1.10.65 (#58 item 3) — show only this business's records. Anything
      // saved before businesses were separated has no owner recorded and is
      // always shown, so nothing disappears from an existing ledger.
      // v1.10.85 (#168) - each bill knows what its debit notes took off it
      // (_returned), so its balance and status follow.
      const mineDn = (dns || []).filter(r => belongsToProfile(r, prof));
      setDebitNotes(mineDn);
      setPurchases(withReturns((rows || []).filter(r => belongsToProfile(r, prof)), mineDn));
      setOrders((pos || []).filter(r => belongsToProfile(r, prof)));
    } catch {
      toast('Failed to load purchases', 'error');
    }
  };

  // v1.10.54 — reported (#42, @sangwanmail-eng): "Product not show properly
  // in purchase tab". The Products & Services master held Keyboard,
  // motherboard, Mouse, Pen drive — but the purchase item dropdown offered
  // "mouse", "key", "Pen drive": lowercase variants and a half-typed entry
  // from old bills, with two real products missing entirely.
  //
  // Cause: v1.10.50 built the suggestion list purely from what had been
  // TYPED on past purchase bills, and never read the product master. The
  // save path already calls getAllProducts() to update stock, so the data
  // was right there — it just was not being used for suggestions.
  const loadProducts = async () => {
    try {
      setProducts(await getAllProducts());
    } catch {
      // Non-fatal: suggestions fall back to purchase history alone.
    }
  };

  useEffect(() => {
    if (fyOptions[0]) setFyFilter(fyOptions[0].value);
    loadPurchases();
    loadProducts();
  }, []);

  const filtered = purchases.filter(p => {
    if (search.trim()) {
      const q = search.toLowerCase();
      // v1.10.85 (#160) - also a serial number / IMEI on any line.
      if (!(p.supplierName || '').toLowerCase().includes(q) &&
          !(p.invoiceNumber || '').toLowerCase().includes(q) &&
          !(p.voucherNumber || '').toLowerCase().includes(q) && // v1.10.87 (#194)
          !(p.supplierGstin || '').toLowerCase().includes(q) &&
          !purchaseHasSerial(p, q)) return false;
    }
    if (fyFilter) {
      const fy = fyOptions.find(f => f.value === fyFilter);
      if (fy && p.date) {
        if (p.date < fy.from || p.date > fy.to) return false;
      }
    }
    if (statusFilter === 'due' && purchaseStatus(p) === 'Paid') return false;
    if (statusFilter === 'Paid' && purchaseStatus(p) !== 'Paid') return false;
    return matchesCentre(p, centreFilter);
  });

  const { sort, toggle: toggleSort } = useListSort('purchases', Object.keys(SORT_GETTERS));
  const sortedPurchases = sortRows(filtered, sort, SORT_GETTERS);
  // v1.10.88 - tick boxes on the bills shown, and the bar of bulk actions.
  const ticks = useTicks(sortedPurchases);
  const [bulkBusy, setBulkBusy] = useState(false);

  const openingOwed = suppliers.reduce((t, s) => t + Math.max(0, supplierOpeningDue(s)), 0);
  const totalStats = filtered.reduce((acc, p) => {
    const t = calcPurchaseTotal(p.items, !!p.applyRoundOff);
    return { taxable: acc.taxable + t.taxable, tax: acc.tax + t.tax, total: acc.total + t.finalTotal, owed: acc.owed + purchaseBalance(p) };
  }, { taxable: 0, tax: 0, total: 0, owed: 0 });
  // v1.10.85 (#168) - returns against the bills shown come off the cards.
  const shownIds = new Set(filtered.map(p => p.id));
  const returnStats = debitNotes.filter(dn => !dn.cancelled && shownIds.has(dn.purchaseId)).map(debitNoteTotals)
    .reduce((acc, t) => ({ total: acc.total + t.total, tax: acc.tax + t.tax }), { total: 0, tax: 0 });
  const canReturn = (p) => returnableLines(p, debitNotes).some(l => l.left > 0);

  const openAdd = () => {
    const date = localToday();
    openForm({ ...emptyForm, date, voucherNumber: freshVoucher(date), items: [{ ...emptyItem }] });
  };

  const openEdit = (purchase) => {
    openForm({
      date: purchase.date || '',
      supplierName: purchase.supplierName || '',
      supplierAddress: purchase.supplierAddress || '',
      supplierGstin: purchase.supplierGstin || '',
      invoiceNumber: purchase.invoiceNumber || '',
      voucherNumber: purchase.voucherNumber || '', // v1.10.87 (#194) - '' on a bill saved before
      items: purchase.items && purchase.items.length > 0 ? purchase.items.map(i => ({ ...i })) : [{ ...emptyItem }],
      paymentStatus: purchase.paymentStatus || 'Unpaid',
      interstate: !!purchase.interstate,
      reverseCharge: !!purchase.reverseCharge, // v1.10.86
      // Detect round-off from older entries: if roundOff field exists and is
      // non-zero, treat applyRoundOff as on. Older entries without the field
      // just default to off — they won't suddenly change totals on re-save.
      applyRoundOff: !!purchase.applyRoundOff || (typeof purchase.roundOff === 'number' && purchase.roundOff !== 0),
      note: purchase.note || '',
      custom: purchase.custom || {},
      kind: 'bill',
      poNumber: '',
      expectedDate: '',
      fromPo: purchase.fromPo || '',
      costCentre: purchase.costCentre || '',
      costCentreName: purchase.costCentreName || '',
      tdsOn: (Number(purchase.tdsAmount) || 0) > 0 || !!purchase.tdsKind, // v1.10.88 - below the limit: 0 TDS but still ticked
      tdsSection: purchase.tdsSection || '194C',
      tdsRate: purchase.tdsRate ?? 1,
      tdsAmountManual: purchase.tdsManual ? String(purchase.tdsAmount) : '',
      tdsKind: purchase.tdsKind || '',
      tdsPayee: purchase.tdsPayee || '',
      supplierPan: purchase.supplierPan || '',
      billDiscountValue: purchase.billDiscountValue || '',
      billDiscountType: purchase.billDiscountType === 'percent' ? 'percent' : 'fixed',
    }, purchase.id);
  };

  // v1.10.83 (#112) - a new purchase order, blank or copied from `from`
  // (Duplicate). The next number is shown at once; it is reserved on save.
  const openNewPo = async (from = null) => {
    const date = localToday();
    previewedPoRef.current = '';
    openForm({
      ...emptyForm,
      kind: 'po',
      date,
      ...(from ? {
        supplierName: from.supplierName || '',
        supplierAddress: from.supplierAddress || '',
        supplierGstin: from.supplierGstin || '',
        interstate: !!from.interstate,
        note: from.note || '',
      } : {}),
      items: from?.items?.length ? from.items.map(i => ({ ...i })) : [{ ...emptyItem }],
    });
    try {
      const next = await getNextPoNumber({ peek: true, businessKey: businessKeyOf(ownerProfile), date });
      previewedPoRef.current = next;
      setForm(prev => (prev.kind === 'po' && !prev.poNumber ? { ...prev, poNumber: next } : prev));
    } catch { /* offline: the user can type a number */ }
  };

  // v1.10.85 - "Make purchase order" for low stock: the lines handed over open
  // in a new PO once the business is known (its PO number series).
  const reorderRef = useRef(null);
  useEffect(() => {
    reorderRef.current = reorderRef.current || takeReorderDraft();
  }, []);
  // v1.10.86 - (#175) a 2B entry opens in a new bill once the business is
  // known (the bill is stamped with it); the user checks it and saves.
  const twoBRef = useRef(null);
  useEffect(() => {
    twoBRef.current = twoBRef.current || takeTwoBDraft();
  }, []);
  // v1.10.88 - Ctrl+Alt+N / Ctrl+K: a new bill, once the business and its
  // bills are loaded (the purchase number). A bill being entered is never wiped.
  const [wantNew, setWantNew] = useState(false);
  useEffect(() => {
    if (takeNewPurchase()) setWantNew(true);
    const onNew = () => { if (takeNewPurchase()) setWantNew(true); };
    window.addEventListener(NEW_PURCHASE_EVENT, onNew);
    return () => window.removeEventListener(NEW_PURCHASE_EVENT, onNew);
  }, []);
  useEffect(() => {
    if (!wantNew || !ownerProfile) return;
    setWantNew(false);
    if (showForm) { toast('Save or close the bill on screen first, then press Ctrl+Alt+N again.', 'info'); return; }
    setTab('bills');
    openAdd();
    // openAdd reads the bills loaded with the business.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantNew, ownerProfile]);
  useEffect(() => {
    if (!twoBRef.current || !ownerProfile) return;
    const draft = twoBRef.current;
    twoBRef.current = null;
    setTab('bills');
    const date = draft.date || localToday();
    openForm({ ...emptyForm, ...draft, date, voucherNumber: freshVoucher(date), items: draft.items.map(i => ({ ...i })), from2b: true });
    // Runs when the business (and its bills, loaded with it) is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerProfile]);
  useEffect(() => {
    if (!reorderRef.current || !ownerProfile) return;
    const items = reorderRef.current;
    reorderRef.current = null;
    if (poEnabled) setTab('orders');
    openNewPo({ items });
    toast('Purchase order for the low-stock products: pick the supplier, check the quantities and save', 'info');
    // Runs when the business has loaded; openNewPo reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerProfile]);

  const openEditPo = (po) => {
    openForm({
      ...emptyForm,
      kind: 'po',
      date: po.date || '',
      expectedDate: po.expectedDate || '',
      poNumber: po.poNumber || '',
      supplierName: po.supplierName || '',
      supplierAddress: po.supplierAddress || '',
      supplierGstin: po.supplierGstin || '',
      interstate: !!po.interstate,
      note: po.note || '',
      costCentre: po.costCentre || '',
      costCentreName: po.costCentreName || '',
      items: po.items?.length ? po.items.map(i => ({ ...i })) : [{ ...emptyItem }],
    }, po.id);
  };

  // Convert to purchase bill: the bill form, filled with what is still to
  // come on the order. Stock moves only when that bill is saved.
  const openBillFromPo = (po) => {
    const date = localToday();
    openForm({ ...emptyForm, date, ...billFormFromPo(po, purchases), voucherNumber: freshVoucher(date) });
  };

  const cancelPo = async (po) => {
    if (!await confirmAction({
      title: `Cancel ${po.poNumber || 'this purchase order'}?`,
      message: 'It keeps its number and can still be viewed and duplicated, but no longer edited or turned into a bill. Bills already saved from it stay as they are.',
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep it',
      tone: 'danger',
    })) return;
    try {
      await savePurchaseOrder({ ...po, cancelled: true, cancelledAt: new Date().toISOString() });
      toast(`${po.poNumber || 'Purchase order'} cancelled`, 'success');
      loadPurchases();
    } catch {
      toast('Could not cancel the purchase order', 'error');
    }
  };

  const handleSavePo = async () => {
    if (!form.date) { toast('PO date is required', 'warning'); return; }
    if (!form.supplierName.trim()) { toast('Supplier name is required', 'warning'); return; }
    const items = form.items
      .filter(i => (i.name || '').trim() && (parseFloat(i.quantity) || 0) > 0)
      .map(i => ({
        name: i.name.trim(),
        hsn: (i.hsn || '').trim(),
        quantity: parseFloat(i.quantity) || 0,
        unit: (i.unit || '').trim(),
        rate: parseFloat(i.rate) || 0,
        taxPercent: parseFloat(i.taxPercent) || 0,
        cessPercent: parseFloat(i.cessPercent) || 0,
        ...lineDiscountFields(i), // v1.10.85 (#171)
        ...altLineFields(i), // v1.10.85 (#148) - ordered in boxes: billed in boxes
      }));
    if (!items.length) { toast('Add at least one item with a quantity', 'warning'); return; }
    const existing = editingId ? orders.find(o => o.id === editingId) : null;
    let poNumber = (form.poNumber || '').trim();
    try {
      if (!existing && (!poNumber || poNumber === previewedPoRef.current)) {
        poNumber = await getNextPoNumber({ businessKey: businessKeyOf(ownerProfile), date: form.date });
      }
    } catch {
      if (!poNumber) { toast('Could not get the next PO number. Type one in PO number.', 'error'); return; }
    }
    if (orders.some(o => o.id !== editingId && String(o.poNumber || '').trim().toLowerCase() === poNumber.toLowerCase())) {
      setForm(prev => ({ ...prev, poNumber }));
      toast(`${poNumber} is already used by another purchase order`, 'warning');
      return;
    }
    const t = calcPurchaseTotal(items);
    try {
      await savePurchaseOrder({
        ...(existing || {}),
        poNumber,
        date: form.date,
        expectedDate: form.expectedDate || '',
        supplierName: form.supplierName.trim(),
        supplierAddress: (form.supplierAddress || '').trim(),
        supplierGstin: form.supplierGstin.trim(),
        interstate: !!form.interstate,
        // Same rule as receipts: an edited order keeps the business it had.
        ownerGstin: existing ? (existing.ownerGstin || '') : (ownerProfile?.gstin || ''),
        ownerName: existing ? (existing.ownerName || '') : (ownerProfile?.businessName || ''),
        items,
        note: (form.note || '').trim(),
        // v1.10.83 (#112) - cost centre on the order too (cleared when unpicked:
        // undefined drops the old value from the saved file).
        costCentre: undefined,
        costCentreName: undefined,
        ...centreFields(form.costCentre, form.costCentreName),
        taxableAmount: t.taxable,
        totalTax: t.tax,
        totalCess: t.cess,
        totalAmount: t.finalTotal,
        createdAt: existing?.createdAt || new Date().toISOString(),
      });
      toast(existing ? `${poNumber} updated` : `${poNumber} saved`, 'success');
      closeForm();
      loadPurchases();
    } catch {
      toast('Failed to save the purchase order', 'error');
    }
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm, items: [{ ...emptyItem }] });
    formStartRef.current = '';
  };
  // #255 - leaving the page (Back, Cancel, Esc, a menu item) asks first when
  // something was changed since it opened.
  const formDirty = () => !!formStartRef.current && formSnap(formRef.current) !== formStartRef.current;
  const confirmLeave = async () => !formDirty() || confirmAction({
    title: 'Leave without saving?',
    message: `This ${formRef.current.kind === 'po' ? 'purchase order' : 'bill'} has changes that are not saved yet. Leaving now loses them.`,
    confirmLabel: 'Leave without saving',
    cancelLabel: 'Stay here',
    tone: 'warning',
  });
  const leaveForm = async () => { if (await confirmLeave()) closeForm(); };
  // Ctrl+S saves; Esc leaves (asking first when changed) unless a window or
  // an open list is on top, which Esc closes instead. Closing the browser tab,
  // or picking another page in the menu, asks first too.
  const formKeysRef = useRef(null);
  formKeysRef.current = { save: () => handleSave(), leave: leaveForm, dirty: formDirty, confirm: confirmLeave };
  useEffect(() => {
    if (!showForm) return undefined;
    const keys = () => formKeysRef.current;
    const onKey = (e) => {
      if (document.querySelector('.modal-overlay')) return;
      // An open suggestion list takes its own Esc (and stops it here).
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        keys().leave();
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        keys().save();
      }
    };
    const onUnload = (e) => {
      if (!keys().dirty()) return undefined;
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    let navOk = false;
    const onNav = async (e) => {
      const btn = e.target.closest?.('.sidebar .nav-btn');
      if (!btn || navOk || btn.classList.contains('nav-btn-active') || !keys().dirty()) return;
      e.preventDefault();
      e.stopPropagation();
      if (!await keys().confirm()) return;
      navOk = true;
      btn.click();
      navOk = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onNav, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onNav, true);
    };
  }, [showForm]);

  // v1.10.29 — reported: "option to view as pdf give it that will be
  // better". Generates a simple one-page purchase-bill PDF with header,
  // supplier block, line items table, tax breakdown, and total. Uses
  // jsPDF's built-in text/rect helpers (same as the ledger PDF) so we
  // don't pull autotable and keep the bundle small.
  const viewAsPdf = async (purchase) => {
    try {
      const { jsPDF } = await import('jspdf');
      const t = calcPurchaseTotal(purchase.items, !!purchase.applyRoundOff);
      const doc = withPdfText(new jsPDF({ unit: 'mm', format: 'a4' }));
      const marginL = 15, marginR = 195;
      let y = 20;
      const fmt = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      doc.setFontSize(18); doc.setFont('helvetica', 'bold');
      doc.text('PURCHASE BILL', marginL, y); y += 8;
      doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.setTextColor(100);
      // v1.10.87 (#194) - our purchase number, when the bill has one, and the supplier's.
      if (purchase.voucherNumber) { doc.text(`Purchase no.: ${purchase.voucherNumber}`, marginL, y); y += 5; }
      doc.text(`Supplier bill no.: ${purchase.invoiceNumber || '-'}`, marginL, y); y += 5;
      doc.text(`Date: ${purchase.date ? new Date(purchase.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}`, marginL, y); y += 5;
      doc.text(`Payment: ${PURCHASE_STATUS_LABEL[purchaseStatus(purchase)]}   ·   ${purchase.interstate ? 'Interstate (IGST)' : 'Intrastate (CGST+SGST)'}${purchase.reverseCharge ? '   ·   Reverse charge: Yes' : ''}`, marginL, y); y += 8;
      doc.setDrawColor(...getAccentRGB()); doc.setLineWidth(0.5);
      doc.line(marginL, y, marginR, y); y += 8;

      doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(0);
      doc.text('Supplier', marginL, y); y += 6;
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      doc.text(purchase.supplierName || '-', marginL, y); y += 5;
      // v1.10.29 — supplier address (wraps at ~110mm so it doesn't collide
      // with anything on the right side of the header).
      if (purchase.supplierAddress) {
        const wrapped = doc.splitTextToSize(purchase.supplierAddress, 110);
        wrapped.forEach(line => { doc.text(line, marginL, y); y += 5; });
      }
      if (purchase.supplierGstin) { doc.text(`GSTIN: ${purchase.supplierGstin}`, marginL, y); y += 5; }
      y += 4;

      // Items header
      doc.setFontSize(9); doc.setFont('helvetica', 'bold');
      doc.text('#', marginL, y);
      doc.text('Description', marginL + 8, y);
      doc.text('HSN', marginL + 80, y);
      doc.text('Qty', marginL + 100, y, { align: 'right' });
      doc.text('Rate', marginL + 122, y, { align: 'right' });
      doc.text('GST%', marginL + 140, y, { align: 'right' });
      doc.text('Amount', marginR, y, { align: 'right' });
      y += 2; doc.setLineWidth(0.2); doc.line(marginL, y, marginR, y); y += 5;

      doc.setFont('helvetica', 'normal');
      (purchase.items || []).forEach((item, idx) => {
        if (y > 265) { doc.addPage(); y = 20; }
        // v1.10.85 (#171) - after its discount. v1.10.86 - before the bill discount (in the totals).
        const lineTotal = purchaseLineTax({ ...item, quantity: Number(item.quantity) || 0, rate: Number(item.rate) || 0, billDiscShare: 0 }).amount;
        const withTax = lineTotal * (1 + (Number(item.taxPercent) || 0) / 100);
        // v1.10.30 — reported: "in purchase bill pdf long names got cut in
        // pdf fix". Prior code used `.slice(0, 40)` which mid-word truncated
        // "4 Copier Paper (Pack of..." → "4 Copier Paper (Pack o". Now we
        // wrap the description into as many lines as needed (70mm column
        // width). The row height grows to fit the wrapped text so nothing
        // clips into the next line.
        const nameCol = 70; // mm — width of description column
        // v1.10.85 (#171, #160) - its discount and serial numbers under the name.
        const nameLines = [String(item.name || '-'), lineNote(item)].filter(Boolean).flatMap((s) => doc.splitTextToSize(s, nameCol));
        const rowH = Math.max(6, nameLines.length * 4.5);
        // Page break if this row won't fit.
        if (y + rowH > 275) { doc.addPage(); y = 20; }
        doc.text(String(idx + 1), marginL, y);
        // Description wraps top-aligned.
        nameLines.forEach((line, lineIdx) => {
          doc.text(line, marginL + 8, y + lineIdx * 4.5);
        });
        // Everything else aligns to the top of the row (so it lines up
        // with the first line of the wrapped description).
        doc.text(String(item.hsn || '-'), marginL + 80, y);
        doc.text(String(item.quantity || 0), marginL + 100, y, { align: 'right' });
        doc.text(fmt(item.rate), marginL + 122, y, { align: 'right' });
        doc.text(String(item.taxPercent || 0) + '%', marginL + 140, y, { align: 'right' });
        doc.text(fmt(withTax), marginR, y, { align: 'right' });
        y += rowH;
      });

      // Totals
      y += 4; doc.setDrawColor(...getAccentRGB()); doc.setLineWidth(0.4);
      doc.line(marginL + 100, y, marginR, y); y += 6;
      doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(80);
      if (t.billDiscount > 0.005) {
        doc.text('Value of goods', marginL + 100, y); doc.text(fmt(t.taxable + t.billDiscount), marginR, y, { align: 'right' }); y += 5;
        doc.text(billDiscLabel(purchase), marginL + 100, y); doc.text('-' + fmt(t.billDiscount), marginR, y, { align: 'right' }); y += 5;
      }
      doc.text('Taxable', marginL + 100, y); doc.text(fmt(t.taxable), marginR, y, { align: 'right' }); y += 5;
      // v1.10.74 - show the tax split instead of one combined line.
      if (purchase.interstate) {
        doc.text('IGST', marginL + 100, y); doc.text(fmt(t.tax), marginR, y, { align: 'right' }); y += 5;
      } else {
        const sp = splitPurchaseTax(t.tax, false);
        doc.text('CGST', marginL + 100, y); doc.text(fmt(sp.cgst), marginR, y, { align: 'right' }); y += 5;
        doc.text('SGST', marginL + 100, y); doc.text(fmt(sp.sgst), marginR, y, { align: 'right' }); y += 5;
      }
      if (t.cess > 0.005) { doc.text('Cess', marginL + 100, y); doc.text(fmt(t.cess), marginR, y, { align: 'right' }); y += 5; }
      if (Math.abs(t.roundOff) > 0.005) { doc.text('Round-off', marginL + 100, y); doc.text((t.roundOff > 0 ? '+' : '') + fmt(t.roundOff), marginR, y, { align: 'right' }); y += 5; }
      y += 2; doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(marginL + 100, y, marginR, y); y += 6;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(0);
      doc.text('TOTAL', marginL + 100, y); doc.text(fmt(t.finalTotal), marginR, y, { align: 'right' });
      if ((Number(purchase.tdsAmount) || 0) > 0 || purchase.reverseCharge) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); y += 6;
        // v1.10.86 - reverse charge: the GST is paid to the government by you.
        if (purchase.reverseCharge) { doc.text('Less: GST you pay (reverse charge)', marginL + 100, y); doc.text('-' + fmt(purchaseRcmTax(purchase)), marginR, y, { align: 'right' }); y += 5; }
        if ((Number(purchase.tdsAmount) || 0) > 0) { doc.text(`Less: TDS (${sectionShort(purchase.tdsSection) || 'TDS'})`, marginL + 100, y); doc.text('-' + fmt(purchase.tdsAmount), marginR, y, { align: 'right' }); y += 5; }
        doc.setFont('helvetica', 'bold');
        doc.text('Paid to supplier', marginL + 100, y); doc.text(fmt(purchaseOwed(purchase)), marginR, y, { align: 'right' });
      }

      // v1.10.83 (#123) - payments made to the supplier, and what is left.
      const pays = purchase.payments || [];
      if (pays.length) {
        y += 12;
        if (y + 14 + pays.length * 5 > 280) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(0);
        doc.text('Payments made', marginL, y); y += 2;
        doc.setLineWidth(0.2); doc.line(marginL, y, marginR, y); y += 5;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
        for (const x of pays) {
          if (y > 280) { doc.addPage(); y = 20; }
          const when = x.date ? new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
          doc.text(when, marginL, y);
          doc.text(purchasePaymentModeName(x.mode), marginL + 30, y);
          doc.text(doc.splitTextToSize([x.reference, x.note].filter(Boolean).join(' · ') || '', 90)[0] || '', marginL + 60, y);
          doc.text(fmt(x.amount), marginR, y, { align: 'right' });
          y += 5;
        }
      }
      if (pays.length || purchaseStatus(purchase) === 'Paid' || purchase._returned > 0) {
        y += pays.length ? 1 : 8;
        doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(0);
        if (pays.length) { doc.text('Paid', marginL + 100, y); doc.text(fmt(purchasePaid(purchase)), marginR, y, { align: 'right' }); y += 5; }
        if (purchase._returned > 0) { doc.text('Returned (debit notes)', marginL + 100, y); doc.text('-' + fmt(purchase._returned), marginR, y, { align: 'right' }); y += 5; }
        doc.setFont('helvetica', 'bold');
        doc.text('Balance due', marginL + 100, y); doc.text(fmt(purchaseBalance(purchase)), marginR, y, { align: 'right' });
      }

      if (purchase.note) {
        y += 14; doc.setFontSize(9); doc.setFont('helvetica', 'italic'); doc.setTextColor(90);
        doc.text('Note: ' + purchase.note, marginL, y);
      }

      const safeInv = String(purchase.invoiceNumber || 'purchase').replace(/[^A-Za-z0-9._-]/g, '_');
      const filename = `Purchase-${safeInv}-${purchase.date || 'undated'}.pdf`;
      doc.save(filename);
    } catch (err) {
      console.error('Purchase PDF failed:', err);
      toast('Could not generate PDF — see console', 'error');
    }
  };

  // #255 - one save at a time: Ctrl+S pressed twice (or Save clicked while
  // saving) never saves the same new bill twice.
  const savingRef = useRef(false);
  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try { await saveForm(); } finally { savingRef.current = false; }
  };
  const saveForm = async () => {
    if (form.kind === 'po') return handleSavePo();
    const from2b = !!form.from2b && !editingId; // v1.10.86 - (#175) back to GSTR-2B once saved
    if (!form.supplierName.trim()) { toast('Supplier name is required', 'warning'); return; }
    if (!form.invoiceNumber.trim()) { toast("Supplier bill no. is required (the number on the supplier's bill)", 'warning'); return; }
    const fieldProblem = firstProblem(purchaseFieldDefs, form.custom); // v1.10.90
    if (fieldProblem) { toast(fieldProblem, 'warning'); return; }
    // v1.10.58 — reported (#47 item 2, @sangwanmail-eng): "Purchase also
    // save without adding any product." Supplier and invoice number were
    // checked, but nothing verified the bill had any line items, so an
    // empty bill saved with a zero total.
    //
    // That is not merely untidy: a purchase bill is the ITC record. A zero
    // bill sits in GSTR-3B reconciliation as a vendor invoice claiming
    // nothing, and the empty rows also feed the stock/product sync on save.
    if (!form.items.some(i => (i.name || '').trim() && (parseFloat(i.quantity) || 0) * (parseFloat(i.rate) || 0) > 0)) {
      toast('Add at least one item with a quantity and rate', 'warning');
      return;
    }
    // v1.10.86 - the discount on the whole bill: 0 or more, at most 100% or
    // what the items come to.
    const billDisc = parseFloat(form.billDiscountValue) || 0;
    const billDiscType = form.billDiscountType === 'percent' ? 'percent' : 'fixed';
    const discProblem = billDisc < 0 ? 'The discount on the whole bill cannot be less than 0'
      : billDiscType === 'percent' && billDisc > 100 ? 'The discount on the whole bill cannot be more than 100%'
      : billDiscType === 'fixed' && billDisc > calcPurchaseTotal(withBillDiscount(form.items, 0)).taxable + 0.005 ? 'The discount on the whole bill is more than the items come to'
      : '';
    if (discProblem) { toast(discProblem, 'warning'); return; }
    // v1.10.85 (#168) - goods already sent back on a debit note: their line
    // cannot drop below what went back, nor be renamed or removed.
    // v1.10.86 - nor can the bill discount change.
    // v1.10.88 (#229) - an expiry belongs to a batch.
    const batchKept = (i) => { const linked = findLineProduct(products, i); return linked ? tracksBatches(linked) : true; };
    const noBatch = form.items.findIndex(i => batchKept(i) && i.expiry && !String(i.batch || '').trim());
    if (noBatch >= 0) { toast(`Line ${noBatch + 1}: enter the batch no. for its expiry`, 'warning'); return; }
    const returnsProblem = editingId ? editProblem(purchases.find(p => p.id === editingId), form.items, debitNotes, { value: billDisc, type: billDiscType }) : '';
    if (returnsProblem) { toast(returnsProblem, 'warning', 10000); return; }
    // v1.10.87 (#194) - our purchase number: the next free one when the box is
    // empty or still holds the one filled in (worked out for the bill's date);
    // a typed one is kept. A bill saved before this keeps having none.
    let voucherNumber = (form.voucherNumber || '').trim();
    if (!editingId && (!voucherNumber || voucherNumber === previewedVoucherRef.current)) {
      voucherNumber = nextVoucherNumber(purchases, form.date);
    }
    if (voucherNumber && purchases.some(p => p.id !== editingId && String(p.voucherNumber || '').trim().toLowerCase() === voucherNumber.toLowerCase())) {
      setForm(prev => ({ ...prev, voucherNumber }));
      toast(`Purchase no. ${voucherNumber} is already used by another purchase bill`, 'warning');
      return;
    }
    // The same supplier bill entered twice (same supplier, same bill number).
    const dup = findDuplicateBill({ supplierName: form.supplierName, supplierGstin: form.supplierGstin, invoiceNumber: form.invoiceNumber }, purchases, editingId);
    if (dup && !await confirmAction({
      title: 'This supplier bill is already entered',
      message: `Bill ${dup.invoiceNumber} from ${dup.supplierName} is already entered on ${dup.date ? new Date(dup.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'an earlier date'}${dup.voucherNumber ? ` as ${dup.voucherNumber}` : ''}. Saving it again counts the purchase, its GST credit and its stock twice.`,
      confirmLabel: 'Save anyway',
      cancelLabel: 'Go back',
      tone: 'warning',
    })) return;
    try {
      // v1.10.86 - each line keeps its part of the bill discount (billDiscShare).
      const items = withBillDiscount(form.items.map(i => ({
        name: (i.name || '').trim(),
        // v1.10.86 (#199) - the product this line is (see utils/purchaseStock.js).
        ...(i.productId ? { productId: i.productId } : {}),
        hsn: (i.hsn || '').trim(),
        quantity: parseFloat(i.quantity) || 0,
        // v1.10.90 (#277) - free units, only when given (stock counts them; totals do not).
        ...(parseFloat(i.freeQty) > 0 ? { freeQty: parseFloat(i.freeQty) } : {}),
        rate: parseFloat(i.rate) || 0,
        taxPercent: parseFloat(i.taxPercent) || 0,
        cessPercent: parseFloat(i.cessPercent) || 0,
        // v1.10.83 (#112) - only lines from a purchase order carry a unit.
        ...(String(i.unit || '').trim() ? { unit: String(i.unit).trim() } : {}),
        // v1.10.85 (#171, #160) - a discount and serial numbers only when given.
        ...lineDiscountFields(i),
        ...(String(i.serialNo || '').trim() ? { serialNo: String(i.serialNo).trim() } : {}),
        // v1.10.88 (#229) - batch no. and expiry (YYYY-MM), only when given.
        // A line moved to a product that keeps no batches drops them.
        ...(batchKept(i) ? batchLineFields(i) : {}),
        // #255 - the MRP, on any line (with a batch no. it is that batch's MRP).
        ...(Number(i.mrp) > 0 ? { mrp: Number(i.mrp) } : {}),
        // v1.10.85 (#148) - bought in the product's second unit (Box = 12).
        ...altLineFields(i),
      })), billDisc, billDiscType);
      const totals = calcPurchaseTotal(items, form.applyRoundOff);
      const before = editingId ? purchases.find(p => p.id === editingId) : null;
      const purchaseCustom = mergeValues(purchaseFieldDefs, form.custom); // v1.10.90 - Your fields
      const purchaseFields = {
        ...(editingId ? { id: editingId } : {}),
        date: form.date,
        supplierName: form.supplierName.trim(),
        supplierAddress: (form.supplierAddress || '').trim(),
        supplierGstin: form.supplierGstin.trim(),
        invoiceNumber: form.invoiceNumber.trim(),
        ...(voucherNumber ? { voucherNumber } : {}), // v1.10.87 (#194)
        // Which of YOUR businesses bought this. Distinct from supplierGstin
        // directly above, which is who sold it.
        ownerGstin: ownerProfile?.gstin || '',
        ownerName: ownerProfile?.businessName || '',
        items,
        ...(billDisc > 0 ? { billDiscountValue: billDisc, billDiscountType: billDiscType } : {}),
        // v1.10.85 (#168) - what its debit notes took off (never saved), so
        // Paid below records the balance less the returns.
        ...(before?._returned ? { _returned: before._returned } : {}),
        // The purchase order this bill was made from; its status follows the
        // quantities on the bills linked to it.
        ...(form.fromPo ? { fromPo: form.fromPo } : {}),
        // totalAmount is the grand total INCLUDING round-off so the table
        // sum and GSTR-3B reconciliation both reflect what the supplier
        // actually charged. roundOff stored separately for audit clarity.
        totalAmount: totals.finalTotal,
        totalTax: totals.tax,
        taxableAmount: totals.taxable,
        applyRoundOff: !!form.applyRoundOff,
        roundOff: totals.roundOff,
        paymentStatus: form.paymentStatus,
        interstate: !!form.interstate,
        // v1.10.86 - written only when ticked, so an unticked bill is saved as before.
        ...(form.reverseCharge ? { reverseCharge: true } : {}),
        note: form.note.trim(),
        ...(Object.keys(purchaseCustom).length ? { custom: purchaseCustom } : {}),
        ...centreFields(form.costCentre, form.costCentreName),
        ...purchaseTdsFields(form, totals.taxable, purchases, editingId),
      };
      // v1.10.83 (#123) - payments to the supplier stay with the bill when it
      // is edited, and the status follows them (and a new total or TDS). With
      // no payments, choosing Paid records one for the balance, as the list
      // does; an old bill already marked Paid keeps its mark.
      let purchase = purchaseFields;
      if (hasPurchasePayments(before)) {
        purchase = withPurchasePayments(purchaseFields, before.payments);
        if (purchasePaid(purchase) > purchaseOwed(purchase) + OVERPAY_SLACK) {
          toast(`Payments of ${formatCurrency(purchasePaid(purchase))} are already recorded, more than this bill now comes to (${formatCurrency(purchaseOwed(purchase))}). Change or delete a payment first (₹ button in the list).`, 'warning');
          return;
        }
      } else if (form.paymentStatus === 'Paid' && (before?.paymentStatus || 'Unpaid') !== 'Paid') {
        // v1.10.85 (#184) - how it was paid: Cash reaches the Cash book.
        const mode = purchasePaymentDue(purchaseFields) > 0.005 ? await askPaidMode('How was this bill paid?') : 'other';
        if (!mode) return;
        purchase = markPurchasePaid(purchaseFields, localToday(), new Date(), mode);
      }
      // v1.10.29 - items on a purchase bill go into Products: an existing
      // product gets the quantity and the latest cost (its selling price is
      // left alone), a new item becomes a product. v1.10.31 - an edit moves
      // stock by what changed. v1.10.86 (#199) - each line is matched by its
      // productId, then name (spaces and case ignored), then barcode, and keeps
      // the productId, so a renamed line or a new spelling no longer makes a
      // second product. See utils/purchaseStock.js.
      let plan = null;
      try {
        const priorLines = before?.items || [];
        plan = purchaseStockPlan(await getAllProducts(), purchase.items, priorLines, newProductId);
        purchase = { ...purchase, items: plan.items };
      } catch (e) {
        console.warn('Reading Products for the purchase failed (non-fatal):', e);
      }
      await savePurchase(purchase);
      if (unsavedSupplier) await saveSupplier(typedRecord()).catch(() => {}); // #272 - the bill is saved whatever happens here
      if (editingId) await restampDebitNotes([purchase]);
      try {
        if (!plan) throw new Error('no products');
        await Promise.all(plan.writes.map(p => saveProduct(p)));
        // #255 - an MRP typed on a line that differs from its product's is now the product's.
        const mrpNote = plan.mrpUpdated.length ? ` MRP updated in Products for ${plan.mrpUpdated.join(', ')}.` : '';
        toast((editingId ? 'Purchase updated.' : from2b ? 'Purchase added. Back to GSTR-2B.' : 'Purchase added — items synced to Products.') + mrpNote, 'success', mrpNote ? 6000 : undefined);
      } catch (e) {
        console.warn('Products auto-sync from purchase failed (non-fatal):', e);
        toast('Purchase saved, but updating stock in Products failed - check them there', 'warning');
      }

      closeForm();
      loadPurchases();
      // v1.10.54 — saving a bill upserts its items into the product master
      // (that is what the toast above means by "synced to Products"), so
      // refresh it too. Otherwise a brand-new item would not appear in the
      // suggestions until the page was reloaded.
      loadProducts();
      if (from2b && onOpenGstReturns) { markBackToTwoB(); onOpenGstReturns(); }
    } catch {
      toast('Failed to save purchase', 'error');
    }
  };

  // v1.10.69 (#71 item 3) - change the payment status straight from the list.
  // Saves the whole record back, so nothing else about the bill is disturbed;
  // the list is reloaded afterwards so the supplier-payable totals follow.
  // v1.10.83 (#123) - Paid records one payment for the balance, Unpaid takes
  // that payment back (yours stay), Partly paid opens Record payment for the
  // amount. See utils/purchasePayments.js.
  const changePaymentStatus = async (purchase, paymentStatus) => {
    if (purchaseStatus(purchase) === paymentStatus) return;
    if (paymentStatus === 'Partial') { setPayPurchase(purchase); return; }
    // v1.10.85 (#184) - Paid asks how it was paid (Cash reaches the Cash book).
    let mode = 'other';
    if (paymentStatus === 'Paid' && purchasePaymentDue(purchase) > 0.005) {
      mode = await askPaidMode('How was this bill paid?');
      if (!mode) { loadPurchases(); return; }
    }
    const next = paymentStatus === 'Paid' ? markPurchasePaid(purchase, localToday(), new Date(), mode) : markPurchaseUnpaid(purchase);
    try {
      await savePurchase(next);
      const now = purchaseStatus(next);
      toast(now === paymentStatus ? `Marked ${PURCHASE_STATUS_LABEL[now].toLowerCase()}`
        : `Now ${PURCHASE_STATUS_LABEL[now].toLowerCase()}: payments you recorded stay. Delete them with the ₹ button.`, now === paymentStatus ? 'success' : 'info');
      loadPurchases();
    } catch {
      toast('Could not change the status', 'error');
    }
  };

  // Take a deleted bill's quantities back out of product stock.
  // Matches products the same way saving does: productId, then name.
  // v1.10.88 - sign -1 puts them back in (Undo after a delete): the exact
  // reverse of the delete, on the products' stock as it is now.
  const revertPurchaseStock = async (bill, sign = 1) => {
    const products = await getAllProducts();
    const minus = purchaseStockReversal(products, bill?.items);
    await Promise.all(Object.entries(minus).map(([pid, qty]) => {
      const prod = products.find(p => p.id === pid);
      return saveProduct({ ...prod, stock: roundQty((Number(prod.stock) || 0) + sign * qty) });
    }));
  };

  // v1.10.88 - delete bills (no confirm here), one at a time so two stock
  // updates never race. Returns { gone: [{ bill, stockOk }], failed, firstError }.
  const deleteBills = async (bills) => {
    const gone = [];
    let failed = 0, firstError = '';
    for (const bill of bills) {
      try {
        await deletePurchase(bill.id);
      } catch (e) {
        failed += 1;
        firstError = firstError || e?.message || '';
        continue;
      }
      // The bill's quantities were added to stock when it was saved, so
      // deleting it takes them back out.
      let stockOk = true;
      try { await revertPurchaseStock(bill); } catch (e) { stockOk = false; console.warn('Stock revert failed', e); }
      gone.push({ bill, stockOk });
    }
    return { gone, failed, firstError };
  };
  // Undo: each bill saved again exactly as it was (same id, its payments with
  // it), and the stock the delete took out put back - only where the delete
  // did take it out.
  const restoreBills = async (gone) => {
    for (const { bill, stockOk } of gone) {
      await savePurchase(bill);
      if (stockOk) await revertPurchaseStock(bill, -1);
    }
    loadPurchases();
    loadProducts();
  };
  const billLabel = (b) => b.voucherNumber || b.invoiceNumber || 'Purchase';

  const handleDelete = async (id) => {
    // A bill's payments are kept only on the bill, so they go with it.
    const target = purchases.find(p => p.id === id);
    // v1.10.85 (#168) - its returns would be left pointing at nothing.
    const dns = debitNotes.filter(dn => dn.purchaseId === id);
    if (dns.length) {
      toast(`This bill has ${dns.length === 1 ? 'a debit note' : `${dns.length} debit notes`} (${dns.map(dn => dn.dnNumber).join(', ')}). Delete ${dns.length === 1 ? 'it' : 'them'} on the Returns tab first.`, 'warning', 8000);
      return;
    }
    const paidNote = hasPurchasePayments(target)
      ? ` Its payments of ${formatCurrency(purchasePaid(target))} are deleted with it and leave the Cash book. To re-enter the bill, edit it instead.`
      : '';
    if (await confirmAction({
      title: 'Delete this purchase bill?',
      message: `Stock levels for the products in this bill will be reverted. Any GST ITC already claimed against this bill in past returns stays as filed.${paidNote}`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })) {
      const { gone } = await deleteBills([target]);
      if (!gone.length) { toast('Failed to delete', 'error'); return; }
      if (gone[0].stockOk) toastUndo(`Purchase ${billLabel(target)} deleted`, () => restoreBills(gone));
      else toast('Purchase deleted, but its stock could not be taken out of Products', 'warning');
      loadPurchases();
    }
  };

  // v1.10.88 - the bar's actions on the ticked bills. Close the books is
  // checked by the server on every save and delete, as for one bill: a bill
  // in a closed month is counted as not done, with the reason.
  const doneToast = (done, failed, firstError, what) => {
    if (failed) toast(`${done} ${what}, ${failed} could not be${firstError ? `: ${firstError}` : ''}`, 'warning', 10000);
    else toast(`${done} ${what}`, 'success');
  };
  const bulkMarkPaid = async () => {
    const sel = ticks.picked.filter(p => purchaseStatus(p) !== 'Paid');
    if (!sel.length) { toast('The ticked bills are already paid', 'info'); return; }
    // One answer for all of them: how they were paid (the last way offered first).
    let mode = 'other';
    if (sel.some(p => purchasePaymentDue(p) > 0.005)) {
      mode = await askPaidMode(`How were these ${sel.length} bills paid?`);
      if (!mode) return;
    }
    setBulkBusy(true);
    let failed = 0, firstError = '';
    for (const p of sel) {
      try { await savePurchase(markPurchasePaid(p, localToday(), new Date(), mode)); }
      catch (e) { failed += 1; firstError = firstError || e?.message || ''; }
    }
    setBulkBusy(false);
    doneToast(sel.length - failed, failed, firstError, 'marked paid');
    ticks.clear();
    loadPurchases();
  };
  const bulkDelete = async () => {
    const withDn = ticks.picked.filter(p => debitNotes.some(dn => dn.purchaseId === p.id));
    const sel = ticks.picked.filter(p => !withDn.includes(p));
    if (!sel.length) { toast('The ticked bills have debit notes. Delete those on the Returns tab first.', 'warning', 8000); return; }
    const paid = sel.filter(hasPurchasePayments).length;
    if (!await confirmAction({
      title: `Delete ${sel.length} purchase bill${sel.length !== 1 ? 's' : ''}?`,
      message: [
        'Stock for their products is taken back out.',
        paid ? `${paid} of them ${paid === 1 ? 'has payments, which are' : 'have payments, which are'} deleted with them and leave the Cash book.` : '',
        withDn.length ? `${withDn.length} with a debit note ${withDn.length === 1 ? 'is' : 'are'} left as ${withDn.length === 1 ? 'it is' : 'they are'}.` : '',
        'Undo on the message that follows brings them back.',
      ].filter(Boolean).join(' '),
      confirmLabel: `Delete ${sel.length}`,
      tone: 'danger',
    })) return;
    setBulkBusy(true);
    const { gone, failed, firstError } = await deleteBills(sel);
    setBulkBusy(false);
    ticks.clear();
    loadPurchases();
    if (!gone.length) { toast(firstError || 'Could not delete them', 'error'); return; }
    const noStock = gone.filter(g => !g.stockOk).length;
    toastUndo([
      `${gone.length} purchase bill${gone.length !== 1 ? 's' : ''} deleted`,
      failed ? `${failed} could not be${firstError ? `: ${firstError}` : ''}` : '',
      noStock ? `the stock of ${noStock} could not be taken out of Products` : '',
    ].filter(Boolean).join('; '), () => restoreBills(gone));
  };

  // v1.10.50 — reported (#39, @sangwanmail-eng): "In add purchase option
  // previous added supplier and item not shown. So all details need to be
  // fill again, like supplier name, gst number, address, item name etc".
  //
  // Purchase bills store supplier details INLINE (supplierName /
  // supplierGstin / supplierAddress) rather than against a supplier master
  // record, so unlike the invoice side — which has saved clients and
  // product suggestions — there was nothing to recall and every bill meant
  // retyping the GSTIN by hand. For someone entering a stack of bills from
  // the same three or four vendors that is the bulk of the typing, and a
  // mistyped GSTIN quietly breaks ITC reconciliation in GSTR-3B.
  //
  // Rather than introduce a supplier master (a migration, and a second
  // place for the same data to drift), derive the history from the bills
  // already loaded in `purchases`. Newest first, so the most recent
  // spelling of a supplier wins.
  const supplierHistory = useMemo(() => {
    const seen = new Map();
    for (const p of purchases) {
      const name = (p.supplierName || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      // First wins: `purchases` arrives newest-first, so this keeps the
      // most recent details for a supplier rather than the oldest.
      if (!seen.has(key)) {
        seen.set(key, {
          name,
          gstin: (p.supplierGstin || '').trim(),
          address: (p.supplierAddress || '').trim(),
          interstate: !!p.interstate,
        });
      }
    }
    return [...seen.values()];
  }, [purchases]);
  // v1.10.87 (#194) - the Supplier box: saved suppliers first, then those from
  // past bills not saved. A saved one's inter-state tick comes from its GSTIN,
  // else its state; null (unknown) leaves the tick as it is.
  const supplierChoices = useMemo(() => {
    const ours = getStateCode(ownerProfile?.gstin || '') || getStateCode(ownerProfile?.state || '');
    const saved = suppliers.map(s => {
      const byGstin = isInterstateSupply(s.gstin, ownerProfile);
      const theirs = getStateCode(s.state || '');
      return {
        name: String(s.name || '').trim(),
        gstin: String(s.gstin || '').trim(),
        address: String(s.address || '').trim(),
        interstate: byGstin !== null ? byGstin : (theirs && ours ? theirs !== ours : null),
      };
    });
    return mergeSuppliers(saved, supplierHistory);
  }, [suppliers, supplierHistory, ownerProfile]);
  const supplierOptions = useMemo(() => supplierChoices.map(s => (s.saved
    ? { value: s.name, label: s.gstin ? `Saved supplier · ${s.gstin}` : 'Saved supplier' }
    : s.name)), [supplierChoices]);

  // v1.10.54 (#42) — suggestions come from the product master FIRST, then
  // anything else that has been typed on a past bill.
  //
  // Order matters: the master is inserted first and the map is first-wins,
  // so "Mouse" from Products beats a stray "mouse" typed on an old bill.
  // Deduping is case-insensitive for the same reason — the user should see
  // one entry with the spelling they curated, not two differing in case.
  //
  // Purchase-only names are still kept. A one-off item bought once and
  // never added to the catalogue is legitimate history, and there is no
  // reliable way to tell that apart from an old typo — so both stay, and
  // the user decides.
  const itemHistory = useMemo(() => {
    const seen = new Map();

    for (const pr of products) {
      const name = (pr.name || '').trim();
      if (!name) continue;
      seen.set(productKey(name), {
        name,
        hsn: (pr.hsn || '').trim(),
        // purchasePrice is what we PAY a supplier; `rate`/sellingPrice is
        // what we charge a customer. On a purchase bill the former is the
        // sensible prefill.
        rate: Number(pr.purchasePrice) || Number(pr.rate) || 0,
        taxPercent: Number(pr.taxPercent) || 0,
        cessPercent: Number(pr.cessPercent) || 0,
        unit: String(pr.unit || '').trim(),
        mrp: Number(pr.mrp) > 0 ? Number(pr.mrp) : '', // #255
      });
    }

    for (const p of purchases) {
      for (const it of (p.items || [])) {
        const name = (it.name || '').trim();
        if (!name) continue;
        const key = productKey(name);
        if (!seen.has(key)) {
          seen.set(key, {
            name,
            hsn: (it.hsn || '').trim(),
            rate: Number(it.rate) || 0,
            taxPercent: Number(it.taxPercent) || 0,
            cessPercent: Number(it.cessPercent) || 0,
            unit: String(it.unit || '').trim(),
            mrp: Number(it.mrp) > 0 ? Number(it.mrp) : '',
          });
        }
      }
    }

    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [products, purchases]);
  // v1.10.86 - the names for the item boxes' suggestion lists (ComboInput), and the units on an order.
  const itemNames = useMemo(() => itemHistory.map(i => i.name), [itemHistory]);
  const unitNames = getAllUnits().map(u => u.label);

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  // v1.10.88 - the Supplier box holds a name that is not a saved supplier:
  // "Save <name> as a supplier" saves it with the GSTIN and address typed (the
  // state from the GSTIN), as the Suppliers tab would.
  const typedSupplier = String(form.supplierName || '').trim();
  const unsavedSupplier = showForm && typedSupplier
    && !suppliers.some(s => String(s.name || '').trim().toLowerCase() === typedSupplier.toLowerCase()) ? typedSupplier : '';
  // v1.10.89 (#272) - and saving the bill saves them too (handleSave), so the
  // Suppliers list fills by itself. A GSTIN that does not check is left out.
  const supplierRecord = ({ name, gstin, address }) => {
    const id = String(gstin || '').trim().toUpperCase();
    const state = gstinState(id);
    return {
      name, gstin: state ? id : '', address: String(address || '').trim(), phone: '', email: '', state,
      ownerGstin: ownerProfile?.gstin || '', ownerName: ownerProfile?.businessName || '',
    };
  };
  const typedRecord = () => supplierRecord({ name: typedSupplier, gstin: form.supplierGstin, address: form.supplierAddress });
  const saveAsSupplier = async () => {
    const gstin = String(form.supplierGstin || '').trim().toUpperCase();
    if (gstin && !gstinState(gstin)) { toast('This GSTIN does not look right (15 characters, the last one a check character). Look for a typo, or clear it to save the supplier without it.', 'warning'); return; }
    try {
      const saved = await saveSupplier(typedRecord());
      setSuppliers(prev => [...prev, saved]);
      toast(`${typedSupplier} saved as a supplier`, 'success');
    } catch {
      toast('Could not save the supplier', 'error');
    }
  };
  // Suppliers named on bills saved before that (or imported) and not in the list.
  const billSuppliers = supplierChoices.filter(s => !s.saved);
  const addingSuppliers = useRef(false); // a double click added them twice
  const addBillSuppliers = async () => {
    if (addingSuppliers.current) return;
    addingSuppliers.current = true;
    let added = 0;
    try {
      for (const s of billSuppliers) { await saveSupplier(supplierRecord(s)); added += 1; }
      toast(`${added} supplier${added === 1 ? '' : 's'} added from your bills`, 'success');
    } catch {
      toast(`${added} added, then saving stopped. Try again.`, 'error');
    }
    await loadPurchases();
    addingSuppliers.current = false;
  };

  // v1.10.76 (#82) - a full supplier GSTIN sets "Inter-state" from the two
  // states, the way sales invoices already work it out. The box stays
  // editable for the rare exception.
  const updateSupplierGstin = (value) => setForm(prev => {
    const interstate = isInterstateSupply(value, ownerProfile);
    return interstate === null ? { ...prev, supplierGstin: value } : { ...prev, supplierGstin: value, interstate };
  });

  // Typing or picking a known supplier fills in the rest of their details.
  //
  // Deliberately only fills fields the user has left BLANK. Overwriting
  // whatever they already typed would be worse than not helping — someone
  // correcting a supplier's new GSTIN would watch the old one reappear as
  // they finished typing the name.
  const updateSupplierName = (value) => {
    const match = supplierChoices.find(s => s.name.toLowerCase() === value.trim().toLowerCase());
    setForm(prev => {
      const next = { ...prev, supplierName: value };
      if (match) {
        // v1.10.55 (#43) — same re-selection bug as the item rows, and worse
        // here: switching supplier used to leave the PREVIOUS supplier's
        // GSTIN in place, so the bill was filed against the wrong taxpayer
        // and ITC reconciliation broke. See isOursToReplace above.
        const last = prev._autoSupplier || {};
        if (isOursToReplace(prev.supplierGstin, last.gstin)) next.supplierGstin = match.gstin;
        if (isOursToReplace(prev.supplierAddress, last.address)) next.supplierAddress = match.address;
        // Interstate drives CGST+SGST vs IGST, so recall it too — it is a
        // property of where the supplier is, and getting it wrong routes
        // ITC to the wrong GSTR-3B column.
        if (match.interstate !== null) next.interstate = match.interstate;
        next._autoSupplier = { gstin: match.gstin, address: match.address };
      }
      return next;
    });
  };

  // Same idea for line items: recall HSN, rate and tax rates from the last
  // time this item was purchased. Rate is filled only when still 0 so a
  // price change the user has already typed is never clobbered.
  // v1.10.55 — reported (#43, @sangwanmail-eng): "when we select item all
  // details fetch ok. But when we change item in same field details not
  // change."
  //
  // v1.10.50 filled a field only when it was BLANK, to avoid overwriting
  // something the user had typed. That protected typed input but broke
  // re-selection: pick "Pen drive" (HSN fills to `s`), then change the same
  // row to "Mouse" — HSN is no longer blank, so it stayed on Pen drive's
  // value. The bill then carried the wrong HSN and the wrong rate, silently.
  //
  // The flaw was treating "field is non-empty" as "user typed this". We now
  // record what WE auto-filled on the row (`_auto`, transient — the save
  // path whitelists fields, so it never persists). A field is ours to
  // replace when it is empty or still holds exactly what we last put there;
  // once the user edits it, it stops matching and we leave it alone.
  //
  // So: re-selecting updates the details, and a hand-typed correction still
  // survives — both, rather than one at the cost of the other.
  const isOursToReplace = (current, lastAuto) => {
    const cur = current === undefined || current === null ? '' : String(current).trim();
    if (cur === '' || cur === '0') return true;              // never filled, or still zero
    if (lastAuto === undefined || lastAuto === null) return false;
    return cur === String(lastAuto).trim();                  // untouched since we filled it
  };

  const updateItemName = (index, value) => {
    const match = itemHistory.find(i => productKey(i.name) === productKey(value));
    // v1.10.86 (#199) - a product's name (or barcode) links the line to it. Any
    // other name keeps the product already linked (a renamed line is still that
    // product; the form says so), and a cleared name drops it.
    const prod = findLineProduct(products, { name: value });
    setForm(prev => {
      const items = [...prev.items];
      const cur = { ...items[index], name: value };
      if (prod) cur.productId = prod.id;
      else if (!value.trim()) delete cur.productId;
      // #148 - a new item name starts in its own unit again.
      if (cur.unitFactor) {
        delete cur.unitFactor;
        delete cur.baseUnit;
        if (prev.kind !== 'po') delete cur.unit;
      }
      if (match) {
        const last = cur._auto || {};
        if (isOursToReplace(cur.hsn, last.hsn)) cur.hsn = match.hsn;
        if (isOursToReplace(cur.rate, last.rate)) cur.rate = match.rate;
        // A product with no GST rate saved keeps the row's default (18%), as
        // the invoice screen does, instead of turning it into 0%.
        const hasRate = match.taxPercent !== undefined && match.taxPercent !== null && match.taxPercent !== '';
        if (hasRate && isOursToReplace(cur.taxPercent, last.taxPercent)) cur.taxPercent = match.taxPercent;
        if (isOursToReplace(cur.cessPercent, last.cessPercent)) cur.cessPercent = match.cessPercent;
        // v1.10.83 (#112) - unit only on a purchase order; bills have no unit field.
        if (prev.kind === 'po' && isOursToReplace(cur.unit, last.unit)) cur.unit = match.unit;
        // #255 - the product's MRP on a bill line (replaced on re-picking, kept once typed).
        if (prev.kind !== 'po' && isOursToReplace(cur.mrp, last.mrp)) cur.mrp = match.mrp;
        // Remember exactly what we just wrote, so the next re-selection can
        // tell our values apart from the user's.
        cur._auto = {
          hsn: match.hsn,
          rate: match.rate,
          taxPercent: cur.taxPercent,
          cessPercent: match.cessPercent,
          unit: match.unit,
          mrp: match.mrp,
        };
      }
      items[index] = cur;
      return { ...prev, items };
    });
  };

  const updateItem = (index, field, value) => {
    setForm(prev => {
      const items = [...prev.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, items };
    });
  };

  const addItem = () => {
    // Tag the new row so we can focus its first input after React renders.
    // Tab → Enter on the Add Item button now keeps the user in keyboard
    // flow instead of forcing a mouse click on the empty row.
    const focusKey = 'new-' + Date.now();
    setForm(prev => ({ ...prev, items: [...prev.items, { ...emptyItem, _focusKey: focusKey }] }));
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-focus-key="${focusKey}"] input.form-input`);
      if (el) el.focus();
    });
  };

  // v1.10.90 (#325) - delivery charges on a purchase bill: their own line (SAC
  // 996812, at the goods' highest GST rate, as on invoices), kept out of stock.
  // One per bill: a second click goes to the line already there.
  const addDeliveryCharges = () => {
    const has = form.items.some((i) => i.isCharge);
    if (has) { document.querySelector(`[data-charge-line] input.form-input`)?.focus(); return; }
    const { id: _id, description: _d, discount: _disc, ...line } = deliveryChargeLine(form.items);
    setForm((prev) => ({ ...prev, items: [...prev.items, { ...line, _auto: { taxPercent: line.taxPercent } }] }));
  };

  const removeItem = (index) => {
    if (form.items.length <= 1) return;
    setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));
  };

  // v1.10.77 (#85) - the purchase register as CSV, Excel or Print / PDF, with
  // a total row. v1.10.74 columns kept: Cess and Inter-state; Tax never
  // included cess.
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  // v1.10.88 - for any list of bills: the ticked ones export the same way.
  const registerRowsFor = (list) => {
    if (!list.length) return [];
    const sum = { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, roundOff: 0, finalTotal: 0, paid: 0, balance: 0 };
    const rows = [...list].sort((x, y) => String(x.date || '').localeCompare(String(y.date || ''))).map(p => {
      const t = { ...calcPurchaseTotal(p.items, !!p.applyRoundOff), paid: purchasePaid(p), balance: purchaseBalance(p) };
      Object.assign(t, splitPurchaseTax(t.tax, !!p.interstate));
      for (const k of Object.keys(sum)) sum[k] += Number(t[k]) || 0;
      return [p.date || '', p.supplierName || '', p.supplierGstin || '', p.invoiceNumber || '', r2(t.taxable), r2(t.cgst), r2(t.sgst), r2(t.igst), r2(t.cess),
        p.interstate ? 'Y' : 'N', p.reverseCharge ? 'Y' : 'N', r2(t.roundOff), r2(t.finalTotal), r2(t.paid), r2(t.balance), PURCHASE_STATUS_LABEL[purchaseStatus(p)], p.note || ''];
    });
    return [...rows, ['Total', '', '', '', r2(sum.taxable), r2(sum.cgst), r2(sum.sgst), r2(sum.igst), r2(sum.cess), '', '', r2(sum.roundOff), r2(sum.finalTotal), r2(sum.paid), r2(sum.balance), '', '']];
  };
  const registerRows = registerRowsFor(filtered);
  const REGISTER_HEADERS = ['Date', 'Supplier', 'GSTIN', 'Invoice No', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'Cess', 'Inter-state', 'Reverse charge', 'Round-off', 'Total', 'Paid', 'Balance due', 'Status', 'Note'];

  const isPo = form.kind === 'po';
  const batchOn = batchesOn(); // v1.10.88 (#229)
  // v1.10.90 (#277) - the Free box (Settings -> Features -> Free quantity), or a bill that has free units.
  const freeOn = !isPo && (isModuleEnabled('freeQty', getEnabledModules()) || form.items.some(i => Number(i.freeQty) > 0));
  const editingBill = !isPo && editingId ? purchases.find(p => p.id === editingId) : null;
  const fromPoNumber = form.fromPo ? orders.find(o => o.id === form.fromPo)?.poNumber : '';
  const formTotals = calcPurchaseTotal(withBillDiscount(form.items, isPo ? 0 : form.billDiscountValue, form.billDiscountType), !isPo && form.applyRoundOff);
  const formTds = !isPo && form.tdsOn ? purchaseTdsFields(form, formTotals.taxable, purchases, editingId).tdsAmount : 0;

  // v1.10.88 (#255) - adding or editing a bill (or an order) is a page of its
  // own, like New Invoice: the list and its windows make way for it. Back,
  // Cancel and Esc ask first when something was changed.
  if (showForm) {
    const rcmTax = !isPo && form.reverseCharge ? formTotals.tax + formTotals.cess : 0;
    const payable = formTotals.finalTotal - formTds - rcmTax;
    // Part paid already: what is left after this bill's payments (and returns).
    const balanceDue = hasPurchasePayments(editingBill)
      ? purchaseBalance({ ...editingBill, items: withBillDiscount(form.items, form.billDiscountValue, form.billDiscountType), applyRoundOff: !!form.applyRoundOff, reverseCharge: !!form.reverseCharge, tdsAmount: formTds })
      : null;
    const pageTitle = isPo ? (editingId ? 'Edit purchase order' : 'New purchase order') : (editingId ? 'Edit purchase bill' : 'New purchase bill');
    return (
      <div className="dashboard-container purchase-page">
        <PageHeader
          title={pageTitle}
          help={{ title: 'Purchases', doc: isPo ? 'purchases#new-po' : (fromPoNumber && !editingId) ? 'purchases#convert-po' : 'purchases#add-purchase' }}
          subtitle={isPo ? 'An order to send to a supplier' : 'A bill you got from a supplier: its GST is your input tax credit, its items go into stock'}
          extras={<button type="button" className="btn btn-secondary purchase-back" onClick={leaveForm}
            title="Back to the list of purchases (asks first if you changed something)"><ArrowLeft size={16} /> Back</button>}
        />
        {/* v1.10.86 - (#175) filled in from GSTR-2B. */}
        {!isPo && form.from2b && !editingId && (
          <div className="notice notice-info twob-draft-note" style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.8rem', lineHeight: 1.5 }}>
            Filled in from GSTR-2B: one line per GST rate. Check it and Save. To add the goods to stock, change each line to your item name, quantity and rate; lines left as &quot;(from GSTR-2B)&quot; are not added to Products.
          </div>
        )}
        {/* v1.10.83 (#112) - a bill made from a purchase order. */}
        {!isPo && fromPoNumber && (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 0.75rem' }}>
            From purchase order <strong>{fromPoNumber}</strong>. Type the supplier's bill number, and change quantities to what actually came.
          </p>
        )}
        <section className="glass-panel purchase-section">
          <h2 className="purchase-section-title">{isPo ? 'Supplier and order' : 'Supplier and bill'}</h2>
          <div className="grid grid-cols-2 gap-4 purchase-head-grid">
            <div className="form-group">
              <label className="form-label">{isPo ? 'PO date *' : 'Date *'}</label>
              {/* v1.10.87 (#194) - a new bill's purchase no. follows its date's financial year. */}
              <input type="date" className="form-input" value={form.date} onChange={e => {
                const date = e.target.value;
                const follow = !isPo && !editingId && form.voucherNumber === previewedVoucherRef.current;
                const voucher = follow ? { voucherNumber: freshVoucher(date) } : {};
                setForm(prev => ({ ...prev, date, ...voucher }));
              }} />
            </div>
            {isPo ? (
              <div className="form-group">
                <label className="form-label">Expected delivery</label>
                <input type="date" className="form-input" value={form.expectedDate} onChange={e => updateField('expectedDate', e.target.value)} />
              </div>
            ) : (
            <div className="form-group">
              <label className="form-label">Payment Status <HelpButton title="Paying suppliers" doc="purchases#payment-status" size={13} /></label>
              {/* v1.10.83 (#123) - with payments recorded, they decide the
                  status: change them from the ₹ button in the list. A part
                  payment needs its amount, so Partly paid is not offered here
                  (an old bill already Partial keeps it). */}
              {hasPurchasePayments(editingBill) ? (
                <div className="form-input" style={{ background: 'var(--bg-secondary)', fontSize: '0.85rem' }}>
                  {PURCHASE_STATUS_LABEL[purchaseStatus(editingBill)]} · {editingBill.payments.length} payment{editingBill.payments.length === 1 ? '' : 's'} (₹ button in the list)
                </div>
              ) : (
                <select className="form-input" value={form.paymentStatus} onChange={e => updateField('paymentStatus', e.target.value)}>
                  {PAYMENT_STATUSES.filter(s => s !== 'Partial' || form.paymentStatus === 'Partial').map(s => <option key={s} value={s}>{PURCHASE_STATUS_LABEL[s]}</option>)}
                </select>
              )}
            </div>
            )}
            <div className="form-group">
              <label className="form-label">Supplier Name *</label>
              {/* v1.10.50 (#39) — recall previously used suppliers; a
                  supplier not yet in the history must still be typeable.
                  v1.10.86 - the app's own list (ComboInput) in place of the
                  browser's <datalist>. Still the name only (#40: Firefox
                  showed a datalist label INSTEAD of the value); the GSTIN is
                  filled in on picking anyway. */}
              {/* v1.10.87 (#194) - saved suppliers first (Suppliers tab), then past ones. */}
              <ComboInput type="text" className="form-input" value={form.supplierName} listId="fgsb-supplier-history" listLabel="Suppliers"
                options={supplierOptions}
                onChange={e => updateSupplierName(e.target.value)}
                placeholder={supplierChoices.length ? 'Type or pick a supplier' : 'Vendor / Supplier name'} />
              {/* v1.10.88 - a name that is not a saved supplier: save it, with what is typed. */}
              {unsavedSupplier && (
                <button type="button" className="link-btn" onClick={saveAsSupplier} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.3rem', fontSize: '0.78rem' }}
                  title="Save this supplier now, with the GSTIN and address typed here. Saving the bill does it too.">
                  <UserPlus size={13} /> Save {unsavedSupplier} as a supplier
                </button>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Supplier GSTIN</label>
              <input type="text" className="form-input" value={form.supplierGstin}
                onChange={e => updateSupplierGstin(e.target.value)} placeholder="15-digit GSTIN" maxLength={15} />
            </div>
            {/* v1.10.29 — Supplier address for the PDF. Optional; full width row. */}
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Supplier Address (optional)</label>
              <input type="text" className="form-input" value={form.supplierAddress || ''}
                onChange={e => updateField('supplierAddress', e.target.value)}
                placeholder={isPo ? 'Street, City, State — printed on the PO' : 'Street, City, State — printed on the Purchase Bill PDF'} />
            </div>
            {isPo ? (<>
              <div className="form-group">
                <label className="form-label">PO number *</label>
                <input type="text" className="form-input" value={form.poNumber}
                  onChange={e => updateField('poNumber', e.target.value)} placeholder="PO/26-27/0001" />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Notes / terms (optional)</label>
                <textarea className="form-input" rows={3} value={form.note}
                  onChange={e => updateField('note', e.target.value)} placeholder="Delivery address, payment terms, packing..." />
              </div>
            </>) : (<>
            {/* v1.10.87 (#194) - the supplier's number (GST returns use it) and ours. */}
            <div className="form-group">
              <label className="form-label" htmlFor="purchase-supplier-bill-no">Supplier bill no. *</label>
              <input id="purchase-supplier-bill-no" type="text" className="form-input" value={form.invoiceNumber}
                onChange={e => updateField('invoiceNumber', e.target.value)} placeholder="As printed on their bill" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="purchase-voucher-no">Purchase no. <HelpButton title="Purchase number" doc="purchases#purchase-number" size={13} /></label>
              <input id="purchase-voucher-no" type="text" className="form-input" value={form.voucherNumber || ''}
                onChange={e => updateField('voucherNumber', e.target.value)} placeholder={editingId ? 'None (saved before purchase numbers)' : 'PUR/26-27/0001'} />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Note (optional)</label>
              <input type="text" className="form-input" value={form.note}
                onChange={e => updateField('note', e.target.value)} placeholder="Any note..." />
            </div>
            <CustomFieldInputs defs={purchaseFieldDefs} values={form.custom} idPrefix="purchase-cf" onChange={(custom) => updateField('custom', custom)} />
            </>)}
            {ccOn && (
              <div className="form-group">
                <label className="form-label" htmlFor="cost-centre">Cost centre</label>
                <CostCentreSelect centres={centres} value={form.costCentre} name={form.costCentreName}
                  onChange={(id, name) => setForm(prev => ({ ...prev, costCentre: id, costCentreName: name }))} />
              </div>
            )}
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!form.interstate}
                  onChange={e => updateField('interstate', e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                <span>
                  <strong>Inter-state purchase</strong> — supplier charged IGST (different state)
                  <span style={{ color: '#94a3b8', fontSize: '0.72rem', display: 'block' }}>
                    Routes ITC to IGST in GSTR-3B instead of CGST + SGST. Tip: first 2 digits of supplier GSTIN = their state code.
                  </span>
                </span>
              </label>
            </div>
            {/* v1.10.86 - reverse charge: you pay this bill's GST to the government. */}
            {!isPo && (
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" className="purchase-rcm" checked={!!form.reverseCharge}
                    onChange={e => updateField('reverseCharge', e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                  <span>
                    <strong>Reverse charge</strong> — you pay this GST to the government, not the supplier
                    <span style={{ color: '#94a3b8', fontSize: '0.72rem', display: 'block' }}>
                      For example a transporter (GTA), an advocate, or goods the law puts under reverse charge. GSTR-3B shows the tax in 3.1(d), paid in cash, and as credit in 4(A)(3). The supplier is owed the bill without GST.
                    </span>
                  </span>
                </label>
              </div>
            )}
          </div>
        </section>

        <section className="glass-panel purchase-section">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <h2 className="purchase-section-title" style={{ margin: 0 }}>Items <HelpButton title="Items on the bill" doc="purchases#purchase-items" size={16} /></h2>
            {/* v1.10.85 (#171, #160) - extra columns, off until wanted. */}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <input type="checkbox" checked={showDiscountCol} disabled={showDiscountCol && !lineCols.discount}
                onChange={() => toggleLineCol('discount')} style={{ accentColor: 'var(--primary)' }} /> Discount column
            </label>
            {!isPo && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <input type="checkbox" checked={showSerialCol} disabled={showSerialCol && !lineCols.serial}
                  onChange={() => toggleLineCol('serial')} style={{ accentColor: 'var(--primary)' }} /> Serial No. column
              </label>
            )}
          </div>
          {/* #242 - each box keeps a readable width; a narrow page wraps the
              line onto two rows, and then every line shows its labels. */}
          <div className="purchase-items">
              {form.items.map((item, idx) => (
                <div key={idx} data-focus-key={item._focusKey} data-charge-line={item.isCharge ? '' : undefined} className={`purchase-item-row${idx ? ' pi-later' : ''}`}>
                  <div className="pi-line">
                    <div className="form-group pi-name">
                      <label className="form-label">Name</label>
                      {/* v1.10.50 (#39) — recall previously purchased items along
                          with their HSN, rate and tax rates. v1.10.86 - in the
                          app's own list (ComboInput); the name only, as above. */}
                      <ComboInput type="text" className="form-input" value={item.name}
                        listId="fgsb-item-history" listLabel="Previous items" options={itemNames}
                        onChange={e => updateItemName(idx, e.target.value)}
                        // #137 barcodes - a scanned (or typed) barcode + Enter puts in its product.
                        // Only with Barcodes on, and not when a product is called exactly what was typed.
                        onKeyDown={e => {
                          if (e.key !== 'Enter' || !isModuleEnabled('barcodes', getEnabledModules())) return;
                          const typed = (item.name || '').trim().toLowerCase();
                          const hit = !products.some(pr => productKey(pr.name) === productKey(typed)) && findByBarcode(products, item.name);
                          if (hit) { e.preventDefault(); updateItemName(idx, hit.name); }
                        }}
                        placeholder={itemHistory.length ? 'Type or pick a previous item' : 'Item name'} />
                      {/* v1.10.86 (#199) - say when saving makes a new product, or which product a renamed line still is. */}
                      {!isPo && (() => {
                        const hint = lineProductHint(products, item);
                        if (!hint) return null;
                        return (
                          <div className="not-in-products text-muted" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                            {hint.kind === 'new' ? 'New product: added to Products when you save. To use one you have, pick it from the list.' : (
                              <>Stock goes to {hint.product.name}.{' '}
                                <button type="button" className="link-btn" style={{ fontSize: '0.72rem' }} title="Don't add this line's stock to that product; save it as a new product"
                                  onClick={() => setForm(prev => ({ ...prev, items: prev.items.map((x, i) => {
                                    if (i !== idx) return x;
                                    const { productId: _drop, ...rest } = x;
                                    return rest;
                                  }) }))}>Make it a new product</button></>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="form-group pi-hsn">
                      <label className="form-label">HSN</label>
                      <input type="text" className="form-input" value={item.hsn}
                        title="HSN or SAC code of this item (up to 8 digits)"
                        onChange={e => updateItem(idx, 'hsn', e.target.value)} placeholder="HSN" />
                    </div>
                    <div className="form-group pi-qty">
                      <label className="form-label">Qty</label>
                      {/* v1.6.8 (P2 #30): decimal quantity for 2.5 kg / 0.5 hr / etc. */}
                      {/* v1.10.69 - requested (#71 item 2, @sangwanmail-eng): the
                          number fields here now select their contents on focus, as
                          the invoice screen has since v1.10.67. Without it, typing
                          into a field showing 0 gave you 018 rather than 18. */}
                      <input type="number" className="form-input" value={item.quantity} min="0" step="any"
                        onFocus={e => e.target.select()}
                        onChange={e => updateItem(idx, 'quantity', e.target.value)} />
                    </div>
                    {/* v1.10.90 (#277) - free units of a scheme (10 + 1): no value, no GST; they come into stock and lower the cost per unit. */}
                    {freeOn && (
                      <div className="form-group pi-free">
                        <label className="form-label" htmlFor={`free-${idx}`}>Free</label>
                        <input id={`free-${idx}`} type="number" className="form-input" value={item.freeQty ?? ''} min="0" step="any" placeholder="0"
                          title="Free units with this line (10 + 1). No value and no GST; they come into stock, so each unit costs less."
                          onFocus={e => e.target.select()}
                          onChange={e => updateItem(idx, 'freeQty', e.target.value)} />
                      </div>
                    )}
                    {(() => {
                      // v1.10.85 (#148) - a product with a second unit: pick Pcs or Box.
                      const linked = findLineProduct(products, item); // v1.10.86 (#199)
                      const altProduct = hasAltUnit(linked) ? linked : null;
                      if (altProduct) {
                        return (
                          <div className="form-group pi-unit">
                            <label className="form-label">Unit</label>
                            <select className="form-input" aria-label={`Unit of ${item.name}`} value={lineFactor(item) !== 1 ? altProduct.altUnit : (altProduct.unit || 'Nos')}
                              onChange={e => { const unit = e.target.value; setForm(prev => ({ ...prev, items: prev.items.map((x, i) => (i === idx ? lineInUnit(x, altProduct, unit, { kind: 'purchase' }) : x)) })); }}>
                              <option value={altProduct.unit || 'Nos'}>{altProduct.unit || 'Nos'}</option>
                              <option value={altProduct.altUnit}>{altProduct.altUnit} of {Number(altProduct.altFactor)}</option>
                            </select>
                          </div>
                        );
                      }
                      return isPo && (
                        <div className="form-group pi-unit">
                          <label className="form-label">Unit</label>
                          <ComboInput type="text" className="form-input" value={item.unit || ''} options={unitNames} listLabel="Units"
                            onChange={e => updateItem(idx, 'unit', e.target.value)} placeholder="Nos" />
                        </div>
                      );
                    })()}
                    <div className="form-group pi-rate">
                      <label className="form-label">Rate</label>
                      <input type="number" className="form-input" value={item.rate} min="0" step="any"
                        onFocus={e => e.target.select()}
                        onChange={e => updateItem(idx, 'rate', e.target.value)} />
                    </div>
                    {/* #255 - the MRP printed on the item, on every bill line (not on an order).
                        Saved with the line; the product's MRP follows when it differs.
                        With a batch no. it is that batch's MRP. */}
                    {!isPo && (
                      <div className="form-group pi-mrp">
                        <label className="form-label" htmlFor={`mrp-${idx}`}>MRP</label>
                        <input id={`mrp-${idx}`} type="number" className="form-input" value={item.mrp ?? ''} min="0" step="any" placeholder="Optional"
                          title="MRP printed on one piece (optional). Saving puts it on the product in Products when it is different; with a batch no. it is that batch's MRP."
                          onFocus={e => e.target.select()} onChange={e => updateItem(idx, 'mrp', e.target.value)} />
                      </div>
                    )}
                    {/* v1.10.85 (#171) - a discount off the line, % or an amount, before GST. */}
                    {showDiscountCol && (
                      <div className="form-group pi-discount">
                        <label className="form-label">Discount</label>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <input type="number" className="form-input" value={item.discount ?? ''} min="0" step="any" placeholder="0"
                            aria-label={`Discount on line ${idx + 1}`} style={{ flex: 1, minWidth: 60 }}
                            title="Discount off this line, before GST"
                            onFocus={e => e.target.select()}
                            onChange={e => updateItem(idx, 'discount', e.target.value)} />
                          <select className="form-input" value={item.discountType === 'percent' ? 'percent' : 'fixed'} style={{ flex: '0 0 56px', padding: '0 0.3rem' }}
                            title="Discount as a percent of the line, or an amount in rupees"
                            aria-label={`Discount type on line ${idx + 1}`} onChange={e => updateItem(idx, 'discountType', e.target.value)}>
                            <option value="percent">%</option>
                            <option value="fixed">₹</option>
                          </select>
                        </div>
                      </div>
                    )}
                    <div className="form-group pi-tax">
                      <label className="form-label">GST %</label>
                      {/* v1.6.8 (P2 #29): "Other…" for jeweller 3% / diamond 0.25% /
                           agriculture 0.1% and any bespoke rate. */}
                      <select className="form-input" title="GST rate on this line. 12% and 28% are old rates, kept for older bills." value={
                        PURCHASE_RATES.includes(Number(item.taxPercent)) && String(item.taxPercent) !== '' ? String(Number(item.taxPercent)) : '__custom__'
                      } onChange={async e => {
                        if (e.target.value === '__custom__') {
                          const v = await promptAction({
                            title: 'Custom tax rate',
                            message: 'Enter a GST rate between 0% and 100% (up to 2 decimals).',
                            defaultValue: String(item.taxPercent || 0),
                            placeholder: 'e.g. 7.5',
                            inputType: 'number',
                            confirmLabel: 'Apply rate',
                          });
                          const n = parseFloat(v);
                          if (Number.isFinite(n) && n >= 0 && n <= 100) updateItem(idx, 'taxPercent', n);
                        } else {
                          updateItem(idx, 'taxPercent', e.target.value);
                        }
                      }}>
                        {PURCHASE_RATES.map((r) => <option key={r} value={String(r)} title={rateTitle(r)}>{rateLabel(r)}</option>)}
                        <option value="__custom__">Other…{PURCHASE_RATES.includes(Number(item.taxPercent)) && String(item.taxPercent) !== '' ? '' : ` (${item.taxPercent}%)`}</option>
                      </select>
                    </div>
                    <div className="form-group pi-cess">
                      <label className="form-label" title="Compensation Cess — for tobacco, aerated, motor vehicles, coal, etc.">Cess %</label>
                      <input type="number" className="form-input" value={item.cessPercent ?? 0} min="0" step="any"
                        onFocus={e => e.target.select()}
                        onChange={e => updateItem(idx, 'cessPercent', e.target.value)} />
                    </div>
                    {/* #255 - what the line comes to: quantity x rate less its discount, before GST. */}
                    <div className="form-group pi-amount">
                      <span className="form-label">Amount</span>
                      <div className="pi-amount-val" title="Quantity x rate, less this line's discount, before GST">
                        {formatCurrency(purchaseLineTax({ ...item, billDiscShare: 0 }).amount)}
                      </div>
                    </div>
                    <div className="pi-remove">
                      {form.items.length > 1 && (
                        <button className="icon-btn icon-btn-red" onClick={() => removeItem(idx)} title="Remove this line" aria-label={`Remove line ${idx + 1}`}><Trash2 size={15} /></button>
                      )}
                    </div>
                  </div>
                  {/* v1.10.85 (#160) - the serial number / IMEI of each piece. */}
                  {showSerialCol && !isPo && (
                    <div className="form-group pi-extra">
                      <label className="form-label">Serial No. / IMEI</label>
                      <input type="text" className="form-input" value={item.serialNo || ''} maxLength={2000}
                        aria-label={`Serial numbers on line ${idx + 1}`} placeholder="One per piece, separated by commas"
                        onChange={e => updateItem(idx, 'serialNo', e.target.value)} />
                    </div>
                  )}
                  {/* v1.10.88 (#229) - batch no. and expiry for a product that tracks batches (or a new one); its MRP is the line's MRP box (#255). */}
                  {batchOn && !isPo && (() => {
                    const linked = findLineProduct(products, item);
                    if (linked ? !tracksBatches(linked) : !String(item.name || '').trim()) return null;
                    return (
                      <div className="purchase-batch-row pi-extra" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div className="form-group" style={{ flex: 1, minWidth: 120, margin: 0 }}>
                          <label className="form-label" htmlFor={`batch-${idx}`}>Batch no.</label>
                          <input id={`batch-${idx}`} type="text" className="form-input" value={item.batch || ''} maxLength={40} placeholder="As on the pack"
                            onChange={e => updateItem(idx, 'batch', e.target.value)} />
                        </div>
                        <div className="form-group" style={{ flex: 0.8, minWidth: 100, margin: 0 }}>
                          <label className="form-label" htmlFor={`expiry-${idx}`}>Expiry</label>
                          <ExpiryInput id={`expiry-${idx}`} value={item.expiry} onChange={v => updateItem(idx, 'expiry', v)} />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))}
          </div>
          <button className="btn btn-secondary" title="Add another item line to this bill" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', marginTop: '0.25rem' }}
            onClick={addItem}><Plus size={14} /> Add Item</button>
          <button type="button" className="btn btn-secondary" data-testid="purchase-delivery-charges" title="Adds a 'Delivery charges' line, taxed at the goods' GST rate, not counted in stock"
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', marginTop: '0.25rem', marginLeft: '0.5rem' }}
            onClick={addDeliveryCharges}><Truck size={14} /> Delivery charges</button>

          {/* v1.10.86 - a discount on the whole bill, before GST: shared over
              the items, GST on what is left (as a trade discount on invoices). */}
          {!isPo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <label htmlFor="bill-discount" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Discount on whole bill <HelpButton title="Discount on the whole bill" doc="purchases#bill-discount" size={14} /></label>
              <input id="bill-discount" type="number" min="0" step="any" className="form-input" style={{ width: 110 }} placeholder="0"
                value={form.billDiscountValue} onFocus={e => e.target.select()}
                onChange={e => updateField('billDiscountValue', e.target.value)} />
              <select className="form-input" aria-label="Discount on whole bill: amount or percent" style={{ width: 72, paddingLeft: '0.7rem', paddingRight: '1.8rem' }}
                value={form.billDiscountType} onChange={e => updateField('billDiscountType', e.target.value)}>
                <option value="fixed">₹</option>
                <option value="percent">%</option>
              </select>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Before GST: shared over the items, GST on what is left.</span>
            </div>
          )}

        </section>

        {!isPo && (
          <section className="glass-panel purchase-section">
            <h2 className="purchase-section-title">TDS and round-off</h2>
            <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                  {/* v1.10.85 (#180) - ticking TDS on a bill dated from 1 April 2026 moves an old section to its 2025 place. */}
                  <input type="checkbox" checked={!!form.tdsOn} onChange={e => {
                    const on = e.target.checked;
                    const moved = on && tdsSectionsFor(form.date) === TDS_SECTIONS_2025 ? movedSection(form.tdsSection, form.tdsRate, 'tds') : null;
                    setForm(prev => ({ ...prev, tdsOn: on, ...(moved ? { tdsSection: moved.section, tdsRate: moved.rate } : {}) }));
                  }}
                    style={{ width: 14, height: 14, accentColor: 'var(--primary)' }} />
                  <span><strong>TDS deducted</strong> — you keep back income-tax TDS from this supplier's payment and deposit it yourself</span>
                  <HelpButton title="TDS on a purchase bill" doc="purchases#purchase-tds" size={14} />
                </label>
                {form.tdsOn && (
                  <PurchaseTdsFields form={form} setForm={setForm} taxable={formTotals.taxable} purchases={purchases} editingId={editingId} />
                )}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', cursor: 'pointer', marginTop: '0.6rem', color: '#475569' }}>
              <input type="checkbox" checked={!!form.applyRoundOff}
                onChange={e => updateField('applyRoundOff', e.target.checked)}
                style={{ width: 14, height: 14, accentColor: 'var(--primary)' }} />
              <span>
                <strong>Apply round-off</strong> — round the grand total to the nearest rupee.
                Use when the supplier's bill is rounded (e.g. ₹1,234.56 → ₹1,235). Off by default —
                most suppliers' totals already match what's calculated from line items.
              </span>
            </label>
          </section>
        )}

        {/* #255 - the totals and the buttons stay at the bottom of the screen. */}
        <div className="purchase-page-foot">
          <div className="purchase-foot-sums">
            {formTotals.billDiscount > 0.005 && (
              <span>Discount on bill <strong>-{formatCurrency(formTotals.billDiscount)}</strong></span>
            )}
            <span>Taxable <strong>{formatCurrency(formTotals.taxable)}</strong></span>
            {/* v1.10.83 (#117) - the split as filed, not one tax figure. */}
            {form.interstate ? (
              <span>IGST <strong>{formatCurrency(formTotals.tax)}</strong></span>
            ) : (
              <>
                <span>CGST <strong>{formatCurrency(splitPurchaseTax(formTotals.tax, false).cgst)}</strong></span>
                <span>SGST <strong>{formatCurrency(splitPurchaseTax(formTotals.tax, false).sgst)}</strong></span>
              </>
            )}
            {formTotals.cess > 0 && <span>Cess <strong>{formatCurrency(formTotals.cess)}</strong></span>}
            {/* v1.10.74 - hide when there is nothing to round, like View/PDF. */}
            {form.applyRoundOff && Math.abs(formTotals.roundOff) > 0.005 && (
              <span>Round-off <strong>{(formTotals.roundOff >= 0 ? '+' : '') + formatCurrency(formTotals.roundOff)}</strong></span>
            )}
            {(formTds > 0 || rcmTax > 0) && <span>Bill total <strong>{formatCurrency(formTotals.finalTotal)}</strong></span>}
            {rcmTax > 0 && <span>Less GST you pay (reverse charge) <strong>{formatCurrency(rcmTax)}</strong></span>}
            {formTds > 0 && <span>Less TDS <strong>{formatCurrency(formTds)}</strong></span>}
          </div>
          <div className="purchase-foot-end">
            <div className="purchase-foot-total"
              title={isPo ? 'What this order comes to, with GST' : 'What you pay the supplier for this bill: the total with GST, less TDS and reverse-charge GST'}>
              <span>{isPo ? 'Order total' : 'Total payable'}</span>
              <strong>{formatCurrency(isPo ? formTotals.finalTotal : payable)}</strong>
              {balanceDue !== null && (
                <small title="Still to pay after the payments recorded on this bill (and goods returned)">Balance due {formatCurrency(balanceDue)}</small>
              )}
            </div>
            <button className="btn btn-secondary" onClick={leaveForm} title="Close without saving (asks first if you changed something)">Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}
              title={(editingId ? 'Save the changes' : isPo ? 'Save this purchase order' : 'Save this bill and add its items to stock') + ' (Ctrl+S)'}>
              <Save size={16} /> {editingId ? 'Update' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* v1.10.86 - one name: the menu and the page say Purchases; a bill is a Purchase Bill.
          In the top bar: Import from image and Import / export CSV as icons. */}
      <PageHeader
        title="Purchases"
        help={{ title: 'Purchases — how to use', doc: 'purchases' }}
        subtitle="Track supplier invoices for ITC claims in GSTR-3B"
        secondary={tab !== 'orders' && tab !== 'suppliers' && <>
          <BarButton icon={Wand2} label="Import from image (OCR)" onClick={() => setShowOCR(true)}
            title="Import from image (OCR): fill in a bill from a photo or scan of it" />
          <BulkCsvImport kind="purchase" onDone={(saved) => {
            // v1.10.89 (#278) - old bills are dated in other years: show them all,
            // or they look as if they had not been imported.
            if (saved) { setFyFilter(''); setSearch(''); setStatusFilter(''); setCentreFilter(''); }
            loadPurchases(); loadProducts();
          }} />
        </>}
        primary={tab === 'orders'
          ? <button className="btn btn-primary" onClick={() => openNewPo()} title="Make a new purchase order to send to a supplier"><Plus size={18} /> New purchase order</button>
          : <button className="btn btn-primary" onClick={openAdd} title="Enter a bill you got from a supplier"><Plus size={18} /> Add Purchase Bill</button>}
      />

      {/* v1.10.83 (#112) - Purchase bills | Purchase orders, only when the
          Purchase orders feature is on. */}
      {/* v1.10.85 (#168) - and Returns. v1.10.86 (#213) - always, so a first
          return can be found: its empty list says how to make one. */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button className={`btn ${tab === 'bills' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('bills')} aria-pressed={tab === 'bills'} title="Show your purchase bills">
          <ShoppingCart size={16} /> Purchase bills
        </button>
        {poEnabled && (
          <button className={`btn ${tab === 'orders' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('orders')} aria-pressed={tab === 'orders'} title="Show your purchase orders">
            <ClipboardList size={16} /> Purchase orders
          </button>
        )}
        <button className={`btn ${tab === 'returns' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('returns')} aria-pressed={tab === 'returns'} title="Show goods returned to suppliers (debit notes)">
          <RotateCcw size={16} /> Returns{debitNotes.length > 0 ? ` (${debitNotes.length})` : ''}
        </button>
        {/* v1.10.87 (#194) - suppliers saved by hand, listed first on a bill. */}
        <button className={`btn ${tab === 'suppliers' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('suppliers')} aria-pressed={tab === 'suppliers'} title="Show your saved suppliers">
          <Users size={16} /> Suppliers
        </button>
      </div>
      {tab === 'suppliers' && <SuppliersTab suppliers={suppliers} ownerProfile={ownerProfile} onChanged={loadPurchases} fromBills={billSuppliers.length} onAddFromBills={addBillSuppliers}
        purchases={purchases} debitNotes={debitNotes} onStatement={(name) => setStatementFor(name)} />}

      {statementFor !== null && (
        <SupplierStatement purchases={purchases} debitNotes={debitNotes} saved={suppliers} profile={ownerProfile}
          initialSupplier={statementFor} onClose={() => setStatementFor(null)} />
      )}
      {tab === 'returns' && <DebitNotesList notes={debitNotes} purchases={purchases} ownerProfile={ownerProfile} suppliers={supplierChoices} products={products} onChanged={() => { loadPurchases(); loadProducts(); }} />}
      {returnBill && (
        <ReturnToSupplierModal bill={returnBill} debitNotes={debitNotes} ownerProfile={ownerProfile}
          onClose={() => setReturnBill(null)}
          onSaved={() => { setReturnBill(null); setTab('returns'); loadPurchases(); loadProducts(); }} />
      )}

      {tab === 'orders' && (
        <PurchaseOrders orders={orders} purchases={purchases} ownerProfile={ownerProfile}
          onNew={() => openNewPo()} onEdit={openEditPo} onConvert={openBillFromPo}
          onDuplicate={openNewPo} onCancel={cancelPo} />
      )}

      {/* v1.10.22 — Bill OCR modal (tesseract.js, lazy-loaded). */}
      {showOCR && (
        <Suspense fallback={<div className="modal-overlay"><div className="modal-content" style={{ maxWidth: 320, textAlign: 'center' }}>Loading OCR…</div></div>}>
          <BillOCR onClose={() => setShowOCR(false)} onExtracted={applyOCR} />
        </Suspense>
      )}

      {/* v1.10.30 — Purchase view modal (quick check, no download). */}
      {/* #137 barcodes */}
      {labelBill && <BarcodeLabels bill={labelBill} debitNotes={debitNotes} title="Print labels for this purchase" onClose={() => setLabelBill(null)} />}
      {viewPurchase && (() => {
        const p = viewPurchase;
        const t = calcPurchaseTotal(p.items, !!p.applyRoundOff);
        return (
          <div className="modal-overlay" onClick={() => setViewPurchase(null)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 720 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <h3 className="section-title" style={{ margin: 0 }}>Purchase Bill · {p.invoiceNumber || '—'} <HelpButton title="Viewing a purchase bill" doc="purchases#view-bill" size={16} /></h3>
                <button className="icon-btn" onClick={() => setViewPurchase(null)} title="Close"><X size={18} /></button>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                {/* v1.10.87 (#194) - the title shows the supplier's bill no.; ours here. */}
                {p.voucherNumber && <>Purchase no. <strong style={{ color: 'var(--text)' }}>{p.voucherNumber}</strong> · </>}
                {p.date ?new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''} · {PURCHASE_STATUS_LABEL[purchaseStatus(p)]} · {p.interstate ? 'Interstate (IGST)' : 'Intrastate (CGST+SGST)'}{p.reverseCharge ? ' · Reverse charge: Yes' : ''}
              </div>
              {/* Supplier block */}
              <div style={{ background: 'var(--bg-secondary)', padding: '0.75rem 1rem', borderRadius: 6, marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Supplier</div>
                <div style={{ fontWeight: 600 }}>{p.supplierName || '—'}</div>
                {p.supplierAddress && <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{p.supplierAddress}</div>}
                {p.supplierGstin && <div style={{ fontSize: '0.82rem' }}>GSTIN: <strong>{p.supplierGstin}</strong></div>}
              </div>
              {/* Line items */}
              <div style={{ overflowX: 'auto', maxHeight: 260, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 6, marginBottom: '1rem' }}>
                <table className="data-table" style={{ fontSize: '0.82rem', width: '100%', minWidth: 500 }}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Description</th>
                      <th>HSN</th>
                      <th style={{ textAlign: 'right' }}>Qty</th>
                      <th style={{ textAlign: 'right' }}>Rate</th>
                      <th style={{ textAlign: 'right' }}>GST%</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(p.items || []).map((it, idx) => {
                      const line = purchaseLineTax({ ...it, quantity: Number(it.quantity) || 0, rate: Number(it.rate) || 0, billDiscShare: 0 }).amount;
                      const withTax = line * (1 + (Number(it.taxPercent) || 0) / 100);
                      return (
                        <tr key={idx}>
                          <td style={{ color: 'var(--text-muted)' }}>{idx + 1}</td>
                          <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{it.name || '—'}
                            {lineNote(it) && <div className="text-muted" style={{ fontSize: '0.75rem' }}>{lineNote(it)}</div>}</td>
                          <td style={{ color: 'var(--text-muted)' }}>{it.hsn || '—'}</td>
                          <td style={{ textAlign: 'right' }}>{it.quantity || 0}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(it.rate || 0)}</td>
                          <td style={{ textAlign: 'right' }}>{it.taxPercent || 0}%</td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(withTax)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* Totals */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.35rem 1rem', fontSize: '0.9rem', maxWidth: 320, marginLeft: 'auto' }}>
                {/* v1.10.86 - the discount on the whole bill, before GST. */}
                {t.billDiscount > 0.005 && (
                  <>
                    <span style={{ color: 'var(--text-muted)' }}>Value of goods</span><span style={{ textAlign: 'right' }}>{formatCurrency(t.taxable + t.billDiscount)}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{billDiscLabel(p)}</span><span style={{ textAlign: 'right' }}>-{formatCurrency(t.billDiscount)}</span>
                  </>
                )}
                <span style={{ color: 'var(--text-muted)' }}>Taxable</span>
                <span style={{ textAlign: 'right' }}>{formatCurrency(t.taxable)}</span>
                {/* v1.10.74 - tax split: IGST, or CGST + SGST half each. */}
                {p.interstate ? (
                  <><span style={{ color: 'var(--text-muted)' }}>IGST</span><span style={{ textAlign: 'right' }}>{formatCurrency(t.tax)}</span></>
                ) : (
                  <>
                    <span style={{ color: 'var(--text-muted)' }}>CGST</span><span style={{ textAlign: 'right' }}>{formatCurrency(splitPurchaseTax(t.tax, false).cgst)}</span>
                    <span style={{ color: 'var(--text-muted)' }}>SGST</span><span style={{ textAlign: 'right' }}>{formatCurrency(splitPurchaseTax(t.tax, false).sgst)}</span>
                  </>
                )}
                {t.cess > 0.005 && <><span style={{ color: 'var(--text-muted)' }}>Cess</span><span style={{ textAlign: 'right' }}>{formatCurrency(t.cess)}</span></>}
                {Math.abs(t.roundOff) > 0.005 && <><span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Round-off</span><span style={{ textAlign: 'right', fontStyle: 'italic' }}>{(t.roundOff > 0 ? '+' : '') + formatCurrency(t.roundOff)}</span></>}
                <span style={{ borderTop: '2px solid var(--text)', paddingTop: 6, fontWeight: 700 }}>TOTAL</span>
                {/* v1.10.34 — was hardcoded color:'#0f172a' (slate-900) which
                    disappeared against the dark card background. Reported
                    with screenshot showing invisible total on Purchase Bill
                    view modal. Now uses --text so it flips with theme. */}
                <span style={{ borderTop: '2px solid var(--text)', paddingTop: 6, textAlign: 'right', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text)' }}>{formatCurrency(t.finalTotal)}</span>
                {((Number(p.tdsAmount) || 0) > 0 || p.reverseCharge) && (
                  <>
                    {/* v1.10.86 - reverse charge: the GST is yours to pay, not the supplier's. */}
                    {p.reverseCharge && <><span style={{ color: 'var(--text-muted)' }}>Less: GST you pay (reverse charge)</span><span style={{ textAlign: 'right' }}>-{formatCurrency(purchaseRcmTax(p))}</span></>}
                    {(Number(p.tdsAmount) || 0) > 0 && <><span style={{ color: 'var(--text-muted)' }}>Less: TDS ({sectionShort(p.tdsSection)}{p.tdsRate ? ` @ ${p.tdsRate}%` : ''})</span>
                    <span style={{ textAlign: 'right' }}>-{formatCurrency(p.tdsAmount)}</span></>}
                    <span style={{ fontWeight: 600 }}>Paid to supplier</span>
                    <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(purchaseOwed(p))}</span>
                  </>
                )}
                {/* v1.10.83 (#123) - paid so far and what is left. */}
                {hasPurchasePayments(p) && (
                  <><span style={{ color: 'var(--text-muted)' }}>Paid</span><span style={{ textAlign: 'right' }}>{formatCurrency(purchasePaid(p))}</span></>
                )}
                {/* v1.10.85 (#168) */}
                {p._returned > 0 && (
                  <><span style={{ color: 'var(--text-muted)' }}>Returned (debit notes)</span><span style={{ textAlign: 'right' }}>-{formatCurrency(p._returned)}</span></>
                )}
                <span style={{ fontWeight: 600 }}>Balance due</span>
                <span style={{ textAlign: 'right', fontWeight: 600, color: purchaseBalance(p) > 0.005 ? 'var(--danger)' : 'var(--success)' }}>{formatCurrency(purchaseBalance(p))}</span>
              </div>
              {hasPurchasePayments(p) && (
                <div style={{ marginTop: '1rem' }}>
                  <div className="form-label">Payments made <HelpButton title="Payment history" doc="purchases#payment-history" size={14} /></div>
                  <div className="payment-history">
                    {p.payments.map((x, i) => (
                      <div key={x.id || i} className="payment-row" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{ minWidth: 90 }}>{x.date ? new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN') : '-'}</span>
                        <span className="font-bold" style={{ minWidth: 100 }}>{formatCurrency(x.amount)}</span>
                        <span className="text-muted">{purchasePaymentModeName(x.mode)}</span>
                        {(x.reference || x.note) && <span className="text-muted" style={{ overflowWrap: 'anywhere' }}>· {[x.reference, x.note].filter(Boolean).join(' · ')}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {p.note &&<p style={{ fontSize: '0.82rem', fontStyle: 'italic', color: 'var(--text-muted)', marginTop: '1rem' }}>Note: {p.note}</p>}
              {/* Action bar */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary" onClick={() => setViewPurchase(null)} title="Close this purchase bill">Close</button>
                <button className="btn btn-secondary" onClick={() => { setPayPurchase(p); setViewPurchase(null); }} title="See or record payments made for this bill"><IndianRupee size={14} /> Payments</button>
                <button className="btn btn-secondary" onClick={() => { openEdit(p); setViewPurchase(null); }} title="Change this purchase bill"><Edit3 size={14} /> Edit</button>
                {/* #137 barcodes - one label per piece bought, matched to Products. */}
                {isModuleEnabled('barcodes', getEnabledModules()) && (
                  <button className="btn btn-secondary" onClick={() => { setLabelBill(p); setViewPurchase(null); }} title="Print barcode labels, one per piece bought on this bill"><Barcode size={14} /> Print labels for this purchase</button>
                )}
                <button className="btn btn-primary" onClick={() => viewAsPdf(p)} title="Download this purchase bill as a PDF"><Download size={14} /> Download PDF</button>
              </div>
            </div>
          </div>
        );
      })()}

      {payPurchase && (
        <PurchasePaymentModal purchase={payPurchase} onClose={() => setPayPurchase(null)} onChanged={() => loadPurchases()} />
      )}

      {/* Stats */}
      {tab === 'bills' && (<>
      <UnassignedBanner
        count={unassignedPurchases.length}
        businessName={ownerProfile?.businessName}
        noun="purchase bill"
        onAssign={assignUnassignedPurchases}
      />

      <div className="stats-grid stats-grid-4">
        <div className="stat-card">
          <div className="stat-icon stat-icon-purple"><ShoppingCart size={22} /></div>
          <div><p className="stat-label">{returnStats.total > 0 ? 'Total Purchases (less returns)' : 'Total Purchases'}</p><h2 className="stat-value stat-value-purple" style={{ '--len': formatCurrency(totalStats.total - returnStats.total).length }}>{formatCurrency(totalStats.total - returnStats.total)}</h2>
            {returnStats.total > 0 && <p className="text-muted" style={{ fontSize: '0.72rem', margin: 0 }}>{formatCurrency(totalStats.total)} bought, {formatCurrency(returnStats.total)} returned</p>}</div>
        </div>
        {/* v1.10.83 (#123) - what is still to pay on the bills shown. */}
        <div className="stat-card">
          <div className="stat-icon stat-icon-amber"><IndianRupee size={22} /></div>
          <div>
            <p className="stat-label">Owed to suppliers <HelpButton title="Owed to suppliers" doc="purchases#owed-to-suppliers" size={13} /></p>
            <h2 className="stat-value" style={{ color: totalStats.owed > 0.005 ? 'var(--danger)' : undefined, '--len': formatCurrency(totalStats.owed).length }}>{formatCurrency(totalStats.owed)}</h2>
            {/* v1.10.88 (#238) - opening balances of saved suppliers, not in the bills above. */}
            {openingOwed > 0.005 && <p className="text-muted" style={{ fontSize: '0.72rem', margin: 0 }} title="Saved suppliers' opening balances still to pay (Suppliers button)">plus {formatCurrency(openingOwed)} opening balances</p>}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-green"><ShoppingCart size={22} /></div>
          <div><p className="stat-label">GST (ITC Eligible)</p><h2 className="stat-value stat-value-green" style={{ '--len': formatCurrency(totalStats.tax - returnStats.tax).length }}>{formatCurrency(totalStats.tax - returnStats.tax)}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue"><ShoppingCart size={22} /></div>
          <div><p className="stat-label">Entries</p><h2 className="stat-value">{filtered.length}</h2></div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel p-4 mb-6">
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-box" style={{ maxWidth: '300px' }}>
            <Search size={16} className="search-icon" />
            <input type="text" placeholder="Search supplier, bill no., purchase no..." value={search}
              onChange={e => setSearch(e.target.value)} className="search-input" />
          </div>
          <select className="filter-select" value={fyFilter} onChange={e => setFyFilter(e.target.value)}>
            {/* v1.10.74 - '' already means no FY filter below. */}
            <option value="">All years</option>
            {fyOptions.map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
          </select>
          <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Payment status">
            <option value="">All bills</option>
            <option value="due">Unpaid / Partly paid</option>
            <option value="Paid">Paid</option>
          </select>
          {ccOn && <CostCentreFilter centres={centres} value={centreFilter} onChange={setCentreFilter} />}
          {(search || centreFilter || statusFilter) && (
            <button className="icon-btn icon-btn-red" onClick={() => { setSearch(''); setCentreFilter(''); setStatusFilter(''); }} title="Clear search" aria-label="Clear search"><X size={15} /></button>
          )}
        </div>
      </div>

      </>)}

      {/* Purchase Table */}
      {tab === 'bills' && (
      <div className="glass-panel">
        <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3>Purchase Records <HelpButton title="Purchase Records" doc="purchases#purchase-list" size={16} /></h3>
          {/* v1.10.86 - (#194) opens on the supplier searched for, when the list shows only one. */}
          {purchases.length > 0 && (
            <button type="button" className="btn btn-secondary" style={{ marginLeft: 'auto' }}
              title="A supplier's bills, payments and returns for a period, with what you still owe (PDF, print, WhatsApp, email)"
              onClick={() => setStatementFor(new Set(filtered.map(p => (p.supplierName || '').trim().toLowerCase())).size === 1 ? filtered[0].supplierName : '')}>
              <FileText size={15} /> Supplier statement
            </button>
          )}
          <TableExport title="Purchase register" filename="Purchases" landscape
            subtitle={ownerProfile?.businessName || ''}
            headers={REGISTER_HEADERS}
            rows={registerRows} />
        </div>
        {/* v1.10.88 - shows while bills are ticked. */}
        <BulkBar count={ticks.picked.length} onClear={ticks.clear} doc="purchases#tick-boxes">
          <button type="button" className="btn btn-secondary" style={bulkBtn} disabled={bulkBusy} onClick={bulkMarkPaid}
            title="Record a payment for the balance on each ticked bill (asks how they were paid)"><CheckCircle size={13} /> Mark paid</button>
          <TableExport title="Purchase register (ticked bills)" filename="Purchases-ticked" landscape
            subtitle={ownerProfile?.businessName || ''} headers={REGISTER_HEADERS} rows={registerRowsFor(ticks.picked)} />
          <button type="button" className="btn btn-secondary" style={{ ...bulkBtn, color: 'var(--danger)', borderColor: 'var(--danger)' }} disabled={bulkBusy} onClick={bulkDelete}
            title="Delete the ticked bills and take their stock back out (Undo brings them back)"><Trash2 size={13} /> Delete</button>
        </BulkBar>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <ShoppingCart size={48} />
            <p>{purchases.length === 0 ? 'No purchase bills recorded yet.' : 'No purchases match your filters.'}</p>
            {purchases.length === 0 && <button className="btn btn-primary" onClick={openAdd} title="Enter a bill you got from a supplier"><Plus size={18} /> Add Purchase Bill</button>}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: '800px' }}>
              <thead>
                <tr>
                  <TickAllTh ticks={ticks} label="Tick all the bills shown" />
                  <SortTh col="date" label="Date" sort={sort} onSort={toggleSort} />
                  <SortTh col="supplier" label="Supplier" sort={sort} onSort={toggleSort} />
                  <th>GSTIN</th>
                  <SortTh col="invoice" label="Bill no." sort={sort} onSort={toggleSort} />
                  <SortTh col="taxable" label="Taxable" style={{ textAlign: 'right' }} sort={sort} onSort={toggleSort} />
                  <SortTh col="tax" label="Tax" style={{ textAlign: 'right' }} sort={sort} onSort={toggleSort} />
                  <SortTh col="total" label="Total" style={{ textAlign: 'right' }} sort={sort} onSort={toggleSort} />
                  <SortTh col="balance" label="Balance due" style={{ textAlign: 'right' }} sort={sort} onSort={toggleSort} />
                  <SortTh col="status" label="Status" sort={sort} onSort={toggleSort} />
                  <th className="col-center col-sticky-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedPurchases.map(p => {
                  const t = calcPurchaseTotal(p.items, !!p.applyRoundOff);
                  const st = purchaseStatus(p);
                  const bal = purchaseBalance(p);
                  return (
                    <tr key={p.id}>
                      <TickTd ticks={ticks} id={p.id} label={`Tick bill ${p.invoiceNumber}`} />
                      <td className="text-muted">{p.date ? new Date(p.date).toLocaleDateString('en-IN') : ''}</td>
                      <td className="font-medium">{p.supplierName}</td>
                      <td className="text-muted" style={{ fontSize: '0.78rem' }}>{p.supplierGstin || '-'}</td>
                      {/* v1.10.87 (#194) - our purchase number under the supplier's (none on older bills). */}
                      <td><span className="invoice-badge">{p.invoiceNumber}</span>
                        {p.voucherNumber && <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 2, whiteSpace: 'nowrap' }} title="Purchase no.">{p.voucherNumber}</div>}</td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(t.taxable)}</td>
                      <td style={{ textAlign: 'right' }} className="text-muted">{formatCurrency(t.tax)}</td>
                      <td style={{ textAlign: 'right' }} className="font-bold">{formatCurrency(t.finalTotal)}</td>
                      <td style={{ textAlign: 'right', color: bal > 0.005 ? 'var(--danger)' : 'var(--text-muted)' }}>{bal > 0.005 ? formatCurrency(bal) : '-'}</td>
                      {/* v1.10.69 - requested (#71 item 3, @sangwanmail-eng):
                          "the Status column should have a drop-down option,
                          similar to the Status drop-down available on the
                          Dashboard." Marking a supplier bill paid took
                          opening it, changing one field and saving. */}
                      <td>
                        <select className="status-select"
                          value={st} aria-label={`Payment status of ${p.invoiceNumber}`}
                          style={{ background: PAYMENT_STATUS_COLORS[st].bg, color: PAYMENT_STATUS_COLORS[st].color, borderColor: PAYMENT_STATUS_COLORS[st].color + '44' }}
                          onChange={e => changePaymentStatus(p, e.target.value)}>
                          {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{PURCHASE_STATUS_LABEL[s]}</option>)}
                        </select>
                      </td>
                      <td className="col-sticky-actions">
                        <div className="table-actions">
                          {/* v1.10.30 — quick View modal (no download).
                              Modal has a Download PDF button inside for
                              users who do want the file. */}
                          {/* v1.10.86 - the same row buttons as every list: View · Edit · Payment · More. */}
                          <button className="icon-btn icon-btn-blue" onClick={() => setViewPurchase(p)} title="View details (no download)" aria-label={`View ${p.invoiceNumber}`}><Eye size={15} /></button>
                          <button className="icon-btn icon-btn-blue" onClick={() => openEdit(p)} title="Edit" aria-label={`Edit ${p.invoiceNumber}`}><Edit3 size={15} /></button>
                          {/* v1.10.83 (#123) - record / see payments to the supplier. */}
                          <button className="icon-btn icon-btn-green" onClick={() => setPayPurchase(p)} title={st === 'Paid' ? 'Payment history' : 'Payment to supplier'} aria-label={`Payment for ${p.invoiceNumber}`}><IndianRupee size={15} /></button>
                          <ActionsMenu label={`More actions for ${p.invoiceNumber}`} items={[
                            // v1.10.85 (#168) - send goods back: a debit note against this bill.
                            // v1.10.86 - in More, with its words (the arrow icon read as Undo).
                            { label: 'Return to supplier (debit note)', icon: RotateCcw, onClick: () => setReturnBill(p), hidden: !canReturn(p) },
                            { label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => handleDelete(p.id) },
                          ]} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 'bold', borderTop: '2px solid var(--border)' }}>
                  <td colSpan={5}>Total</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(totalStats.taxable)}</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(totalStats.tax)}</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(totalStats.total)}</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(totalStats.owed)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
