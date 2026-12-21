// v1.10.88 (#229, #192) - the on-screen parts of Batch and expiry (Settings ->
// Features). The logic is in utils/batches.js; these only show it. Nothing
// here is drawn while the switch is off (the screens check batchesOn()).
import { useState } from 'react';
import { X } from 'lucide-react';
import HelpButton from './HelpButton';
import { toast } from './Toast';
import { localToday } from '../utils';
import { parseExpiry, expiryText, isExpired, daysToExpiry, batchKey, UNBATCHED } from '../utils/batches';

// The expiry box: type 03/27 or 03/2027 (a plain text box: Firefox has no
// month picker). Saved as YYYY-MM when the box is left.
export function ExpiryInput({ value, onChange, ...rest }) {
  const [text, setText] = useState(null); // null = not being typed in
  const commit = () => {
    if (text === null) return;
    const ym = parseExpiry(text);
    setText(null);
    if (ym === null) { toast('Type the expiry as month/year, for example 03/2027', 'warning'); return; }
    if (ym !== (value || '')) onChange(ym);
  };
  return (
    <input type="text" inputMode="numeric" className="form-input" placeholder="MM/YYYY" maxLength={10}
      title="The expiry month printed on the pack, for example 03/2027"
      value={text ?? expiryText(value)} onFocus={() => setText(expiryText(value))}
      onChange={(e) => setText(e.target.value)} onBlur={commit} {...rest} />
  );
}

const rowLabel = (r, today) => [
  r.batch,
  r.expiry ? `Exp ${expiryText(r.expiry)}` : '',
  `${r.qty} left`,
  isExpired(r.expiry, today) ? 'EXPIRED' : '',
].filter(Boolean).join(' · ');

// The batch picker on an invoice line. `rows` from productBatches. A sale
// lists batches with stock (and the line's own); a credit note (`allBatches`)
// lists every batch, as goods can come back to any of them.
export function BatchSelect({ rows, value, onPick, allBatches = false, ariaLabel }) {
  const today = localToday();
  const key = batchKey(value);
  const shown = (rows || []).filter((r) => allBatches || r.qty > 0 || r.key === key);
  const missing = key && !(rows || []).some((r) => r.key === key);
  return (
    <select className="form-input line-item-batch" value={key} aria-label={ariaLabel}
      title="The batch this line is taken from. The batch that expires first is picked for you."
      onChange={(e) => onPick((rows || []).find((r) => r.key === e.target.value) || null)}>
      {!shown.some((r) => r.unbatched) && <option value="">{UNBATCHED}</option>}
      {missing && <option value={key}>{value}</option>}
      {shown.map((r) => <option key={r.key || '_unbatched'} value={r.key}>{rowLabel(r, today)}</option>)}
    </select>
  );
}

// Products -> a product's batches: batch, expiry and quantity. The rows add
// up to the product's stock.
export function BatchListModal({ product, rows, onClose }) {
  const today = localToday();
  const unit = product.unit || 'Nos';
  const num = { textAlign: 'right', whiteSpace: 'nowrap' };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Batches of ${product.name}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 className="section-title" style={{ margin: 0 }}>Batches of {product.name} <HelpButton title="Stock by batch" doc="products#batches" size={16} /></h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        {rows.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>No batches yet. Enter the batch no. and expiry on its purchase bills.</p>
        ) : (
          <table className="data-table" style={{ minWidth: 0, fontSize: '0.86rem' }}>
            <thead><tr><th>Batch</th><th>Expiry</th><th style={num}>Stock ({unit})</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const left = daysToExpiry(r.expiry, today);
                const expired = isExpired(r.expiry, today);
                return (
                  <tr key={r.key || '_unbatched'}>
                    <td className={r.unbatched ? 'text-muted' : 'font-medium'} title={r.unbatched ? 'Stock from before batches were kept, or typed in by hand. It can be sold.' : undefined}>{r.batch}</td>
                    <td style={{ color: expired ? 'var(--danger)' : undefined }}>
                      {r.expiry ? expiryText(r.expiry) : '-'}
                      {expired ? ' (expired)' : left !== null && left <= 90 ? ` (${left} days left)` : ''}
                    </td>
                    <td style={{ ...num, color: r.qty < 0 ? 'var(--danger)' : undefined }}>{r.qty}</td>
                  </tr>
                );
              })}
              <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                <td colSpan={2}>Total</td>
                <td style={num}>{Math.round(rows.reduce((s, r) => s + r.qty, 0) * 1000) / 1000}</td>
              </tr>
            </tbody>
          </table>
        )}
        <div className="flex gap-2 justify-end mt-4">
          <button type="button" className="btn btn-secondary" onClick={onClose} title="Close this window">Close</button>
        </div>
      </div>
    </div>
  );
}

// The bell: stock expiring soon, and expired stock still on the shelf.
export function ExpiryNotices({ expiring, expired, showExpiring, showExpired, days, onOpen }) {
  const list = (rows) => rows.slice(0, 3).map((r) => `${r.name} ${r.batch} (${expiryText(r.expiry)}, ${r.qty} left)`).join(' · ')
    + (rows.length > 3 ? ` · +${rows.length - 3} more` : '');
  const item = (rows, cls, icon, heading) => (
    <button title="Open Products to see the batches" type="button" className={`notice ${cls}`} onClick={onOpen} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
      <span className="notice-icon">{icon}</span>
      <div style={{ flex: 1 }}>
        <strong>{heading}</strong>
        <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>{list(rows)}</div>
      </div>
    </button>
  );
  return (
    <>
      {showExpired && expired.length > 0 && item(expired, 'notice-danger', '⛔', `${expired.length} batch${expired.length !== 1 ? 'es' : ''} expired with stock left`)}
      {showExpiring && expiring.length > 0 && item(expiring, 'notice-warn', '⏳', `${expiring.length} batch${expiring.length !== 1 ? 'es' : ''} expiring within ${days} days`)}
    </>
  );
}
