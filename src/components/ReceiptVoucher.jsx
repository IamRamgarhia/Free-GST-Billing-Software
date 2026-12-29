import { useState, useEffect, useRef } from 'react';
import { Receipt, Plus, Trash2, Search, Printer, Pencil } from 'lucide-react';
import { getAllReceipts, saveReceipt, deleteReceipt, getAllBills, getProfile } from '../store';
import { formatCurrency, numberToWords, belongsToProfile, isUnassignedToBusiness } from '../utils';
import UnassignedBanner from './UnassignedBanner';
import { toast } from './Toast';
import { confirmAction, promptAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import PageHeader from './PageHeader';
import ReceiptForm, { stripReceiptFromBill, saveBillPayments } from './ReceiptForm';
import { withGstCredit } from '../utils/gstTdsCredit';
import { isReceiptsPayment } from '../utils/bankMatch';
import { RECEIPTS_CHANGED_EVENT, receiptInvoices } from '../utils/receiptAlloc';

export default function ReceiptVoucher() {
  const [receipts, setReceipts] = useState([]);
  const [bills, setBills] = useState([]);
  const [profile, setProfile] = useState({});
  const [search, setSearch] = useState('');
  // v1.10.88 - the receipt window (ReceiptForm.jsx): { receipt } to edit, {} for a new one.
  const [formFor, setFormFor] = useState(null);
  const [previewReceipt, setPreviewReceipt] = useState(null);
  const receiptRef = useRef(null);

  const loadData = async () => {
    try {
      const [recs, bls, prof] = await Promise.all([getAllReceipts(), getAllBills(), getProfile()]);
      // v1.10.66 (#64 item 2) — receipts belong to one business, like its
      // invoices. Receipts saved before this carry no business and are always shown.
      setReceipts((recs || []).filter(r => belongsToProfile(r, prof)));
      setBills((bls || []).filter(b => belongsToProfile(b, prof)));
      setProfile(prof || {});
    } catch {
      toast('Failed to load data', 'error');
    }
  };

  useEffect(() => {
    loadData();
    // v1.10.88 - a receipt saved here or in the pop-up on another screen.
    window.addEventListener(RECEIPTS_CHANGED_EVENT, loadData);
    return () => window.removeEventListener(RECEIPTS_CHANGED_EVENT, loadData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = search.trim()
    ? receipts.filter(r =>
        (r.clientName || '').toLowerCase().includes(search.toLowerCase()) ||
        (r.receiptNo || '').toLowerCase().includes(search.toLowerCase()))
    : receipts;

  const openAdd = () => setFormFor({});
  // v1.10.16 — Edit opens the same form pre-filled; save re-POSTs with the
  // same id so the server upserts in place.
  const openEdit = (rcp) => setFormFor({ receipt: rcp });

  // v1.10.88 - deleting a receipt also takes its payment off the invoice(s)
  // it paid (asked; yes to start), else the invoice stayed Paid with no
  // receipt. Undo on the message puts the receipt and the payments back.
  const handleDelete = async (rcp) => {
    const isThis = isReceiptsPayment(rcp);
    const onBills = bills.filter(b => (b.payments || []).some(isThis));
    const nos = onBills.map(b => b.invoiceNumber || b.id).join(', ');
    let alsoBills = false;
    if (onBills.length) {
      const pick = await promptAction({
        title: 'Delete this receipt?',
        message: `Also remove this payment from ${nos}? ${onBills.length === 1 ? 'That invoice goes' : 'Those invoices go'} back to Unpaid or Partly paid.`,
        options: [['both', `Yes, remove it from ${nos} too`], ['receipt', `No, keep the payment on ${nos}`]],
        defaultValue: 'both',
        confirmLabel: 'Delete',
        tone: 'danger',
      });
      if (!pick) return;
      alsoBills = pick === 'both';
    } else if (!await confirmAction({
      title: 'Delete this receipt?',
      message: 'The receipt voucher is removed from your records.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })) return;
    try { await deleteReceipt(rcp.id); } catch { toast('Failed to delete', 'error'); return; }
    const removed = [];
    if (alsoBills) {
      for (const bill of onBills) {
        try { removed.push([bill.id, await stripReceiptFromBill(bill, rcp)]); } catch { toast(`The receipt is deleted, but ${bill.invoiceNumber || 'an invoice'} could not be updated.`, 'warning'); }
      }
    }
    const undo = async () => {
      try {
        await saveReceipt({ ...rcp });
        const fresh = await getAllBills();
        for (const [id, payments] of removed) {
          const bill = (fresh || []).find(b => b.id === id);
          // v1.10.90 (#303) - with its GST TDS / TCS back on the invoice.
          const back = bill && rcp.gstCredit && payments.length ? withGstCredit(bill, rcp, { ...rcp.gstCredit, date: rcp.date }) : bill;
          if (back) await saveBillPayments(back, [...(back.payments || []).filter(p => !isThis(p)), ...payments]);
        }
        toast('Receipt brought back', 'success');
      } catch { toast('Could not bring the receipt back', 'error'); }
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
    };
    toast(alsoBills ? `Receipt deleted, and its payment removed from ${nos}` : 'Receipt deleted', 'success', 10000, [{ label: 'Undo', onClick: undo }]);
    loadData();
  };

  const printReceipt = (receipt) => {
    setPreviewReceipt(receipt);
    setTimeout(() => {
      const el = receiptRef.current;
      if (!el) return;
      const printWindow = window.open('', '_blank');
      // v1.10.74 - a blocked pop-up returns null; this used to fail silently.
      if (!printWindow) {
        toast('Your browser blocked the print window. Allow pop-ups for this app and try again.', 'warning');
        setPreviewReceipt(null);
        return;
      }
      // The receipt number is typed by a user: escaped, so it can never add a
      // script to this window (which runs as the app). The body is React's own
      // escaped markup.
      printWindow.document.write(`
        <html><head><title>Receipt ${String(receipt.receiptNo ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
        <style>
          body { font-family: 'Inter', Arial, sans-serif; margin: 0; padding: 2rem; color: #1a1a2e; }
          .receipt-box { max-width: 600px; margin: 0 auto; border: 2px solid #e2e8f0; border-radius: 8px; padding: 2rem; }
          .receipt-header { text-align: center; margin-bottom: 1.5rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 1rem; }
          .receipt-title { font-size: 1.5rem; font-weight: 800; color: #0f172a; margin: 0; }
          .receipt-subtitle { font-size: 0.8rem; color: #64748b; margin: 0.25rem 0 0; }
          .receipt-row { display: flex; justify-content: space-between; padding: 0.5rem 0; font-size: 0.9rem; border-bottom: 1px solid #f1f5f9; }
          .receipt-label { color: #64748b; font-weight: 500; }
          .receipt-value { color: #1e293b; font-weight: 600; }
          .receipt-amount { font-size: 1.5rem; font-weight: 800; color: #1e40af; text-align: center; margin: 1.5rem 0; padding: 1rem; background: #eff6ff; border-radius: 8px; }
          .receipt-words { font-size: 0.85rem; color: #334155; font-style: italic; text-align: center; margin-bottom: 1.5rem; }
          .receipt-footer { display: flex; justify-content: space-between; margin-top: 3rem; padding-top: 1rem; }
          .receipt-sig { text-align: center; }
          .receipt-sig-line { width: 180px; border-bottom: 1.5px solid #1e293b; margin-bottom: 0.25rem; }
          .receipt-sig-label { font-size: 0.75rem; color: #64748b; }
          .receipt-logo { display: block; max-height: 60px; max-width: 180px; object-fit: contain; margin: 0 auto 0.5rem; }
          .business-name { font-size: 1.1rem; font-weight: 700; margin-bottom: 0.25rem; }
          .business-details { font-size: 0.75rem; color: #64748b; }
          @media print { body { margin: 0; } .receipt-box { border: none; } }
        </style></head><body>
        ${el.innerHTML}
        </body></html>
      `);
      printWindow.document.close();
      // v1.10.91 (#348) - "in receipt no print option". The window used to
      // print itself with a script inside it, which the app's own security rule
      // (script-src 'self') blocks: it opened and nothing happened. The app
      // prints it now, once the logo has loaded (3 s at most).
      const pictures = [...printWindow.document.images].map((img) => (img.complete ? null
        : new Promise((done) => { img.onload = img.onerror = done; setTimeout(done, 3000); })));
      Promise.all(pictures).then(() => {
        printWindow.onafterprint = () => printWindow.close();
        printWindow.focus();
        printWindow.print();
      });
      setPreviewReceipt(null);
    }, 100);
  };

  // v1.10.66 (#64 item 2) — receipts saved before this release carry no
  // business. As with expenses they are never assigned automatically: only the
  // user knows which business took the money.
  const unassignedReceipts = receipts.filter(isUnassignedToBusiness);
  const assignUnassignedReceipts = async () => {
    await Promise.all(unassignedReceipts.map(r => saveReceipt({
      ...r,
      ownerGstin: profile?.gstin || '',
      ownerName: profile?.businessName || '',
    })));
    loadData();
  };

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Receipts"
        help={{ title: 'Receipts — how to use', doc: 'receipts' }}
        subtitle="Generate payment receipts for clients"
        primary={<button title="Write a new receipt for money received" className="btn btn-primary" onClick={openAdd}><Plus size={18} /> New Receipt</button>}
      />

      <UnassignedBanner
        count={unassignedReceipts.length}
        businessName={profile?.businessName}
        noun="receipt"
        onAssign={assignUnassignedReceipts}
      />

      {/* v1.10.88 - the receipt window (ReceiptForm.jsx), also opened from Clients, Ctrl+K and the Dashboard. */}
      {formFor && <ReceiptForm receipt={formFor.receipt || null} onClose={() => setFormFor(null)} />}

      {/* Hidden receipt for printing */}
      {previewReceipt && (
        <div style={{ position: 'absolute', left: '-9999px' }} ref={receiptRef}>
          <div className="receipt-box">
            <div className="receipt-header">
              {/* v1.10.91 (#348) - the business logo, as on its invoices. */}
              {profile.logo && <img className="receipt-logo" src={profile.logo} alt="" />}
              <p className="business-name">{profile.businessName || 'Your Business'}</p>
              <p className="business-details">{profile.address}</p>
              {profile.gstin && <p className="business-details">GSTIN: {profile.gstin}</p>}
              <h2 className="receipt-title">PAYMENT RECEIPT</h2>
            </div>
            <div className="receipt-row"><span className="receipt-label">Receipt No:</span><span className="receipt-value">{previewReceipt.receiptNo}</span></div>
            <div className="receipt-row"><span className="receipt-label">Date:</span><span className="receipt-value">{new Date(previewReceipt.date).toLocaleDateString('en-IN')}</span></div>
            <div className="receipt-row"><span className="receipt-label">Received From:</span><span className="receipt-value">{previewReceipt.clientName}</span></div>
            {/* v1.10.74 - the address was saved but never printed. */}
            {previewReceipt.clientAddress && <div className="receipt-row"><span className="receipt-label">Address:</span><span className="receipt-value">{previewReceipt.clientAddress}</span></div>}
            <div className="receipt-row"><span className="receipt-label">Payment Mode:</span><span className="receipt-value">{previewReceipt.paymentMode}</span></div>
            {previewReceipt.referenceNo && <div className="receipt-row"><span className="receipt-label">Reference No:</span><span className="receipt-value">{previewReceipt.referenceNo}</span></div>}
            {receiptInvoices(previewReceipt) && <div className="receipt-row"><span className="receipt-label">Against Invoice:</span><span className="receipt-value">{receiptInvoices(previewReceipt)}</span></div>}
            <div className="receipt-amount">{formatCurrency(previewReceipt.amount)}</div>
            <p className="receipt-words">{numberToWords(previewReceipt.amount)}</p>
            {previewReceipt.note && <p style={{ fontSize: '0.85rem', color: '#64748b' }}>Note: {previewReceipt.note}</p>}
            <div className="receipt-footer">
              <div className="receipt-sig"><div className="receipt-sig-line"></div><span className="receipt-sig-label">Received By</span></div>
              <div className="receipt-sig"><div className="receipt-sig-line"></div><span className="receipt-sig-label">Authorized Signatory</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="glass-panel p-4 mb-6">
        <div className="search-box" style={{ maxWidth: '400px' }}>
          <Search size={16} className="search-icon" />
          <input type="text" placeholder="Search receipts..." value={search}
            onChange={e => setSearch(e.target.value)} className="search-input" />
        </div>
      </div>

      {/* Receipts Table */}
      <div className="glass-panel">
        <div className="table-header"><h3>Payment Receipts<HelpButton title="Payment Receipts" doc="receipts#receipt-list" size={16} /></h3></div>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Receipt size={48} />
            <p>{receipts.length === 0 ? 'No receipts generated yet.' : 'No receipts match your search.'}</p>
            {receipts.length === 0 && <button title="Write your first receipt" className="btn btn-primary" onClick={openAdd}><Plus size={18} /> New Receipt</button>}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: '700px' }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt No</th>
                  <th>Client</th>
                  <th>Against Invoice</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Mode</th>
                  <th className="col-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(rcp => (
                  <tr key={rcp.id}>
                    <td className="text-muted">{rcp.date ? new Date(rcp.date).toLocaleDateString('en-IN') : ''}</td>
                    <td><span className="invoice-badge">{rcp.receiptNo}</span></td>
                    <td className="font-medium">{rcp.clientName}</td>
                    <td className="text-muted">{receiptInvoices(rcp) || '-'}</td>
                    <td style={{ textAlign: 'right' }} className="font-bold">{formatCurrency(rcp.amount)}</td>
                    <td className="text-muted">{rcp.paymentMode}</td>
                    <td>
                      <div className="table-actions">
                        <button className="icon-btn icon-btn-blue" onClick={() => printReceipt(rcp)} title="Print"><Printer size={15} /></button>
                        <button className="icon-btn" onClick={() => openEdit(rcp)} title="Edit"><Pencil size={15} /></button>
                        <button className="icon-btn icon-btn-red" onClick={() => handleDelete(rcp)} title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
