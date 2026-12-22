// v1.10.88 - the New / Edit Payment Receipt window, moved out of
// ReceiptVoucher.jsx so it opens in place from Clients ("Record payment"),
// Ctrl+K and the Dashboard, not only on Receipts. It reads what it needs
// itself; saving is as before (RCP series, the invoice's payment, the bank
// account, the Cash book), plus "Settle oldest first" (utils/receiptAlloc.js).
import { useState, useEffect, useRef } from 'react';
import { getAllReceipts, saveReceipt, getAllBills, getAllClients, getProfile, getNextInvoiceNumber, saveBill } from '../store';
import { formatCurrency, belongsToProfile, countsAsSales, businessKeyOf, localToday, amountDue, paymentStatusFor, isCancelledBill, clientKey, TDS_SECTIONS, tdsSectionsFor } from '../utils';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import ComboInput from './ComboInput';
import AccountPicker from './AccountPicker';
import { isReceiptsPayment, withReceiptPayment } from '../utils/bankMatch';
import { openingDue } from '../utils/clientLedger';
import { billCurrency, baseCurrencyOf } from '../utils/fx';
import { settleOldestFirst, allocationPayment, isSplitReceipt, RECEIPTS_CHANGED_EVENT } from '../utils/receiptAlloc';
import { lastPaidModeName, rememberPaidModeName } from './askPaidMode';
import { withClientTds, tdsEntryAllowed, taxableOf } from '../utils/tdsTcs';
import { GST_CREDIT_KINDS, gstCreditAllowed, suggestedGstCredit, withGstCredit, withoutGstCredit } from '../utils/gstTdsCredit';

const PAYMENT_MODES = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card', 'Other'];
const MODE_NAMES = { 'bank-transfer': 'Bank Transfer', upi: 'UPI', cash: 'Cash', cheque: 'Cheque', card: 'Card', other: 'Other' };
const MODE_CODES = { 'Bank Transfer': 'bank-transfer', UPI: 'upi', Cash: 'cash', Cheque: 'cheque', Card: 'card', Other: 'other' };
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// date is filled in when the form opens (localToday): set here it was the
// day the app was loaded, in UTC.
const emptyForm = {
  date: '',
  receiptNo: '',
  clientName: '',
  clientAddress: '',
  amount: '',
  paymentMode: 'Bank Transfer',
  referenceNo: '',
  againstInvoice: '',
  note: '',
  accountId: '', // v1.10.88 (#245) - the bank account it went into ('' = the usual one)
  settle: false, // v1.10.88 - Settle oldest first (not saved on the receipt)
  // v1.10.88 (#258) - Client deducted TDS (one invoice): goes on the invoice,
  // as the Dashboard's Record payment does; not saved on the receipt.
  // tdsBy: which box was typed in last, the rate or the amount.
  tdsOn: false, tdsSection: '', tdsRate: '10', tdsAmt: '', tdsBy: 'rate',
  // v1.10.90 (#303) - GST TDS / TCS taken off this payment (one invoice):
  // saved on the receipt as gstCredit { kind, amount } and on the invoice.
  gstOn: false, gstKind: 'tds', gstAmt: '',
};
const TDS_FIELDS = ['tdsOn', 'tdsSection', 'tdsRate', 'tdsAmt', 'tdsBy', 'gstOn', 'gstKind', 'gstAmt'];

const formOf = (rcp) => ({
  date: rcp.date || localToday(),
  receiptNo: rcp.receiptNo || '',
  clientName: rcp.clientName || '',
  clientAddress: rcp.clientAddress || '',
  amount: String(rcp.amount ?? ''),
  // v1.10.86 (#202) - a receipt made from a Dashboard payment keeps the
  // mode as a code (bank-transfer): shown and saved by its name.
  paymentMode: MODE_NAMES[rcp.paymentMode] || rcp.paymentMode || 'Bank Transfer',
  referenceNo: rcp.referenceNo || '',
  againstInvoice: rcp.againstInvoice || '',
  note: rcp.note || '',
  accountId: rcp.accountId || '',
  settle: isSplitReceipt(rcp),
  tdsOn: false, tdsSection: '', tdsRate: '10', tdsAmt: '', tdsBy: 'rate',
  gstOn: Number(rcp.gstCredit?.amount) > 0, gstKind: rcp.gstCredit?.kind === 'tcs' ? 'tcs' : 'tds', gstAmt: rcp.gstCredit?.amount ? String(rcp.gstCredit.amount) : '',
});

// A cancelled invoice stays cancelled (un-cancel it on the Dashboard, which
// also fixes its stock); otherwise paid once the payments cover the total
// less TDS.
const statusFor = (bill, paid) => (isCancelledBill(bill) ? 'cancelled' : paymentStatusFor(bill, paid));
const sumOf = (payments) => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

// Saves the bill with these payments, when they changed. true = saved.
export async function saveBillPayments(bill, payments) {
  if (payments === bill.payments) return true;
  const total = sumOf(payments);
  await saveBill({ ...bill, paidAmount: total, status: statusFor(bill, total), payments }, { overwrite: true });
  return true;
}

// The receipt's payment taken off the bill (all of them: a split receipt's
// part too). The payments taken off, [] when it had none.
// v1.10.90 (#303) - its GST TDS / TCS comes off the bill with it.
export async function stripReceiptFromBill(bill, receipt) {
  if (!bill) return [];
  const isThis = isReceiptsPayment(receipt);
  const prior = bill.payments || [];
  const kept = prior.filter((p) => !isThis(p));
  const noCredit = withoutGstCredit(bill, receipt);
  if (kept.length === prior.length && noCredit === bill) return [];
  await saveBillPayments(noCredit, kept);
  return prior.filter(isThis);
}

// The client's invoices still owed money (in the business's currency), as if
// this receipt were not saved yet: { id, invoiceNumber, invoiceDate, due }.
// v1.10.90 (#303) - thisRef: the receipt, whose GST TDS / TCS is left out too.
function clientDues(bills, clientName, isThis, base, thisRef) {
  const who = clientKey(clientName);
  if (!who) return [];
  return bills.filter((b) => countsAsSales(b) && clientKey(b.clientName) === who && billCurrency(b) === base).map((b) => withoutGstCredit(b, thisRef)).flatMap((b) => {
    const payments = (b.payments || []).filter((p) => !isThis(p));
    const hadThis = payments.length !== (b.payments || []).length;
    if (b.status === 'paid' && !hadThis && !payments.length) return []; // an old one marked Paid with no amounts
    const paid = (b.payments || []).length ? sumOf(payments) : Number(b.paidAmount) || 0;
    const due = r2(amountDue(b) - paid);
    return due > 0.005 ? [{ id: b.id, invoiceNumber: b.invoiceNumber || '', invoiceDate: b.invoiceDate || '', due }] : [];
  });
}

// receipt: the one to edit (null = a new one); clientName: who it is from.
export default function ReceiptForm({ receipt = null, clientName = '', onClose, onSaved }) {
  const editingId = receipt?.id || null;
  const [form, setForm] = useState(() => (receipt ? formOf(receipt)
    : { ...emptyForm, date: localToday(), clientName: clientName || '', paymentMode: lastPaidModeName() }));
  const [receipts, setReceipts] = useState([]);
  const [bills, setBills] = useState([]);
  const [clients, setClients] = useState([]);
  const [profile, setProfile] = useState({});
  const [saving, setSaving] = useState(false);
  // v1.10.74 - the number previewed when the form opened, so save can tell
  // whether the user typed their own.
  const previewedNoRef = useRef('');

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [recs, bls, prof, cls] = await Promise.all([getAllReceipts(), getAllBills(), getProfile(), getAllClients().catch(() => [])]);
        if (!live) return;
        // v1.10.66 (#64 item 2) — receipts belong to one business, like its
        // invoices. Both lists are narrowed: the invoices offered in Quick
        // Select and matched by "Against Invoice". Two businesses can each
        // have an INV/2026-27/0001, so matching across them could post a
        // payment against the other company's invoice.
        setReceipts((recs || []).filter((r) => belongsToProfile(r, prof)));
        setBills((bls || []).filter((b) => belongsToProfile(b, prof)));
        setClients(cls || []);
        setProfile(prof || {});
        if (!receipt) {
          // Peek at the next receipt number using the SAME atomic counter that
          // invoice numbers use (v1.10.79 #95: a business with its own
          // numbering numbers its receipts too).
          let no = '';
          try { no = await getNextInvoiceNumber('RCP', { peek: true, businessKey: businessKeyOf(prof) }); } catch {
            // Fallback preserves old behaviour if server is offline mid-mount
            const now = new Date();
            const fy = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
            no = `RCP/${fy}-${String(fy + 1).slice(-2)}/${String((recs || []).length + 1).padStart(4, '0')}`;
          }
          if (!live) return;
          previewedNoRef.current = no;
          setForm((prev) => (prev.receiptNo ? prev : { ...prev, receiptNo: no }));
        }
      } catch {
        toast('Failed to load data', 'error');
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const selectInvoice = (bill) => {
    setForm((prev) => ({
      ...prev,
      clientName: bill.clientName || '',
      clientAddress: bill.data?.client?.address || '',
      // v1.10.23 — clamp negative (overpaid) to 0 so the new-receipt
      // amount input doesn't start pre-filled with a negative number.
      amount: String(Math.max(0, Math.round((amountDue(bill) - (bill.paidAmount || 0)) * 100) / 100)),
      againstInvoice: bill.invoiceNumber || '',
      settle: false,
    }));
  };

  // v1.10.67 (#66 item 12) — no money is owed on a cancelled invoice.
  // v1.10.74 - nor on quotes, challans or credit notes: real sales only.
  // v1.10.86 - once the client is one with unpaid invoices, only theirs.
  const unpaidAll = bills.filter((b) => b.status !== 'paid' && countsAsSales(b));
  const formClient = clientKey(form.clientName);
  const unpaidOfClient = formClient ? unpaidAll.filter((b) => clientKey(b.clientName) === formClient) : [];
  const unpaidBills = unpaidOfClient.length ? unpaidOfClient : unpaidAll;

  // v1.10.88 - Settle oldest first: what the client owes, without this receipt.
  const isThis = isReceiptsPayment({ id: editingId, receiptNo: receipt?.receiptNo });
  const thisRef = { id: editingId, receiptNo: receipt?.receiptNo };
  const dues = clientDues(bills, form.clientName, isThis, baseCurrencyOf(profile), thisRef);
  const savedClient = formClient ? clients.find((c) => clientKey(c.name) === formClient) : null;
  const openingLeft = savedClient
    ? Math.max(0, openingDue(savedClient, bills.map((b) => ({ ...b, payments: (b.payments || []).filter((p) => !isThis(p)) })),
      receipts.filter((r) => r.id !== editingId), profile).due)
    : 0;
  const canSettle = !form.againstInvoice.trim() && (dues.length > 0 || openingLeft > 0.005);
  const settleOn = canSettle && form.settle;
  const plan = settleOn ? settleOldestFirst(parseFloat(form.amount) || 0, dues, openingLeft) : null;
  const totalDue = r2(openingLeft + dues.reduce((s, d) => s + d.due, 0));

  // v1.10.88 (#258) - Client deducted TDS, on a receipt against one invoice
  // that does not show TDS yet (tdsEntryAllowed, as on the Dashboard).
  const oneRef = form.againstInvoice.trim();
  const oneFound = !settleOn && oneRef ? bills.find((b) => b.invoiceNumber === oneRef || b.id === oneRef) : null;
  // v1.10.90 (#303) - as it is without this receipt's GST TDS / TCS.
  const oneBill = oneFound ? withoutGstCredit(oneFound, thisRef) : null;
  const canTds = tdsEntryAllowed(oneBill) && !isCancelledBill(oneBill);
  const tdsSections = canTds ? tdsSectionsFor(oneBill.invoiceDate) : [];
  const tdsSection = tdsSections.some((s) => s.code === form.tdsSection) ? form.tdsSection
    : (tdsSections === TDS_SECTIONS ? '194J' : '393-6iii-prof'); // professional fees, as the Dashboard starts
  const tdsTaxable = canTds ? taxableOf(oneBill) : 0;
  // An amount typed in: the rate that gives it (withClientTds works from the rate).
  const tdsRate = form.tdsBy === 'amount' ? (tdsTaxable > 0 ? (Number(form.tdsAmt) || 0) * 100 / tdsTaxable : 0) : Number(form.tdsRate) || 0;
  const tdsBill = canTds && form.tdsOn ? withClientTds(oneBill, { section: tdsSection, rate: tdsRate }) : null;
  const tdsAmount = tdsBill ? tdsBill.data.totals.tdsAmount : 0;
  // What the invoice is owed without this receipt (before the TDS).
  const oneDue = oneBill ? (dues.find((d) => d.id === oneBill.id)?.due ?? r2(amountDue(oneBill) - (Number(oneBill.paidAmount) || 0))) : 0;
  const balanceOf = (b) => String(Math.max(0, r2(amountDue(b) - (Number(b.paidAmount) || 0))));
  // Ticking it: an Amount still on the invoice's balance follows it (less the TDS, or back).
  const toggleTds = (on) => setForm((prev) => {
    const next = { ...prev, tdsOn: on };
    const withTds = withClientTds(oneBill, { section: tdsSection, rate: tdsRate });
    const [from, to] = on ? [balanceOf(oneBill), balanceOf(withTds)] : [balanceOf(withTds), balanceOf(oneBill)];
    return prev.amount === from ? { ...next, amount: to } : next;
  });

  // v1.10.90 (#303) - GST TDS / TCS taken off this payment (kept apart from income-tax TDS).
  const canGst = gstCreditAllowed(oneBill) && !isCancelledBill(oneBill);
  const gstOnNow = canGst && form.gstOn;
  const gstAmount = gstOnNow ? r2(form.gstAmt) : 0;
  const toggleGst = (on) => setForm((prev) => {
    const gstAmt = prev.gstAmt || String(suggestedGstCredit(oneBill, prev.gstKind));
    const full = r2(oneDue - tdsAmount);
    const less = r2(full - (Number(gstAmt) || 0));
    const [from, to] = on ? [String(Math.max(0, full)), String(Math.max(0, less))] : [String(Math.max(0, less)), String(Math.max(0, full))];
    return { ...prev, gstOn: on, gstAmt, ...(prev.amount === from ? { amount: to } : {}) };
  });

  const handleSave = async () => {
    if (!form.clientName.trim()) { toast('Client name required', 'warning'); return; }
    if (!form.amount || parseFloat(form.amount) <= 0) { toast('Enter valid amount', 'warning'); return; }
    if (tdsBill && !(tdsAmount > 0)) { toast('Enter the TDS rate or amount the client deducted', 'warning'); return; }
    if (tdsBill && tdsAmount > oneDue + 0.005) { toast(`The TDS is more than the ${formatCurrency(oneDue)} still owed on ${oneBill.invoiceNumber}`, 'warning'); return; }
    if (gstOnNow && !(gstAmount > 0)) { toast(`Enter the ${GST_CREDIT_KINDS[form.gstKind].label} amount taken off`, 'warning'); return; }
    if (gstOnNow && r2(gstAmount + tdsAmount) > oneDue + 0.005) { toast(`The ${GST_CREDIT_KINDS[form.gstKind].label} is more than the ${formatCurrency(oneDue)} still owed on ${oneBill.invoiceNumber}`, 'warning'); return; }
    setSaving(true);
    try {
      // v1.10.16 — Edit mode preserves the original receipt number and id so
      // the server upserts in place. Only new receipts reserve a fresh
      // atomic number from the RCP counter.
      let receiptNo = form.receiptNo;
      // v1.10.74 - a number the user typed is kept; only the auto number
      // (or an empty field) is swapped for a freshly reserved one.
      if (!editingId && (!receiptNo.trim() || receiptNo.trim() === previewedNoRef.current)) {
        try {
          receiptNo = await getNextInvoiceNumber('RCP', { businessKey: businessKeyOf(profile) });
        } catch { receiptNo = receiptNo.trim() || previewedNoRef.current; /* fall back to peeked number */ }
      }

      // v1.10.66 (#64 item 2) — a NEW receipt is stamped with the business
      // selected now. An edited receipt keeps what it had, including no business
      // at all: an older receipt is assigned only through the explicit "Assign
      // to" banner, never as a side effect of fixing a typo while some other
      // business happens to be selected.
      const existing = receipt;
      // v1.10.86 - an edit keeps the fields the form does not show (billId,
      // source, currency and the foreign-payment fields a Dashboard payment
      // stored); the bill link goes only when the invoice was changed here.
      const kept = existing ? { ...existing } : {};
      if (existing && (existing.againstInvoice || '') !== (form.againstInvoice || '')) delete kept.billId;
      delete kept.allocations;
      delete kept.gstCredit;
      const { settle: _settle, ...rest } = form;
      const fields = Object.fromEntries(Object.entries(rest).filter(([k]) => !TDS_FIELDS.includes(k)));
      const paidAmount = parseFloat(form.amount);
      const saved = {
        ...kept,
        ...fields,
        receiptNo,
        amount: paidAmount,
        ownerGstin: existing ? (existing.ownerGstin || '') : (profile?.gstin || ''),
        ownerName: existing ? (existing.ownerName || '') : (profile?.businessName || ''),
        // v1.10.88 - Settle oldest first: the part on each invoice.
        ...(plan?.allocations.length ? { allocations: plan.allocations, againstInvoice: '' } : {}),
        // v1.10.90 (#303) - the GST TDS / TCS taken off, also put on the invoice below.
        ...(gstOnNow && !plan ? { gstCredit: { kind: form.gstKind === 'tcs' ? 'tcs' : 'tds', amount: gstAmount } } : {}),
      };
      if (editingId) saved.id = editingId;
      await saveReceipt(saved);
      rememberPaidModeName(form.paymentMode);

      // P1 #19: propagate the payment to the linked invoice so the Dashboard
      // shows the invoice as paid/partial and doesn't require the user to
      // double-record via the payment modal. If no invoice link, skip
      // silently — receipts against ad-hoc payments (advances, deposits)
      // aren't tied to any bill.
      // v1.10.16 — Edit mode: the previously-propagated payment record in the
      // linked bill (matched by receiptNo) is updated in place instead of
      // appended. If the linked invoice was changed, the old propagation is
      // removed and a fresh one added to the new invoice.
      const payment = {
        date: form.date,
        mode: MODE_CODES[form.paymentMode] || 'other',
        note: `Receipt ${receiptNo}${form.referenceNo ? ' · ref ' + form.referenceNo : ''}`,
        recordedAt: new Date().toISOString(),
        receiptNo,
        ...(form.accountId ? { accountId: form.accountId } : {}),
      };
      // v1.10.86 (#202) - this receipt's payment on an invoice: same id or
      // same receipt number (utils/bankMatch).
      const thisReceipt = { id: saved.id, receiptNo };
      const newRef = form.againstInvoice?.trim();
      const target = !plan && newRef ? bills.find((b) => b.invoiceNumber === newRef || b.id === newRef) : null;
      let failed = 0;
      // Edited: its payment comes off the invoices it is no longer on (the old
      // invoice of a one-invoice receipt; the parts of a split one).
      if (editingId) {
        const stay = new Set(plan ? plan.allocations.map((a) => a.billId) : target ? [target.id] : []);
        for (const bill of bills.filter((b) => !stay.has(b.id) && (b.payments || []).some(isThis))) {
          try { await stripReceiptFromBill(bill, { id: editingId, receiptNo: existing.receiptNo }); } catch { failed += 1; }
        }
      }
      if (plan) {
        for (const alloc of plan.allocations) {
          const bill = bills.find((b) => b.id === alloc.billId);
          try { await saveBillPayments(bill, withReceiptPayment(bill.payments, thisReceipt, allocationPayment(thisReceipt, alloc, payment))); } catch { failed += 1; }
        }
      } else if (target) {
        try {
          // The receipt's id, as payments recorded on the Dashboard carry
          // theirs: editing or deleting the payment there then updates this
          // receipt instead of making a second one.
          // v1.10.86 (#202) - replaces the payment it already has (same id
          // or receipt number), never a second one.
          // v1.10.88 (#258) - with the TDS the client deducted put on it
          // first (withClientTds, the Dashboard's data), so it is owed less.
          const withTds = tdsBill && tdsBill.id === target.id ? tdsBill : target;
          // v1.10.90 (#303) - and this receipt's GST TDS / TCS set (or taken off).
          const onto = gstOnNow && oneBill?.id === target.id
            ? withGstCredit(withTds, thisReceipt, { kind: form.gstKind, amount: gstAmount, date: form.date })
            : withoutGstCredit(withTds, thisReceipt);
          await saveBillPayments(onto, withReceiptPayment(onto.payments, thisReceipt, { ...payment, id: saved.id, amount: paidAmount }));
          if (withTds === tdsBill) toast(`TDS of ${formatCurrency(tdsAmount)} recorded on ${target.invoiceNumber}`, 'success');
          if (gstOnNow) toast(`${GST_CREDIT_KINDS[form.gstKind].label} of ${formatCurrency(gstAmount)} recorded on ${target.invoiceNumber}`, 'success');
        } catch { failed += 1; /* the receipt is saved; the bill can be updated by hand */ }
      }

      toast(plan?.allocations.length ? `Receipt saved: ${plan.allocations.length} invoice${plan.allocations.length === 1 ? '' : 's'} settled` : 'Receipt saved', 'success');
      // v1.10.74 - tell the user when the invoice number matched nothing.
      if (!plan && newRef && !target) toast(`No invoice numbered ${newRef} was found, so this receipt is saved on its own.`, 'info');
      if (failed) toast(`The receipt is saved, but ${failed} invoice${failed === 1 ? '' : 's'} could not be updated. Check them on the Dashboard.`, 'warning', 8000);
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
      onSaved?.(saved);
      onClose();
    } catch {
      toast('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
        <h3 className="section-title">
          {editingId ? 'Edit Payment Receipt' : 'New Payment Receipt'}
          <HelpButton title={editingId ? 'Edit Payment Receipt' : 'New Payment Receipt'} doc={editingId ? 'receipts#edit-receipt' : 'receipts#new-receipt'} size={16} />
        </h3>

        {/* Quick select from unpaid invoices */}
        {unpaidBills.length > 0 && !form.againstInvoice && !settleOn && (
          <div style={{ marginBottom: '1rem' }}>
            <label className="form-label">Quick Select — Unpaid Invoices<HelpButton title="Quick Select — Unpaid Invoices" doc="receipts#quick-select" size={14} /></label>
            {/* v1.10.57 (#44 item 2) — the class that scrolls is
                `.client-picker-list`; the cap needs its own overflow, or ten
                unpaid invoices painted over the fields underneath. */}
            <div className="client-picker" style={{ maxHeight: '150px', overflowY: 'auto' }}>
              {/* v1.10.74 - was 10; the box scrolls, so show more. */}
              {unpaidBills.slice(0, 50).map((bill) => (
                <button title={`Take this receipt against ${bill.clientName}'s invoice`} key={bill.id} className="client-picker-item" onClick={() => selectInvoice(bill)}>
                  <div>
                    <strong>{bill.clientName}</strong>
                    <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{bill.invoiceNumber}</span>
                  </div>
                  {/* v1.10.23 — hide the outstanding chip on overpaid
                      bills (they don't need another receipt). */}
                  {(bill.totalAmount - (bill.paidAmount || 0)) > 0.005 && (
                    <span style={{ fontWeight: 600 }}>{formatCurrency(bill.totalAmount - (bill.paidAmount || 0))}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="form-group">
            <label className="form-label" htmlFor="receipt-no">Receipt No</label>
            <input id="receipt-no" type="text" className="form-input" value={form.receiptNo} onChange={(e) => updateField('receiptNo', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="receipt-date">Date</label>
            <input id="receipt-date" type="date" className="form-input" value={form.date} onChange={(e) => updateField('date', e.target.value)} />
          </div>
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label" htmlFor="receipt-client">Received From (Client Name) *</label>
            <ComboInput id="receipt-client" type="text" className="form-input" options={[...new Set(clients.map((c) => String(c.name || '').trim()).filter(Boolean))].sort()} listLabel="Clients" placeholder="Start typing a client name"
              value={form.clientName} onChange={(e) => updateField('clientName', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="receipt-amount">Amount *</label>
            <input id="receipt-amount" type="number" className="form-input" value={form.amount} onChange={(e) => updateField('amount', e.target.value)} min="0" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="receipt-mode">Payment Mode</label>
            <select id="receipt-mode" className="form-input" value={form.paymentMode} onChange={(e) => updateField('paymentMode', e.target.value)}>
              {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <AccountPicker mode={form.paymentMode} value={form.accountId} onChange={(v) => updateField('accountId', v)} id="receipt-account" label="Into account" />
          <div className="form-group">
            <label className="form-label" htmlFor="receipt-ref">Reference No</label>
            <input id="receipt-ref" type="text" className="form-input" value={form.referenceNo} onChange={(e) => updateField('referenceNo', e.target.value)} />
          </div>
          {!settleOn && (
            <div className="form-group">
              <label className="form-label" htmlFor="receipt-against">Against Invoice</label>
              <input id="receipt-against" type="text" className="form-input" value={form.againstInvoice} onChange={(e) => updateField('againstInvoice', e.target.value)} placeholder="Blank: on account"
                title="The invoice this money is for. Leave it blank for money on account (an advance or an old due): it still counts in the client's balance." />
              {/* v1.10.90 (#320) - say what blank means. */}
              {!form.againstInvoice.trim() && <small className="text-muted" style={{ fontSize: '0.72rem' }}>Blank: on account, on no invoice. It still counts in the client&apos;s balance.</small>}
            </div>
          )}
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label" htmlFor="receipt-note">Note (optional)</label>
            <input id="receipt-note" type="text" className="form-input" value={form.note} onChange={(e) => updateField('note', e.target.value)} />
          </div>
        </div>

        {canSettle && (
          <div className={settleOn ? 'notice notice-info' : ''} style={{ display: 'block', marginTop: '0.5rem', padding: '0.6rem', borderRadius: 6, border: settleOn ? undefined : '1px dashed var(--border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}
              title="Split this money over what the client owes: the opening balance first, then their unpaid invoices, oldest first">
              <input type="checkbox" checked={settleOn} onChange={(e) => updateField('settle', e.target.checked)} />
              Settle oldest first
              <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {formatCurrency(totalDue)} due</span>
              <HelpButton title="Settle oldest first" doc="receipts#settle-oldest" size={14} />
            </label>
            {settleOn && (
              <div style={{ marginTop: '0.4rem', fontSize: '0.82rem' }}>
                {!(parseFloat(form.amount) > 0) && (
                  <button type="button" className="btn btn-secondary" title="Fill in everything this client owes"
                    onClick={() => updateField('amount', String(totalDue))} style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}>Fill {formatCurrency(totalDue)}</button>
                )}
                {plan.opening > 0.005 && <div>Opening balance: <strong>{formatCurrency(plan.opening)}</strong></div>}
                {plan.allocations.map((a) => {
                  const d = dues.find((x) => x.id === a.billId);
                  return (
                    <div key={a.billId}>
                      {a.invoiceNo}{d?.invoiceDate ? ` (${new Date(d.invoiceDate).toLocaleDateString('en-IN')})` : ''}: <strong>{formatCurrency(a.amount)}</strong>
                      {d && a.amount < d.due - 0.005 && <span className="text-muted"> of {formatCurrency(d.due)}, rest still due</span>}
                    </div>
                  );
                })}
                {plan.credit > 0.005 && <div>More than all they owe: <strong>{formatCurrency(plan.credit)}</strong> stays as their credit.</div>}
              </div>
            )}
          </div>
        )}

        {canTds && (
          <div className={form.tdsOn ? 'notice notice-info' : ''} style={{ display: 'block', marginTop: '0.5rem', padding: '0.6rem', borderRadius: 6, border: form.tdsOn ? undefined : '1px dashed var(--border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.88rem', cursor: 'pointer' }}
              title="The client paid you less and deposited the rest as TDS against your PAN: the TDS goes on this invoice, so it is owed less">
              <input id="receipt-tds" type="checkbox" checked={form.tdsOn} onChange={(e) => toggleTds(e.target.checked)} />
              <strong>Client deducted TDS</strong>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>paid you less and deposited the rest as TDS against your PAN</span>
              <HelpButton title="TDS on a receipt" doc="receipts#receipt-tds" size={14} />
            </label>
            {form.tdsOn && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <select className="form-input" aria-label="TDS section" title="The section the client deducted TDS under" value={tdsSection}
                    onChange={(e) => {
                      const code = e.target.value;
                      const sec = tdsSections.find((x) => x.code === code);
                      setForm((prev) => (code === 'custom' ? { ...prev, tdsSection: code } : { ...prev, tdsSection: code, tdsRate: String(sec?.rate ?? prev.tdsRate), tdsBy: 'rate' }));
                    }}>
                    {tdsSections.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}
                  </select>
                  <input type="number" step="any" min="0" max="100" className="form-input" aria-label="TDS rate %" placeholder="Rate %"
                    title="TDS rate %, on the value before GST (the amount follows)"
                    value={form.tdsBy === 'amount' ? String(Math.round(tdsRate * 10000) / 10000) : form.tdsRate}
                    onChange={(e) => setForm((prev) => ({ ...prev, tdsRate: e.target.value, tdsBy: 'rate' }))} />
                  <input type="number" step="any" min="0" className="form-input" aria-label="TDS amount" placeholder="TDS ₹"
                    title="The TDS amount the client deducted (the rate follows)"
                    value={form.tdsBy === 'amount' ? form.tdsAmt : String(tdsAmount)}
                    onChange={(e) => setForm((prev) => ({ ...prev, tdsAmt: e.target.value, tdsBy: 'amount' }))} />
                </div>
                {/* v1.10.90 (#303) - with GST TDS / TCS too, its own box says what is settled. */}
                {!gstOnNow && <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem' }}>
                  Received {formatCurrency(parseFloat(form.amount) || 0)} + TDS {formatCurrency(tdsAmount)} = <strong>{formatCurrency(r2((parseFloat(form.amount) || 0) + tdsAmount))}</strong>
                  {r2((parseFloat(form.amount) || 0) + tdsAmount) >= oneDue - 0.005
                    ? ` settles ${oneBill.invoiceNumber}.`
                    : ` of ${formatCurrency(oneDue)} on ${oneBill.invoiceNumber}; ${formatCurrency(r2(oneDue - (parseFloat(form.amount) || 0) - tdsAmount))} still due.`}
                </p>}
              </>
            )}
          </div>
        )}

        {canGst && (
          <div className={gstOnNow ? 'notice notice-info' : ''} style={{ display: 'block', marginTop: '0.5rem', padding: '0.6rem', borderRadius: 6, border: gstOnNow ? undefined : '1px dashed var(--border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.88rem', cursor: 'pointer' }}
              title="A government department (GST TDS) or an e-commerce operator (GST TCS) paid you less: the rest is credited to your GST cash ledger, and the invoice is owed less">
              <input id="receipt-gst-tds" type="checkbox" checked={gstOnNow} onChange={(e) => toggleGst(e.target.checked)} />
              <strong>GST TDS / TCS taken off</strong>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>credited to your GST cash ledger</span>
              <HelpButton title="GST TDS and TCS on a receipt" doc="receipts#gst-tds" size={14} />
            </label>
            {gstOnNow && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <select className="form-input" aria-label="GST TDS or TCS" value={form.gstKind}
                    onChange={(e) => { const kind = e.target.value; setForm((prev) => ({ ...prev, gstKind: kind, gstAmt: String(suggestedGstCredit(oneBill, kind)) })); }}>
                    {Object.entries(GST_CREDIT_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label} ({v.by}, usually {v.rate}%)</option>)}
                  </select>
                  <input type="number" step="any" min="0" className="form-input" aria-label="GST TDS or TCS amount" placeholder="Amount ₹"
                    title={`The amount taken off. Usually ${GST_CREDIT_KINDS[form.gstKind].rate}% of the value before GST.`}
                    value={form.gstAmt} onChange={(e) => updateField('gstAmt', e.target.value)} />
                </div>
                <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem' }}>
                  Received {formatCurrency(parseFloat(form.amount) || 0)} + {GST_CREDIT_KINDS[form.gstKind].label} {formatCurrency(gstAmount)}{tdsAmount > 0 ? ` + TDS ${formatCurrency(tdsAmount)}` : ''} = <strong>{formatCurrency(r2((parseFloat(form.amount) || 0) + gstAmount + tdsAmount))}</strong>
                  {r2((parseFloat(form.amount) || 0) + gstAmount + tdsAmount) >= oneDue - 0.005
                    ? ` settles ${oneBill.invoiceNumber}.`
                    : ` of ${formatCurrency(oneDue)} on ${oneBill.invoiceNumber}; ${formatCurrency(r2(oneDue - (parseFloat(form.amount) || 0) - gstAmount - tdsAmount))} still due.`}
                  {' '}Claim it on the GST portal once it shows there (Reports → TDS &amp; TCS lists these).
                </p>
              </>
            )}
          </div>
        )}

        <div className="flex gap-2 justify-end mt-4">
          <button title="Close without saving the receipt" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button title="Save this receipt to your books" className="btn btn-primary" onClick={handleSave} disabled={saving}>Save Receipt</button>
        </div>
      </div>
    </div>
  );
}
