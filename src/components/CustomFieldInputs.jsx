// v1.10.90 - Your fields on a form: one box per field the user made in
// Settings -> Your fields (utils/customFields.js), for a client, supplier,
// product, purchase bill or the invoice details. Values are kept as typed in
// `custom` on the record; a field that must be filled is checked on Save.
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import HelpButton from './HelpButton';
import { FieldInput } from './LineFields';
import { checkValue } from '../utils/customFields';
import { invoiceValues, oldRowsLeft, invoiceFieldsPatch } from '../utils/customFieldValues';

// One field: its name, its box (FieldInput, as on invoice lines) and what is
// wrong with the value, once it is typed or the box was left.
function FieldBox({ f, value, onChange, idPrefix, touched, onBlur }) {
  const id = `${idPrefix}-${f.id}`;
  const problem = touched || String(value ?? '').trim() ? checkValue(f, value) : '';
  return (
    <div style={f.type === 'longtext' ? { gridColumn: '1 / -1' } : undefined} onBlur={onBlur}>
      <label htmlFor={id} style={{ fontSize: '0.75rem', fontWeight: 600, display: 'block', marginBottom: 3 }}>{f.label}{f.required ? ' *' : ''}</label>
      <FieldInput field={f} id={id} value={value} onChange={onChange} />
      {problem && <small role="alert" style={{ color: 'var(--danger, #dc2626)', fontSize: '0.72rem', display: 'block', marginTop: 2 }}>{problem}</small>}
    </div>
  );
}

// defs: the fields of this form (fieldsFor). values: the record's `custom`.
// onChange(next values). title: shown above the boxes ('' for none).
export default function CustomFieldInputs({ defs, values, onChange, disabled = false, idPrefix = 'cf', title = 'Your fields' }) {
  const [touched, setTouched] = useState(() => new Set());
  if (!defs?.length) return null;
  const touch = (id) => setTouched((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
  return (
    <div className="form-group" style={{ gridColumn: '1 / -1', marginTop: 0 }} data-testid="your-fields">
      {title && (
        <div className="form-label" style={{ fontSize: '0.78rem' }}>
          {title} <HelpButton title="Your fields" doc="settings#your-fields" size={13} />
        </div>
      )}
      {/* a disabled fieldset turns every box in it off (a cancelled invoice) */}
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.5rem 0.75rem' }}>
        {defs.map((f) => (
          <FieldBox key={f.id} f={f} value={values?.[f.id]} idPrefix={idPrefix}
            touched={touched.has(f.id)} onBlur={() => touch(f.id)}
            onChange={(v) => onChange({ ...(values || {}), [f.id]: v })} />
        ))}
      </fieldset>
    </div>
  );
}

// The invoice details' fields. An invoice saved before Your fields keeps its
// own named fields (details.customFields): one named like a field fills that
// field; the others are shown below, as before, and still print.
export function InvoiceFields({ defs, details, setDetails, disabled = false }) {
  const left = oldRowsLeft(defs, details);
  // The rows named like a field move into that field first, so none is lost.
  const setOld = (rows) => setDetails({ ...details, ...invoiceFieldsPatch(defs, details), customFields: rows });
  return (
    <div style={{ marginTop: '0.6rem' }}>
      <CustomFieldInputs defs={defs} values={invoiceValues(defs, details)} disabled={disabled} idPrefix="inv-cf"
        onChange={(custom) => setDetails({ ...details, ...invoiceFieldsPatch(defs, { ...details, custom }) })} />
      {left.length > 0 && (
        <div style={{ marginTop: '0.4rem' }}>
          <div className="form-label" style={{ fontSize: '0.78rem' }}>
            Fields saved on this invoice <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(from before Your fields; printed with these details)</span>
          </div>
          {left.map((f, i) => (
            <div key={`${f.label}-${i}`} style={{ display: 'flex', gap: 6, marginBottom: 6, alignItems: 'center' }}>
              <span style={{ flex: 1, fontSize: '0.82rem' }}>{f.label}</span>
              <input className="form-input" style={{ flex: 1.4 }} aria-label={f.label} value={f.value} disabled={disabled}
                onChange={(e) => setOld(left.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))} />
              <button type="button" className="icon-btn" title="Remove this field from this invoice" disabled={disabled}
                onClick={() => setOld(left.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {!defs.length && !left.length && (
        <p style={{ margin: '0.4rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Need boxes of your own here, like a vehicle no. or a patient name? Make them in Settings, <strong>Your fields</strong>. <HelpButton title="Your fields" doc="settings#your-fields" size={13} />
        </p>
      )}
    </div>
  );
}
