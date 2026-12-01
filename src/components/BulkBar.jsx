// v1.10.88 - tick boxes on a list (Purchases, Expenses) and the bar that
// shows while some are ticked, like the Dashboard's.
import { useState } from 'react';
import { X } from 'lucide-react';
import HelpButton from './HelpButton';

// `rows` are the rows on screen: a ticked row that a filter hides is not
// counted, so a bulk action never reaches a row the user cannot see.
export function useTicks(rows) {
  const [ticked, setTicked] = useState(() => new Set());
  const picked = rows.filter((r) => ticked.has(r.id));
  const all = rows.length > 0 && picked.length === rows.length;
  const toggle = (id) => setTicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setTicked(all ? new Set() : new Set(rows.map((r) => r.id)));
  const clear = () => setTicked(new Set());
  return { picked, isTicked: (id) => ticked.has(id), toggle, toggleAll, all, clear };
}

export const bulkBtn = { fontSize: '0.75rem', padding: '0.3rem 0.6rem' };

export default function BulkBar({ count, onClear, doc, children }) {
  if (!count) return null;
  return (
    <div className="bulk-bar" style={{
      display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap',
      padding: '0.6rem 0.85rem', margin: '0 0 0.6rem',
      background: 'var(--info-bg)', border: '1px solid var(--info-border)',
      borderRadius: '8px', color: 'var(--info-text)',
    }}>
      <strong style={{ fontSize: '0.88rem' }}>{count} selected {doc && <HelpButton title="Ticking several rows" doc={doc} size={14} />}</strong>
      {children}
      <button type="button" className="icon-btn" onClick={onClear} title="Clear selection" aria-label="Clear selection" style={{ marginLeft: 'auto' }}>
        <X size={14} />
      </button>
    </div>
  );
}

// The tick box in the header (all rows on screen) and on each row.
export function TickAllTh({ ticks, label }) {
  return (
    <th style={{ width: 32 }}>
      <input type="checkbox" checked={ticks.all} onChange={ticks.toggleAll} aria-label={label} title={label} />
    </th>
  );
}
export function TickTd({ ticks, id, label }) {
  return (
    <td>
      <input type="checkbox" checked={ticks.isTicked(id)} onChange={() => ticks.toggle(id)} aria-label={label} title={label} />
    </td>
  );
}
