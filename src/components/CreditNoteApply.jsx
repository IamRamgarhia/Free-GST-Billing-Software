// v1.10.90 (#304) - "Use on an invoice" on a credit note's menu (Invoices
// list): pick one of the client's unpaid invoices and how much of the credit
// note goes on it. The maths is utils/creditNoteApply.js; as "Adjust on a
// bill" does for a debit note (DebitNoteNoBill.jsx).
import { useState } from 'react';
import { X } from 'lucide-react';
import HelpButton from './HelpButton';
import { toast } from './Toast';
import { saveBill } from '../store';
import { formatCurrency, localToday } from '../utils';
import { billCurrency } from '../utils/fx';
import { creditNoteLeft, invoicesToApply, invoiceBalance, applyProblem, withCreditNote } from '../utils/creditNoteApply';

export default function CreditNoteApplyModal({ cn, bills, profile, onClose, onSaved }) {
  const targets = invoicesToApply(cn, bills, profile);
  const left = creditNoteLeft(cn, bills);
  const cur = billCurrency(cn);
  const [billId, setBillId] = useState(targets[0]?.id || '');
  const target = targets.find((b) => b.id === billId);
  const [amount, setAmount] = useState(() => String(targets[0] ? Math.min(left, invoiceBalance(targets[0])) : ''));
  const [busy, setBusy] = useState(false);
  const pick = (id) => {
    setBillId(id);
    const b = targets.find((x) => x.id === id);
    if (b) setAmount(String(Math.min(left, invoiceBalance(b))));
  };
  const save = async () => {
    const problem = target ? applyProblem(cn, target, amount, bills) : 'Pick the invoice';
    if (problem) { toast(problem, 'warning'); return; }
    setBusy(true);
    try {
      await saveBill(withCreditNote(target, cn, Number(amount), localToday()), { overwrite: true });
      toast(`${formatCurrency(Number(amount), cur)} of ${cn.invoiceNumber} used on ${target.invoiceNumber}`, 'success');
      onSaved();
    } catch {
      toast('Could not use the credit note', 'error');
      setBusy(false);
    }
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }} role="dialog" aria-label="Use on an invoice">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h3 className="section-title" style={{ margin: 0 }}>Use {cn.invoiceNumber} on an invoice <HelpButton title="Using a credit note on an invoice" doc="invoices#client-credit" size={16} style={{ marginLeft: 6 }} /></h3>
          <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        <p className="text-muted" style={{ fontSize: '0.82rem', margin: '0 0 0.75rem' }}>
          {formatCurrency(left, cur)} of this credit note is left. What you use comes off the balance due of the invoice you pick. No GST changes: the credit note is already in your returns.
        </p>
        {targets.length === 0 ? (
          <p style={{ fontSize: '0.85rem' }}>{cn.clientName} has no invoice with a balance to pay. Make their next invoice first: New Invoice offers this credit when you pick them.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.6rem' }}>
            <div className="form-group"><label className="form-label" htmlFor="cn-apply-bill">Invoice</label>
              <select id="cn-apply-bill" className="form-input" value={billId} onChange={(e) => pick(e.target.value)}>
                {targets.map((b) => <option key={b.id} value={b.id}>{b.invoiceNumber || '-'} · {b.invoiceDate} · {formatCurrency(invoiceBalance(b), cur)} to pay</option>)}
              </select></div>
            <div className="form-group"><label className="form-label" htmlFor="cn-apply-amount">Amount to use</label>
              <input id="cn-apply-amount" type="number" min="0" step="any" className="form-input" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          </div>
        )}
        <div className="flex gap-2 justify-end mt-4">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          {targets.length > 0 && <button className="btn btn-primary" onClick={save} disabled={busy || !billId} title="Take this amount off the invoice's balance due">Use on invoice</button>}
        </div>
      </div>
    </div>
  );
}
