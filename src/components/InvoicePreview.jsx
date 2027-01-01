import React, { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import QRCode from 'qrcode';
import SignatureImages from './SignatureImages';
import DOMPurify from 'dompurify';
import '../styles/compactGstInvoice.css';
import { sectionPrint, numberToWords, printedSubtotal, formatCurrency, INVOICE_TYPES, getCountryConfig, CURRENCY_NAMES, formatExchangeRateLine, getAccountById, getPaperSize, resolveLineDiscount, splitRowsGst, htmlHasText, splitNumberedTerms, invoiceOptionOn, signatureBlockOn, DEFAULT_DECLARATION, filledOrderDetails, printFieldsOf, formatShortDate, isModuleEnabled, getStateCode, COUNTRIES, printsCopies, partyLabelFor, freeQtyOf, serialText, lineFieldsText, roundQty } from '../utils';
import { getEnabledModules } from '../store';
import { getPrintSettings, getLabel, formatCurrencyEx, formatDate, formatDateTime } from '../utils/printSettings';
import InvoiceGridLayout, { HsnSummaryTable } from './InvoiceGridLayout';
import { exportDeclaration } from '../utils/lut';
import { purposeCodeText } from '../utils/purposeCodes';
import { sizeLabel, sizePieces, lineSqft, sizeHasDims, rftLabel } from '../utils/glass';
import { fitItemTable } from '../utils/invoiceFit';
import { itemTextStyle } from '../utils/itemText';
import { paidByText, invoicePaidLine } from '../utils/clientLedger';
import { batchNote, expiryText, BATCH_MODULE } from '../utils/batches';
import { clientPan, validPan } from '../utils/tdsRules';
import { amountStillDue } from '../utils/splitPayment';

// v1.10.36 — Optional `previewOnly` prop suppresses the internal
// `id="invoice-preview"`. The parent's on-screen preview keeps the id
// (needed by the @media print CSS rules in index.css:1258 for the
// A4 window.print fallback path); the PrintPreviewModal's *second*
// instance renders with previewOnly=true so it doesn't create a
// duplicate id on the page — HTML-invalid + could confuse getElementById
// lookups.
const InvoicePreview = React.forwardRef(({ profile: profileProp, client, details, items, totals, invoiceType = 'tax-invoice', customTerms, customNotes, extraSections = [], options = {}, previewOnly = false, cancelled = false, einvoice = null, madeAt = null, payments = null }, ref) => {
  // v1.10.76 - the business profile can still be loading on the first render
  // (a page refresh while editing an invoice), and reading a bank field from
  // null blanked the whole app. Empty until it arrives.
  const profile = profileProp || {};
  // v1.10.86 (#188) - the item table steps down to a tighter size when its
  // columns need more room than the sheet has (see utils/invoiceFit.js).
  const sheetRef = useRef(null);
  const setSheetRef = useCallback((el) => {
    sheetRef.current = el;
    if (typeof ref === 'function') ref(el); else if (ref) ref.current = el;
  }, [ref]);
  useLayoutEffect(() => { fitItemTable(sheetRef.current); });
  // Interstate detection must match InvoiceGenerator.jsx — it honours
  // details.placeOfSupply (POS override) and client.isSEZ (SEZ supplies
  // are always interstate regardless of physical state). Without this
  // the totals block could show IGST while the item table showed
  // CGST+SGST for the same bill (POS override or SEZ client).
  //
  // Cheapest correct signal: totals.igst > 0 means the computation upstream
  // routed the tax as IGST — so trust that, and fall back to the state
  // comparison only if totals aren't populated (e.g. legacy JSON with no
  // igst field).
  const businessState = profile?.state?.trim().toLowerCase();
  const clientState = client?.state?.trim().toLowerCase();
  //
  // v1.10.66 (#61) — the tax engine's own decision now wins. computeInvoiceTotals
  // records `isInterstate` beside the amounts it produced, and every row below
  // has to describe THOSE amounts. The name comparison further down could
  // disagree with the engine — a Delhi client supplied in Punjab, say — and the
  // invoice then printed "IGST ₹0.00" above a total that really held CGST +
  // SGST. The comparison survives only for invoices saved before the flag.
  const isInterstate = typeof totals?.isInterstate === 'boolean'
    ? totals.isInterstate
    : ((typeof totals?.igst === 'number' && totals.igst > 0)
      || !!client?.isSEZ
      || (details?.placeOfSupply && businessState && details.placeOfSupply.toLowerCase() !== businessState)
      || (businessState && clientState && businessState !== clientState));
  const typeConfig = INVOICE_TYPES[invoiceType] || INVOICE_TYPES['tax-invoice'];
  // Seller's country drives tax label (GST / VAT / SST / MwSt etc.) and bank label.
  const sellerCC = getCountryConfig(profile?.country);
  const isIndia = (profile?.country || 'India') === 'India';
  const taxLabel = sellerCC.taxLabel || 'GST';

  // Resolve the payment account once per render. Falls back to the synthesised
  // legacy account (built from flat profile bank fields) when no array exists,
  // so v1.4.3 invoices render byte-identical with no `selectedAccountId`.
  // v1.10.18 — Prefer options.paymentAccountSnapshot when present. That's the
  // frozen-at-save-time copy of the account details, so editing a bank in
  // Settings after the invoice was made no longer rewrites the invoice's
  // displayed bank. Old invoices without the snapshot (pre-v1.10.18) fall
  // through to the live profile lookup — legacy behaviour preserved.
  const account = options.paymentAccountSnapshot || getAccountById(profile, options.selectedAccountId);
  const showAccountLabel = options.showAccountLabel === true;

  // Options with defaults. Each toggle defaults to ON so old invoices keep rendering as
  // before; users opt INTO hiding fields via Customize.
  const opt = (key, fallback = true) => options[key] !== undefined ? options[key] : fallback;
  const showGST = opt('showGST', typeConfig.showGST);
  // v1.10.84 (#152) - hides only the per-line tax columns; GST is still
  // charged and shown in the totals. showGST is what turns GST off.
  const showTaxCols = showGST && opt('showTaxColumns');
  const rateBeforeTax = opt('rateBeforeTax', false); // #164, see lineCalc
  // v1.10.84 (#140) - size lines (glass, mirror) add Size and SQFT columns; the
  // Qty column then shows their pieces. NA lines (#143) print "-".
  const hasSize = (items || []).some((i) => i.size);
  // v1.10.90 (#276, #277) - a Free column next to Qty, only when a line has free units.
  const hasFree = (items || []).some((i) => freeQtyOf(i) > 0);
  const freeText = (item) => (freeQtyOf(item) > 0 ? roundQty(freeQtyOf(item)) : '-');
  const printedQty = (item) => (item.size ? sizePieces(item)
    : item.rft ? rftLabel(item) // v1.10.85 - "19.5 sqft" / "27 rft"
    : item.unit === 'NA' ? '-'
      : `${item.quantity}${showItemUnit && item.unit ? ` ${item.unit}` : ''}`);
  const showState = opt('showState');
  const showGSTIN = opt('showGSTIN');
  const showPlaceOfSupply = opt('showPlaceOfSupply', showGST);
  const showHSN = opt('showHSN');
  // v1.10.86 - (#189, #192) MRP column, off unless chosen. Information only:
  // the rate, tax and totals never use it.
  const showMRP = opt('showMRP', false);
  const mrpText = (item) => (Number(item.mrp) > 0 ? fmt(Number(item.mrp)) : '-');
  // v1.10.88 (#229) - Batch and Exp. columns: only with Batch and expiry on
  // (Settings -> Features) and a line that has a batch; Customise can hide them.
  const showBatch = opt('showBatch') && isModuleEnabled(BATCH_MODULE, getEnabledModules()) && (items || []).some((i) => i.batch || i.expiry);
  const showDiscount = opt('showDiscount');
  const showBankDetails = opt('showBankDetails');
  // v1.10.83 - Settings → Features → UPI QR code off hides it on every invoice.
  const showUPI = opt('showUPI') && isModuleEnabled('upiQr', getEnabledModules());
  const showLogo = opt('showLogo');
  // v1.10.70 - requested (#72, @sangwanmail-eng). OFF unless chosen: most
  // invoices are signed, and this line would contradict a signature.
  const showSystemGeneratedNote = opt('showSystemGeneratedNote', false);
  const showSignatoryText = opt('showSignatoryText');
  const showTerms = opt('showTerms');
  const showNotes = opt('showNotes');
  const showAmountWords = opt('showAmountWords');
  const showDueDate = opt('showDueDate');
  const showItemQty = opt('showItemQty');
  const showItemUnit = opt('showItemUnit');
  const showRateColumn = opt('showRateColumn');
  const showSubtotal = opt('showSubtotal');
  // Header / client meta — default ON
  const showBusinessName = opt('showBusinessName');
  const showBusinessAddress = opt('showBusinessAddress');
  const showBusinessPhone = opt('showBusinessPhone');
  const showBusinessEmail = opt('showBusinessEmail');
  const showClientAddress = opt('showClientAddress');
  const showClientPhone = opt('showClientPhone');
  const showClientEmail = opt('showClientEmail');
  const showInvoiceNumber = opt('showInvoiceNumber');
  const showInvoiceDate = opt('showInvoiceDate');
  const customTitle = options.customTitle || typeConfig.title;
  // v1.10.66 (#62) — Rule 46(p) of the CGST Rules: a tax invoice has to state
  // whether tax is payable on reverse charge. The notice under the totals only
  // appears for "Yes", so an ordinary invoice never said "No" at all. Credit
  // notes carry the same flag, which GSTR-1 reports for them.
  // v1.10.88 (#246) - Customise -> "Reverse charge line" (on unless turned
  // off) hides the line only while it would say No; Yes always prints.
  const showReverseChargeLine = isIndia && showGST && (invoiceType === 'tax-invoice' || invoiceType === 'credit-note')
    && (!!options.reverseCharge || opt('showReverseChargeLine'));
  const reverseChargeText = options.reverseCharge ? 'Yes' : 'No';
  // v1.10.88 (#180) - 2025 Act s.397(2)(h): with TCS collected, the buyer's
  // PAN goes on the bill ("not given" explains the higher no-PAN rate).
  // Empty on every bill without TCS, so those print exactly as before.
  const tcsPanText = Number(totals?.tcsAmount) > 0
    ? `PAN: ${validPan(clientPan(client)) ? clientPan(client) : 'not given'}` : null;
  // v1.10.83 - Rule 46 endorsement on an export / SEZ invoice: under LUT
  // (no IGST, with the LUT's ARN) or on payment of IGST. '' otherwise.
  // v1.10.84 - Customize → "Export / LUT declaration" can hide it (on unless turned off).
  const exportDecl = opt('showExportDeclaration') ? exportDeclaration({ profile, client, details, totals, options, showGST }) : null;
  const currencySymbol = options.currency || 'INR';
  // v1.10.83 - a services invoice carries SAC codes only.
  const hsnHeader = (options.invoiceMode || 'goods') === 'services' ? 'SAC' : 'HSN/SAC';
  // v1.10.83 - a client abroad: their own tax ID label (VAT number, EIN...)
  // and country are printed, and an export's place of supply is outside
  // India (GST code 96), not the client's state.
  const clientCountry = String(client?.country || '').trim();
  const clientAbroad = !!clientCountry && clientCountry !== (profile?.country || 'India');
  const clientTaxIdLabel = getCountryConfig(clientAbroad ? clientCountry : profile?.country).taxIdLabel;
  const isExportSupply = isIndia && clientAbroad && !getStateCode(String(details?.placeOfSupply || '').trim());
  const placeOfSupplyText = isExportSupply ? `Outside India (${clientCountry})` : (details?.placeOfSupply || client?.state || '');
  // The invoice in the business's own currency: "1 USD = 84.1000 INR", plus the
  // rupee total when Print Settings → Dual currency display is on.
  const baseCurrency = sellerCC.currency;
  const exchangeRateLine = options.exchangeRate && currencySymbol !== baseCurrency
    ? formatExchangeRateLine(currencySymbol, options.exchangeRate, baseCurrency, getPrintSettings().dualCurrencyEnabled ? totals.total : null)
    : '';
  // A PayPal / Wise / Payoneer link on the payment account, printed on
  // invoices in a foreign currency (UPI cannot take one).
  const paymentLink = currencySymbol !== baseCurrency ? String(account?.paymentLink || '').trim() : '';
  // The RBI purpose code a client abroad quotes on the transfer: the invoice's
  // own, else the payment account's.
  const purposeCode = clientAbroad || currencySymbol !== baseCurrency ? String(options.purposeCode || account?.purposeCode || '').trim() : '';

  // v1.10.4 — Single read of print settings per render. Prior code
  // called getPrintSettings() at 6 different points, each hitting
  // localStorage.getItem + JSON.parse. Multiplied by every keystroke
  // in InvoiceGenerator (which rerenders the preview), this was a
  // measurable hot spot. Now: one lookup + downstream aliases keep
  // JSX shape untouched.
  const _ps = getPrintSettings();
  const signImages = { sigImg: profile?.signature || (_ps.signatureShow !== false ? _ps.signatureImage : null), stampImg: profile?.stamp || null };
  const showSignature = signatureBlockOn(options, !!(signImages.sigImg || signImages.stampImg));
  // Room (px; 794 px = 210 mm) to leave above the e-invoice block so the
  // PDF's copy label (drawn 4-10 mm from the top) does not cover its QR code.
  const copyLabelGap = _ps.multiCopyEnabled && Number(_ps.multiCopyCount) > 1 && printsCopies(invoiceType) // v1.10.90 (#308)
    ? Math.max(0, Math.round((12 - (Number(_ps.marginTop) || 0)) * 3.78 / Math.max(0.5, Number(_ps.pdfFontScale) || 1)))
    : 0;

  // Print Settings -> Formatting (number grouping, decimals, symbol position,
  // date format) was saved but never used on the invoice. The defaults keep
  // the formatting the invoice always had.
  const fmt = (amount) => {
    if ((_ps.numberFormat && _ps.numberFormat !== 'indian') || Number(_ps.decimalPlaces ?? 2) !== 2 || _ps.currencyPosition === 'after') {
      return formatCurrencyEx(amount, currencySymbol, _ps);
    }
    if (currencySymbol === 'INR') return formatCurrency(amount);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencySymbol, minimumFractionDigits: 2 }).format(amount || 0);
  };
  const fmtDate = (value) => formatDate(value, _ps);
  // v1.10.87 (#230) - "Date & time" the invoice was made, off unless chosen.
  // madeAt: the saved bill's createdAt (a new one: now); none on older bills.
  const madeAtText = opt('showTime', false) && madeAt ? formatDateTime(madeAt, _ps) : '';

  // Aliases for the different callsites below; all point to the same
  // object so they stay in sync.
  const _ps_dc = _ps;
  // v1.9.3 — same settings alias used by getLabel() calls throughout the JSX
  const _ps_labels = _ps_dc;
  // v1.10.74 - "Total Due" follows the label language; English keeps "Total Due" (preset says "Total").
  const _totalLabel = getLabel(_ps_labels, 'total');
  // v1.10.90 (#318) - once money is received: Paid (how) and Balance due
  // under the total, and a fully paid invoice says "Total", not "Total Due".
  const paidLine = invoiceType !== 'credit-note' && opt('showPaidBy') ? invoicePaidLine(payments, totals) : null;
  const totalDueLabel = _totalLabel === 'Total' && !(paidLine && paidLine.balance <= 0.005) ? 'Total Due' : _totalLabel;
  // v1.10.90 (#308) - a quotation, proforma, order or challan is not a bill:
  // "QUOTATION FOR", "PREPARED FOR"... A label typed in Print & PDF still wins.
  const partyLabel = partyLabelFor(invoiceType);
  const billToLabel = !_ps_labels.labelBillTo && partyLabel ? partyLabel.toUpperCase() : getLabel(_ps_labels, 'billTo');
  const dualCurrencyOn = _ps_dc.dualCurrencyEnabled && currencySymbol === 'INR' && _ps_dc.dualCurrencyCode && Number(_ps_dc.dualCurrencyRate) > 0;
  const fmtDualSecondary = (amount) => {
    if (!dualCurrencyOn || _ps_dc.dualCurrencyPosition !== 'below') return '';
    const secondary = (Number(amount) || 0) / Number(_ps_dc.dualCurrencyRate);
    return '≈ ' + new Intl.NumberFormat('en-US', { style: 'currency', currency: _ps_dc.dualCurrencyCode, minimumFractionDigits: 2 }).format(secondary);
  };

  const amountInWords = (num) => {
    if (currencySymbol === 'INR') return numberToWords(num);
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const convert = (n) => {
      if (n === 0) return 'Zero';
      let result = '';
      if (n >= 1000000) { result += convert(Math.floor(n / 1000000)) + ' Million '; n %= 1000000; }
      if (n >= 1000) { result += convert(Math.floor(n / 1000)) + ' Thousand '; n %= 1000; }
      if (n >= 100) { result += a[Math.floor(n / 100)] + ' Hundred '; n %= 100; }
      if (n >= 20) { result += b[Math.floor(n / 10)] + ' '; if (n % 10) result += a[n % 10] + ' '; }
      else if (n > 0) { result += a[n] + ' '; }
      return result.trim();
    };
    const names = CURRENCY_NAMES[currencySymbol] || { major: currencySymbol, minor: 'Cents' };
    const rounded = Math.round(num * 100) / 100;
    const whole = Math.floor(rounded);
    const cents = Math.round((rounded - whole) * 100);
    let result = convert(whole) + ' ' + names.major;
    if (cents > 0) result += ' and ' + convert(cents) + ' ' + names.minor;
    return result + ' Only';
  };

  const [qrDataUrl, setQrDataUrl] = useState('');

  // Generate UPI QR code. The VPA now comes from the selected payment account
  // (so switching account swaps both bank block + QR), with fallback to the
  // legacy flat profile.upiId for invoices that pre-date multi-account support.
  const upiId = account?.upiId || profile?.upiId || '';
  // The QR asks for what the client actually pays: the total less any TDS
  // they deduct (Net Receivable), not the full total.
  // v1.10.90 (#284) - less what is already paid (a part in cash at billing,
  // earlier part payments): the QR asks only for the rest; none once paid.
  const upiAmount = amountStillDue(totals, payments);
  useEffect(() => {
    if (!showUPI || !upiId || !(upiAmount > 0) || currencySymbol !== 'INR') {
      setQrDataUrl('');
      return;
    }
    const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(profile?.businessName || '')}&am=${upiAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Payment for ${details?.invoiceNumber || 'Invoice'}`)}`;
    QRCode.toDataURL(upiUrl, { width: 120, margin: 1, errorCorrectionLevel: 'M' })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [showUPI, upiId, profile?.businessName, upiAmount, details?.invoiceNumber, currencySymbol]);

  // v1.10.83 (#111) - an invoice with an IRN prints the IRN, Ack No, Ack Date
  // and a QR code of the portal's Signed QR Code: that is what makes the
  // printed e-invoice valid. Made synchronously (the callback form of
  // toDataURL runs at once), so a PDF captured right after render has it.
  const einv = einvoice?.irn ? einvoice : null;
  const irnQr = useMemo(() => {
    let url = '';
    if (einv?.signedQr) QRCode.toDataURL(einv.signedQr, { errorCorrectionLevel: 'L', margin: 1, width: 360 }, (err, u) => { url = err ? '' : u; });
    return url;
  }, [einv?.signedQr]);

  const accentColors = {
    'tax-invoice': '#1e40af',
    'proforma': '#7c3aed',
    'bill-of-supply': '#0f766e',
    'credit-note': '#be123c',
  };
  // v1.9.14 — When userColorsEnabled is on, pdfAccent MUST feed the
  // header-block background too.
  // v1.10.4 — reuses `_ps` from top of function (was a fresh
  // getPrintSettings() call — one of 6 in this render).
  const accent = options.accentColor
    || (_ps.userColorsEnabled && _ps.pdfAccent)
    || accentColors[invoiceType]
    || accentColors['tax-invoice'];
  // v1.9.1 — template style. Priority: per-invoice options.pdfStyle → app-wide
  // printSettings.pdfTemplate → 'classic' fallback. Also accept the new
  // "corporate" and "minimalist" values that map to existing render paths
  // with slight tweaks (colour tint + spacing) applied via CSS class.
  const pdfStyleRaw = options.pdfStyle || _ps.pdfTemplate || 'classic';
  const pdfStyle = ['corporate', 'minimalist'].includes(pdfStyleRaw)
    ? (pdfStyleRaw === 'corporate' ? 'classic' : 'minimal')
    : pdfStyleRaw;
  const pdfStyleVariant = pdfStyleRaw; // full value for CSS class targeting
  const isCompactGst = pdfStyleRaw === 'compact-gst';
  const hsnTitle = isCompactGst && hsnHeader !== 'SAC' ? <>HSN<br />/SAC</> : hsnHeader;
  // Its own line in the Compact GST header; the due date has its own line too.
  const compactPaymentTerms = isCompactGst && !(_ps.letterheadEnabled && _ps.letterheadHideHeader && (_ps.letterheadImage || _ps.letterheadOnPaper)) ? String(details?.paymentTerms || '').trim() : '';

  // Check if any item has discount
  // v1.10.85 (#190) - or a part of a whole-bill discount taken before GST, so
  // Qty x Rate - Disc. = Amount on every line.
  const hasAnyDiscount = showDiscount && items.some(item => (item.discount || 0) > 0 || (item.billDiscShare || 0) > 0);
  // v1.10.85 (#190) - the before-GST bill discount is inside totalDiscount;
  // printed on its own line, the line discounts on theirs.
  const tradeDisc = Number(totals?.billDiscountBeforeGst) || 0;
  const lineDisc = Math.round(((Number(totals?.totalDiscount) || 0) - tradeDisc) * 100) / 100;
  const tradeDiscLabel = `Trade discount (before GST)${totals?.invoiceDiscountType === 'percent' && totals?.invoiceDiscountValue > 0 ? ` (${totals.invoiceDiscountValue}%)` : ''}`;

  // v1.10.73 - one per-line calculation for every design, the item table and
  // the HSN/SAC summary, so they can never disagree with each other.
  // v1.10.29 - resolveLineDiscount respects discountType + discountBase, as
  // computeInvoiceTotals does for the totals.
  const lineCalc = (item) => {
    const inclusive = totals.taxInclusive && showGST;
    const discount = resolveLineDiscount(item, inclusive || !showGST);
    const grossAfterDiscount = Math.max(0, (Number(item.quantity) || 0) * (Number(item.rate) || 0) - discount);
    const rate = Number(item.taxPercent) || 0;
    const taxable = inclusive ? grossAfterDiscount / (1 + rate / 100) : grossAfterDiscount;
    const typedRate = Number(item.rate) || 0;
    // Zero-rated under a LUT: no tax, so the line prints 0% and no tax.
    if (totals.lutZeroRated) return { discount, taxable: grossAfterDiscount, tax: 0, rate: 0, shownRate: typedRate, shownDiscount: discount };
    const tax = !showGST ? 0 : (inclusive ? grossAfterDiscount - taxable : taxable * rate / 100);
    // v1.10.84 (#164) - "Print rates before GST": with prices that include
    // tax, the Rate (and Disc.) columns print the amount before GST, so
    // Qty x Rate - Disc. = Amount. Printing only: the totals are unchanged.
    const exTax = inclusive && rateBeforeTax ? 1 + rate / 100 : 1;
    return { discount, taxable, tax, rate, shownRate: typedRate / exTax, shownDiscount: discount / exTax };
  };
  // v1.10.88 - invoices with the exact split (totals.exactSplit, from
  // invoiceOptions.gstSplit 2): each row's CGST and SGST / UTGST comes from
  // splitRowsGst, so the item table and the HSN summary add up to the totals
  // block to the paisa. Older invoices keep tax / 2 per row, as they printed.
  // The row's tax is worked out as computeInvoiceTotals does (taxable x rate).
  const rowGst = totals?.exactSplit && showGST && isIndia && !isInterstate
    ? splitRowsGst(items.map((item) => { const l = lineCalc(item); return l.tax ? l.taxable * l.rate / 100 : 0; }))
    : null;
  // v1.10.88 (#253) - "Total incl. GST" column, off unless chosen: the line's
  // taxable value + its GST (rowGst's exact CGST + SGST when the invoice has
  // them) + cess, each rounded as computeInvoiceTotals rounds them. Not with
  // reverse charge, where the buyer pays the GST, not the bill.
  const showTotalInclGst = showGST && opt('showTotalInclGst', false) && !options.reverseCharge;
  const compactTaxColumns = showTaxCols ? (isIndia && !isInterstate ? 4 : 2) : 0;
  const compactColumnWeights = [
    4,
    0,
    ...(showHSN ? [8] : []),
    ...(showBatch ? [6, 6] : []),
    ...(hasSize ? [7] : []),
    ...(showItemQty ? [6] : []),
    ...(hasFree ? [5] : []),
    ...(hasSize ? [7] : []),
    ...(showMRP ? [8] : []),
    ...(showRateColumn ? [8] : []),
    ...(hasAnyDiscount ? [7] : []),
    ...Array.from({ length: compactTaxColumns }, (_, i) => i % 2 ? 8 : 6),
    12,
    ...(showTotalInclGst ? [12] : []),
  ];
  const compactFixedWidth = compactColumnWeights.reduce((sum, weight) => sum + weight, 0);
  const compactWidthScale = Math.max(1, compactFixedWidth / 84);
  const compactDescriptionWidth = 100 - compactColumnWeights.reduce((sum, weight) => sum + (weight ? weight / compactWidthScale : 0), 0);
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const lineInclGst = (item, i) => {
    const l = lineCalc(item);
    const tax = rowGst ? rowGst[i].cgst + rowGst[i].sgst : l.tax;
    const cess = totals.lutZeroRated ? 0 : l.taxable * (Number(item.cessPercent) || 0) / 100;
    return r2(r2(l.taxable) + r2(tax) + r2(cess));
  };
  const inclTh = (rowSpan) => showTotalInclGst && <th className="inv-th inv-th-right" rowSpan={rowSpan}>Total incl. GST</th>;
  // HSN/SAC-wise tax summary (Tally's table under the items). A line counts
  // if it has an HSN/SAC or carries tax; untaxed reimbursements without a
  // code (fuel, courier) are left out, as Tally does.
  const hsnRows = (() => {
    const map = new Map();
    for (const [i, item] of items.entries()) {
      const l = lineCalc(item);
      if (!item.hsn && !(l.tax > 0)) continue;
      const k = `${item.hsn || ''}|${l.rate}`;
      const r = map.get(k) || { hsn: item.hsn || '', rate: l.rate, taxable: 0, tax: 0 };
      r.taxable += l.taxable; r.tax += l.tax;
      if (rowGst) { r.cgst = (r.cgst || 0) + rowGst[i].cgst; r.sgst = (r.sgst || 0) + rowGst[i].sgst; }
      map.set(k, r);
    }
    return [...map.values()];
  })();
  const pdfStyleForOptions = pdfStyleRaw;
  const showHsnSummary = showGST && invoiceOptionOn(options, 'showHsnSummary', pdfStyleForOptions);
  const showTaxInWords = showGST && invoiceOptionOn(options, 'showTaxInWords', pdfStyleForOptions);
  const showDeclaration = invoiceOptionOn(options, 'showDeclaration', pdfStyleForOptions);
  const showCustomerSeal = invoiceOptionOn(options, 'showCustomerSeal', pdfStyleForOptions);
  const declarationText = options.declarationText ?? DEFAULT_DECLARATION;
  const totalTax = Number(totals.totalTaxAmount) || ((totals.cgst || 0) + (totals.sgst || 0) + (totals.utgst || 0) + (totals.igst || 0) + (totals.cess || 0));
  // v1.10.90 (#321) - an export prints the business's IEC with its export details.
  const exportIec = isExportSupply ? String(profile?.iecCode || '').trim() : '';
  const orderDetails = filledOrderDetails(details || {}, { iec: exportIec }).filter((f) => !(compactPaymentTerms && f.key === 'paymentTerms'));
  // v1.10.90 - the client's Your fields, kept on the invoice when it was saved; printed under Bill to.
  const clientFields = printFieldsOf(client);

  // Header renderers per style
  const renderModernHeader = () => (
    <>
      <div style={{ background: accent, padding: '1.5rem 2rem', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          {showLogo && profile?.logo && (
            <img src={profile.logo} alt="Logo" style={{ maxHeight: `${profile.logoHeight || 48}px`, maxWidth: '180px', objectFit: 'contain', marginBottom: '0.5rem', display: 'block', filter: 'brightness(0) invert(1)' }} />
          )}
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, letterSpacing: '0.08em' }}>{customTitle}</h1>
          {/* v1.10.90 - every design says it is not a tax invoice (Modern said only the second half). */}
          {invoiceType === 'proforma' && (
            <p style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.85)', fontStyle: 'italic', margin: '0.25rem 0 0' }}>This is not a tax invoice. For estimation purposes only.</p>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          {showBusinessName && <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.25rem' }}>{profile?.businessName || 'Your Business'}</h2>}
          <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.6 }}>
            {showBusinessAddress && profile?.address && <p style={{ margin: 0 }}>{profile.address}</p>}
            {showBusinessAddress && (profile?.city || profile?.pin) && <p style={{ margin: 0 }}>{[profile.city, profile.pin].filter(Boolean).join(' - ')}</p>}
            {showState && profile?.state && <p style={{ margin: 0 }}>{profile.state}</p>}
            {showGSTIN && profile?.gstin && <p style={{ margin: 0 }}>{getCountryConfig(profile?.country).taxIdLabel}: {profile.gstin}</p>}
            {profile?.drugLicence && <p style={{ margin: 0 }}>DL No: {profile.drugLicence}</p>}
            {showBusinessEmail && profile?.email && <p style={{ margin: 0 }}>{profile.email}</p>}
            {showBusinessPhone && profile?.phone && <p style={{ margin: 0 }}>Ph: {profile.phone}</p>}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 2rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.78rem' }}>
          {showInvoiceNumber && <span><strong style={{ color: '#64748b' }}>No.</strong> {details?.invoiceNumber}</span>}
          {showInvoiceDate && <span><strong style={{ color: '#64748b' }}>Date</strong> {details?.invoiceDate ? fmtDate(details.invoiceDate) : ''}</span>}
          {madeAtText && <span><strong style={{ color: '#64748b' }}>Date &amp; time</strong> {madeAtText}</span>}
          {showDueDate && details?.dueDate && <span><strong style={{ color: '#64748b' }}>Due</strong> {fmtDate(details.dueDate)}</span>}
          {showReverseChargeLine && <span><strong style={{ color: '#64748b' }}>Reverse Charge</strong> {reverseChargeText}</span>}
        </div>
        {invoiceType === 'credit-note' && details?.originalInvoiceRef && (
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Against: <strong style={{ color: '#334155' }}>{details.originalInvoiceRef}</strong></span>
        )}
      </div>
    </>
  );

  const renderMinimalHeader = () => (
    <div style={{ padding: '2rem 2rem 1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
        <div>
          {showLogo && profile?.logo && (
            <img src={profile.logo} alt="Logo" style={{ maxHeight: `${profile.logoHeight || 48}px`, maxWidth: '180px', objectFit: 'contain', marginBottom: '0.5rem', display: 'block' }} />
          )}
          {showBusinessName && <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>{profile?.businessName || 'Your Business'}</h2>}
          <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.6, marginTop: '0.25rem' }}>
            {showBusinessAddress && profile?.address && <p style={{ margin: 0 }}>{profile.address}</p>}
            {showBusinessAddress && (profile?.city || profile?.pin) && <p style={{ margin: 0 }}>{[profile.city, profile.pin].filter(Boolean).join(' - ')}</p>}
            {showState && profile?.state && <p style={{ margin: 0 }}>{profile.state}</p>}
            {showGSTIN && profile?.gstin && <p style={{ margin: 0 }}>{getCountryConfig(profile?.country).taxIdLabel}: {profile.gstin}</p>}
            {profile?.drugLicence && <p style={{ margin: 0 }}>DL No: {profile.drugLicence}</p>}
            {showBusinessEmail && profile?.email && <p style={{ margin: 0 }}>{profile.email}</p>}
            {showBusinessPhone && profile?.phone && <p style={{ margin: 0 }}>Ph: {profile.phone}</p>}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: accent, margin: '0 0 0.5rem', letterSpacing: '0.05em' }}>{customTitle}</h1>
          <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.8 }}>
            {showInvoiceNumber && <p style={{ margin: 0 }}>{details?.invoiceNumber}</p>}
            {showInvoiceDate && <p style={{ margin: 0 }}>{details?.invoiceDate ? fmtDate(details.invoiceDate) : ''}</p>}
            {madeAtText && <p style={{ margin: 0 }}>Date &amp; time: {madeAtText}</p>}
            {showDueDate && details?.dueDate && <p style={{ margin: 0 }}>Due: {fmtDate(details.dueDate)}</p>}
            {showReverseChargeLine && <p style={{ margin: 0 }}>Reverse Charge: {reverseChargeText}</p>}
            {/* v1.10.74 - Classic and Modern print the credit note's original invoice; Minimal dropped it. */}
            {invoiceType === 'credit-note' && details?.originalInvoiceRef && <p style={{ margin: 0 }}>Against Invoice: {details.originalInvoiceRef}</p>}
          </div>
        </div>
      </div>
      {invoiceType === 'proforma' && (
        <p style={{ fontSize: '0.7rem', color: '#475569', fontStyle: 'italic', margin: '0 0 0.5rem' }}>This is not a tax invoice. For estimation purposes only.</p>
      )}
      <div style={{ borderBottom: `1.5px solid ${accent}`, marginBottom: '0' }} />
    </div>
  );

  const renderClassicHeader = () => (
    <>
      <div style={{ height: '6px', background: `linear-gradient(90deg, ${accent}, ${accent}cc, ${accent}88)` }} />
      <div className="inv-header">
        <div className="inv-header-left">
          {showLogo && profile?.logo && (
            <img src={profile.logo} alt="Logo" style={{ maxHeight: `${profile.logoHeight || 48}px`, maxWidth: '180px', objectFit: 'contain', marginBottom: '0.75rem', display: 'block' }} />
          )}
          <h1 className="inv-title" style={{ color: accent }}>{customTitle}</h1>
          {invoiceType === 'proforma' && (
            <p style={{ fontSize: '0.7rem', color: '#475569', fontStyle: 'italic', marginBottom: '0.75rem' }}>This is not a tax invoice. For estimation purposes only.</p>
          )}
          {invoiceType === 'credit-note' && details?.originalInvoiceRef && (
            <p style={{ fontSize: '0.75rem', color: '#475569', marginBottom: '0.75rem' }}>Against Invoice: <strong style={{ color: '#334155' }}>{details.originalInvoiceRef}</strong></p>
          )}
          <div className="inv-meta">
            {showInvoiceNumber && <div className="inv-meta-row"><span className="inv-meta-label">No.</span><span className="inv-meta-value">{details?.invoiceNumber}</span></div>}
            {showInvoiceDate && <div className="inv-meta-row"><span className="inv-meta-label">Date</span><span className="inv-meta-value">{details?.invoiceDate ? fmtDate(details.invoiceDate) : ''}</span></div>}
            {madeAtText && <div className="inv-meta-row"><span className="inv-meta-label">Date &amp; time</span><span className="inv-meta-value">{madeAtText}</span></div>}
            {showDueDate && details?.dueDate && (
              <div className="inv-meta-row"><span className="inv-meta-label">Due Date</span><span className="inv-meta-value">{fmtDate(details.dueDate)}</span></div>
            )}
            {showReverseChargeLine && (
              <div className="inv-meta-row"><span className="inv-meta-label">Reverse Charge</span><span className="inv-meta-value">{reverseChargeText}</span></div>
            )}
          </div>
        </div>
        <div className="inv-header-right">
          {showBusinessName && <h2 className="inv-business-name">{profile?.businessName || 'Your Business'}</h2>}
          <div className="inv-business-details">
            {showBusinessAddress && profile?.address && <p>{profile.address}</p>}
            {showBusinessAddress && (profile?.city || profile?.pin) && <p>{[profile.city, profile.pin].filter(Boolean).join(' - ')}</p>}
            {showState && profile?.state && <p>{profile.state}</p>}
            {showGSTIN && profile?.gstin && <p>{getCountryConfig(profile?.country).taxIdLabel}: <strong>{profile.gstin}</strong></p>}
            {profile?.drugLicence && <p>DL No: <strong>{profile.drugLicence}</strong></p>}
            {showBusinessEmail && profile?.email && <p>{profile.email}</p>}
            {showBusinessPhone && profile?.phone && <p>Ph: {profile.phone}</p>}
          </div>
        </div>
      </div>
    </>
  );

  const renderCompactGstHeader = () => (
    <div className="inv-header inv-compact-header" data-pdf-page-boundary="">
      <div className="inv-compact-heading-row">
        <div className="inv-compact-business">
          {showLogo && profile?.logo && (
            <img src={profile.logo} alt="" className="inv-compact-logo" style={{ maxHeight: `${profile.logoHeight || 48}px` }} />
          )}
          {showBusinessName && <h2 className="inv-business-name">{profile?.businessName || 'Your Business'}</h2>}
          <div className="inv-business-details">
            {showBusinessAddress && profile?.address && <p>{profile.address}</p>}
            {showBusinessAddress && (profile?.city || profile?.pin) && <p>{[profile.city, profile.pin].filter(Boolean).join(' ')}</p>}
            {showState && profile?.state && <p>{profile.state}</p>}
            {showGSTIN && profile?.gstin && <p>{sellerCC.taxIdLabel}: <strong>{profile.gstin}</strong></p>}
            {profile?.drugLicence && <p>DL No: <strong>{profile.drugLicence}</strong></p>}
            {showBusinessEmail && profile?.email && <p>{profile.email}</p>}
            {showBusinessPhone && profile?.phone && <p>Ph: {profile.phone}</p>}
          </div>
        </div>
        <div className="inv-compact-title-block">
          <h1 className="inv-title">{customTitle}</h1>
          {invoiceType === 'proforma' && <p>This is not a tax invoice. For estimation purposes only.</p>}
        </div>
      </div>
      <div className="inv-compact-meta-grid">
        <div className="inv-compact-meta-column">
          {showInvoiceNumber && <div className="inv-compact-meta-row"><span>{/invoice/i.test(customTitle) ? 'Invoice No.' : 'No.'}</span><strong>{details?.invoiceNumber || '-'}</strong></div>}
          {showInvoiceDate && <div className="inv-compact-meta-row"><span>{/invoice/i.test(customTitle) ? 'Invoice Date' : 'Date'}</span><strong>{fmtDate(details?.invoiceDate)}</strong></div>}
          {compactPaymentTerms && <div className="inv-compact-meta-row"><span>Payment Terms</span><strong>{compactPaymentTerms}</strong></div>}
          {showDueDate && details?.dueDate && <div className="inv-compact-meta-row"><span>Due Date</span><strong>{fmtDate(details.dueDate)}</strong></div>}
          {madeAtText && <div className="inv-compact-meta-row"><span>Date &amp; Time</span><strong>{madeAtText}</strong></div>}
        </div>
        <div className="inv-compact-meta-column">
          {showPlaceOfSupply && <div className="inv-compact-meta-row"><span>{getLabel(_ps_labels, 'placeOfSupply')}</span><strong>{placeOfSupplyText || '-'}</strong></div>}
          {showReverseChargeLine && <div className="inv-compact-meta-row"><span>Reverse Charge</span><strong>{reverseChargeText}</strong></div>}
          {invoiceType === 'credit-note' && details?.originalInvoiceRef && (
            <div className="inv-compact-meta-row"><span>Against Invoice</span><strong>{details.originalInvoiceRef}</strong></div>
          )}
        </div>
      </div>
    </div>
  );

  // Billing parties section (shared but styled per variant)
  const renderParties = () => {
    if (isCompactGst) {
      const shipDifferent = details?.shipToSameAsBilling === false &&
        (details?.shippingAddress || details?.shippingCity || details?.shippingState || details?.shippingPin);
      return (
        <div className="inv-parties inv-compact-parties" data-pdf-page-boundary="">
          <div className="inv-party">
            <h4 className="inv-section-label">{billToLabel}</h4>
            <div className="inv-compact-party-body">
              <p className="inv-party-name">{client?.name || 'Client Name'}</p>
              <div className="inv-party-details">
                {showClientAddress && client?.address && <p>{client.address}</p>}
                {showClientAddress && (client?.city || client?.pin) && <p>{[client.city, client.pin].filter(Boolean).join(' ')}</p>}
                {showState && client?.state && <p>{client.state}</p>}
                {showClientAddress && clientAbroad && <p>{clientCountry}</p>}
                {showGSTIN && client?.gstin && <p>{clientTaxIdLabel}: <strong>{client.gstin}</strong></p>}
                {client?.drugLicence && <p>DL No: <strong>{client.drugLicence}</strong></p>}
                {clientFields.map((f) => <p key={f.label} style={{ fontSize: '0.92em' }}>{f.label}: {f.value}</p>)}
                {tcsPanText && <p>{tcsPanText}</p>}
                {showClientEmail && client?.email && <p>{client.email}</p>}
                {showClientPhone && client?.phone && <p>Ph: {client.phone}</p>}
              </div>
            </div>
          </div>
          <div className="inv-party">
            <h4 className="inv-section-label">{getLabel(_ps_labels, 'shipTo')}</h4>
            <div className="inv-compact-party-body">
              <p className="inv-party-name">{client?.name || 'Client Name'}</p>
              <div className="inv-party-details">
                {showClientAddress && (shipDifferent ? details.shippingAddress : client?.address) && <p>{shipDifferent ? details.shippingAddress : client.address}</p>}
                {showClientAddress && (shipDifferent ? (details.shippingCity || details.shippingPin) : (client?.city || client?.pin)) && (
                  <p>{(shipDifferent ? [details.shippingCity, details.shippingPin] : [client?.city, client?.pin]).filter(Boolean).join(' ')}</p>
                )}
                {showState && (shipDifferent ? details.shippingState : client?.state) && <p>{shipDifferent ? details.shippingState : client.state}</p>}
              </div>
            </div>
          </div>
        </div>
      );
    }
    const padStyle = pdfStyle === 'modern' ? { padding: '1rem 2rem' } : pdfStyle === 'minimal' ? { padding: '0 2rem 1rem', border: 'none' } : {};
    // v1.10.11 — Ship To block. When the user unchecked "Ship to same as
    // bill-to" in the invoice form, `details.shipToSameAsBilling === false`
    // and shipping fields are populated. Renders as a third column in
    // the parties row. When same-as-billing, we don't render it (bill-to
    // covers both).
    const shipDifferent = details?.shipToSameAsBilling === false &&
      (details?.shippingAddress || details?.shippingCity || details?.shippingState);
    return (
      <div className="inv-parties" style={padStyle}>
        <div className="inv-party">
          <h4 className="inv-section-label">{billToLabel}</h4>
          <p className="inv-party-name">{client?.name || 'Client Name'}</p>
          <div className="inv-party-details">
            {showClientAddress && client?.address && <p>{client.address}</p>}
            {showClientAddress && (client?.city || client?.pin) && <p>{[client.city, client.pin].filter(Boolean).join(' - ')}</p>}
            {showState && client?.state && <p>{client.state}</p>}
            {showClientAddress && clientAbroad && <p>{clientCountry}</p>}
            {showGSTIN && client?.gstin && <p>{clientTaxIdLabel}: <strong>{client.gstin}</strong></p>}
            {client?.drugLicence && <p>DL No: <strong>{client.drugLicence}</strong></p>}
            {clientFields.map((f) => <p key={f.label} style={{ fontSize: '0.92em' }}>{f.label}: {f.value}</p>)}
            {tcsPanText && <p>{tcsPanText}</p>}
            {showClientEmail && client?.email && <p>{client.email}</p>}
            {showClientPhone && client?.phone && <p>Ph: {client.phone}</p>}
          </div>
        </div>
        {shipDifferent && (
          <div className="inv-party">
            <h4 className="inv-section-label">{getLabel(_ps_labels, 'shipTo')}</h4>
            <p className="inv-party-name">{client?.name || 'Client Name'}</p>
            <div className="inv-party-details">
              {details.shippingAddress && <p>{details.shippingAddress}</p>}
              {(details.shippingCity || details.shippingPin) && <p>{[details.shippingCity, details.shippingPin].filter(Boolean).join(' - ')}</p>}
              {details.shippingState && <p>{details.shippingState}</p>}
            </div>
          </div>
        )}
        {showPlaceOfSupply && (
          <div className="inv-party inv-party-right">
            <h4 className="inv-section-label">{getLabel(_ps_labels, 'placeOfSupply')}</h4>
            <p className="inv-party-name">{placeOfSupplyText || '-'}</p>
            {showGST && isExportSupply && <span className="inv-tax-badge">{totals.lutZeroRated ? 'Export under LUT' : 'Export (IGST)'}</span>}
            {showGST && isIndia && isInterstate && !isExportSupply && <span className="inv-tax-badge">Interstate (IGST)</span>}
            {showGST && isIndia && !isInterstate && businessState && clientState && <span className="inv-tax-badge inv-tax-badge-green">{totals.isIntraUT ? 'Intra-UT (CGST + UTGST)' : 'Intrastate (CGST + SGST)'}</span>}
            {showGST && !isIndia && <span className="inv-tax-badge inv-tax-badge-green">{taxLabel}</span>}
          </div>
        )}
      </div>
    );
  };

  // Paper-size class + width (v1.8.1 / adapted v1.8.2). Preview container
  // adopts the target paper's width in mm so what-you-see matches
  // what-you-print. For A4/A5 (sheets), the existing multi-column layout
  // renders at scaled type. For thermal 80mm/58mm, we switch to a
  // completely different template — see renderThermalReceipt below.
  //
  // The problem in v1.8.1 was: only the container width changed; the inline
  // margins (`margin: '0 2rem'`) inside the items table + party blocks
  // stayed at A4 sizes. On an 80mm roll, that meant the items were pushed
  // off the right edge. v1.8.2 branches on `kind === 'thermal'` and
  // renders a proper single-column receipt.
  const paperCfg = getPaperSize(options.paperSize, options);
  const isThermal = paperCfg.kind === 'thermal';
  const containerStyle = {
    width: `${paperCfg.widthMm}mm`,
    minHeight: paperCfg.kind === 'sheet' ? `${paperCfg.heightMm}mm` : undefined,
    ...(isThermal ? { fontFamily: '"Courier New", monospace', fontSize: paperCfg.widthMm >= 80 ? '10.5px' : '9px' } : {}),
  };

  // Thermal receipt render — single column, no colour panels, no margins.
  // Used for both 80mm and 58mm; the CSS class (`paper-thermal-58` vs
  // `paper-thermal-80`) further trims (hide QR at 58mm etc.). Inlined here
  // rather than extracted to a helper because it needs access to all the
  // opt() / totals / items closures. Escape-hatch: user can switch back to
  // A4/A5 any time in Customize.
  if (isThermal) {
    // v1.8.4 thermal render — every user-configurable setting from
    // PrintSettings component flows through here. Backward compat: fields
    // fall back to sensible defaults if the bill was created pre-v1.8.4.
    //
    // The app-wide printSettings (localStorage) provides DEFAULTS. Each
    // invoice's own invoiceOptions.thermal* fields OVERRIDE those defaults.
    // Priority: options → printSettings → hardcoded fallback.
    const printSettings = _ps;  // v1.10.4 — reuse top-of-function read
    const eff = {
      thermalFontSize:    options.thermalFontSize    ?? printSettings.fontSize,
      thermalFontFamily:  options.thermalFontFamily  ?? printSettings.fontFamily,
      thermalFontWeight:  options.thermalFontWeight  ?? printSettings.fontWeight,
      thermalAllCaps:     options.thermalAllCaps     ?? printSettings.allCaps,
      thermalLineSpacing: options.thermalLineSpacing ?? printSettings.lineSpacing,
      thermalContrast:    options.thermalContrast    ?? printSettings.contrast,
      thermalHeaderAlign: options.thermalHeaderAlign ?? printSettings.headerAlign,
      thermalHeaderCaps:  options.thermalHeaderCaps  ?? printSettings.headerCaps,
      thermalShowLogo:    options.thermalShowLogo    ?? printSettings.showLogo,
      thermalShowHSN:     options.thermalShowHSN     ?? printSettings.showHSN,
      thermalShowRate:    options.thermalShowRate    ?? printSettings.showRateLine,
      thermalQrSize:      options.thermalQrSize      ?? printSettings.qrSize,
      thermalCutMark:     options.thermalCutMark     ?? printSettings.cutMark,
      thermalFeedLines:   options.thermalFeedLines   ?? printSettings.feedLines,
      thermalFooterMessage: options.thermalFooterMessage ?? printSettings.footerMessage,
      thermalTagline:     options.thermalTagline     ?? (printSettings.showTagline ? printSettings.tagline : ''),
      thermalCompact:     options.thermalCompact     ?? false,
    };

    const invoiceNum = details?.invoiceNumber || '';
    // Receipts keep their short d/m/yyyy unless a date format was chosen.
    const invoiceDate = !details?.invoiceDate ? ''
      : ((_ps.dateFormat || 'dd-mon-yyyy') !== 'dd-mon-yyyy' ? fmtDate(details.invoiceDate) : new Date(details.invoiceDate).toLocaleDateString('en-IN'));
    // v1.10.83 - the invoice's own currency (a USD bill printed "Rs.").
    const receiptCurrency = options.currency || getCountryConfig(profile?.country).currency;
    // A plain-ASCII symbol ($) where there is one: "USD1000.00" did not fit an 80mm line.
    const asciiSymbol = COUNTRIES.find(c => c.currency === receiptCurrency)?.currencySymbol;
    const currencySymbol = receiptCurrency === 'INR' ? 'Rs.' : (asciiSymbol && /^[ -~]{1,3}$/.test(asciiSymbol) && asciiSymbol !== receiptCurrency ? asciiSymbol : receiptCurrency);
    const showRoundOff = opt('showRoundOff', false);
    // v1.10.33 — Split the single "isNarrow" threshold into two.
    // Prior code used `widthMm < 80` for everything, but thermal80 has
    // widthMm=72 (printable area) and thermal76 has 68 — BOTH tripped
    // the flag and silently:
    //   (a) hid the HSN column even with showHSN=true
    //   (b) rendered at the same tiny font as thermal58
    // Now:
    //   - isVeryNarrow (< 60mm) → thermal58 only, aggressive compaction
    //     (smaller font, hide HSN inline, tighter "Amt" header)
    //   - isNarrow (< 80mm) kept for column-width math where the
    //     thermal80 receipt still needs slightly narrower columns than
    //     thermal112 sheet-style rolls
    const isVeryNarrow = paperCfg.widthMm < 60;
    const isNarrow = paperCfg.widthMm < 80;

    // -- Settings pulled from `eff` (merged options + printSettings) ---------
    const fontSize = eff.thermalFontSize || 'medium';
    const fontFamily = eff.thermalFontFamily || 'mono';
    const fontWeight = eff.thermalFontWeight || 'bold';
    const allCaps = eff.thermalAllCaps === true;
    const lineSpacing = eff.thermalLineSpacing || 'normal';
    const contrast = eff.thermalContrast || 'normal';
    const headerAlign = eff.thermalHeaderAlign || 'center';
    const headerCaps = eff.thermalHeaderCaps !== false;
    const showLogo = eff.thermalShowLogo !== false;
    const showHSN = eff.thermalShowHSN !== false;
    const showRate = eff.thermalShowRate !== false;
    const qrSizePx = eff.thermalQrSize === 'small' ? 60
                   : eff.thermalQrSize === 'large' ? 120 : 90;
    const cutMark = eff.thermalCutMark !== false;
    const feedLines = Number(eff.thermalFeedLines ?? 2);
    const footerMessage = eff.thermalFooterMessage
      || 'Thank you for your business!';
    const tagline = eff.thermalTagline || '';
    const thermalCompact = !!eff.thermalCompact;

    // Base font-size in px based on paper width + user preference.
    // Larger widths get slightly bigger base so 80mm reads bolder than 58mm.
    // v1.10.30 — reported: "fix the font issue and print issue in thermal".
    // Bumped every size ~10-15% so even 58mm at 'small' stays readable
    // after the print driver's raster smoothing. Baseline print quality on
    // low-DPI POS printers is what these numbers are tuned against.
    const fontSizeMap = {
      small:  isVeryNarrow ? 9.5 : 11,
      medium: isVeryNarrow ? 11 : 12.5,
      large:  isVeryNarrow ? 12.5 : 14.5,
      xlarge: isVeryNarrow ? 14 : 16.5,
    };
    const fontSizeBase = (fontSizeMap[fontSize] || fontSizeMap.medium) + 'px';
    // FontFamily: monospace prints crisper on thermal, but some printers
    // handle sans-serif better with newer firmware.
    const fontFamilyCss = fontFamily === 'sans'
      ? '"Arial", "Helvetica", sans-serif'
      : '"Courier New", "Consolas", monospace';
    // FontWeight: baseline 500 (bold), or 800 (ultra) for the darkest print.
    // Normal (400) is included for users on modern printers who want lighter.
    const baseWeight = fontWeight === 'ultra' ? 800
                     : fontWeight === 'normal' ? 500
                     : 700; // bold (default)
    // Bold multiplier for headers/totals — 100 heavier than baseline capped at 900
    const strongWeight = Math.min(900, baseWeight + 200);
    const contrastFilter = contrast === 'ultra' ? 'grayscale(1) contrast(3) brightness(0.85)'
                        : contrast === 'high' ? 'grayscale(1) contrast(2) brightness(0.95)'
                        : 'grayscale(1) contrast(1.4)';
    // Line spacing → line-height multiplier
    const lineHeight = lineSpacing === 'compact' ? 1.2
                     : lineSpacing === 'comfortable' ? 1.6 : 1.4;
    // Section padding pulls from spacing preference
    const secPad = lineSpacing === 'compact' ? '3px 4px'
                 : lineSpacing === 'comfortable' ? '8px 4px' : '5px 4px';
    // Helper: apply ALL CAPS transformation if flag is on
    const cap = (s) => allCaps ? String(s || '').toUpperCase() : String(s || '');
    // Consistent divider styling (dashed lines don't print well; solid does)
    const dashLine = { borderBottom: '1px solid #000', borderTop: 'none' };
    // Root style — EVERY visual attribute set here so nothing accidentally
    // inherits lighter/gray from parent CSS.
    //
    // v1.8.5 darkness fix: text-shadow with a 0.5px horizontal offset in the
    // SAME colour effectively double-strokes each glyph, making thermal
    // print noticeably darker without needing a heavier font. Combined with
    // -webkit-text-stroke this makes even the lightest thermal printer
    // produce crisp readable output. User can turn it OFF via Ultra weight
    // setting if they don't need it.
    // v1.10.30 — stronger double-strike for thermal readability. Prior
    // 0.4px shadow was thin; bumping to 0.6px + adding a diagonal makes
    // glyphs read darker on lightly-burning heads without needing a
    // heavier font weight (which fattens columns and misaligns numbers).
    const textDarkenShadow = fontWeight === 'normal' ? 'none'
                           : '0.6px 0 0 currentColor, 0 0.6px 0 currentColor, 0.4px 0.4px 0 currentColor';
    const rootStyle = {
      ...containerStyle,
      color: '#000',
      background: '#fff',
      fontFamily: fontFamilyCss,
      fontSize: fontSizeBase,
      fontWeight: baseWeight,
      lineHeight,
      letterSpacing: allCaps ? '0.02em' : 0,
      textShadow: textDarkenShadow,
      // Prevent OS-level font smoothing from lightening glyphs at small sizes
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
    };

    return (
      <div
        className={`invoice-preview-container ${paperCfg.cssClass} paper-thermal`}
        ref={ref} {...(previewOnly ? {} : { id: 'invoice-preview' })} style={rootStyle}>
        {/* ================= HEADER ================= */}
        <div style={{ padding: '8px 4px 6px', textAlign: headerAlign, ...dashLine, color: '#000' }}>
          {showLogo && profile?.logo && (
            /* v1.10.36 — Reverted the v1.10.33 formula
               `Math.min(45, widthMm * 3.78 * 0.4)` which shrank the
               logo on standard 58/80mm rolls (thermal80 → 45px cap
               vs the historical 45px, thermal58 → 40px). The historical
               45px cap worked on every preset roll. Custom-thermal is
               the only case where the logo can overshoot a narrow roll,
               and the .paper-thermal-custom CSS handles that via
               max-width. */
            <img src={profile.logo} alt="" className="thermal-logo"
              style={{ maxHeight: 45, marginBottom: 4, filter: contrastFilter }} />
          )}
          <div style={{ fontWeight: strongWeight, fontSize: '1.15em', letterSpacing: '0.02em' }}>
            {(headerCaps || allCaps) ? (profile?.businessName || '').toUpperCase() : (profile?.businessName || '')}
          </div>
          {tagline && <div style={{ fontSize: '0.85em', fontWeight: baseWeight, fontStyle: 'italic' }}>{cap(tagline)}</div>}
          {profile?.address && <div style={{ fontSize: '0.9em', fontWeight: baseWeight }}>{cap(profile.address)}</div>}
          {(profile?.city || profile?.state || profile?.pin) && (
            <div style={{ fontSize: '0.9em', fontWeight: baseWeight }}>
              {cap([profile?.city, profile?.state, profile?.pin].filter(Boolean).join(', '))}
            </div>
          )}
          {profile?.gstin && (
            <div style={{ fontSize: '0.9em', fontWeight: strongWeight, marginTop: 2 }}>{cap('GSTIN: ' + profile.gstin)}</div>
          )}
          {profile?.drugLicence && <div style={{ fontSize: '0.9em', fontWeight: baseWeight }}>{cap('DL No: ' + profile.drugLicence)}</div>}
          {profile?.phone && <div style={{ fontSize: '0.9em', fontWeight: baseWeight }}>{cap('Ph: ' + profile.phone)}</div>}
        </div>

        {/* ================= TYPE BANNER ================= */}
        <div style={{ padding: secPad, textAlign: 'center', fontWeight: strongWeight, textTransform: 'uppercase', fontSize: '1.05em', letterSpacing: '0.08em', ...dashLine }}>
          {typeConfig?.label || 'Invoice'}
        </div>

        {/* ================= INVOICE DETAILS ================= */}
        <div style={{ padding: secPad, fontSize: '0.95em', fontWeight: baseWeight, ...dashLine }}>
          <div><strong style={{ fontWeight: strongWeight }}>{cap('Invoice #')}: </strong>{cap(invoiceNum)}</div>
          {showReverseChargeLine && <div><strong style={{ fontWeight: strongWeight }}>{cap('Reverse charge')}: </strong>{cap(reverseChargeText)}</div>}
          {exportDecl && <div style={{ fontSize: '0.85em', marginTop: 2 }}>{cap(exportDecl)}</div>}
          <div><strong style={{ fontWeight: strongWeight }}>{cap('Date')}: </strong>{cap(invoiceDate)}</div>
          {madeAtText && <div><strong style={{ fontWeight: strongWeight }}>{cap('Date & time')}: </strong>{cap(madeAtText)}</div>}
          {client?.name && (
            <div style={{ marginTop: 3 }}>
              <strong style={{ fontWeight: strongWeight }}>{cap(partyLabel || 'Bill to')}: </strong>{cap(client.name)}
            </div>
          )}
          {client?.gstin && <div>{cap(`${clientTaxIdLabel}: ${client.gstin}`)}</div>}
          {client?.drugLicence && <div>{cap(`DL No: ${client.drugLicence}`)}</div>}
          {clientFields.map((f) => <div key={f.label}>{cap(`${f.label}: ${f.value}`)}</div>)}
          {tcsPanText && <div>{cap(tcsPanText)}</div>}
          {client?.phone && <div>{cap('Ph: ' + client.phone)}</div>}
          {/* v1.10.90 - Your fields and the agent: the order details every design prints. */}
          {orderDetails.filter((f) => f.custom).map((f) => (
            <div key={f.key}><strong style={{ fontWeight: strongWeight }}>{cap(f.label)}: </strong>{cap(f.value)}</div>
          ))}
        </div>

        {einv && (
          <div style={{ padding: secPad, fontSize: '0.85em', textAlign: 'center', wordBreak: 'break-all', ...dashLine }}>
            <div><strong style={{ fontWeight: strongWeight }}>IRN: </strong>{einv.irn}</div>
            <div><strong style={{ fontWeight: strongWeight }}>{cap('Ack No')}: </strong>{einv.ackNo}</div>
            <div><strong style={{ fontWeight: strongWeight }}>{cap('Ack Date')}: </strong>{einv.ackDate}</div>
            {irnQr && <img src={irnQr} alt="E-invoice QR code" style={{ width: 130, maxWidth: '100%', marginTop: 4 }} />}
          </div>
        )}

        {/* ================= ITEMS =================
             CSS Grid with a FIXED-WIDTH amount column so every amount lines
             up vertically no matter how long the qty/rate text is. Fixes the
             photo issue where "Rs.225" and "Rs.25" didn't align across rows. */}
        {(() => {
          // Amount column width scales with paper: narrow rolls get less
          // space; wider rolls give amounts more room.
          const amountColMm = isNarrow ? 16 : paperCfg.widthMm < 100 ? 22 : 26;
          const gridCols = `1fr minmax(${amountColMm}mm, auto)`; // v1.10.89 - a long amount widens its column, never breaks onto two lines
          return (
            <div style={{ padding: secPad, ...dashLine }}>
              <div style={{
                display: 'grid', gridTemplateColumns: gridCols,
                fontWeight: strongWeight, paddingBottom: 3, marginBottom: 3,
                borderBottom: '1px solid #000', fontSize: '0.95em',
                textTransform: 'uppercase', gap: '4px',
              }}>
                <span>Item</span>
                <span style={{ textAlign: 'right' }}>{isVeryNarrow ? 'Amt' : 'Amount'}</span>
              </div>
              {(items || []).map((item, idx) => {
                const amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
                const qty = Number(item.quantity) || 0;
                const rate = Number(item.rate) || 0;
                // v1.10.83 - no "+18%" on an export under LUT: no tax is charged.
                const tax = showTaxCols && item.taxPercent > 0 && !totals?.lutZeroRated ? ` +${item.taxPercent}%` : '';
                const hsnBit = showHSN && item.hsn && !isVeryNarrow ? '  |  HSN ' + item.hsn : '';
                // v1.10.86 - (#189) on a receipt the MRP goes on the item's own line.
                const mrpBit = (showMRP && Number(item.mrp) > 0 ? `  |  MRP ${currencySymbol}${Number(item.mrp).toFixed(2)}` : '')
                  + (showBatch && batchNote(item) ? `  |  ${batchNote(item)}` : ''); // v1.10.88 (#229)
                // v1.10.83 - the receipt follows Customize → Unit too.
                const unitBit = opt('showItemUnit') && item.unit ? ' ' + item.unit : '';
                // #143 - unit NA has no quantity; the receipt shows the rate only.
                // #140 - a size line: "25 x 30 x 2 = 12.5 sqft" (a manual one has no rate).
                const qtyBit = item.size
                  ? `${sizeHasDims(item.size) ? `${sizeLabel(item.size)} x ${sizePieces(item)} = ` : ''}${lineSqft(item)} sqft`
                  : item.rft ? rftLabel(item)
                  : item.unit === 'NA' ? '' : `${qty}${unitBit}${freeQtyOf(item) > 0 ? ` + ${roundQty(freeQtyOf(item))} free` : ''}`; // v1.10.90 (#276)
                const showLineRate = showRate && !item.size?.manual;
                return (
                  <div key={idx} style={{ marginBottom: 5, fontSize: '0.95em' }}>
                    <div style={{ fontWeight: strongWeight, wordBreak: 'break-word', ...itemTextStyle(options, 'Name', { boldWeight: 900 }) }}>
                      {(idx + 1) + '. ' + cap(item.name || item.description || 'Item')}
                    </div>
                    <div style={{
                      display: 'grid', gridTemplateColumns: gridCols, gap: '4px',
                      fontSize: '0.92em', paddingLeft: thermalCompact ? 0 : 8, fontWeight: baseWeight,
                    }}>
                      <span style={{ wordBreak: 'break-word' }}>
                        {cap(showLineRate
                          ? `${qtyBit ? `${qtyBit} × ` : ''}${currencySymbol}${rate.toFixed(2)}${tax}${hsnBit}${mrpBit}`
                          : `${qtyBit}${hsnBit}${mrpBit}`.trim())}
                      </span>
                      <span style={{ textAlign: 'right', fontWeight: strongWeight }}>{currencySymbol}{amount.toFixed(2)}</span>
                    </div>
                    {serialText(item) && (
                      <div style={{ fontSize: '0.85em', paddingLeft: thermalCompact ? 0 : 8, wordBreak: 'break-word' }}>{cap(`S/N: ${serialText(item)}`)}</div>
                    )}
                    {/* v1.10.90 - Your fields on the line, as saved with the invoice. */}
                    {lineFieldsText(item) && (
                      <div className="inv-line-fields" style={{ fontSize: '0.85em', paddingLeft: thermalCompact ? 0 : 8, wordBreak: 'break-word' }}>{cap(lineFieldsText(item))}</div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* ================= TOTALS =================
             Grid with fixed-width right column so every amount aligns
             vertically (Subtotal / CGST / SGST / Total all rightmost x). */}
        {(() => {
          const rowStyle = { display: 'grid', gridTemplateColumns: '1fr auto', gap: '4px' };
          const amt = (n) => currencySymbol + (Number(n) || 0).toFixed(2);
          return (
            <div style={{ padding: secPad, fontSize: '1em', fontWeight: baseWeight, ...dashLine }}>
              <div style={rowStyle}>
                <span>{cap('Subtotal')}</span>
                <span style={{ textAlign: 'right' }}>{amt(printedSubtotal(totals))}</span>
              </div>
              {lineDisc > 0 && (
                <div style={rowStyle}>
                  <span>{cap('Discount')}</span>
                  <span style={{ textAlign: 'right' }}>-{amt(lineDisc)}</span>
                </div>
              )}
              {tradeDisc > 0 && (
                <div style={rowStyle}>
                  <span>{cap(tradeDiscLabel)}</span>
                  <span style={{ textAlign: 'right' }}>-{amt(tradeDisc)}</span>
                </div>
              )}
              {showGST && Number(totals?.cgst) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('CGST')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.cgst)}</span>
                </div>
              )}
              {showGST && Number(totals?.sgst) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('SGST')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.sgst)}</span>
                </div>
              )}
              {/* Intra-UT supplies (Chandigarh, Ladakh...): without this row
                  the receipt's tax lines did not add up to its total. */}
              {showGST && Number(totals?.utgst) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('UTGST')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.utgst)}</span>
                </div>
              )}
              {showGST && Number(totals?.igst) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('IGST')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.igst)}</span>
                </div>
              )}
              {Number(totals?.cess) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('Cess')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.cess)}</span>
                </div>
              )}
              {/* v1.10.74 - TOTAL already includes TCS and the whole-bill
                  discount; print them so the receipt adds up (same values as the sheet layout). */}
              {Number(totals?.tcsAmount) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('TCS')}</span>
                  <span style={{ textAlign: 'right' }}>{amt(totals.tcsAmount)}</span>
                </div>
              )}
              {Number(totals?.invoiceDiscountAmount) > 0 && (
                <div style={rowStyle}>
                  <span>{cap('Discount on total')}</span>
                  <span style={{ textAlign: 'right' }}>-{amt(totals.invoiceDiscountAmount)}</span>
                </div>
              )}
              {showRoundOff && Number(totals?.roundOff) !== 0 && (
                <div style={rowStyle}>
                  <span>{cap('Round-off')}</span>
                  <span style={{ textAlign: 'right' }}>
                    {Number(totals.roundOff) > 0 ? '+' : ''}{amt(totals.roundOff)}
                  </span>
                </div>
              )}
              <div style={{
                ...rowStyle,
                fontWeight: strongWeight, fontSize: '1.2em', marginTop: 4,
                paddingTop: 4, borderTop: '1px solid #000',
                borderBottom: '2px solid #000', paddingBottom: 4,
              }}>
                <span>{cap('TOTAL')}</span>
                <span style={{ textAlign: 'right' }}>{amt(totals?.total)}</span>
              </div>
              {Number(totals?.tdsAmount) > 0 && (
                <>
                  <div style={{ ...rowStyle, marginTop: 4 }}>
                    <span>{cap('Less: TDS')}</span>
                    <span style={{ textAlign: 'right' }}>-{amt(totals.tdsAmount)}</span>
                  </div>
                  <div style={{ ...rowStyle, fontWeight: strongWeight }}>
                    <span>{cap('Net Receivable')}</span>
                    <span style={{ textAlign: 'right' }}>{amt(totals.netReceivable)}</span>
                  </div>
                </>
              )}
              {/* v1.10.89 (#271) - Customise can hide it. */}
              {opt('showPaidBy') && paidByText(payments) && (
                <div style={{ marginTop: 4 }}><strong style={{ fontWeight: strongWeight }}>{cap('Paid by')}: </strong>{cap(paidByText(payments))}</div>
              )}
              {/* v1.10.90 (#304) - a credit note used on it. */}
              {opt('showPaidBy') && (paidLine?.credits || []).map((c) => (
                <div key={c.no} style={rowStyle}><span>{cap(`Credit note ${c.no} applied`)}</span><span style={{ textAlign: 'right' }}>-{amt(c.amount)}</span></div>
              ))}
            </div>
          );
        })()}

        {showAmountWords && (
          <div style={{ padding: secPad, fontSize: '0.9em', textAlign: 'center', ...dashLine, fontStyle: 'italic', fontWeight: baseWeight }}>
            {cap(amountInWords(totals?.total || 0))}
          </div>
        )}

        {showBankDetails && (account?.bankName || profile?.bankName) && (
          <div style={{ padding: secPad, fontSize: '0.9em', fontWeight: baseWeight, ...dashLine }}>
            <div style={{ fontWeight: strongWeight, textAlign: 'center', marginBottom: 3 }}>{cap('BANK DETAILS')}</div>
            {/* v1.10.37 — Account holder name on thermal too, ONLY if
                the user explicitly filled it (differs from business
                name). Skip when blank so the compact 48/72mm receipt
                doesn't grow a line for a value that would be redundant
                with the business name already printed at the top. */}
            {account?.accountHolderName && account.accountHolderName.trim() && (
              <div>{cap(account.accountHolderName)}</div>
            )}
            <div>{cap(account?.bankName || profile?.bankName)}</div>
            {(account?.accountNumber || profile?.accountNumber) && (
              <div>{cap('A/c: ' + (account?.accountNumber || profile?.accountNumber))}{
                account?.accountType ? ' · ' + cap(({ savings: 'Sav', current: 'Cur', cc: 'CC', od: 'OD', nre: 'NRE', nro: 'NRO' })[account.accountType] || account.accountType) : ''
              }</div>
            )}
            {(account?.ifsc || profile?.ifsc) && <div>{cap('IFSC: ' + (account?.ifsc || profile?.ifsc))}</div>}
          </div>
        )}
        {/* v1.10.83 - the online payment link of a foreign-currency bill. */}
        {paymentLink && (
          <div style={{ padding: secPad, fontSize: '0.9em', fontWeight: baseWeight, wordBreak: 'break-all', ...dashLine }}>
            {cap('Pay online: ')}{paymentLink}
          </div>
        )}

        {/* v1.10.13 — reported: "QR for payment should also add on 2 inch
             thermal too because this feature is working in market". Prior
             code gated the UPI QR on `!isNarrow` (widthMm < 80) so 58mm
             rolls silently dropped it. Now: always render when enabled;
             on 58mm the QR is smaller (auto via qrSizePx below) to fit
             the 48mm printable width. */}
        {opt('showUPI') && qrDataUrl && (() => {
          // v1.10.36 — Reverted to the pre-v1.10.33 QR sizing.
          // Reported (Hinglish): "qr small ho gaya hai ... phele jaisa
          // kar dijiye just custom me problem tha". The 50%-of-width
          // formula introduced in v1.10.33 was too aggressive on
          // standard rolls (thermal58/76/80 all shrank), and users had
          // already tuned qrSizePx via the thermalQrSize picker
          // (small=60/medium=90/large=120px). The ONLY roll that needed
          // a defensive cap was the custom sub-100mm case — on a 40mm
          // custom roll the fixed 90px QR spilled off the paper edge.
          // Now: keep the historical behaviour on every preset roll,
          // apply the width-based cap ONLY when paperSize === 'custom'.
          const isCustomThermal = paperCfg.cssClass === 'paper-thermal-custom';
          const size = isCustomThermal
            ? Math.min(qrSizePx, Math.round(paperCfg.widthMm * 3.78 * 0.55))
            : (isNarrow ? Math.min(qrSizePx, 90) : qrSizePx);
          return (
          <div style={{ padding: secPad, textAlign: 'center', ...dashLine }}>
            <img src={qrDataUrl} alt="UPI QR" className="thermal-qr"
              style={{ width: size, height: size, filter: contrastFilter }} />
            <div style={{ fontSize: '0.85em', fontWeight: strongWeight }}>{cap('Scan to pay via UPI')}</div>
          </div>
          );
        })()}

        {showNotes && customNotes && (
          <div style={{ padding: secPad, fontSize: '0.9em', fontWeight: baseWeight, ...dashLine }}
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(customNotes) }} />
        )}

        {footerMessage && (
          <div style={{ padding: '6px 4px 6px', textAlign: 'center', fontSize: '0.95em', fontWeight: strongWeight }}>
            {cap(`*** ${footerMessage} ***`)}
            {profile?.email && <div style={{ fontWeight: baseWeight, marginTop: 2 }}>{cap(profile.email)}</div>}
          </div>
        )}

        {cutMark && (
          <div style={{ padding: '10px 4px 4px', textAlign: 'center', fontSize: '0.85em', letterSpacing: '0.15em', color: '#000', fontFamily: 'monospace', fontWeight: strongWeight }}>
            {'- - - - -  ✂  CUT HERE  ✂  - - - - -'}
          </div>
        )}

        {/* Feed lines: extra blank lines at bottom so the auto-cutter (or
             manual tear) has clearance below the cut mark. */}
        {feedLines > 0 && (
          <div style={{ height: `${feedLines * 8}px` }} />
        )}
      </div>
    );
  }

  // v1.9.1 — company letterhead + template variant CSS class
  // v1.9.2 — user-configurable colours via CSS custom properties + font scale
  const _ps_final = _ps;  // v1.10.4 — reuse top-of-function read
  const letterheadOn = _ps_final.letterheadEnabled && _ps_final.letterheadImage;
  // v1.10.91 (#343) - paper that already has the letterhead printed needs no picture to hide the header.
  const hideHeaderBecauseLetterhead = _ps_final.letterheadEnabled && _ps_final.letterheadHideHeader && !!(_ps_final.letterheadImage || _ps_final.letterheadOnPaper);

  // v1.9.14 — Inline style typography wiring. Data-attribute CSS from
  // v1.9.13 lost specificity wars against dark-mode overrides and
  // template-* rules, so users saw the font stay put no matter what
  // they picked. Inline styles beat every CSS class regardless of
  // specificity — this is the reliable path.
  //
  // v1.10.9 — decoupled Typography settings from PDF. The Typography
  // section explicitly says "Monospace prints crisper on most thermal
  // printers" — users reasonably expect it to be thermal-only.
  // Meanwhile the dedicated "PDF FONT FAMILY" dropdown (helvetica /
  // times / courier) had NO consumer at all — clicking it did
  // nothing. Now: Typography → thermal only. `pdfFontFamily` →
  // actual PDF font. Font weight + ALL CAPS still bridge to PDF via
  // Typography (they're layout-neutral choices).
  const PDF_FAMILY_MAP = {
    helvetica: 'Helvetica, Arial, "Segoe UI", sans-serif',
    times:     '"Times New Roman", Times, "Liberation Serif", serif',
    courier:   '"Courier New", Courier, "Liberation Mono", monospace',
  };
  const pdfFontFamilyCss = !isThermal
    ? (PDF_FAMILY_MAP[_ps_final.pdfFontFamily] || PDF_FAMILY_MAP.helvetica)
    : undefined;

  // v1.10.10 — pdfFontScale REMOVED from the preview CSS layer.
  // Previously we multiplied `basePct × pdfFontScale` here, but most
  // child elements use `rem`/`px` (not `em`), so a container
  // `font-size: 80%` only cascaded to a handful of nodes and neither
  // the preview nor the real PDF actually shrank. The scale now applies
  // at the PDF-placement layer in buildPDF — shrinking the whole image
  // area on the page — which is both reliable and matches how MS Word
  // "shrink to fit" works. Preview font-size stays base-preset only.
  const PDF_FONT_SIZE_PCT = { small: 87, medium: 100, large: 112, xlarge: 122 };
  const basePct = !isThermal ? (PDF_FONT_SIZE_PCT[_ps_final.fontSize] || 100) : 100;
  const pdfFontSizeCss = !isThermal ? `${basePct}%` : undefined;

  const PDF_FONT_WEIGHT = { normal: 400, bold: 600, ultra: 800 };
  const pdfFontWeightCss = !isThermal ? (PDF_FONT_WEIGHT[_ps_final.fontWeight] || 400) : undefined;
  const pdfCapsOn = !isThermal && _ps_final.allCaps === true;

  // v1.10.37 — Terms & Notes rendering mode. Per-invoice option.termsFormatMode
  // wins over the global printSettings.termsFormatMode. Falls back to
  // 'compact' (historical) so old invoices keep the same PDF pixel-for-pixel.
  //
  // v1.10.38 — Smart default. If no explicit choice was made AND the
  // invoice is services-only (freelancers / consultants / dev shops
  // typically have B2B clients who actually read the terms), default
  // to 'formatted'. Goods invoices stay on 'compact' because their
  // terms are usually retail boilerplate the client never reads.
  // Explicit user choice at either the per-invoice or global level
  // always wins over this heuristic.
  const explicitMode = options.termsFormatMode || _ps_final.termsFormatMode;
  const isServicesInvoice = (options.invoiceMode || 'goods') === 'services';
  const termsFormatMode = explicitMode || (isServicesInvoice ? 'formatted' : 'compact');
  const termsClassMod = termsFormatMode === 'formatted' ? 'inv-terms-formatted' : '';

  const finalContainerStyle = {
    ...containerStyle,
    ...(letterheadOn ? {
      backgroundImage: `url(${_ps_final.letterheadImage})`,
      backgroundSize: 'cover',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center top',
    } : {}),
    // v1.9.2 — CSS custom properties for user-controlled colours. Only
    // applied when userColorsEnabled = true (data attribute gates the CSS).
    // Each var falls back to a template default if the user doesn't set it.
    ...(_ps_final.userColorsEnabled ? (() => {
      const accent = _ps_final.pdfAccent || '#1e40af';
      // v1.10.40 — Also compute an RGB channel string so CSS rules can
      // build rgba(var(--pdf-accent-rgb), α) tints. Was using
      // color-mix(in oklab, …) but html2canvas doesn't parse it and
      // fails on Save & Download with "unsupported color function oklab".
      const hex = accent.startsWith('#') ? accent.slice(1) : '';
      const rgb = hex.length === 6
        ? `${parseInt(hex.slice(0,2),16)}, ${parseInt(hex.slice(2,4),16)}, ${parseInt(hex.slice(4,6),16)}`
        : '30, 64, 175';  // fallback to default blue
      return {
        '--pdf-primary-text': _ps_final.pdfPrimaryText || '#0f172a',
        '--pdf-muted-text':   _ps_final.pdfMutedText   || '#334155',
        '--pdf-accent':       accent,
        '--pdf-accent-rgb':   rgb,
        '--pdf-accent-text':  _ps_final.pdfAccentText  || '#ffffff',
        '--pdf-header-bg':    _ps_final.pdfHeaderBg    || '#f8fafc',
        '--pdf-divider':      _ps_final.pdfDividerColor|| '#334155',
      };
    })() : {}),
    // v1.9.14/1.10.9 — inline typography. pdfFontSizeCss already folds
    // in the pdfFontScale multiplier (see the compute above).
    ...(pdfFontFamilyCss ? { fontFamily: pdfFontFamilyCss } : {}),
    ...(pdfFontSizeCss ? { fontSize: pdfFontSizeCss } : {}),
    ...(pdfFontWeightCss ? { fontWeight: pdfFontWeightCss } : {}),
    ...(pdfCapsOn ? { textTransform: 'uppercase' } : {}),
    // v1.10.67 (#66 item 12) — origin for the CANCELLED watermark below.
    position: 'relative',
  };

  // v1.10.73 - Boxed grid / Tally style get everything already worked out
  // above, so their numbers are the same as every other design's.
  const isGrid = pdfStyle === 'boxed' || pdfStyle === 'tally';
  const sanitizedTerms = customTerms ? splitNumberedTerms(DOMPurify.sanitize(customTerms)) : '';
  const sanitizedNotes = customNotes ? splitNumberedTerms(DOMPurify.sanitize(customNotes)) : '';
  const taxedRates = [...new Set(items.map((it) => lineCalc(it)).filter((l) => l.tax > 0).map((l) => l.rate))];
  const gridSig = (() => {
    const { sigImg, stampImg } = signImages;
    return {
      show: showSignature && !!(sigImg || stampImg), sigImg, stampImg,
      sigHeight: Number(profile?.signatureHeight) || 60, stampHeight: Number(profile?.stampHeight) || 70,
      layout: profile?.signLayout || 'side',
    };
  })();
  const shipToParty = details?.shipToSameAsBilling === false
    && (details?.shippingAddress || details?.shippingCity || details?.shippingState)
    ? { name: client?.name, address: details.shippingAddress, city: details.shippingCity, pin: details.shippingPin, state: details.shippingState }
    : null;
  const gridNotices = (
    <>
      {exportDecl && (
        <div data-pdf-page-boundary="" style={{ margin: '2px 0 6px', fontSize: '0.85em' }}>{exportDecl}</div>
      )}
      {options.reverseCharge && isIndia && showGST && (
        <div data-pdf-page-boundary="" style={{ margin: '2px 0 6px', fontSize: '0.92em' }}>
          <strong>Reverse Charge applicable.</strong> GST is payable by the recipient under Section 9(3)/9(4) of the CGST Act.
        </div>
      )}
      {invoiceType === 'composition' && (
        <div data-pdf-page-boundary="" style={{ margin: '2px 0 6px', fontStyle: 'italic', fontSize: '0.92em' }}>
          &quot;Composition taxable person, not eligible to collect tax on supplies.&quot; (Rule 46A, CGST Rules)
        </div>
      )}
      {exchangeRateLine && (
        <div data-pdf-page-boundary="" style={{ margin: '2px 0 6px', fontSize: '0.92em' }}>{exchangeRateLine}</div>
      )}
    </>
  );
  const gridCtx = isGrid ? {
    style: pdfStyle, profile, client, details, items, totals, options, invoiceType, accent, fmt, lineCalc, hsnRows,
    invoiceTitle: customTitle, isIndia, isInterstate, taxLabel, sellerCC, account,
    showGST, hasAnyDiscount, showAmountWords, showBankDetails, showSignatoryText, showSystemGeneratedNote,
    signatureOn: showSignature, // v1.10.88 - 'No signatory block' empties the box in Boxed / Tally too
    showReverseChargeLine, reverseChargeText, qrDataUrl, upiId, paidLine,
    showHsnSummary, showTaxInWords, showDeclaration, showCustomerSeal, declarationText, totalTax,
    singleRate: taxedRates.length === 1 ? taxedRates[0] : null,
    words: (n) => (currencySymbol === 'INR' ? `INR ${numberToWords(n)}` : amountInWords(n)),
    shortDate: formatShortDate,
    madeAtText, // v1.10.87 (#230)
    tcsPanText, // v1.10.88 (#180) - buyer's PAN when TCS is collected
    lineInclGst, // v1.10.88 (#253) - its value per line (t.inclGst)
    rowDensity: _ps.rowDensity, // v1.10.88 (#246) - Print & PDF -> Row spacing
    isServices: (options.invoiceMode || 'goods') === 'services',
    partyLabel, // v1.10.90 (#308) - '' on bills
    docLabel: ({ quotation: 'Quotation', proforma: 'Proforma', 'credit-note': 'Credit Note', 'delivery-challan': 'Challan', 'sales-order': 'Sales Order' })[invoiceType] || 'Invoice',
    placeOfSupply: placeOfSupplyText, clientAbroad, clientCountry, clientTaxIdLabel, paymentLink, purposeCode,
    exportIec, // v1.10.90 (#321)
    shipTo: shipToParty,
    sig: gridSig,
    notices: gridNotices,
    termsHtml: !_ps.termsSeparatePage && showTerms && htmlHasText(sanitizedTerms) ? sanitizedTerms : '',
    notesHtml: !_ps.termsSeparatePage && showNotes && htmlHasText(sanitizedNotes) ? sanitizedNotes : '',
    termsClassMod,
    t: {
      logo: showLogo, businessName: showBusinessName, businessAddress: showBusinessAddress,
      businessPhone: showBusinessPhone, businessEmail: showBusinessEmail, gstin: showGSTIN, state: showState,
      clientAddress: showClientAddress, clientPhone: showClientPhone, clientEmail: showClientEmail,
      placeOfSupply: showPlaceOfSupply, invoiceNumber: showInvoiceNumber, invoiceDate: showInvoiceDate, dueDate: showDueDate,
      hsn: showHSN, itemQty: showItemQty, itemUnit: showItemUnit, rate: showRateColumn, mrp: showMRP,
      inclGst: showTotalInclGst, // v1.10.88 (#253) - Total incl. GST column
      batch: showBatch, // v1.10.88 (#229) - Batch and Exp. columns
      free: hasFree, // v1.10.90 (#276) - Free column
    },
    // v1.10.90 (#314) - 0% charge lines printed below the taxes (Tally / Boxed).
    chargesBelowTaxes: opt('chargesBelowTaxes', false),
  } : null;

  return (
    <div
      className={`invoice-preview-container ${paperCfg.cssClass} template-${pdfStyleVariant}`}
      data-user-colors={_ps_final.userColorsEnabled ? '1' : '0'}
      data-text-bold={pdfFontWeightCss === 600 ? '1' : undefined} data-row-density={_ps_final.rowDensity || 'normal'}
      data-header-compact={_ps_final.headerCompact ? '1' : '0'}
      ref={setSheetRef} {...(previewOnly ? {} : { id: 'invoice-preview' })} style={finalContainerStyle}>
      {cancelled && (
        <div aria-hidden="true" style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none', zIndex: 5,
        }}>
          <span style={{
            transform: 'rotate(-24deg)', whiteSpace: 'nowrap',
            fontSize: '3.6rem', fontWeight: 800, letterSpacing: '0.18em',
            color: 'rgba(220, 38, 38, 0.22)',
            border: '6px solid rgba(220, 38, 38, 0.22)', borderRadius: 14,
            padding: '0.3rem 1.6rem',
          }}>CANCELLED</span>
        </div>
      )}
      {/* v1.10.83 (#111) - one block, at the top of every design. */}
      {/* v1.10.84 - reported (email, Bir Pandey): the copy label ("ORIGINAL
          FOR RECIPIENT"), stamped on the PDF's top-right corner 4-10 mm from
          the top, sat on the IRN QR code. With copy labels on, the block
          starts below the label (about 12 mm, less any top print margin). */}
      {einv && (
        <div data-pdf-page-boundary="" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.6rem 1.25rem', ...(copyLabelGap ? { paddingTop: copyLabelGap } : {}), borderBottom: '1px solid #cbd5e1', fontSize: '0.72rem', color: '#0f172a', lineHeight: 1.6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, letterSpacing: '0.04em', color: '#334155' }}>E-INVOICE</div>
            <div><strong>IRN:</strong> <span style={{ wordBreak: 'break-all' }}>{einv.irn}</span></div>
            <div><strong>Ack No:</strong> {einv.ackNo}<span style={{ marginLeft: '1.25rem' }}><strong>Ack Date:</strong> {einv.ackDate}</span></div>
          </div>
          {irnQr && <img src={irnQr} alt="E-invoice QR code" style={{ width: 120, height: 120, flexShrink: 0 }} />}
        </div>
      )}
      {isGrid && <InvoiceGridLayout ctx={gridCtx} />}
      {isGrid && _ps.termsSeparatePage && (htmlHasText(sanitizedTerms) || htmlHasText(sanitizedNotes)) && (
        <div data-pdf-page="terms" style={{ padding: '2rem', pageBreakBefore: 'always', breakBefore: 'page' }}>
          {showTerms && htmlHasText(sanitizedTerms) && (
            <div className="inv-footer-block">
              <h4 className="inv-section-label">{getLabel(_ps_labels, 'terms')}</h4>
              <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: sanitizedTerms }} />
            </div>
          )}
          {showNotes && htmlHasText(sanitizedNotes) && (
            <div className="inv-footer-block" style={{ marginTop: '2rem' }}>
              <h4 className="inv-section-label">{getLabel(_ps_labels, 'notes')}</h4>
              <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: sanitizedNotes }} />
            </div>
          )}
        </div>
      )}
      {!isGrid && (<>
      {!hideHeaderBecauseLetterhead && pdfStyle === 'modern' && renderModernHeader()}
      {!hideHeaderBecauseLetterhead && pdfStyle === 'minimal' && renderMinimalHeader()}
      {!hideHeaderBecauseLetterhead && pdfStyle === 'classic' && renderClassicHeader()}
      {!hideHeaderBecauseLetterhead && isCompactGst && renderCompactGstHeader()}

      {renderParties()}

      {/* v1.10.73 - order / dispatch / reference details, when any are filled */}
      {orderDetails.length > 0 && (
        <div className="inv-parties inv-order-details" data-pdf-page-boundary=""
          style={{ margin: isCompactGst ? 0 : pdfStyle === 'classic' ? '0 0 0.75rem' : '0 2rem 0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '0.25rem 1rem', fontSize: '0.75rem' }}>
          {orderDetails.map((f) => (
            <div key={f.key} style={f.wide ? { gridColumn: '1 / -1' } : undefined}>
              <span style={{ color: '#475569' }}>{f.label}: </span><strong>{f.value}</strong>
            </div>
          ))}
        </div>
      )}

      {/* Items table */}
      <table className="inv-table" style={{ tableLayout: 'auto', ...(pdfStyle === 'modern' ? { margin: '0 2rem', width: 'calc(100% - 4rem)' } : pdfStyle === 'minimal' ? { margin: '0 2rem', width: 'calc(100% - 4rem)', borderTop: 'none' } : {}) }}>
        {isCompactGst && (
          <colgroup>
            {compactColumnWeights.map((weight, index) => (
              <col key={index} style={{ width: `${weight ? weight / compactWidthScale : compactDescriptionWidth}%` }} />
            ))}
          </colgroup>
        )}
        <thead>
          {showTaxCols ? (
            isIndia && isInterstate ? (
              <>
                <tr>
                  <th className="inv-th" rowSpan="2">#</th>
                  <th className="inv-th" rowSpan="2">{isCompactGst ? 'Item & Description' : 'Description'}</th>
                  {showHSN && <th className={`inv-th inv-th-center${isCompactGst ? ' inv-th-hsn' : ''}`} rowSpan="2">{hsnTitle}</th>}
                  {showBatch && <><th className="inv-th inv-th-center" rowSpan="2">Batch</th><th className="inv-th inv-th-center" rowSpan="2">Exp.</th></>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">Size</th>}
                  {showItemQty && <th className="inv-th inv-th-center" rowSpan="2">Qty</th>}
                  {hasFree && <th className="inv-th inv-th-center" rowSpan="2">Free</th>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">SQFT</th>}
                  {showMRP && <th className="inv-th inv-th-right" rowSpan="2">MRP</th>}
                  {showRateColumn && <th className="inv-th inv-th-right" rowSpan="2">Rate</th>}
                  {hasAnyDiscount && <th className="inv-th inv-th-right" rowSpan="2">Disc.</th>}
                  <th className="inv-th inv-th-center" colSpan="2" style={{ borderBottom: '1px solid #cbd5e1' }}>IGST</th>
                  <th className="inv-th inv-th-right" rowSpan="2">{isCompactGst ? <>Taxable<br />Value</> : 'Amount'}</th>
                  {inclTh(2)}
                </tr>
                <tr>
                  <th className="inv-th inv-th-center">%</th>
                  <th className="inv-th inv-th-right">Amt</th>
                </tr>
              </>
            ) : isIndia ? (
              <>
                <tr>
                  <th className="inv-th" rowSpan="2">#</th>
                  <th className="inv-th" rowSpan="2">{isCompactGst ? 'Item & Description' : 'Description'}</th>
                  {showHSN && <th className={`inv-th inv-th-center${isCompactGst ? ' inv-th-hsn' : ''}`} rowSpan="2">{hsnTitle}</th>}
                  {showBatch && <><th className="inv-th inv-th-center" rowSpan="2">Batch</th><th className="inv-th inv-th-center" rowSpan="2">Exp.</th></>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">Size</th>}
                  {showItemQty && <th className="inv-th inv-th-center" rowSpan="2">Qty</th>}
                  {hasFree && <th className="inv-th inv-th-center" rowSpan="2">Free</th>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">SQFT</th>}
                  {showMRP && <th className="inv-th inv-th-right" rowSpan="2">MRP</th>}
                  {showRateColumn && <th className="inv-th inv-th-right" rowSpan="2">Rate</th>}
                  {hasAnyDiscount && <th className="inv-th inv-th-right" rowSpan="2">Disc.</th>}
                  <th className="inv-th inv-th-center" colSpan="2" style={{ borderBottom: '1px solid #cbd5e1' }}>CGST</th>
                  <th className="inv-th inv-th-center" colSpan="2" style={{ borderBottom: '1px solid #cbd5e1' }}>{totals.isIntraUT ? 'UTGST' : 'SGST'}</th>
                  <th className="inv-th inv-th-right" rowSpan="2">{isCompactGst ? <>Taxable<br />Value</> : 'Amount'}</th>
                  {inclTh(2)}
                </tr>
                <tr>
                  <th className="inv-th inv-th-center">%</th>
                  <th className="inv-th inv-th-right">Amt</th>
                  <th className="inv-th inv-th-center">%</th>
                  <th className="inv-th inv-th-right">Amt</th>
                </tr>
              </>
            ) : (
              // Foreign: single tax column (VAT/SST/etc.) — no CGST/SGST/IGST split
              <>
                <tr>
                  <th className="inv-th" rowSpan="2">#</th>
                  <th className="inv-th" rowSpan="2">{isCompactGst ? 'Item & Description' : 'Description'}</th>
                  {showHSN && <th className={`inv-th inv-th-center${isCompactGst ? ' inv-th-hsn' : ''}`} rowSpan="2">{hsnTitle}</th>}
                  {showBatch && <><th className="inv-th inv-th-center" rowSpan="2">Batch</th><th className="inv-th inv-th-center" rowSpan="2">Exp.</th></>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">Size</th>}
                  {showItemQty && <th className="inv-th inv-th-center" rowSpan="2">Qty</th>}
                  {hasFree && <th className="inv-th inv-th-center" rowSpan="2">Free</th>}
                  {hasSize && <th className="inv-th inv-th-center" rowSpan="2">SQFT</th>}
                  {showMRP && <th className="inv-th inv-th-right" rowSpan="2">MRP</th>}
                  {showRateColumn && <th className="inv-th inv-th-right" rowSpan="2">Rate</th>}
                  {hasAnyDiscount && <th className="inv-th inv-th-right" rowSpan="2">Disc.</th>}
                  <th className="inv-th inv-th-center" colSpan="2" style={{ borderBottom: '1px solid #cbd5e1' }}>{taxLabel}</th>
                  <th className="inv-th inv-th-right" rowSpan="2">{isCompactGst ? <>Taxable<br />Value</> : 'Amount'}</th>
                  {inclTh(2)}
                </tr>
                <tr>
                  <th className="inv-th inv-th-center">%</th>
                  <th className="inv-th inv-th-right">Amt</th>
                </tr>
              </>
            )
          ) : (
            <tr>
              <th className="inv-th">#</th>
              <th className="inv-th">{isCompactGst ? 'Item & Description' : 'Description'}</th>
              {showHSN && <th className={`inv-th inv-th-center${isCompactGst ? ' inv-th-hsn' : ''}`}>{hsnTitle}</th>}
              {showBatch && <><th className="inv-th inv-th-center">Batch</th><th className="inv-th inv-th-center">Exp.</th></>}
              {hasSize && <th className="inv-th inv-th-center">Size</th>}
              {showItemQty && <th className="inv-th inv-th-center">Qty</th>}
              {hasFree && <th className="inv-th inv-th-center">Free</th>}
              {hasSize && <th className="inv-th inv-th-center">SQFT</th>}
              {showMRP && <th className="inv-th inv-th-right">MRP</th>}
              {showRateColumn && <th className="inv-th inv-th-right">Rate</th>}
              {hasAnyDiscount && <th className="inv-th inv-th-right">Disc.</th>}
              <th className="inv-th inv-th-right">Amount</th>
              {inclTh()}
            </tr>
          )}
        </thead>
        <tbody>
          {items.map((item, index) => {
            // Shared with the grid designs and the HSN summary (lineCalc).
            const { discount, taxable: afterDiscount, tax: taxAmount, rate: taxRate, shownRate, shownDiscount } = lineCalc(item);
            const halfRate = taxRate / 2;
            const halfTax = taxAmount / 2;
            const cgstAmt = rowGst ? rowGst[index].cgst : halfTax; // v1.10.88, see rowGst
            const sgstAmt = rowGst ? rowGst[index].sgst : halfTax;
            return (
              <tr key={item.id} className={index % 2 === 0 ? 'inv-tr-even' : ''}>
                <td className="inv-td inv-td-muted">{index + 1}</td>
                <td className="inv-td inv-td-name">
                  <span style={itemTextStyle(options, 'Name')}>{item.name || '-'}</span>
                  {/* v1.10.22 — optional per-line description shown under the
                      name in a smaller, muted font. Renders only when set so
                      pre-existing invoices without a description look
                      identical. */}
                  {item.description && (
                    <div style={{ fontSize: '0.78em', color: '#475569', marginTop: 2, whiteSpace: 'pre-wrap', ...itemTextStyle(options, 'Desc', { baseEm: 0.78 }) }}>
                      {item.description}
                    </div>
                  )}
                  {/* v1.10.90 (#319) - serial numbers / IMEI, only on a line that has them. */}
                  {serialText(item) && (
                    <div className="inv-serial" style={{ fontSize: '0.78em', color: '#475569', marginTop: 2, wordBreak: 'break-word' }}>S/N: {serialText(item)}</div>
                  )}
                  {/* v1.10.90 - Your fields on the line ("Size: M · Colour: Red"), as saved with the invoice. */}
                  {lineFieldsText(item) && (
                    <div className="inv-line-fields" style={{ fontSize: '0.78em', color: '#475569', marginTop: 2, wordBreak: 'break-word' }}>{lineFieldsText(item)}</div>
                  )}
                </td>
                {showHSN && <td className={`inv-td inv-td-center inv-td-muted${isCompactGst ? ' inv-td-hsn' : ''}`}>{item.hsn || '-'}</td>}
                {showBatch && <><td className="inv-td inv-td-center">{item.batch || '-'}</td><td className="inv-td inv-td-center">{expiryText(item.expiry) || '-'}</td></>}
                {hasSize && <td className="inv-td inv-td-center">{sizeLabel(item.size)}</td>}
                {showItemQty && <td className="inv-td inv-td-center">{printedQty(item)}</td>}
                {hasFree && <td className="inv-td inv-td-center">{freeText(item)}</td>}
                {hasSize && <td className="inv-td inv-td-center">{item.size ? lineSqft(item).toFixed(2) : ''}</td>}
                {showMRP && <td className="inv-td inv-td-right">{mrpText(item)}</td>}
                {showRateColumn && <td className="inv-td inv-td-right">{item.size?.manual ? '-' : fmt(shownRate)}</td>}
                {hasAnyDiscount && <td className="inv-td inv-td-right">{discount > 0 ? fmt(shownDiscount) : '-'}</td>}
                {showTaxCols && (
                  isIndia && isInterstate ? (
                    <>
                      <td className="inv-td inv-td-center">{taxRate}%</td>
                      <td className="inv-td inv-td-right">{fmt(taxAmount)}</td>
                    </>
                  ) : isIndia ? (
                    <>
                      <td className="inv-td inv-td-center">{halfRate}%</td>
                      <td className="inv-td inv-td-right">{fmt(cgstAmt)}</td>
                      <td className="inv-td inv-td-center">{halfRate}%</td>
                      <td className="inv-td inv-td-right">{fmt(sgstAmt)}</td>
                    </>
                  ) : (
                    <>
                      <td className="inv-td inv-td-center">{taxRate}%</td>
                      <td className="inv-td inv-td-right">{fmt(taxAmount)}</td>
                    </>
                  )
                )}
                <td className="inv-td inv-td-right inv-td-amount">{fmt(afterDiscount)}</td>
                {showTotalInclGst && <td className="inv-td inv-td-right">{fmt(lineInclGst(item, index))}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Totals section */}
      <div className="inv-totals-section" style={pdfStyle !== 'classic' && !isCompactGst ? { padding: '1rem 2rem' } : {}}>
        <div className="inv-words">
          {showAmountWords && (
            <>
              <h4 className="inv-section-label">{getLabel(_ps_labels, 'amountInWords')}</h4>
              <p className="inv-words-text">{amountInWords(totals.total)}</p>
              {/* v1.9.1 — dual currency below the words line (foreign clients) */}
              {dualCurrencyOn && (
                <p style={{ fontSize: '0.85em', color: '#555', fontStyle: 'italic', margin: '0.15rem 0 0' }}>
                  Total: {fmt(totals.total)} · {fmtDualSecondary(totals.total)}
                </p>
              )}
            </>
          )}
          {/* UPI QR Code */}
          {qrDataUrl && (
            <div className={isCompactGst ? 'inv-compact-qr' : undefined} style={{ marginTop: isCompactGst ? '0.4rem' : '1.25rem' }}>
              <h4 className="inv-section-label">SCAN TO PAY (UPI)</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <img src={qrDataUrl} alt="UPI QR" style={{ width: '90px', height: '90px', borderRadius: '6px', border: '1px solid #e2e8f0' }} />
                <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.5 }}>
                  <p style={{ margin: 0, color: '#475569' }}>UPI ID:</p>
                  <p style={{ margin: 0, color: '#334155', fontWeight: 600, fontSize: '0.75rem' }}>{upiId}</p>
                  <p style={{ margin: '0.25rem 0 0', color: '#475569' }}>{fmt(totals.total)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="inv-totals">
          {showSubtotal && (
            <div className="inv-total-row">
              {/* v1.10.74 - Subtotal / Total Due / Authorized Signatory now follow the label language. */}
              <span>{getLabel(_ps_labels, 'subtotal')}</span>
              <span>{fmt(printedSubtotal(totals))}</span>
            </div>
          )}
          {lineDisc > 0 && (
            <div className="inv-total-row" style={{ color: '#dc2626' }}>
              <span>Discount</span>
              <span>- {fmt(lineDisc)}</span>
            </div>
          )}
          {tradeDisc > 0 && (
            <div className="inv-total-row" style={{ color: '#dc2626' }}>
              <span>{tradeDiscLabel}</span>
              <span>- {fmt(tradeDisc)}</span>
            </div>
          )}
          {showGST && (
            isIndia && isInterstate ? (
              <div className="inv-total-row">
                <span>IGST</span>
                <span>{fmt(totals.igst)}</span>
              </div>
            ) : isIndia ? (
              <>
                <div className="inv-total-row">
                  <span>CGST</span>
                  <span>{fmt(totals.cgst)}</span>
                </div>
                {/* Intra-UT supplies charge UTGST, not SGST: this row read
                    "SGST 0.00" and the UTGST was missing from the printout. */}
                <div className="inv-total-row">
                  <span>{totals.isIntraUT ? 'UTGST' : 'SGST'}</span>
                  <span>{fmt((totals.sgst || 0) + (totals.utgst || 0))}</span>
                </div>
              </>
            ) : (
              <div className="inv-total-row">
                <span>{taxLabel}</span>
                <span>{fmt((totals.cgst || 0) + (totals.sgst || 0) + (totals.igst || 0))}</span>
              </div>
            )
          )}
          {totals.cess > 0 && (
            <div className="inv-total-row">
              <span>GST Cess</span>
              <span>{fmt(totals.cess)}</span>
            </div>
          )}
          {totals.tcsAmount > 0 && (
            <div className="inv-total-row">
              <span>TCS{sectionPrint(options.tcsSection, options.tcsRate)}</span>
              <span>{fmt(totals.tcsAmount)}</span>
            </div>
          )}
          {/* v1.10.22 — invoice-level (post-tax) discount, if any. */}
          {totals.invoiceDiscountAmount > 0 && (
            <div className="inv-total-row" style={{ color: '#dc2626' }}>
              <span>
                Discount on total
                {totals.invoiceDiscountType === 'percent' && totals.invoiceDiscountValue > 0
                  ? ` (${totals.invoiceDiscountValue}%)`
                  : ''}
              </span>
              <span>−{fmt(totals.invoiceDiscountAmount)}</span>
            </div>
          )}
          {totals.roundOff !== undefined && totals.roundOff !== 0 && (
            <div className="inv-total-row" style={{ color: '#64748b', fontStyle: 'italic' }}>
              <span>Round-off</span>
              <span>{totals.roundOff > 0 ? '+' : ''}{fmt(totals.roundOff)}</span>
            </div>
          )}
          {isCompactGst ? (
            <div className="inv-total-row inv-total-final inv-compact-grand-total">
              <span>{invoiceType === 'credit-note' ? 'Credit Amount' : totalDueLabel}</span>
              <span>{fmt(totals.total)}</span>
            </div>
          ) : pdfStyle === 'modern' ? (
            <div className="inv-total-row inv-total-final inv-total-modern" style={{ background: accent, color: '#fff', borderRadius: '6px', padding: '0.6rem 0.75rem', marginTop: '0.25rem' }}>
              <span style={{ color: '#fff' }}>{invoiceType === 'credit-note' ? 'Credit Amount' : totalDueLabel}</span>
              <span style={{ color: '#fff' }}>{fmt(totals.total)}</span>
            </div>
          ) : (
            <div className="inv-total-row inv-total-final">
              <span>{invoiceType === 'credit-note' ? 'Credit Amount' : totalDueLabel}</span>
              <span style={{ color: accent }}>{fmt(totals.total)}</span>
            </div>
          )}
          {totals.tdsAmount > 0 && (
            <>
              <div className="inv-total-row" style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.25rem', borderTop: '1px dashed #e2e8f0', paddingTop: '0.4rem' }}>
                <span>Less: TDS{sectionPrint(options.tdsSection, options.tdsRate)}</span>
                <span>− {fmt(totals.tdsAmount)}</span>
              </div>
              <div className="inv-total-row" style={{ fontWeight: 600, color: '#0f766e', fontSize: '0.78rem' }}>
                <span>Net Receivable</span>
                <span>{fmt(totals.netReceivable)}</span>
              </div>
            </>
          )}
          {paidLine && (
            <>
              {/* v1.10.90 (#304) - credit notes used on it, each on its own line. */}
              {[...(paidLine.credits || []).map((c) => [`Credit note ${c.no} applied`, c.amount]),
                ...(paidLine.paid > 0.005 ? [[`Paid${paidLine.by ? ` (${paidLine.by})` : ''}`, paidLine.paid]] : [])].map(([label, amount], i) => (
                <div key={label} className="inv-total-row" style={{ color: '#64748b', fontSize: '0.78rem', ...(i === 0 ? { marginTop: '0.25rem', borderTop: '1px dashed #e2e8f0', paddingTop: '0.4rem' } : {}) }}>
                  <span>{label}</span>
                  <span>− {fmt(amount)}</span>
                </div>
              ))}
              <div className="inv-total-row" style={{ fontWeight: 600, fontSize: '0.78rem' }}>
                <span>Balance due</span>
                <span>{fmt(paidLine.balance)}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {(showHsnSummary && hsnRows.length > 0) || (showTaxInWords && totalTax > 0) ? (
        <div style={{ margin: pdfStyle === 'classic' ? '0 0 0.75rem' : '0 2rem 0.75rem', fontSize: '0.75rem' }}>
          {showHsnSummary && hsnRows.length > 0 && (
            <HsnSummaryTable ctx={{ hsnRows, isIndia, isInterstate, taxLabel, totals }} />
          )}
          {showTaxInWords && totalTax > 0 && (
            <p data-pdf-page-boundary="" style={{ margin: '0.35rem 0 0' }}>
              Tax amount (in words): <strong>{currencySymbol === 'INR' ? numberToWords(totalTax) : amountInWords(totalTax)}</strong>
            </p>
          )}
        </div>
      ) : null}

      {/* v1.10.83 - export / SEZ endorsement (Rule 46). The wording is the
          rule's, word for word; how it looks is not, so it is one quiet line
          ("do we need to write the LUT thing this loud?"). */}
      {exportDecl && (
        <div style={{ margin: '0 2rem 0.5rem', fontSize: '0.68rem', lineHeight: 1.45, color: '#475569', fontWeight: 400 }}>
          {exportDecl}
        </div>
      )}

      {/* Reverse-charge declaration (India) — printed prominently between the
          tax block and the footer when the seller has flagged this invoice as
          RCM. The buyer is responsible for paying GST under Section 9(3)/9(4). */}
      {options.reverseCharge && isIndia && showGST && (
        <div style={{ margin: '0 2rem 0.5rem', padding: '0.5rem 0.75rem', background: 'var(--warn-bg)', border: '1px solid var(--warn-border)', borderRadius: 4, fontSize: '0.78rem', color: 'var(--warn-text)' }}>
          <strong>Reverse Charge applicable.</strong> GST is payable by the recipient under Section 9(3)/9(4) of the CGST Act.
        </div>
      )}

      {/* Composition-scheme mandatory declaration — Rule 46A of CGST Rules. The
          exact wording is prescribed; do not paraphrase. */}
      {invoiceType === 'composition' && (
        <div style={{ margin: '0 2rem 0.5rem', padding: '0.5rem 0.75rem', background: 'var(--info-bg)', border: '1px solid var(--info-border)', borderRadius: 4, fontSize: '0.78rem', color: 'var(--info-text)', fontStyle: 'italic' }}>
          "Composition taxable person, not eligible to collect tax on supplies."
          &nbsp;<span style={{ fontStyle: 'normal', fontSize: '0.7rem' }}>(Rule 46A, CGST Rules)</span>
        </div>
      )}

      {/* Footer */}
      <div className={`inv-footer${isCompactGst ? ' inv-compact-footer' : ''}`} style={pdfStyle !== 'classic' && !isCompactGst ? { padding: '1rem 2rem' } : {}}>
        <div className="inv-footer-left">
          {/* Bank details render from the resolved payment account. Account fields
              fall back to the flat profile fields when neither array entry nor flat
              field exists — guarantees byte-identical PDFs for v1.4.3 invoices. */}
          {showBankDetails && (account?.bankName || profile?.bankName) && (
            <div className="inv-footer-block">
              <h4 className="inv-section-label">{getLabel(_ps_labels, 'bankDetails')}</h4>
              {showAccountLabel && account?.label && (
                <p style={{ margin: '0 0 0.25rem', fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>
                  Pay via: <strong style={{ color: '#334155' }}>{account.label}</strong>
                </p>
              )}
              {/* v1.10.84 - one aligned list: labels in one column, every value
                  lined up in the next (the values sat at different places when a
                  label was wider than its space). Holder name first: payers need
                  it for NEFT / RTGS (v1.10.37). Values stay <p> so each design's
                  own value style applies. */}
              <div className="inv-footer-details inv-bank-grid">
                {[
                  (account?.accountHolderName || profile?.businessName) && ['A/C Name', account?.accountHolderName || profile.businessName],
                  ['Bank', account?.bankName || profile.bankName],
                  ['A/C No', <>{account?.accountNumber || profile.accountNumber}
                    {account?.accountType && (
                      <span style={{ marginLeft: '0.4rem', fontSize: '0.85em', color: '#64748b' }}>
                        · {({ savings: 'Savings', current: 'Current', cc: 'Cash Credit', od: 'Overdraft', nre: 'NRE', nro: 'NRO' })[account.accountType] || account.accountType}
                      </span>
                    )}</>],
                  (account?.ifsc || profile.ifsc) && [sellerCC.bankLabel || 'IFSC', account?.ifsc || profile.ifsc],
                  (account?.swift || profile.swift) && ['SWIFT/BIC', account?.swift || profile.swift],
                  account?.iban && ['IBAN', account.iban],
                  purposeCode && ['Purpose code', purposeCodeText(purposeCode)],
                  profile.pan && isIndia && ['PAN', profile.pan],
                ].filter(Boolean).map(([label, value]) => (
                  <React.Fragment key={label}>
                    <span className="inv-detail-label">{label}</span>
                    <p>{value}</p>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
          {paymentLink && (
            <div className="inv-footer-block">
              <h4 className="inv-section-label">PAY ONLINE</h4>
              <p className="inv-terms" style={{ wordBreak: 'break-all' }}>{paymentLink}</p>
            </div>
          )}
          {exchangeRateLine && (
            <div className="inv-footer-block">
              <h4 className="inv-section-label">EXCHANGE RATE</h4>
              <p className="inv-terms">{exchangeRateLine}</p>
            </div>
          )}
          {/* Terms and notes accept rich HTML; same DOMPurify sanitization the extraSections
              block uses, which keeps b/i/u/lists/links/headings and strips everything else.
              v1.10.5 — audit M25 fix. `termsSeparatePage` was a saved
              setting the UI toggled but nothing consumed. Now: when
              true, T&C + notes render inside a `data-pdf-page` container
              (same mechanism the extraSections feature uses). buildPDF's
              extraPages loop then captures it as its own PDF page. */}
          {!_ps.termsSeparatePage && (() => {
            const termsHtml = customTerms ? splitNumberedTerms(DOMPurify.sanitize(customTerms)) : '';
            const hasTerms = htmlHasText(termsHtml);
            return showTerms && hasTerms ? (
              <div className="inv-footer-block">
                <h4 className="inv-section-label">{getLabel(_ps_labels, 'terms')}</h4>
                <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: termsHtml }} />
              </div>
            ) : null;
          })()}
          {!_ps.termsSeparatePage && (() => {
            const notesHtml = customNotes ? splitNumberedTerms(DOMPurify.sanitize(customNotes)) : '';
            const hasNotes = htmlHasText(notesHtml);
            return showNotes && hasNotes ? (
              <div className="inv-footer-block">
                <h4 className="inv-section-label">{getLabel(_ps_labels, 'notes')}</h4>
                <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: notesHtml }} />
              </div>
            ) : null;
          })()}
          {/* v1.10.70 (#72) - below Terms & Conditions, as asked. */}
          {showSystemGeneratedNote && (
            <div className="inv-footer-block inv-system-note">
              <p className="inv-terms" style={{ margin: 0, fontStyle: 'italic' }}>
                <strong>Note:</strong> This is a system-generated invoice. No signature or stamp is required.
              </p>
            </div>
          )}
          {showDeclaration && (
            <div className="inv-footer-block">
              <h4 className="inv-section-label">DECLARATION</h4>
              <p className="inv-terms" style={{ margin: 0 }}>{declarationText}</p>
            </div>
          )}
        </div>
        {/* v1.10.5 — Separate T&C page. Uses the same data-pdf-page
             attribute the extraSections feature uses, so buildPDF's
             existing extraPages loop captures it on its own page. */}
        {_ps.termsSeparatePage && (customTerms || customNotes) && (
          <div data-pdf-page="terms" style={{ padding: '2rem', pageBreakBefore: 'always', breakBefore: 'page' }}>
            {(() => {
              const termsHtml = customTerms ? splitNumberedTerms(DOMPurify.sanitize(customTerms)) : '';
              const hasTerms = htmlHasText(termsHtml);
              return showTerms && hasTerms ? (
                <div className="inv-footer-block">
                  <h4 className="inv-section-label">{getLabel(_ps_labels, 'terms')}</h4>
                  <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: termsHtml }} />
                </div>
              ) : null;
            })()}
            {(() => {
              const notesHtml = customNotes ? splitNumberedTerms(DOMPurify.sanitize(customNotes)) : '';
              const hasNotes = htmlHasText(notesHtml);
              return showNotes && hasNotes ? (
                <div className="inv-footer-block" style={{ marginTop: '2rem' }}>
                  <h4 className="inv-section-label">{getLabel(_ps_labels, 'notes')}</h4>
                  <div className={`inv-terms inv-rich ${termsClassMod}`} dangerouslySetInnerHTML={{ __html: notesHtml }} />
                </div>
              ) : null;
            })()}
          </div>
        )}
        {(() => {
          // v1.9.0: signature source priority — profile.signature (per-business,
          // legacy), then printSettings.signatureImage (app-wide default set
          // via Print Settings). Same for the signatory name.
          const printCfg = _ps;  // v1.10.4 — reuse top-of-function read
          const sigImg = profile?.signature || (printCfg.signatureShow !== false ? printCfg.signatureImage : null);
          const sigName = profile?.businessName || printCfg.signatureName;
          // v1.10.67 (#66 item 13) — the stamp is a separate image with its own
          // height, so it no longer has to be pasted into the signature file.
          // Either one alone is enough to print the block.
          const stampImg = profile?.stamp || null;
          const sigMaxHeight = Number(profile?.signatureHeight) || 60;
          const stampMaxHeight = Number(profile?.stampHeight) || 70;
          // v1.10.87 (#231) - the block used to vanish when no signature or
          // stamp image was uploaded (most businesses), so "Authorized
          // Signatory" never printed in Classic / Modern / Minimal. With no
          // image it now leaves a space to sign by hand, as Boxed and Tally do.
          // v1.10.88 - the usual Indian order, at the bottom right of the
          // footer: "For <business>", the signature / stamp (or a space to
          // sign by hand), a line, then "Authorized Signatory". The label used
          // to sit above the name with a big gap under it.
          if (!showSignature) return null;
          return (
            <div className={`inv-signature${isCompactGst ? ' inv-compact-signature' : ''}`}>
              {sigName && <p className="inv-sig-name">For {sigName}</p>}
              {(sigImg || stampImg)
                ? <SignatureImages sigImg={sigImg} stampImg={stampImg} sigHeight={sigMaxHeight} stampHeight={stampMaxHeight}
                    layout={profile?.signLayout} align="right" gap={8} spaceBelow={0} />
                : <div className="inv-sig-space" />}
              <div className="inv-sig-line" />
              {showSignatoryText && <p className="inv-sig-label">{getLabel(_ps_labels, 'authorizedSignatory')}</p>}
            </div>
          );
        })()}
      </div>
      </>)}

      {/* Extra Sections - each starts on new page */}
      {(() => {
        const filtered = extraSections.filter(s => s.title || s.content);
        // v1.10.74 - dropped "Page N of M": M assumed a one-page invoice, so it
        // was wrong whenever the invoice itself ran longer.
        return filtered.map((section, idx) => (
          <div key={section.id} className="inv-extra-page" data-pdf-page={idx + 2}>
            <div className="inv-extra-page-header">
              <div>
                <span className="inv-extra-ref">{customTitle} — {details?.invoiceNumber}</span>
                {client?.name && <span className="inv-extra-ref"> | {client.name}</span>}
              </div>
            </div>
            {section.title && <h4 className="inv-section-label" style={{ marginBottom: '0.75rem' }}>{section.title.toUpperCase()}</h4>}
            {section.content && (
              <div className="inv-extra-content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(section.content) }} />
            )}
          </div>
        ));
      })()}

      {/* Watermark for proforma */}
      {invoiceType === 'proforma' && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%) rotate(-35deg)',
          fontSize: '5rem', fontWeight: 800, color: `${accent}0a`,
          pointerEvents: 'none', whiteSpace: 'nowrap'
        }}>
          ESTIMATE
        </div>
      )}

      {/* Bottom bar for modern style */}
      {pdfStyle === 'modern' && (
        <div style={{ height: '4px', background: accent, marginTop: 'auto' }} />
      )}
    </div>
  );
});

export default InvoicePreview;
