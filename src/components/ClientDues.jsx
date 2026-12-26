import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { formatCurrency, parseLocalDate, belongsToProfile } from '../utils';
import { clientAccount, openingAndAdvance, unpaidInvoices, clientPaymentHistory } from '../utils/clientLedger';
import { baseCurrencyOf } from '../utils/fx';
import { getAllReceipts } from '../store';
import ClientPaymentHistory from './ClientPaymentHistory';
import HelpButton from './HelpButton';

// v1.10.88 - New Invoice: under the client's name, what they already owe this
// business ("Owes ₹12,400 · 3 unpaid"), counted as the Clients screen counts
// Outstanding (their opening balance too, less any advance). Nothing shows
// when they owe nothing. A click lists the unpaid invoices and their payments.
export default function ClientDues({ clientName, savedClient, bills, profile, excludeId }) {
  const [receipts, setReceipts] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { getAllReceipts().then((r) => setReceipts(r || [])).catch(() => {}); }, []);
  const name = String(clientName || '').trim();
  // v1.10.90 - this business's receipts only: the payment history lists no
  // other business's money from a client of the same name.
  const ownReceipts = useMemo(() => receipts.filter((r) => belongsToProfile(r, profile)), [receipts, profile]);
  const dues = useMemo(() => {
    if (!name) return null;
    // v1.10.90 (#318) - less receipts on no invoice (an advance), as on Clients.
    const d = openingAndAdvance(savedClient || { name }, bills, receipts, profile);
    const account = clientAccount(name, bills, profile, excludeId, d.balance);
    const owes = Math.round((account.owed - account.credit) * 100) / 100;
    if (owes <= 0.005) return null;
    return { owes, opening: Math.max(0, d.due), unpaid: unpaidInvoices(name, bills, profile, excludeId) };
  }, [name, savedClient, bills, receipts, profile, excludeId]);
  if (!dues) return null;
  const fmt = (n, cur) => formatCurrency(n, cur || baseCurrencyOf(profile));
  const count = dues.unpaid.length;
  return (
    <>
      <button type="button" className="client-dues-chip" data-testid="client-dues-chip" onClick={() => setOpen(true)}
        title={`What ${name} already owes you. Click to see the unpaid invoices and their payments.`}
        style={{ marginTop: '0.35rem', fontSize: '0.75rem', fontWeight: 600, padding: '0.15rem 0.6rem', borderRadius: 999, cursor: 'pointer',
          border: '1px solid var(--warn-border, #fcd34d)', background: 'var(--warn-bg, #fffbeb)', color: 'var(--warn-text, #92400e)' }}>
        Owes {fmt(dues.owes)}{count ? ` · ${count} unpaid` : ''}{!count && dues.opening ? ' · opening balance' : ''}
      </button>
      {open && <DuesDialog name={name} dues={dues} fmt={fmt} onClose={() => setOpen(false)}
        historyRows={clientPaymentHistory(name, (bills || []).filter((b) => belongsToProfile(b, profile)), ownReceipts)} />}
    </>
  );
}

function DuesDialog({ name, dues, fmt, historyRows, onClose }) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  useEffect(() => {
    const before = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); } };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, []);
  const date = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN') : '-');
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content mc-dialog" role="dialog" aria-modal="true" aria-labelledby="dues-title" style={{ maxWidth: 620 }}>
        <div className="mc-head">
          <h3 id="dues-title" className="mc-title">{name} owes {fmt(dues.owes)} <HelpButton title="What the client owes" doc="invoices#client-dues" size={16} /></h3>
          <button ref={closeRef} type="button" className="mc-close" onClick={onClose} aria-label="Close" title="Close (Esc)"><X size={18} /></button>
        </div>
        <div className="mc-body" style={{ padding: '1rem 0' }}>
          <div className="table-scroll" style={{ padding: '0 1.25rem' }}>
            <table className="data-table" style={{ marginBottom: 0 }} aria-label="Unpaid invoices">
              <thead>
                <tr><th>Invoice No.</th><th>Date</th><th>Due</th><th style={{ textAlign: 'right' }}>Balance</th></tr>
              </thead>
              <tbody>
                {dues.opening > 0.005 && (
                  <tr><td className="text-muted">Opening balance</td><td>-</td><td>-</td><td className="font-bold" style={{ textAlign: 'right' }}>{fmt(dues.opening)}</td></tr>
                )}
                {dues.unpaid.map((u) => (
                  <tr key={u.id}>
                    <td><span className="invoice-badge">{u.invoiceNumber}</span></td>
                    <td className="text-muted">{date(u.invoiceDate)}</td>
                    <td className="text-muted">{date(u.dueDate)}</td>
                    <td className="font-bold" style={{ textAlign: 'right' }}>{fmt(u.balance, u.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-muted" style={{ fontSize: '0.72rem', margin: '0.4rem 0 0' }}>
              The total is less any advance or credit note not yet refunded, as on the Clients screen.
            </p>
          </div>
          <ClientPaymentHistory rows={historyRows} />
        </div>
      </div>
    </div>
  );
}
