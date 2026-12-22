// v1.10.90 (#288 counter) - the right side of the Counter screen: the totals,
// how it is paid (Cash with the change to give back, UPI with a QR for the
// exact amount, Card) and Save and print.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, Save } from 'lucide-react';
import { formatCurrency } from '../utils';
import { COUNTER_MODES, changeDue, cashShort, quickCash, upiLink } from '../utils/counter';

function UpiQr({ link, amount, currency }) {
  const [qr, setQr] = useState({ link: '', src: '' });
  useEffect(() => {
    if (!link) return undefined;
    let live = true;
    QRCode.toDataURL(link, { width: 220, margin: 1, errorCorrectionLevel: 'M' })
      .then((src) => { if (live) setQr({ link, src }); }).catch(() => {});
    return () => { live = false; };
  }, [link]);
  const src = qr.link === link ? qr.src : '';
  if (!(amount > 0)) return <p className="counter-hint">The QR code for the total shows once items are added.</p>;
  if (!link) return <p className="counter-hint">Add a UPI ID under Settings → Company → Payment accounts to show a QR code here.</p>;
  return (
    <div className="counter-qr">
      {src && <img src={src} alt={`UPI QR code for ${formatCurrency(amount, currency)}`} width={220} height={220} />}
      <span>Scan to pay {formatCurrency(amount, currency)}</span>
    </div>
  );
}

export default function CounterPanel({ totals, count, due, currency, mode, setMode, cash, setCash, cashRef, profile, options, qrOn, saving, canSave, onSave, onBackToSearch }) {
  const total = totals.total || 0;
  const back = changeDue(due, cash);
  const short = cash !== '' ? cashShort(due, cash) : 0;
  const money = (n) => formatCurrency(n || 0, currency);
  const link = mode === 'upi' && qrOn && currency === 'INR' ? upiLink({ profile, options, amount: due }) : '';
  return (
    <aside className="counter-panel" aria-label="Total and payment">
      <dl className="counter-sums">
        <div><dt>Items</dt><dd>{count}</dd></div>
        {totals.totalDiscount > 0 && <div><dt>Discount</dt><dd>− {money(totals.totalDiscount)}</dd></div>}
        {options.showGST && <div><dt>Before GST</dt><dd>{money(totals.taxableAmount)}</dd></div>}
        {options.showGST && <div><dt>GST</dt><dd>{money(totals.totalTaxAmount)}</dd></div>}
        {Math.abs(totals.roundOff || 0) > 0.001 && <div><dt>Round off</dt><dd>{totals.roundOff > 0 ? '+' : '−'} {money(Math.abs(totals.roundOff))}</dd></div>}
        {totals.tdsAmount > 0 && <div><dt>TDS</dt><dd>− {money(totals.tdsAmount)}</dd></div>}
      </dl>
      <div className="counter-total" data-testid="counter-total"><span>Total</span><strong>{money(total)}</strong></div>

      <div className="counter-modes" role="radiogroup" aria-label="How it is paid">
        {COUNTER_MODES.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={mode === id}
            className={`counter-mode${mode === id ? ' on' : ''}`} onClick={() => { setMode(id); if (id !== 'cash') onBackToSearch(); }}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'cash' && (
        <div className="counter-cash">
          <label htmlFor="counter-cash-in">Cash received</label>
          <input id="counter-cash-in" ref={cashRef} type="number" inputMode="decimal" min="0" step="any" value={cash}
            placeholder={due > 0 ? String(due) : '0'} className="form-input"
            onChange={(e) => setCash(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onBackToSearch(); } }} />
          {due > 0 && (
            <div className="counter-quick">
              {quickCash(due).map((v) => (
                <button key={v} type="button" onClick={() => setCash(String(v))}>{v === due ? 'Exact' : money(v)}</button>
              ))}
            </div>
          )}
          {short > 0
            ? <div className="counter-change short">Short by {money(short)}</div>
            : <div className="counter-change">Return {money(back)}</div>}
        </div>
      )}
      {mode === 'upi' && (!qrOn ? <p className="counter-hint">UPI QR code is switched off in Settings → Features.</p>
        : currency !== 'INR' ? <p className="counter-hint">The UPI QR code is for bills in rupees.</p>
          : <UpiQr link={link} amount={due} currency={currency} />)}
      {mode === 'card' && <p className="counter-hint">Take {money(due)} on the card machine, then save.</p>}

      <button type="button" className="btn btn-primary counter-save" disabled={!canSave || saving} onClick={() => onSave(true)}
        title="Save the bill as paid, print the receipt and start the next bill (F9)">
        <Printer size={22} aria-hidden="true" /> {saving ? 'Saving…' : 'Save and print'} <kbd>F9</kbd>
      </button>
      <button type="button" className="btn btn-secondary counter-save-only" disabled={!canSave || saving} onClick={() => onSave(false)}
        title="Save the bill as paid without printing, and start the next bill">
        <Save size={16} aria-hidden="true" /> Save without printing
      </button>
    </aside>
  );
}
