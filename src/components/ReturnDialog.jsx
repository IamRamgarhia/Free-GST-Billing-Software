// v1.10.88 (#239) - Online orders: returns and RTO. The window the Dashboard
// scan card opens for a returned parcel: RTO or Customer return, how many of
// each item came back (up to what was sold less earlier returns) and in what
// condition. "Make credit note" opens the credit note in the invoice screen,
// filled in (utils/returns.js returnDraft); saving it there is the same save
// as any credit note.
import { useMemo, useState } from 'react';
import EditDialog from './EditDialog';
import { toast } from './Toast';
import { returnLines, returnDraft, RETURN_CONDITIONS, RETURN_CONDITION_TIP, RETURN_TYPES } from '../utils/returns';

const TYPE_TIPS = {
  rto: 'Return to origin: the courier could not deliver the parcel and brought it back to you.',
  customer: 'The customer received the parcel and sent it back.',
};

export default function ReturnDialog({ found, onClose, onMake }) {
  const { bill, creditNotes } = found;
  const lines = useMemo(() => returnLines(bill, creditNotes), [bill, creditNotes]);
  const [type, setType] = useState('');
  const [picks, setPicks] = useState(() => lines.map((l) => ({ qty: l.left, condition: 'Good' })));
  const setPick = (i, patch) => setPicks((all) => all.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const make = () => {
    if (!type) { toast('Choose RTO or Customer return first', 'warning'); return; }
    const clean = picks.map((p, i) => ({ ...p, qty: Math.min(lines[i].left, Math.max(0, Number(p.qty) || 0)) }));
    if (!clean.some((p) => p.qty > 0)) { toast('Enter how many of at least one item came back', 'warning'); return; }
    onMake(returnDraft(bill, type, clean));
  };

  return (
    <EditDialog title={`Return of ${bill.invoiceNumber}`} help="dashboard#returns-and-rto" onClose={onClose} onSave={make}
      saveLabel="Make credit note" saveTitle="Open the credit note for these items, to check and save">
      <div role="radiogroup" aria-label="Type of return" style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
        {Object.entries(RETURN_TYPES).map(([id, label]) => (
          <label key={id} title={TYPE_TIPS[id]} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, cursor: 'pointer' }}>
            <input type="radio" name="return-type" value={id} checked={type === id} onChange={() => setType(id)} data-autofocus={id === 'rto' ? '' : undefined} />
            {label}
          </label>
        ))}
      </div>
      <div className="table-scroll">
        <table className="data-table" style={{ minWidth: 0 }}>
          <thead><tr><th>Item</th><th title="Sold on the invoice, and already returned on earlier credit notes">Sold</th><th>Came back</th><th>Condition</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={`${l.id ?? ''}-${i}`}>
                <td style={{ whiteSpace: 'normal' }}>{l.name || '(no name)'}</td>
                <td>{l.sold}{l.returned > 0 && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{l.returned} returned before</small>}</td>
                <td>
                  {l.left > 0 ? (
                    <input type="number" className="form-input" min="0" max={l.left} step="any" style={{ width: '5.5rem' }}
                      value={picks[i].qty} onChange={(e) => setPick(i, { qty: e.target.value })}
                      aria-label={`How many of ${l.name || 'this item'} came back`} title={`Up to ${l.left}. 0 if this item did not come back.`} />
                  ) : <span style={{ color: 'var(--text-muted)' }} title="Every one sold is already returned">All returned</span>}
                </td>
                <td>
                  {l.goods && l.left > 0 ? (
                    <select className="form-input" value={picks[i].condition} title={RETURN_CONDITION_TIP}
                      aria-label={`Condition of ${l.name || 'this item'}`} onChange={(e) => setPick(i, { condition: e.target.value })}>
                      {RETURN_CONDITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  ) : <span style={{ color: 'var(--text-muted)' }}>-</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
        Only Good items go back into stock. For anything else you can track a claim with the marketplace or courier in the Returns tab.
      </p>
    </EditDialog>
  );
}
