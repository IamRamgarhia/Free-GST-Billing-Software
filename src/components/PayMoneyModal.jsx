// v1.10.90 (#298, #297) - "Mark paid" on Staff & salary and Job work: how much,
// on what day, and from which account. The page saves it as an expense, so
// Profit & Loss, Cash & bank and the balance sheet count it.
import { useState } from 'react';
import { localToday } from '../utils';
import AccountPicker from './AccountPicker';
import { lastPaidModeName, rememberPaidModeName } from './askPaidMode';

const MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'];

export default function PayMoneyModal({ title, info, amount, extra, onPay, onClose }) {
  const [form, setForm] = useState({ amount: String(amount ?? ''), date: localToday(), paymentMode: lastPaidModeName() || 'Cash', accountId: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pay = async () => {
    const n = Number(form.amount);
    if (!(n > 0)) return;
    setBusy(true);
    try {
      await onPay({ ...form, amount: n });
      rememberPaidModeName(form.paymentMode);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <h3 className="section-title">{title}</h3>
        {info && <p className="text-muted" style={{ fontSize: '0.85rem', lineHeight: 1.6 }}>{info}</p>}
        <div className="grid grid-cols-2 gap-4">
          <div className="form-group">
            <label className="form-label" htmlFor="pay-amount">Amount *</label>
            <input id="pay-amount" type="number" min="0" step="any" className="form-input" value={form.amount} onChange={set('amount')} onFocus={(e) => e.target.select()} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pay-date">Date *</label>
            <input id="pay-date" type="date" className="form-input" value={form.date} onChange={set('date')} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pay-mode">Paid by</label>
            <select id="pay-mode" className="form-input" value={form.paymentMode} onChange={set('paymentMode')}>
              {MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <AccountPicker mode={form.paymentMode} value={form.accountId} onChange={(v) => setForm((f) => ({ ...f, accountId: v }))} id="pay-account" label="From account" />
          {extra}
        </div>
        <p className="text-muted" style={{ fontSize: '0.75rem', margin: '0.5rem 0 0' }}>Saved in Expenses. Cash payments also show in Cash &amp; bank: do not add them there again.</p>
        <div className="flex gap-2 justify-end mt-4">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={pay} disabled={busy || !(Number(form.amount) > 0) || !form.date}>{busy ? 'Saving...' : 'Save payment'}</button>
        </div>
      </div>
    </div>
  );
}
