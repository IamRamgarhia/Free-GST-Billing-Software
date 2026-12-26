// v1.10.90 - Your fields: the window to make or change one field. Name, Where
// and Type first; the rest under More options. Beside it (below on a narrow
// screen) a live preview: the box on the form and where it prints.
import { useState } from 'react';
import { X } from 'lucide-react';
import { INVOICE_TYPES } from '../utils';
import { FIELD_PLACES, FIELD_TYPES, PRINT_PLACES, cleanField, newFieldId, sampleValue } from '../utils/customFields';
import { toast } from './Toast';
import { FieldInput } from './LineFields';
import EditDialog from './EditDialog';
import InvoiceMock from './InvoiceMock';

const LISTED = { client: 'Clients', supplier: 'Suppliers', product: 'Products' }; // the places with a list
const EXAMPLES = {
  client: 'e.g. FSSAI no., Client code', supplier: 'e.g. FSSAI no., CIN', product: 'e.g. Manufacturer, Style no.',
  invoice: 'e.g. Vehicle no., Patient name', line: 'e.g. Size, Colour', purchase: 'e.g. Received by',
};
const tick = { display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' };

function Ticks({ legend, items, picked, onChange }) {
  const flip = (id) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  return (
    <fieldset className="yf-ticks">
      <legend className="form-label">{legend}</legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem 1rem' }}>
        {items.map(([id, label]) => (
          <label key={id} style={tick}>
            <input type="checkbox" checked={picked.includes(id)} onChange={() => flip(id)} /> {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// The choices of a 'Pick from a list' field: one chip each. Enter or a comma
// adds what is typed (Enter never saves the window here); Backspace in an
// empty box takes the last one off.
function ChoiceChips({ options, onChange }) {
  const [text, setText] = useState('');
  const add = () => {
    const parts = text.split(',').map((x) => x.trim()).filter((x) => x && !options.includes(x));
    if (parts.length) onChange([...options, ...parts]);
    setText('');
  };
  return (
    <div className="yf-chips-input">
      {options.map((o) => (
        <span key={o} className="yf-chip">{o}
          <button type="button" className="yf-chip-x" aria-label={`Remove ${o}`} title={`Remove ${o}`}
            onClick={() => onChange(options.filter((x) => x !== o))}><X size={12} /></button>
        </span>
      ))}
      <input id="yf-options" className="yf-chips-box" value={text} placeholder={options.length ? 'Add another' : 'e.g. Received, then Enter'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
          if (e.key === 'Backspace' && !text && options.length) onChange(options.slice(0, -1));
        }}
        onBlur={add} />
    </div>
  );
}

// Where the field shows on paper, with the sample value in it.
function PrintPreview({ f, value }) {
  if (!PRINT_PLACES.includes(f.place)) {
    return <p className="yf-muted">Shows on the form only. It is not printed on invoices.</p>;
  }
  if (!f.print) return <p className="yf-muted">Not printed. Tick <b>Print on invoices</b> under More options to print it.</p>;
  return <InvoiceMock fields={[{ ...f, sample: value }]} highlight={f.id} />;
}

// field: the field to change, or a new one (id ''). defs: the whole list (for
// a name used twice). onSave(field) returns true when it was saved.
export default function FieldEditor({ field, defs, companies, companyName, busy, onSave, onDelete, onClose }) {
  const [e, setE] = useState(field);
  const [tryValue, setTryValue] = useState(null); // what is typed in the preview box
  const set = (patch) => setE((x) => ({ ...x, ...patch }));
  const f = cleanField({ ...e, id: e.id || 'new_field', label: e.label || 'x' }); // as it will be saved
  const preview = { ...f, label: e.label.trim() };
  const value = tryValue ?? sampleValue(f);
  const place = FIELD_PLACES.find((p) => p.id === e.place);

  const save = async () => {
    const out = cleanField({ ...e, id: e.id || newFieldId() });
    if (!out.label) { toast('Give the field a name', 'warning'); return; }
    if (defs.some((x) => x.id !== e.id && x.place === out.place && x.label.toLowerCase() === out.label.toLowerCase())) {
      toast(`There is already a field called ${out.label} in ${place.label.toLowerCase()}`, 'warning'); return;
    }
    if (out.type === 'choice' && !out.options.length) { toast('Add at least one choice', 'warning'); return; }
    await onSave(out);
  };

  return (
    <EditDialog title={e.id ? `Edit ${field.label}` : 'New field'} help="settings#your-fields" className="yf-dialog"
      saving={busy} onSave={save} onClose={onClose} onDelete={e.id ? onDelete : undefined}>
      <div className="yf-split">
        <div className="ed-grid" style={{ alignContent: 'start' }}>
          <div className="form-group ed-wide">
            <label className="form-label" htmlFor="yf-name">Name</label>
            <input id="yf-name" data-autofocus className="form-input" value={e.label} maxLength={40} placeholder={EXAMPLES[e.place]}
              onChange={(ev) => set({ label: ev.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="yf-place">Where</label>
            <select id="yf-place" className="form-input" value={e.place} onChange={(ev) => set({ place: ev.target.value })}>
              {FIELD_PLACES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="yf-type">Type</label>
            <select id="yf-type" className="form-input" value={e.type} onChange={(ev) => { setTryValue(null); set({ type: ev.target.value }); }}>
              {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <p className="yf-muted ed-wide" style={{ margin: 0 }}>{place.hint}</p>
          {e.type === 'choice' && (
            <div className="form-group ed-wide">
              <label className="form-label" htmlFor="yf-options">Choices</label>
              <ChoiceChips options={e.options} onChange={(options) => { setTryValue(null); set({ options }); }} />
            </div>
          )}
          <details className="yf-more ed-wide">
            <summary>More options</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.5rem' }}>
              {PRINT_PLACES.includes(e.place) && (
                <label style={tick}><input type="checkbox" checked={e.print} onChange={(ev) => set({ print: ev.target.checked })} />
                  Print on invoices{e.place === 'client' ? ' (under Bill to)' : ''}</label>
              )}
              <label style={tick}><input type="checkbox" checked={e.required} onChange={(ev) => set({ required: ev.target.checked })} />
                Required (the form is not saved without it)</label>
              {LISTED[e.place] && (
                <label style={tick}><input type="checkbox" checked={e.inList} onChange={(ev) => set({ inList: ev.target.checked })} />
                  Show in the {LISTED[e.place]} list</label>
              )}
              {e.place === 'line' && (
                <label style={tick}><input type="checkbox" checked={e.fromProduct} onChange={(ev) => set({ fromProduct: ev.target.checked })} />
                  From the product (products get this box too; picking one fills the line)</label>
              )}
              {(e.place === 'invoice' || e.place === 'line') && (
                <Ticks legend="Only on these invoice types (none ticked: all)" picked={e.docTypes}
                  items={Object.entries(INVOICE_TYPES).map(([id, t]) => [id, t.label])}
                  onChange={(docTypes) => set({ docTypes })} />
              )}
              {(companies.length > 1 || e.companies.length > 0) && (
                <Ticks legend="Only for these businesses (none ticked: all)" picked={e.companies}
                  items={[...companies, ...e.companies.filter((k) => !companies.some(([c]) => c === k)).map((k) => [k, companyName(k)])]}
                  onChange={(list) => set({ companies: list })} />
              )}
            </div>
          </details>
        </div>
        {/* Enter in the try-it box is not a save. */}
        <div className="yf-live" onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') ev.preventDefault(); }}>
          <h4 className="yf-subtitle">On the form</h4>
          <div className="yf-form-box">
            <label htmlFor="yf-try" className="yf-form-title">{preview.label || 'Field name'}{f.required ? ' *' : ''}</label>
            <FieldInput field={f} id="yf-try" value={value} onChange={setTryValue} />
            <small className="yf-muted">Try it: type here to see it on the invoice. Nothing is saved.</small>
          </div>
          <h4 className="yf-subtitle">On the invoice</h4>
          <PrintPreview f={preview} value={value} />
        </div>
      </div>
    </EditDialog>
  );
}
