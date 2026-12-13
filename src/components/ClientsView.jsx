import { useState, useEffect, useMemo } from 'react';
import { Users, Search, FileText, ChevronDown, ChevronUp, Trash2, X, MessageCircle, Mail, Plus, Edit3, Copy, Upload, Download, Eye, IndianRupee, Send, UserPlus } from 'lucide-react';
import HelpButton from './HelpButton';
import PageHeader, { BarButton } from './PageHeader';
import { getAllClients, getAllBills, deleteClient, saveClient, saveBill, getProfile, deleteReceipt, trashBill, getAllReceipts } from '../store';
import { formatCurrency, INVOICE_TYPES, markPaidPatch, markUnpaidPatch, salesSign, countsAsSales, isCancelledBill, amountDue, localToday, parseLocalDate, belongsToProfile, businessKeyOf } from '../utils';
import { getPrintSettings } from '../utils/printSettings';
import { sendPdfOnWhatsApp, invoiceShareMessage, openWhatsAppShare } from '../utils/share';
import { billPdfBlob, billPdfName } from '../utils/billPdf';
import { confirmAction } from './ConfirmModal';
import { askPaidMode } from './askPaidMode';
import { billInInr, baseCurrencyOf } from '../utils/fx';
import { toast } from './Toast';
import { clientVisits } from '../utils/phoneClients';
// v1.10.85 (#157, #148) - PDF preview, payment history, items, credit limit.
import { clientPaymentHistory, latestPaymentDate, statementItems, itemLabel, clientAccount, statementShareMessage, agingShareMessage, balanceReminderMessage, clientKey, openingDue, clientTotalDue } from '../utils/clientLedger';
import PdfPreviewModal from './PdfPreviewModal';
import ClientPaymentHistory from './ClientPaymentHistory';
import ActionsMenu from './ActionsMenu';
import PrintPreviewModal from './PrintPreviewModal';

// v1.10.31 — UI-C3: Shared helper to resolve the user's accent color as an
// RGB tuple usable with jsPDF setFillColor / setDrawColor. Falls back to the
// legacy blue (#1e40af = rgb(30, 64, 175)) when the user hasn't customised.
function getAccentRGB() {
  try {
    const ps = getPrintSettings();
    if (ps.userColorsEnabled && ps.pdfAccent) {
      const hex = String(ps.pdfAccent).replace('#', '');
      if (/^[0-9a-f]{6}$/i.test(hex)) {
        return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      }
    }
  } catch { /* ignore — fall through to default */ }
  return [30, 64, 175];
}
import ClientModal from './ClientModal';
import { RECEIPTS_CHANGED_EVENT } from '../utils/receiptAlloc';
import { CLIENTS_CHANGED_EVENT } from './QuickAdd';
import CsvListImport from './CsvListImport';
import { clientsCsvToList, CLIENTS_SAMPLE } from '../utils/listCsv';
import { groupOptions, groupByClientKey, groupKey } from '../utils/clientGroups';
// v1.10.86 - the client cards' "Sort by", remembered in this browser.
import { useListSort, sortRows } from '../utils/listPrefs';

// [value, label, sort]; the first (no sort) is the usual order: most owed first.
const CLIENT_SORTS = [
  ['', 'Most owed first', null],
  ['name', 'Name (A-Z)', { key: 'name', dir: 'asc' }],
  ['billed', 'Most billed first', { key: 'billed', dir: 'desc' }],
  ['recent', 'Latest invoice first', { key: 'recent', dir: 'desc' }],
];

const STATUS_COLORS = {
  unpaid: { label: 'Unpaid', color: '#f59e0b', bg: '#fffbeb' },
  partial: { label: 'Partial', color: '#8b5cf6', bg: '#f5f3ff' },
  paid: { label: 'Paid', color: '#059669', bg: '#ecfdf5' },
  overdue: { label: 'Overdue', color: '#dc2626', bg: '#fef2f2' },
  // v1.10.74 - shown (read-only) on cancelled bills. Cancel / undo from the
  // Dashboard, which also puts the stock back.
  cancelled: { label: 'Cancelled', color: '#64748b', bg: '#f1f5f9' },
};

export default function ClientsView({ onEdit, onDuplicate, onNew, onPrint, onNewFor, onRecordPayment }) {
  const [clients, setClients] = useState([]);
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  // (#300) - only clients of one group ('' = all), shown once a group exists.
  const [groupFilter, setGroupFilter] = useState('');
  const [expandedClient, setExpandedClient] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [modalClient, setModalClient] = useState(null);
  const [editingClientId, setEditingClientId] = useState(null);
  const [profileCountry, setProfileCountry] = useState('');
  // v1.10.85 (#157) - receipts (for the payment history), the PDF being
  // previewed, and "Show items" on the statement (#148 item 6, off by default).
  const [receipts, setReceipts] = useState([]);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [showItems, setShowItems] = useState(false);
  // v1.10.86 - View on an invoice row: the invoice as it prints (as on the Dashboard).
  const [viewBill, setViewBill] = useState(null);
  // v1.10.86 (#202) - a saved client by the name key (case and spaces do not
  // count), so "abc traders" on a bill is the saved "ABC Traders".
  const savedByKey = useMemo(() => new Map(clients.map((c) => [clientKey(c.name), c])), [clients]);
  const savedFor = (name) => savedByKey.get(clientKey(name));

  useEffect(() => {
    getProfile().then(p => { if (p?.country) setProfileCountry(p.country); }).catch(() => {});
  }, []);

  const loadData = async () => {
    try {
      const [c, b, prof] = await Promise.all([getAllClients(), getAllBills(), getProfile().catch(() => null)]);
      setClients(c);
      // v1.10.85 - the business you are working in only (as the Dashboard and
      // Receipts): the card's Outstanding, the credit-limit mark, the
      // statements and the payment history all agree. Clients stay shared.
      setBills((b || []).filter((x) => belongsToProfile(x, prof)));
      getAllReceipts().then((r) => setReceipts((r || []).filter((x) => belongsToProfile(x, prof)))).catch(() => {});
    } catch {
      toast('Failed to load data', 'error');
    }
  };

  useEffect(() => {
    loadData();
    // v1.10.88 - a receipt or client saved in a window over this screen (Record payment, Ctrl+K).
    const events = [RECEIPTS_CHANGED_EVENT, CLIENTS_CHANGED_EVENT];
    events.forEach((e) => window.addEventListener(e, loadData));
    return () => events.forEach((e) => window.removeEventListener(e, loadData));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Client Statement PDF — feature A from v1.6.7 audit ("#1 daily ask when
  // a client disputes a bill"). Produces a single-page account statement:
  // invoice list + credit notes + payments + running balance. Reuses the
  // profile block from InvoicePreview for the seller header so the styling
  // matches the invoice PDFs the client already knows.
  const [profileForStatement, setProfileForStatement] = useState(null);
  useEffect(() => {
    getProfile().then(setProfileForStatement).catch(() => {});
  }, []);

  const generateClientStatement = async (clientName, { showItems: withItems = false } = {}) => {
    const clientBills = getClientBills(clientName);
    // v1.10.86 (#214) - an opening balance alone makes a statement.
    if (clientBills.length === 0 && !getClientStats(clientName).opening?.opening) {
      toast('No invoices for this client', 'warning');
      return;
    }
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const savedClient = savedFor(clientName) || { name: clientName };
      const stats = getClientStats(clientName);
      const pageW = 210, marginL = 15, marginR = 195, tableW = marginR - marginL; // = 180
      // Helvetica core font can't render Rupee symbol properly — use "Rs." plaintext.
      // Numbers are formatted with Indian digit grouping (2,5,000.00 style).
      const fmt = (n) => {
        const v = Number(n) || 0;
        const abs = Math.abs(v);
        const rounded = abs.toFixed(2);
        const parts = rounded.split('.');
        // Indian grouping: last 3 digits, then groups of 2
        const intPart = parts[0];
        const last3 = intPart.slice(-3);
        const rest = intPart.slice(0, -3);
        const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
        return (v < 0 ? '-' : '') + 'Rs. ' + grouped + '.' + parts[1];
      };

      // ============== HEADER BAND ==============
      doc.setFillColor(...getAccentRGB());
      doc.rect(0, 0, pageW, 22, 'F');
      doc.setTextColor(255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
      doc.text('CLIENT STATEMENT', pageW / 2, 12, { align: 'center' });
      doc.setFontSize(8); doc.setFont('helvetica', 'normal');
      doc.text(`Generated ${new Date().toLocaleDateString('en-IN')}  ·  Period: All invoices`, pageW / 2, 18, { align: 'center' });
      doc.setTextColor(0);

      let y = 30;

      // ============== FROM / TO BLOCKS (side-by-side, guaranteed non-overlap) ==============
      const colL = marginL, colR = marginL + tableW / 2 + 5;   // 15 and 100
      const colWidth = tableW / 2 - 5;                          // 85 mm each column

      doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(100);
      doc.text('FROM', colL, y);
      doc.text('BILL TO', colR, y);
      doc.setTextColor(0);
      y += 4;

      doc.setFontSize(10); doc.setFont('helvetica', 'bold');
      doc.text(doc.splitTextToSize(profileForStatement?.businessName || '', colWidth), colL, y);
      doc.text(doc.splitTextToSize(savedClient.name || clientName, colWidth), colR, y);
      y += 5;
      doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');

      const sellerLines = [
        profileForStatement?.address,
        [profileForStatement?.city, profileForStatement?.state, profileForStatement?.pin].filter(Boolean).join(', '),
        profileForStatement?.gstin ? `GSTIN: ${profileForStatement.gstin}` : null,
        profileForStatement?.email,
        profileForStatement?.phone ? `Ph: ${profileForStatement.phone}` : null,
      ].filter(Boolean);
      const clientLines = [
        savedClient.address,
        [savedClient.city, savedClient.state, savedClient.pin].filter(Boolean).join(', '),
        savedClient.gstin ? `GSTIN: ${savedClient.gstin}` : null,
        savedClient.email,
        savedClient.phone ? `Ph: ${savedClient.phone}` : null,
      ].filter(Boolean);

      // v1.10.31 — UI-C1 fix: `splitTextToSize` returns an ARRAY of
      // wrapped sub-lines; jsPDF draws each at line-height 4mm but the
      // outer loop only advanced `dy += 4`, so a 2-line-wrapped address
      // collided with the next logical line ("Birnagar / Bhagar" bleed
      // reported in Client Statement). Now dy advances by the actual
      // rendered line count.
      let sellerDy = 0;
      sellerLines.forEach(line => {
        const wrapped = doc.splitTextToSize(line, colWidth);
        doc.text(wrapped, colL, y + sellerDy);
        sellerDy += wrapped.length * 4;
      });
      let clientDy = 0;
      clientLines.forEach(line => {
        const wrapped = doc.splitTextToSize(line, colWidth);
        doc.text(wrapped, colR, y + clientDy);
        clientDy += wrapped.length * 4;
      });
      y += Math.max(sellerDy, clientDy) + 5;

      // ============== SUMMARY STRIP ==============
      doc.setFillColor(241, 245, 249);
      doc.rect(marginL, y, tableW, 16, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(marginL, y, tableW, 16, 'S');

      const cellW = tableW / 4;
      const summaryCells = [
        { label: 'Invoices', value: String(stats.count) },
        { label: 'Total Billed', value: fmt(stats.total) },
        { label: 'Paid', value: fmt(stats.paid), color: [5, 150, 105] },
        { label: 'Outstanding', value: fmt(stats.unpaid), color: stats.unpaid > 0 ? [220, 38, 38] : [5, 150, 105] },
      ];
      summaryCells.forEach((cell, i) => {
        const cx = marginL + i * cellW + cellW / 2;
        doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(100);
        doc.text(cell.label.toUpperCase(), cx, y + 5, { align: 'center' });
        doc.setFontSize(cell.label === 'Invoices' ? 12 : 10); doc.setFont('helvetica', 'bold');
        if (cell.color) doc.setTextColor(...cell.color); else doc.setTextColor(15, 23, 42);
        doc.text(cell.value, cx, y + 12, { align: 'center' });
      });
      doc.setTextColor(0);
      y += 22;

      // ============== LEDGER TABLE (Indian Dr/Cr convention) ==============
      // Columns follow standard Indian business-statement format:
      //   Date | Particulars (invoice # + type) | Debit | Credit | Balance
      // Debit  = amount charged to the client (increases receivable)
      // Credit = payment received / credit note (decreases receivable)
      // Balance = running Dr - Cr
      //
      // v1.10.35 — Column widths widened after a report showed "Dr"
      // suffix crowding the balance number. Prior debitEnd=140 /
      // creditEnd=168 / balanceEnd=193 left only 4mm between Credit
      // and Balance text — tight when both were 5-digit rupee amounts.
      // Now the Particulars column is trimmed by 5mm and that space is
      // distributed into Debit/Credit/Balance so each has proper breathing
      // room and long "Dr/Cr" suffixes never clip the page margin.
      const col = {
        dateEnd: 40,        // Date column: 15 to 40 (25mm — dd/mm/yyyy fits at 8.5pt)
        particEnd: 100,     // Particulars: 40 to 100 (60mm)
        debitEnd: 133,      // Debit right-aligned at 133
        creditEnd: 163,     // Credit right-aligned at 163
        balanceEnd: marginR - 2, // Balance right-aligned at 193
      };

      // Header band
      doc.setFillColor(...getAccentRGB());
      doc.rect(marginL, y, tableW, 9, 'F');
      doc.setTextColor(255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
      doc.text('Date', marginL + 2, y + 6);
      doc.text('Particulars', col.dateEnd + 2, y + 6);
      doc.text('Debit', col.debitEnd, y + 6, { align: 'right' });
      doc.text('Credit', col.creditEnd, y + 6, { align: 'right' });
      doc.text('Balance', col.balanceEnd, y + 6, { align: 'right' });
      doc.setTextColor(0);
      y += 11;

      // Opening balance row — italic + muted, above the first real row.
      // v1.10.86 (#214) - the client's opening balance on its "as on" date
      // (owed to you: Debit; their advance: Credit), then what they paid
      // against it on the Receipts page.
      const opening = stats.opening || { opening: 0, received: 0, date: '' };
      const drCr = (n) => fmt(Math.abs(n)) + (n > 0.01 ? ' Dr' : n < -0.01 ? ' Cr' : '');
      doc.setFontSize(8.5); doc.setFont('helvetica', 'italic'); doc.setTextColor(80);
      if (opening.opening && opening.date) doc.text(parseLocalDate(opening.date).toLocaleDateString('en-IN'), marginL + 2, y);
      doc.text('Opening Balance', col.dateEnd + 2, y);
      if (opening.opening > 0) doc.text(fmt(opening.opening), col.debitEnd, y, { align: 'right' });
      if (opening.opening < 0) doc.text(fmt(-opening.opening), col.creditEnd, y, { align: 'right' });
      doc.text(drCr(opening.opening), col.balanceEnd, y, { align: 'right' });
      // v1.10.35 — thin separator so the opening line reads as a
      // distinct baseline, not as a squished header extension.
      doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.15);
      doc.line(marginL, y + 2, marginR, y + 2);
      doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'normal');
      y += 7;

      if (opening.received > 0.005) {
        doc.setFont('helvetica', 'italic'); doc.setTextColor(80);
        doc.text('   Received against opening balance', col.dateEnd + 2, y);
        doc.text(fmt(opening.received), col.creditEnd, y, { align: 'right' });
        doc.text(drCr(opening.opening - opening.received), col.balanceEnd, y, { align: 'right' });
        doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'normal');
        y += 7;
      }

      // Rows
      let runningBalance = opening.opening - opening.received;
      // Sales and credit notes only, as in the summary above: quotations,
      // proformas, challans and cancelled invoices are not owed, and listing
      // them as debits gave a closing balance that disagreed with the summary.
      const sortedBills = clientBills.filter((b) => salesSign(b) !== 0)
        .sort((a, b) => parseLocalDate(a.invoiceDate) - parseLocalDate(b.invoiceDate));

      const drawHeader = () => {
        doc.setFillColor(...getAccentRGB());
        doc.rect(marginL, y, tableW, 9, 'F');
        doc.setTextColor(255); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
        doc.text('Date', marginL + 2, y + 6);
        doc.text('Particulars', col.dateEnd + 2, y + 6);
        doc.text('Debit', col.debitEnd, y + 6, { align: 'right' });
        doc.text('Credit', col.creditEnd, y + 6, { align: 'right' });
        doc.text('Balance', col.balanceEnd, y + 6, { align: 'right' });
        doc.setTextColor(0);
        y += 12;   // v1.10.35 — was 11; 1mm extra so text doesn't kiss the header rectangle bottom
      };

      for (let i = 0; i < sortedBills.length; i++) {
        const bill = sortedBills[i];
        const isCreditNote = bill.invoiceType === 'credit-note';
        const amount = Number(bill.totalAmount) || 0;
        const paid = Number(bill.paidAmount) || 0;
        // Compute Dr / Cr for this row
        //   Tax invoice: Dr = amount, Cr = 0
        //   Credit note: Dr = 0, Cr = amount
        //   Then if paid amount > 0 we add ANOTHER row for the payment as Cr
        const debit = isCreditNote ? 0 : amount;
        const credit = isCreditNote ? amount : 0;

        // Page break with header repeat
        if (y > 260) { doc.addPage(); y = 20; drawHeader(); }

        // v1.10.35 — Row rendering rewrite for the reported "shows data
        // in incorrect way" screenshot:
        //   - Row height increased 6mm → 7mm so descenders don't kiss
        //     the next row and the alt-shade rectangle covers the whole
        //     row cleanly.
        //   - Alt shading Y offset fixed (was y-4, showed above the row
        //     text baseline on some renders).
        //   - Empty debit/credit cells render as a light em-dash "—"
        //     instead of a hard hyphen "-", matching the app's cell-empty
        //     convention and reducing visual noise.
        //   - The " Dr" / " Cr" suffix now uses the actual sign — was
        //     always " Dr" even for credit-side balances.
        const rowH = 7;
        if (i % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginL, y - rowH + 2, tableW, rowH, 'F');
        }

        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(15, 23, 42);
        // Date
        doc.text(parseLocalDate(bill.invoiceDate).toLocaleDateString('en-IN'), marginL + 2, y);
        // Particulars: invoice # + type label
        const typeLabel = INVOICE_TYPES[bill.invoiceType]?.label || bill.invoiceType || '';
        const particulars = `${bill.invoiceNumber || ''} · ${typeLabel}`;
        const particText = doc.splitTextToSize(particulars, col.particEnd - col.dateEnd - 4);
        doc.text(particText[0] || '', col.dateEnd + 2, y);
        // Debit — em-dash placeholder for empty cells.
        if (debit > 0) {
          doc.text(fmt(debit), col.debitEnd, y, { align: 'right' });
        } else {
          doc.setTextColor(180); doc.text('—', col.debitEnd, y, { align: 'right' }); doc.setTextColor(15, 23, 42);
        }
        // Credit
        if (credit > 0) {
          doc.text(fmt(credit), col.creditEnd, y, { align: 'right' });
        } else {
          doc.setTextColor(180); doc.text('—', col.creditEnd, y, { align: 'right' }); doc.setTextColor(15, 23, 42);
        }
        // Balance — sign determines Dr / Cr suffix. Red for owing (Dr),
        // green for surplus (Cr), black for balanced.
        runningBalance += debit - credit;
        const isDr = runningBalance > 0.01;
        const isCr = runningBalance < -0.01;
        if (isDr) { doc.setFont('helvetica', 'bold'); doc.setTextColor(220, 38, 38); }
        else if (isCr) { doc.setTextColor(5, 150, 105); }
        else { doc.setTextColor(15, 23, 42); }
        const suffix = isDr ? ' Dr' : isCr ? ' Cr' : '';
        doc.text(fmt(Math.abs(runningBalance)) + suffix, col.balanceEnd, y, { align: 'right' });
        doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'normal');
        y += rowH;

        // v1.10.85 (#148 item 6) - "Show items": the invoice's items under it,
        // name x qty and the line amount, small and grey (no Dr / Cr).
        if (withItems) {
          for (const it of statementItems(bill)) {
            if (y > 268) { doc.addPage(); y = 20; drawHeader(); }
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(100);
            const label = doc.splitTextToSize(itemLabel(it), col.particEnd - col.dateEnd - 28)[0] || '';
            doc.text(label, col.dateEnd + 5, y - 1.5);
            doc.text(fmt(it.amount), col.particEnd, y - 1.5, { align: 'right' });
            y += 4.5;
          }
          doc.setFontSize(8.5); doc.setTextColor(15, 23, 42);
        }

        // Add a follow-on row for the payment if any
        if (paid > 0.01 && !isCreditNote) {
          if (y > 265) { doc.addPage(); y = 20; drawHeader(); }
          doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(80);
          doc.text('   Payment recd against above', col.dateEnd + 2, y);
          doc.text(fmt(paid), col.creditEnd, y, { align: 'right' });
          runningBalance -= paid;
          const isDr2 = runningBalance > 0.01;
          const isCr2 = runningBalance < -0.01;
          if (isDr2) { doc.setFont('helvetica', 'bold'); doc.setTextColor(220, 38, 38); }
          else if (isCr2) { doc.setFont('helvetica', 'normal'); doc.setTextColor(5, 150, 105); }
          else { doc.setFont('helvetica', 'normal'); doc.setTextColor(15, 23, 42); }
          const suffix2 = isDr2 ? ' Dr' : isCr2 ? ' Cr' : '';
          doc.text(fmt(Math.abs(runningBalance)) + suffix2, col.balanceEnd, y, { align: 'right' });
          doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'normal');
          y += rowH;
        }
        // TDS the client deducted: settled by their TDS deposit, not owed.
        const tds = isCreditNote ? 0 : Number(bill.data?.totals?.tdsAmount) || 0;
        if (tds > 0.01) {
          if (y > 265) { doc.addPage(); y = 20; drawHeader(); }
          doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(80);
          doc.text('   TDS deducted by client', col.dateEnd + 2, y);
          doc.text(fmt(tds), col.creditEnd, y, { align: 'right' });
          runningBalance -= tds;
          doc.setFont('helvetica', 'normal'); doc.setTextColor(15, 23, 42);
          doc.text(fmt(Math.abs(runningBalance)) + (runningBalance > 0.01 ? ' Dr' : runningBalance < -0.01 ? ' Cr' : ''), col.balanceEnd, y, { align: 'right' });
          y += rowH;
        }
      }

      // ============== CLOSING BALANCE ==============
      // v1.10.14 — the v1.10.11 fix (label at col.debitEnd=140mm) still overlapped
      // for medium/large balances: "CLOSING BALANCE" at 11pt bold is ~33mm wide so
      // its right edge lands at ~173mm, but "Rs. X,XXX.XX Dr" at 12pt right-aligned
      // at balanceEnd (~193mm) has its left edge as far left as ~165mm for 4-digit
      // amounts. Real fix: park the label at marginL (~17mm) — 3x more breathing
      // room and it reads better as a bottom-of-page summary line anyway.
      y += 3;
      doc.setDrawColor(...getAccentRGB()); doc.setLineWidth(0.6);
      doc.line(marginL, y, marginR, y); y += 8;
      doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(15, 23, 42);
      doc.text('CLOSING BALANCE', marginL, y);
      doc.setFontSize(12);
      if (runningBalance > 0.01) doc.setTextColor(220, 38, 38); else doc.setTextColor(5, 150, 105);
      const balanceLabel = fmt(Math.abs(runningBalance)) + (runningBalance > 0.01 ? ' Dr' : (runningBalance < -0.01 ? ' Cr' : ' Nil'));
      doc.text(balanceLabel, col.balanceEnd, y, { align: 'right' });
      doc.setTextColor(0);
      y += 10;
      doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); doc.setTextColor(100);
      doc.text('Dr = amount receivable from client  ·  Cr = amount owed to client', marginL, y);

      // ============== SIGNATURE + FOOTER ==============
      // Signature block (right-aligned)
      y = Math.max(y + 15, 260);
      doc.setDrawColor(150); doc.line(marginR - 55, y, marginR - 2, y);
      doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(80);
      doc.text('Authorised Signatory', marginR - 28, y + 4, { align: 'center' });
      doc.text(profileForStatement?.businessName || '', marginR - 28, y + 8, { align: 'center' });

      doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); doc.setTextColor(120);
      doc.text('Please review and confirm within 7 days. This is a computer-generated statement — no signature required.', pageW / 2, 285, { align: 'center' });
      doc.text('Generated by Free GST Billing Software', pageW / 2, 290, { align: 'center' });

      // v1.10.85 (#157) - shown first; Download, Print, WhatsApp and Email from the preview.
      setPdfPreview({
        doc, fileName: `statement-${clientName.replace(/[^\w]+/g, '-')}-${localToday()}.pdf`,
        title: `Statement: ${clientName}`, subject: `Statement of account - ${clientName}`,
        message: statementShareMessage(clientName, stats, profileForStatement),
        phone: savedClient.phone, email: savedClient.email,
      });
    } catch (e) {
      toast('Could not generate statement PDF', 'error');
      console.error('generateClientStatement', e);
    }
  };

  // v1.10.59 — reported (#44 item 4, @sangwanmail-eng): "slow moving scroll
  // bar in many tabs, like purchase tab client tab etc."
  //
  // getClientBills() scanned EVERY bill and re-sorted, and getClientStats()
  // called it. Nothing was memoised, so the whole thing re-ran on every
  // render — including every keystroke in the search box. Worse, the client
  // sort below calls getClientStats() from inside its comparator, so a full
  // scan of all bills happened O(n log n) times per render on top of once
  // per rendered row.
  //
  // For 100 clients over 500 bills that is on the order of a third of a
  // million string lowercasings and date parses to paint one frame, which
  // is what made scrolling and typing feel sticky.
  //
  // Now: bills are grouped by client ONCE per change to `bills`, each group
  // sorted once, and per-client totals precomputed in the same pass. Lookups
  // become O(1), so rendering a row and sorting the list are both cheap.
  const billsByClient = useMemo(() => {
    const map = new Map();
    for (const b of bills) {
      const key = clientKey(b.clientName);
      let arr = map.get(key);
      if (!arr) { arr = []; map.set(key, arr); }
      arr.push(b);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate));
    }
    return map;
  }, [bills]);

  const statsByClient = useMemo(() => {
    const map = new Map();
    const base = baseCurrencyOf(profileForStatement);
    // v1.10.86 (#214) - saved clients with no bills too: an opening balance
    // alone is money owed.
    const keys = new Set([...billsByClient.keys(), ...savedByKey.keys()]);
    for (const key of keys) {
      const cBills = billsByClient.get(key) || [];
      // v1.10.85 - in the business's currency, each invoice at the rate saved
      // on it (a USD client's totals were summed in dollars but shown in ₹);
      // one with no rate is left out, as in Outstanding.
      const inBase = cBills.map((b) => billInInr(b, base)).filter(Boolean);
      // v1.10.74 - only real sales count; credit notes subtract; quotes,
      // challans, proformas and cancelled bills count for nothing.
      const total = inBase.reduce((s, b) => s + salesSign(b) * (b.totalAmount || 0), 0);
      const paid = inBase.reduce((s, b) => {
        if (salesSign(b) !== 1) return s;
        const fromPayments = (b.payments || []).reduce((ps, p) => ps + (Number(p.amount) || 0), 0);
        if (fromPayments > 0) return s + fromPayments;
        if (typeof b.paidAmount === 'number' && b.paidAmount > 0) return s + b.paidAmount;
        if (b.status === 'paid') return s + (b.totalAmount || 0);
        return s;
      }, 0);
      // v1.10.85 - Outstanding is what they owe less their credit
      // (overpayments), in the business's currency (another currency at each
      // invoice's saved rate): the same figure the credit limit is checked on.
      // v1.10.86 (#214) - with what is left of their opening balance.
      const saved = savedByKey.get(key);
      const opening = saved ? openingDue(saved, cBills, receipts, profileForStatement) : null;
      const account = clientAccount(key, cBills, profileForStatement, null, opening?.due || 0);
      // count: the documents in these totals (sales and credit notes).
      map.set(key, { total, paid, unpaid: account.owed - account.credit, count: cBills.filter((b) => salesSign(b) !== 0).length, opening });
    }
    return map;
  }, [billsByClient, savedByKey, receipts, profileForStatement]);

  const EMPTY_BILLS = useMemo(() => [], []);
  const getClientBills = (clientName) =>
    billsByClient.get(clientKey(clientName)) || EMPTY_BILLS;

  const getClientStats = (clientName) =>
    statsByClient.get(clientKey(clientName))
    || { total: 0, paid: 0, unpaid: 0, count: 0 };


  // v1.10.22 — Aging analysis: bucket unpaid amounts by how long they've
  // been outstanding. Age = today − dueDate (falls back to invoiceDate
  // when a bill has no explicit due date, since most CA-billed invoices
  // don't set one but are treated as due-on-issue).
  //
  // Buckets: current (0-30 days), 31-60, 61-90, 90+. Reported: "client
  // aging / Statement of Account". Matches Vyapar / Zoho / Tally output.
  const bucketAge = (days) => {
    if (days <= 30) return 'current';
    if (days <= 60) return 'd31_60';
    if (days <= 90) return 'd61_90';
    return 'd90plus';
  };
  const getClientAging = (clientName) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = { current: 0, d31_60: 0, d61_90: 0, d90plus: 0, total: 0 };
    const unpaidBills = [];
    // v1.10.86 (#214) - what is left of the opening balance, aged from its "as on" date.
    const opening = getClientStats(clientName).opening;
    if (opening?.due > 0.01) {
      const ageDays = Math.max(0, Math.floor((today - (opening.date ? parseLocalDate(opening.date) : today)) / 86400000));
      buckets[bucketAge(ageDays)] += opening.due;
      buckets.total += opening.due;
      unpaidBills.push({ bill: { id: 'opening', invoiceNumber: 'Opening balance', invoiceDate: opening.date, totalAmount: opening.opening, data: {} }, ageDays, outstanding: opening.due, opening: true });
    }
    for (const b of getClientBills(clientName)) {
      if (!countsAsSales(b)) continue; // v1.10.74 - quotes / challans / cancelled owe nothing
      const outstanding = amountDue(b) - (b.paidAmount || 0);
      if (outstanding <= 0.01) continue;
      const ref = b.data?.details?.dueDate || b.invoiceDate;
      const dueDate = ref ? parseLocalDate(ref) : today;
      const ageDays = Math.max(0, Math.floor((today - dueDate) / 86400000));
      const bucket = bucketAge(ageDays);
      buckets[bucket] += outstanding;
      buckets.total += outstanding;
      unpaidBills.push({ bill: b, ageDays, outstanding });
    }
    return { buckets, unpaidBills };
  };

  // v1.10.22 — Aging Report PDF: single-page overdue-bucket breakdown
  // (0-30, 31-60, 61-90, 90+ days) plus a per-invoice list showing
  // outstanding + age. Distinct from generateClientStatement above,
  // which is a full ledger with running balance — this is the "how
  // overdue are they?" view accountants ask for during collection calls.
  const generateAgingReport = async (clientName) => {
    try {
      const { jsPDF } = await import('jspdf');
      const { unpaidBills, buckets } = getClientAging(clientName);
      if (unpaidBills.length === 0) {
        toast(`${clientName} has no outstanding balance.`, 'info');
        return;
      }
      const profile = profileForStatement || {};
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const marginL = 15, marginR = 195;
      let y = 20;

      // Header
      doc.setFontSize(18); doc.setFont('helvetica', 'bold');
      doc.text('AGING REPORT', marginL, y); y += 8;
      doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.setTextColor(100);
      doc.text(profile?.businessName || 'Your Business', marginL, y); y += 5;
      if (profile?.address) { doc.text(profile.address, marginL, y); y += 5; }
      if (profile?.gstin)   { doc.text(`GSTIN: ${profile.gstin}`, marginL, y); y += 5; }
      doc.setTextColor(0);
      doc.text(`As of: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`, marginR, 20, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(`Client: ${clientName}`, marginR, 26, { align: 'right' });
      doc.setFont('helvetica', 'normal');

      y += 4;
      doc.setDrawColor(...getAccentRGB()); doc.setLineWidth(0.5);
      doc.line(marginL, y, marginR, y); y += 8;

      // Column headers
      doc.setFontSize(9); doc.setFont('helvetica', 'bold');
      doc.text('Invoice #',   marginL,         y);
      doc.text('Date',        marginL + 40,    y);
      doc.text('Due',         marginL + 65,    y);
      doc.text('Age',         marginL + 90,    y);
      doc.text('Total',       marginL + 115,   y, { align: 'right' });
      doc.text('Outstanding', marginR,         y, { align: 'right' });
      y += 6;
      doc.setLineWidth(0.2);
      doc.line(marginL, y - 2, marginR, y - 2);

      // Rows
      doc.setFont('helvetica', 'normal');
      const fmt = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      for (const { bill, ageDays, outstanding } of unpaidBills) {
        if (y > 265) { doc.addPage(); y = 20; }
        const due = bill.data?.details?.dueDate ? new Date(bill.data.details.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';
        const dt = bill.invoiceDate ? new Date(bill.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';
        doc.text(String(bill.invoiceNumber || '—').slice(0, 24), marginL, y);
        doc.text(dt, marginL + 40, y);
        doc.text(due, marginL + 65, y);
        doc.text(`${ageDays}d`, marginL + 90, y);
        doc.text(fmt(bill.totalAmount), marginL + 115, y, { align: 'right' });
        doc.setTextColor(ageDays > 60 ? 220 : 0, ageDays > 60 ? 38 : 0, ageDays > 60 ? 38 : 0);
        doc.text(fmt(outstanding), marginR, y, { align: 'right' });
        doc.setTextColor(0);
        y += 6;
      }

      // Aging summary
      y += 6;
      doc.setDrawColor(...getAccentRGB()); doc.setLineWidth(0.5);
      doc.line(marginL, y, marginR, y); y += 8;
      doc.setFontSize(10); doc.setFont('helvetica', 'bold');
      doc.text('AGING SUMMARY', marginL, y); y += 8;
      doc.setFontSize(9); doc.setFont('helvetica', 'normal');
      const bucketRows = [
        ['Current (0–30 days)', buckets.current],
        ['31–60 days',          buckets.d31_60],
        ['61–90 days',          buckets.d61_90],
        ['90+ days (overdue)',  buckets.d90plus],
      ];
      for (const [label, val] of bucketRows) {
        doc.text(label, marginL, y);
        doc.text(fmt(val), marginR, y, { align: 'right' });
        y += 6;
      }
      y += 2;
      doc.setDrawColor(0); doc.setLineWidth(0.3);
      doc.line(marginL, y, marginR, y); y += 6;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      doc.text('TOTAL OUTSTANDING', marginL, y);
      doc.setTextColor(220, 38, 38);
      doc.text(fmt(buckets.total), marginR, y, { align: 'right' });
      doc.setTextColor(0);

      // v1.10.74 - was named "Statement-..." like the real Statement PDF.
      const filename = `Aging-${clientName.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40)}-${localToday()}.pdf`;
      const saved = savedFor(clientName) || {};
      setPdfPreview({
        doc, fileName: filename, title: `Aging report: ${clientName}`, subject: `Outstanding invoices - ${clientName}`,
        message: agingShareMessage(clientName, buckets, profile), phone: saved.phone, email: saved.email,
      });
    } catch (err) {
      console.error('generateAgingReport failed:', err);
      toast('Could not make the aging report', 'error');
    }
  };

  // Get all unique client names from bills (includes unsaved clients)
  // v1.10.86 (#202) - one row per name key: the saved client's name first, so
  // "abc traders " on a bill never makes a second row for "ABC Traders".
  const allClientNames = (() => {
    const byKey = new Map();
    for (const n of [...clients.map(c => c.name), ...bills.map(b => b.clientName)]) {
      const k = clientKey(n);
      if (k && !byKey.has(k)) byKey.set(k, n);
    }
    return [...byKey.values()];
  })();

  const groups = groupOptions(clients);
  const groupByKey = groupByClientKey(clients);
  // A picked group whose last client was edited or removed is no filter at
  // all - never an empty list with no picker left to clear it.
  const activeGroup = groups.some((g) => groupKey(g) === groupKey(groupFilter)) ? groupFilter : '';
  const needle = search.trim().toLowerCase();
  const filteredClients = allClientNames.filter(name =>
    (!needle || name.toLowerCase().includes(needle))
    && (!activeGroup || groupKey(groupByKey.get(clientKey(name))) === groupKey(activeGroup)));

  // Sort by outstanding amount
  const { sort: clientSort, setSort: setClientSort } = useListSort('clients', ['name', 'billed', 'recent']);
  const sortedClients = clientSort ? sortRows(filteredClients, clientSort, {
    name: (n) => n,
    billed: (n) => getClientStats(n).total,
    recent: (n) => getClientBills(n)[0]?.invoiceDate,
  }) : [...filteredClients].sort((a, b) => {
    const sa = getClientStats(a);
    const sb = getClientStats(b);
    return sb.unpaid - sa.unpaid;
  });

  const handleDeleteClient = async (id) => {
    if (await confirmAction({
      title: 'Remove this saved client?',
      message: 'Their existing invoices stay untouched — this only removes them from your saved clients list. You can add them again anytime.',
      confirmLabel: 'Remove',
      tone: 'danger',
    })) {
      await deleteClient(id);
      toast('Client removed', 'success');
      loadData();
    }
  };

  const handleDeleteBill = async (id) => {
    if (await confirmAction({
      title: 'Delete this invoice?',
      message: 'The invoice goes to the Trash for 30 days. Restore it from the Trash tab on the Invoices screen.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })) {
      const bill = bills.find((b) => b.id === id);
      try {
        const { stockWarning } = await trashBill(bill || { id });
        if (stockWarning) toast('Invoice deleted, but its stock could not be put back. Check Products.', 'warning');
        else toast('Invoice deleted', 'success');
        loadData();
      }
      catch { toast('Failed to delete', 'error'); }
    }
  };

  const changeStatus = async (bill, newStatus) => {
    // v1.10.85 (#184) - Paid with a balance left asks how it was paid (Cash
    // reaches the Cash book); cancelled = nothing changes.
    let paidMode = 'other';
    const left = amountDue(bill) - (bill.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (newStatus === 'paid' && left > 0.005) {
      paidMode = await askPaidMode();
      if (!paidMode) { loadData(); return; }
    }
    const updated = { ...bill, status: newStatus };
    if (newStatus === 'paid') Object.assign(updated, markPaidPatch(bill, 'Marked paid', paidMode));
    // v1.10.77 (#86) - Unpaid takes back the "Marked paid" payment, as on the Dashboard.
    if (newStatus === 'unpaid') Object.assign(updated, markUnpaidPatch(bill));
    await saveBill(updated, { overwrite: true });
    for (const p of (bill.payments || []).filter((x) => !(updated.payments || []).includes(x))) {
      if (p.id) deleteReceipt(p.id).catch(() => {});
    }
    toast(`Marked as ${STATUS_COLORS[updated.status]?.label || updated.status}`, 'info');
    loadData();
  };

  const openAddClient = (prefill) => {
    setModalClient(prefill || null);
    setEditingClientId(null);
    setShowForm(true);
  };

  const openEditClient = (client) => {
    setModalClient(client);
    setEditingClientId(client.id);
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setModalClient(null); setEditingClientId(null); };

  // v1.10.83 (#121) - Import CSV opens a window with a sample file (CsvListImport).
  const [showImport, setShowImport] = useState(false);

  const handleModalSave = async (formData) => {
    if (!formData.name.trim()) { toast('Client name is required', 'warning'); return; }
    try {
      const data = { ...formData };
      if (editingClientId) data.id = editingClientId;
      await saveClient(data);
      toast(editingClientId ? 'Client updated' : 'Client added', 'success');
      closeForm();
      loadData();
    } catch {
      toast('Failed to save client', 'error');
    }
  };

  // v1.10.87 (#226) - what the client still owes on their other invoices and
  // opening balance: the message gives the total due.
  const earlierDue = (bill) => {
    const saved = savedFor(bill.clientName);
    return clientTotalDue(bill, bills, profileForStatement, saved ? openingDue(saved, bills, receipts, profileForStatement).due : 0).earlier;
  };
  const shareWhatsApp = (bill) => {
    // v1.10.84 (#156) - the same full message as the Invoices list, sent to
    // the number on the invoice or, failing that, the client's saved number.
    const phone = bill.clientPhone || bill.data?.client?.phone || savedFor(bill.clientName)?.phone;
    // v1.10.86 - with the invoice PDF (copied for Ctrl+V on the PC, the Share sheet on a phone).
    sendPdfOnWhatsApp({ phone, toast, prepare: async () => ({ blob: await billPdfBlob(bill), fileName: billPdfName(bill), message: invoiceShareMessage(bill, profileForStatement, earlierDue(bill)) }) });
  };

  // v1.10.86 - "Send reminder" on a client's account: one WhatsApp message
  // with the balance and the unpaid invoices (the Dashboard's reminder is
  // per invoice), to the client's saved phone or the one on their invoices.
  const sendClientReminder = (clientName, savedClient) => {
    const { unpaidBills } = getClientAging(clientName);
    if (!unpaidBills.length) { toast('Nothing is pending from this client, so there is no reminder to send.', 'info'); return; }
    const unpaid = unpaidBills.map(({ bill, outstanding, opening }) => ({ number: bill.invoiceNumber, outstanding, dueDate: bill.data?.details?.dueDate || (opening ? bill.invoiceDate : ''), opening }));
    const phone = savedClient?.phone || unpaidBills.map(({ bill }) => bill.clientPhone || bill.data?.client?.phone).find(Boolean) || '';
    openWhatsAppShare(phone, balanceReminderMessage(clientName, unpaid, profileForStatement, localToday()));
  };

  const shareEmail = (bill) => {
    const subject = `Invoice ${bill.invoiceNumber}`;
    const body = `Dear ${bill.clientName},\n\nPlease find the details of your invoice:\n\nInvoice No: ${bill.invoiceNumber}\nAmount: ${formatCurrency(bill.totalAmount)}\nDate: ${new Date(bill.invoiceDate).toLocaleDateString('en-IN')}\nDue: ${bill.status === 'paid' ? 'Paid' : 'Pending'}\n\nRegards`;
    // v1.10.74 - address the mail to the client when we have their email.
    const to = (savedFor(bill.clientName)?.email || bill.data?.client?.email || '').trim();
    window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
  };

  return (
    <div className="dashboard-container">
      {/* v1.10.86 - in the top bar: Import CSV and Add Client as icons. */}
      <PageHeader
        title="Clients"
        help={{ title: 'Clients — how to use', doc: 'clients' }}
        subtitle="Client-wise invoice ledger and outstanding"
        secondary={<>
          <BarButton icon={Upload} label="Import CSV" onClick={() => setShowImport(true)}
            title="Import CSV: add clients from a CSV, an Excel file (.xlsx, such as Vyapar's) or Tally's masters export (.xml)" />
          <BarButton icon={FileText} label="New Invoice" onClick={onNew} />
        </>}
        primary={<button title="Add a new client to your saved clients" className="btn btn-primary" onClick={() => openAddClient()}><UserPlus size={18} /> Add Client</button>}
      />

      {showImport && (
        <CsvListImport what="clients" sample={CLIENTS_SAMPLE} sampleName="Clients-sample.csv" doc="clients#import-csv"
          intro="One client per row: Name (required), GSTIN, Phone, Email, Address, State, Group and Opening Balance (optional)."
          parse={(rows) => {
            const r = clientsCsvToList(rows, clients, localToday());
            // v1.10.86 (#214) - an opening balance is with the business you are in.
            const biz = businessKeyOf(profileForStatement);
            return { list: r.clients.map((c) => (c.openingBalance ? { ...c, openingBalanceBusiness: biz } : c)), skipped: r.skipped, errors: r.errors };
          }}
          save={saveClient} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); loadData(); }} />
      )}

      {/* Add/Edit Client Modal */}
      <ClientModal show={showForm} onClose={closeForm} onSave={handleModalSave} client={modalClient} isEditing={!!editingClientId} defaultCountry={profileCountry} businessKey={businessKeyOf(profileForStatement)} clients={clients} />
      {pdfPreview && <PdfPreviewModal {...pdfPreview} onClose={() => setPdfPreview(null)} />}
      {viewBill?.data && (
        <PrintPreviewModal
          isOpen
          onClose={() => setViewBill(null)}
          onPrint={onPrint ? () => onPrint(viewBill) : undefined}
          cancelled={isCancelledBill(viewBill)}
          einvoice={viewBill.einvoice}
          profile={viewBill.data.profile}
          client={viewBill.data.client || {}}
          details={viewBill.data.details || {}}
          items={viewBill.data.items || []}
          totals={viewBill.data.totals || {}}
          invoiceType={viewBill.invoiceType || viewBill.data.invoiceType || 'tax-invoice'}
          customTerms={viewBill.data.customTerms}
          customNotes={viewBill.data.customNotes}
          extraSections={viewBill.data.extraSections || []}
          invoiceOptions={viewBill.data.invoiceOptions || {}}
          payments={viewBill.payments}
        />
      )}

      {/* Search */}
      <div className="glass-panel p-4 mb-6 client-search-bar">
        <div className="search-box" style={{ maxWidth: '400px' }}>
          <Search size={16} className="search-icon" />
          <input type="text" placeholder="Search clients..." value={search}
            onChange={e => setSearch(e.target.value)} className="search-input" />
          {search && <button title="Clear the search" className="icon-btn" onClick={() => setSearch('')}><X size={14} /></button>}
        </div>
        {groups.length > 0 && (
          <label className="client-sort">Group
            <select className="filter-select" value={activeGroup} aria-label="Group"
              onChange={(e) => setGroupFilter(e.target.value)}>
              <option value="">All groups</option>
              {groups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
        )}
        <label className="client-sort">Sort by
          <select className="filter-select" value={clientSort?.key || ''}
            onChange={(e) => setClientSort(CLIENT_SORTS.find(([v]) => v === e.target.value)?.[2] || null)}>
            {CLIENT_SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>

      {/* Client cards */}
      {sortedClients.length === 0 ? (
        <div className="glass-panel p-6">
          <div className="empty-state">
            <Users size={48} />
            <p>No clients found.</p>
            <button title="Add your first client" className="btn btn-secondary" onClick={() => openAddClient()} style={{ marginTop: '0.5rem' }}>
              <Plus size={16} /> Add Your First Client
            </button>
          </div>
        </div>
      ) : (
        <div className="client-list">
          {sortedClients.map(clientName => {
            const stats = getClientStats(clientName);
            const savedClient = savedFor(clientName);
            const isExpanded = expandedClient === clientName;
            const clientBills = isExpanded ? getClientBills(clientName) : [];
            // v1.10.84 (#129) - how often the customer came, and when last.
            const visits = clientVisits(getClientBills(clientName));
            // v1.10.85 - what they owe this business, against their credit limit.
            const limit = Number(savedClient?.creditLimit) || 0;
            const overLimit = limit > 0 && stats.unpaid > limit + 0.005;

            return (
              <div key={clientName} className="glass-panel mb-4" style={{ overflow: 'hidden' }}>
                {/* Client header */}
                <div className="client-card-header" title={isExpanded ? `Close ${clientName}'s account` : `Open ${clientName}'s account`} onClick={() => setExpandedClient(isExpanded ? null : clientName)}>
                  <div className="client-card-info">
                    <div className="client-avatar">
                      {clientName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="client-card-name">
                        {clientName}
                        {overLimit && (
                          <span className="type-badge" title={`Owes more than the credit limit of ${formatCurrency(limit)}`}
                            style={{ marginLeft: 8, color: '#dc2626', background: '#fef2f2', borderColor: '#fecaca', fontSize: '0.68rem', verticalAlign: 'middle' }}>
                            Over credit limit
                          </span>
                        )}
                      </h3>
                      <p className="client-card-meta">
                        {stats.count} invoice{stats.count !== 1 ? 's' : ''}
                        {groupByKey.get(clientKey(clientName)) ? ` | ${groupByKey.get(clientKey(clientName))}` : ''}
                        {savedClient?.state ? ` | ${savedClient.state}` : ''}
                        {savedClient?.gstin ? ` | ${savedClient.gstin}` : ''}
                        {savedClient?.phone ? ` | ${savedClient.phone}` : ''}
                      </p>
                      {visits.visits > 0 && (
                        <p className="client-card-meta">
                          {visits.visits} visit{visits.visits !== 1 ? 's' : ''}, last on {parseLocalDate(visits.last).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="client-card-stats">
                    <div className="client-stat">
                      <span className="client-stat-label">Total</span>
                      <span className="client-stat-value">{formatCurrency(stats.total)}</span>
                    </div>
                    <div className="client-stat">
                      <span className="client-stat-label">Paid</span>
                      <span className="client-stat-value" style={{ color: '#059669' }}>{formatCurrency(stats.paid)}</span>
                    </div>
                    <div className="client-stat">
                      {/* v1.10.23 — surface overpayment explicitly (was
                          hidden as "Outstanding: ₹0" when paid > total). */}
                      <span className="client-stat-label">
                        {stats.unpaid < -0.005 ? 'Overpaid' : 'Outstanding'}
                      </span>
                      <span className="client-stat-value" style={{ color: stats.unpaid > 0.005 ? '#dc2626' : (stats.unpaid < -0.005 ? '#0369a1' : '#059669') }}>
                        {formatCurrency(Math.abs(stats.unpaid))}
                      </span>
                    </div>
                    <div style={{ marginLeft: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {isExpanded ? 'Hide' : 'View'} {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </div>
                </div>

                {/* Expanded: invoice list */}
                {isExpanded && (
                  <div className="client-invoices">
                    {/* Action bar — v1.10.86: quick actions for this client on the
                        left (new invoice, record payment, reminder), the
                        Statement + Aging PDFs on the right; wraps on a phone. */}
                    <div style={{ padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button className="btn btn-primary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                        onClick={() => (onNewFor ? onNewFor(savedClient || { name: clientName }) : onNew())}
                        title="New invoice for this client, with their details filled in">
                        <Plus size={14} /> New invoice
                      </button>
                      {onRecordPayment && (
                        <button className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                          onClick={() => onRecordPayment(clientName)}
                          title="Record a payment from this client: a payment receipt, against one of their invoices or as an advance">
                          <IndianRupee size={14} /> Record payment
                        </button>
                      )}
                      {stats.unpaid > 0.005 && (
                        <button className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                          onClick={() => sendClientReminder(clientName, savedClient)}
                          title="WhatsApp them a reminder of the balance and the unpaid invoices">
                          <Send size={14} /> Send reminder
                        </button>
                      )}
                      <HelpButton title="Quick actions for a client" doc="clients#quick-actions" size={16} style={{ alignSelf: 'center' }} />
                      <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {/* v1.10.85 (#148 item 6) - items under each invoice, here and in the Statement PDF. */}
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', cursor: 'pointer' }}
                          title="List each invoice's items (name x quantity, amount) under it, on screen and in the Statement PDF">
                          <input type="checkbox" checked={showItems} onChange={(e) => setShowItems(e.target.checked)} />
                          Show items
                        </label>
                        <button className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                          onClick={() => generateClientStatement(clientName, { showItems })}
                          title="Account statement: every invoice, credit note, payment, and running balance in one PDF">
                          <Download size={14} /> Statement PDF
                        </button>
                        {/* v1.10.22 — Aging breakdown (0-30 / 31-60 / 61-90 / 90+). */}
                        <button className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                          onClick={() => generateAgingReport(clientName)}
                          title="Aging report: outstanding invoices bucketed by how overdue they are">
                          <Download size={14} /> Aging PDF
                        </button>
                        <HelpButton title="Statement and Aging PDFs" doc="clients#statement" size={16} style={{ alignSelf: 'center' }} />
                      </span>
                    </div>

                    {/* v1.10.22 — Aging summary strip: shows the four
                        buckets inline so users get the answer without
                        having to open the PDF. */}
                    {(() => {
                      const { buckets } = getClientAging(clientName);
                      if (buckets.total <= 0.01) return null;
                      const fmt = (n) => formatCurrency(n, 'INR');
                      const cells = [
                        { label: 'Current', val: buckets.current, color: '#059669' },
                        { label: '31-60d',  val: buckets.d31_60,   color: '#d97706' },
                        { label: '61-90d',  val: buckets.d61_90,   color: '#ea580c' },
                        { label: '90+ d',   val: buckets.d90plus,  color: '#dc2626' },
                      ];
                      return (
                        <div style={{ padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.8rem' }}>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Aging: <HelpButton title="Ageing: who is slow to pay" doc="clients#ageing" size={16} /></span>
                          {cells.map(c => (
                            <span key={c.label} style={{ display: 'inline-flex', gap: 4, alignItems: 'baseline' }}>
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>{c.label}</span>
                              <strong style={{ color: c.val > 0 ? c.color : 'var(--text-muted)' }}>{fmt(c.val)}</strong>
                            </span>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Client details */}
                    {savedClient && (savedClient.address || savedClient.city || savedClient.email || savedClient.phone) && (
                      <div style={{ padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {(savedClient.address || savedClient.city || savedClient.pin) && (
                          <span>{[savedClient.address, savedClient.city, savedClient.pin].filter(Boolean).join(', ')}</span>
                        )}
                        {savedClient.email && <span>{savedClient.email}</span>}
                        {savedClient.phone && <span>{savedClient.phone}</span>}
                      </div>
                    )}
                    {clientBills.length === 0 ? (
                      <div style={{ padding: '1.5rem', textAlign: 'center' }}>
                        <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '0.75rem' }}>No invoices for this client yet.</p>
                        <button title="Start a new invoice for this client" className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.4rem 1rem' }} onClick={() => (onNewFor ? onNewFor(savedClient || { name: clientName }) : onNew())}>
                          <Plus size={15} /> Create Invoice
                        </button>
                      </div>
                    ) : (
                      <div className="table-scroll">
                        <table className="data-table" style={{ marginBottom: 0, minWidth: '750px' }}>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Invoice No.</th>
                              <th>Type</th>
                              <th style={{ textAlign: 'right' }}>Amount</th>
                              <th>Status</th>
                              <th className="col-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientBills.map(bill => {
                              const status = bill.status || 'unpaid';
                              const sc = STATUS_COLORS[status] || STATUS_COLORS.unpaid;
                              const cancelled = isCancelledBill(bill);
                              const isOverdue = status !== 'paid' && !cancelled && bill.data?.details?.dueDate && new Date(bill.data.details.dueDate) < new Date();
                              return (
                                <tr key={bill.id} className={isOverdue ? 'row-overdue' : ''}>
                                  <td className="text-muted">{new Date(bill.invoiceDate).toLocaleDateString('en-IN')}</td>
                                  <td>
                                    <span className="invoice-badge">{bill.invoiceNumber}</span>
                                    {showItems && statementItems(bill).map((it, i) => (
                                      <div key={i} className="statement-item" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                        {itemLabel(it)} · {formatCurrency(it.amount, bill.currency || bill.data?.invoiceOptions?.currency || 'INR')}
                                      </div>
                                    ))}
                                  </td>
                                  <td><span className="type-badge">{(INVOICE_TYPES[bill.invoiceType || 'tax-invoice'])?.label}</span></td>
                                  <td className="font-bold" style={{ textAlign: 'right' }}>{formatCurrency(bill.totalAmount, bill.currency || bill.data?.invoiceOptions?.currency || 'INR')}</td>
                                  <td>
                                    <select className="status-select" value={isOverdue && status !== 'overdue' ? 'overdue' : status}
                                      style={{ background: sc.bg, color: sc.color, borderColor: sc.color + '44', fontSize: '0.75rem', padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid', cursor: 'pointer', fontWeight: 600 }}
                                      onClick={e => e.stopPropagation()}
                                      onChange={e => changeStatus(bill, e.target.value)}
                                      disabled={cancelled}
                                      title={cancelled ? 'Undo the cancel from the Dashboard' : undefined}>
                                      {/* v1.10.74 - Cancelled is shown, never picked here (no stock restore in this screen). */}
                                      {Object.entries(STATUS_COLORS).filter(([key]) => cancelled || key !== 'cancelled').map(([key, val]) => (
                                        <option key={key} value={key}>{val.label}</option>
                                      ))}
                                    </select>
                                    {/* v1.10.85 (#157) - when the last payment came in. */}
                                    {latestPaymentDate(bill) && (
                                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                        Last paid {parseLocalDate(latestPaymentDate(bill)).toLocaleDateString('en-IN')}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    {/* v1.10.86 - the same row buttons as the Dashboard: View · Edit · More
                                        (payments: the Status drop-down in the row). */}
                                    <div className="table-actions">
                                      {bill.data && (
                                        <button className="icon-btn icon-btn-blue" onClick={() => setViewBill(bill)} title="View" aria-label={`View ${bill.invoiceNumber}`}>
                                          <Eye size={14} />
                                        </button>
                                      )}
                                      {bill.data && (
                                        <button className="icon-btn icon-btn-blue" onClick={() => onEdit(bill)} title="Edit" aria-label={`Edit ${bill.invoiceNumber}`}>
                                          <Edit3 size={14} />
                                        </button>
                                      )}
                                      <ActionsMenu label={`More actions for ${bill.invoiceNumber}`} items={[
                                        { label: 'Duplicate', icon: Copy, onClick: () => onDuplicate(bill) },
                                        { label: 'WhatsApp', icon: MessageCircle, tone: 'green', onClick: () => shareWhatsApp(bill) },
                                        { label: 'Email', icon: Mail, onClick: () => shareEmail(bill) },
                                        { label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => handleDeleteBill(bill.id) },
                                      ]} />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <ClientPaymentHistory rows={clientPaymentHistory(clientName, clientBills, receipts)} />
                    <div className="client-actions-bar" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', padding: '0.75rem 1.5rem', borderTop: '1px solid var(--border)' }}>
                      {savedClient ? (
                        <>
                          <button title="Change this client's details" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }} onClick={() => openEditClient(savedClient)}>
                            <Edit3 size={13} /> Edit Client
                          </button>
                          <button title="Delete this client from your saved clients" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', color: '#dc2626', borderColor: '#fecaca' }} onClick={() => handleDeleteClient(savedClient.id)}>
                            <Trash2 size={13} /> Delete Client
                          </button>
                        </>
                      ) : (
                        <button title="Save this name as a client so you can reuse it" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }} onClick={() => openAddClient({ name: clientName })}>
                          <Plus size={13} /> Save as Client
                        </button>
                      )}
                      <HelpButton title="A client's account" doc="clients#ledger" size={16} style={{ alignSelf: 'center' }} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
