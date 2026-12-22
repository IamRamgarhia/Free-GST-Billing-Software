// v1.10.89 - the options a new invoice starts with, and the sample invoice the
// previews show (Customise invoice, and Preview invoice in Settings). Moved out
// of InvoiceGenerator.jsx so both show the same thing.

// v1.10.89 - two lines that show every column in a preview.
export const sampleLines = (taxPercent) => [
  { id: 's1', name: 'Sample product', description: 'Blue, pack of 10', hsn: '4820', quantity: 2, unit: 'Nos', rate: 500, mrp: 600, discount: 5, discountType: 'percent', taxPercent, cessPercent: 0 },
  { id: 's2', name: 'Second sample product', description: '', hsn: '4821', quantity: 1, unit: 'Nos', rate: 250, mrp: 300, discount: 0, taxPercent, cessPercent: 0 },
];
export const sampleBuyer = (state) => ({ name: 'Sample customer', address: '12 Sample Road', phone: '98765 43210', email: 'customer@example.com', state: state || '' });

export const DEFAULT_OPTIONS = {
  showGST: true,
  showState: true,
  showGSTIN: true,
  showPlaceOfSupply: true,
  showHSN: true,
  showDiscount: true,
  showBankDetails: true,
  showUPI: true,
  showLogo: true,
  showSignature: true,
  showTerms: true,
  showNotes: true,
  showAmountWords: true,
  showDueDate: true,
  showItemQty: true,
  showRoundOff: true, // v1.10.75 - on for new installs; a saved choice still wins
  invoiceMode: 'goods',    // 'goods' | 'services' | 'mixed' — drives default unit + dropdown filter
  // Paper / print size (v1.8.1+). See PAPER_SIZES in utils.js.
  //   Sheet: 'a4' | 'a4Landscape' | 'a5' | 'a5Landscape'
  //   Thermal: 'thermal80' | 'thermal58'
  paperSize: 'a4',
  // Thermal-only settings (v1.8.3) — only apply when paperSize starts with
  // 'thermal'. Left at defaults for sheet formats (they're ignored).
  //   thermalFontSize: 'small' | 'medium' (default) | 'large'
  //   thermalCompact: false → include address/HSN/rate line per item
  //                   true  → compact mode, shorter format
  //   thermalCutMark: true  → adds "----- cut here -----" at end for
  //                          auto-cutter thermal printers
  thermalFontSize: 'medium',
  thermalCompact: false,
  thermalCutMark: true,
  recurring: null,         // null OR { enabled, frequency, interval, nextDate, endMode, endDate, maxOccurrences }
  showCess: false,         // when true, exposes per-line Cess % input (India-only)
  reverseCharge: false,    // when true, GST is paid by the recipient (Section 9(3)/9(4))
  showTDS: false,
  tdsSection: '194Q',
  tdsRate: 0.1,
  // v1.10.31 — Data-F2.3: `tdsCumulativeThisYear` / `tcsCumulativeThisYear`
  // were read by the totals memo and by `computeInvoiceTotals`'s ₹50L
  // threshold logic, but never declared in DEFAULT_OPTIONS. That meant a
  // fresh invoice had `undefined` for both, so the marginal-only threshold
  // logic silently charged TDS/TCS from rupee-one instead of only after
  // the client's running annual cumulative crossed ₹50L. Now the defaults
  // exist; a future feature can auto-populate them from prior bills.
  tdsCumulativeThisYear: 0,
  showTCS: false,
  tcsSection: '52',
  tcsRate: 0.5, // CGST section 52: 0.5% since 10 July 2024
  tcsCumulativeThisYear: 0,
  customTitle: '',
  currency: 'INR',
  exchangeRate: '',
  selectedAccountId: null,   // null ⇒ resolve via last-used / default / first-active at render time
  showAccountLabel: false,   // when true, prints "Pay via: <account label>" above the bank block
  accentColor: '',
  pdfStyle: '', // v1.10.90 - empty = the design chosen in Print & PDF (was Classic, which hid that choice)
  // v1.10.22 — invoice-level (whole-bill) discount. Treated as a cash
  // discount / trade allowance applied AFTER tax. Doesn't affect the
  // GSTR-1 taxable value (which per Section 15(3) requires pre-supply
  // agreement — user should use per-line discount for that). Renders as
  // its own line above the grand total when > 0.
  invoiceDiscountValue: 0,
  invoiceDiscountType: 'fixed', // 'fixed' | 'percent'
  // v1.10.85 (#190) - true: taken BEFORE GST (a trade discount, spread over
  // the lines so GST is worked out on the reduced value). Off by default, so
  // every older bill computes exactly as before.
  invoiceDiscountBeforeGst: false,
  // v1.10.24 — Client-credit auto-apply. When true, opening a new invoice
  // for a client with an existing overpayment auto-applies the credit up
  // to the invoice total. When false (default), the user sees a banner
  // and clicks Apply manually. Reported: "this extra payment can be
  // added to the next bill of customer if u enabled — auto or manual".
  autoApplyClientCredit: false,
};
