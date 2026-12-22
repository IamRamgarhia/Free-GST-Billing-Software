// v1.10.90 - Your fields on invoice lines: the boxes under each item line and
// the block on the product form. The field list: useFieldDefs.js.
// Rules: utils/customFields.js; saving and printing: utils/lineFields.js.
import { productLineFields } from '../utils/customFields';

// One value's box, by the field's type. `value` is kept as typed (cleaned on save).
export function FieldInput({ field: f, value, onChange, ariaLabel, id, compact = false }) {
  const v = value ?? '';
  const common = { id, className: 'form-input', 'aria-label': ariaLabel, style: compact ? { fontSize: '0.82rem', padding: '0.3rem 0.45rem' } : undefined };
  if (f.type === 'longtext') {
    return <textarea {...common} rows={compact ? 1 : 2} maxLength={2000} value={v} onChange={(e) => onChange(e.target.value)}
      style={{ ...common.style, resize: 'vertical', minHeight: compact ? 32 : 48 }} />;
  }
  if (f.type === 'choice' || f.type === 'yesno') {
    const options = f.type === 'yesno' ? [['yes', 'Yes'], ['no', 'No']] : f.options.map((o) => [o, o]);
    // A value no longer in the list (the list was changed) still shows.
    const extra = v && !options.some(([o]) => o === v) ? [[v, v]] : [];
    return (
      <select {...common} value={v} onChange={(e) => onChange(e.target.value)}>
        <option value="">-</option>
        {[...extra, ...options].map(([o, label]) => <option key={o} value={o}>{label}</option>)}
      </select>
    );
  }
  const type = f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text';
  return <input {...common} type={type} step={type === 'number' ? 'any' : undefined} maxLength={type === 'text' ? 500 : undefined}
    value={v} onChange={(e) => onChange(e.target.value)} />;
}

// Under an item line: a small box for each line field. Nothing when there are none.
// A change drops the line's saved snapshot, so the new values print.
export function LineFieldInputs({ defs, item, onFieldChange }) {
  if (!defs?.length) return null;
  const values = item.custom || {};
  const set = (id, v) => {
    onFieldChange(item.id, 'custom', { ...values, [id]: v });
    if (item.printFields) onFieldChange(item.id, 'printFields', undefined);
  };
  return (
    <div className="line-item-description-row line-item-fields-row" data-testid="line-fields"
      style={{ flex: '1 1 100%', display: 'flex', flexWrap: 'wrap', gap: '0.35rem 0.6rem', alignItems: 'flex-end' }}>
      {defs.map((f) => (
        <label key={f.id} style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: '0.7rem', color: 'var(--text-muted)', flex: f.type === 'longtext' ? '1 1 14rem' : '0 1 9rem', minWidth: 0 }}>
          <span>{f.label}{f.required ? ' *' : ''}</span>
          <FieldInput field={f} value={values[f.id]} compact ariaLabel={`${f.label} of ${item.name || 'this line'}`} onChange={(v) => set(f.id, v)} />
        </label>
      ))}
    </div>
  );
}

// On the product form: the line fields products carry (fromProduct). Picking
// the product on an invoice line fills the line's empty boxes with these.
export function ProductLineFields({ defs, values, onChange }) {
  const fields = productLineFields(defs);
  if (!fields.length) return null;
  const set = (id, v) => onChange({ ...(values || {}), [id]: v });
  return (
    <fieldset className="form-group" data-testid="product-line-fields"
      style={{ gridColumn: 'span 2', border: '1px solid var(--border)', borderRadius: 8, padding: '0.5rem 0.75rem 0.75rem', margin: 0 }}>
      <legend className="form-label" style={{ padding: '0 0.25rem', margin: 0 }}>For invoice lines</legend>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.5rem' }}>
        Filled in on the invoice line when you pick this product. You can change them on the line.
      </p>
      <div className="grid grid-cols-2 gap-4">
        {fields.map((f) => (
          <div key={f.id} className="form-group" style={f.type === 'longtext' ? { gridColumn: 'span 2' } : undefined}>
            <label className="form-label" htmlFor={`product-field-${f.id}`}>{f.label}</label>
            <FieldInput field={f} id={`product-field-${f.id}`} value={values?.[f.id]} onChange={(v) => set(f.id, v)} />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
