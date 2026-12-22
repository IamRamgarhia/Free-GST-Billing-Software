// v1.10.90 (#321) - New Invoice -> Export details: shipping bill, ports,
// Incoterms and packing for an export invoice. Shown for a client abroad, or
// once a box is filled (a filled box always shows, prints and is saved). The
// fields are EXPORT_DETAIL_FIELDS (utils.js), printed with the order details.
import { useState } from 'react';
import { EXPORT_DETAIL_FIELDS, INCOTERMS } from '../utils';
import ComboInput from './ComboInput';
import HelpButton from './HelpButton';

export default function ExportDetailsFields({ details, setDetails, isExport, iec, disabled }) {
  const filled = EXPORT_DETAIL_FIELDS.filter((f) => String(details?.[f.key] || '').trim()).length;
  const [startOpen] = useState(filled > 0); // open on a bill that has them; never shut while typing
  if (!isExport && !filled) return null;
  const set = (key, value) => setDetails((prev) => ({ ...prev, [key]: value }));
  return (
    <div className="form-group full-width">
      <details className="fold-section" open={startOpen} data-testid="export-details">
        <summary title="Shipping bill, ports, Incoterms and packing">
          <span className="fold-title">Export details</span>
          <HelpButton title="Export details" doc="invoices#export-details" size={16} />
          <span className="fold-summary">{filled ? `${filled} filled` : 'Shipping bill, ports, Incoterms, packing'}{iec ? ` · IEC ${iec}` : ''}</span>
        </summary>
        <div className="fold-body">
          <div className="grid grid-cols-2 gap-3">
            {EXPORT_DETAIL_FIELDS.map((f) => (
              <div key={f.key} className="form-group">
                <label className="form-label" htmlFor={`exp-${f.key}`} style={{ fontSize: '0.78rem' }}>{f.label}</label>
                {f.key === 'incoterms' ? (
                  <ComboInput id={`exp-${f.key}`} type="text" className="form-input" options={INCOTERMS} listLabel="Incoterms" disabled={disabled}
                    value={details?.[f.key] || ''} placeholder={f.placeholder}
                    onChange={(e) => set(f.key, e.target.value.toUpperCase())} />
                ) : (
                  <input id={`exp-${f.key}`} type={f.type || 'text'} className="form-input" disabled={disabled}
                    value={details?.[f.key] || ''} placeholder={f.placeholder || ''}
                    onChange={(e) => set(f.key, f.key === 'portCode' ? e.target.value.toUpperCase().replace(/\s/g, '') : e.target.value)} />
                )}
              </div>
            ))}
          </div>
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            All optional. Filled boxes print on the invoice. The shipping bill no., date and port code also go into the GSTR-1 file.
            {!iec && ' Add your IEC in Settings → Business details to print it too.'}
          </p>
        </div>
      </details>
    </div>
  );
}
