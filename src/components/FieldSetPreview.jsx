// v1.10.90 - Your fields: the window that previews a ready-made set (or all of
// the user's fields): a sample invoice (InvoiceMock.jsx), the boxes on each
// form, and a tick per field so only some are added (addSet's `only`).
import { useState } from 'react';
import { FIELD_PLACES, FIELD_TYPES, PRINT_PLACES, setFields } from '../utils/customFields';
import CustomFieldInputs from './CustomFieldInputs';
import EditDialog from './EditDialog';
import InvoiceMock from './InvoiceMock';

const FORMS = [
  ['client', 'Client form'], ['supplier', 'Supplier form'], ['product', 'Product form'],
  ['purchase', 'Purchase bill form'], ['invoice', 'New invoice, More invoice details'], ['line', 'Each invoice line'],
];
const typeName = (id) => FIELD_TYPES.find((t) => t.id === id)?.label || id;
const samplesOf = (fields) => Object.fromEntries(fields.map((f) => [f.id, f.sample]));

// How the boxes look on each form, filled with the samples (greyed: only a look).
export function FormsPreview({ fields }) {
  const forms = FORMS.map(([place, title]) => [place, title, fields.filter((f) => f.place === place
    || (place === 'product' && f.place === 'line' && f.fromProduct))]).filter(([, , list]) => list.length);
  if (!forms.length) return null;
  return (
    <div className="yf-forms">
      <h4 className="yf-subtitle">On the forms</h4>
      {forms.map(([place, title, list]) => (
        <div key={place} className="yf-form-box">
          <div className="yf-form-title">{title}</div>
          <CustomFieldInputs defs={list} values={samplesOf(list)} onChange={() => {}} disabled title="" idPrefix={`yfp-${place}`} />
        </div>
      ))}
    </div>
  );
}

// set: one of FIELD_SETS. have: the ids already in the list. onAdd(ids).
export default function FieldSetPreview({ set, have, busy, onAdd, onClose }) {
  const fields = setFields(set);
  const [picked, setPicked] = useState(() => new Set(fields.filter((f) => !have.has(f.id)).map((f) => f.id)));
  const flip = (id) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const shown = fields.filter((f) => have.has(f.id) || picked.has(f.id));
  const count = picked.size;
  return (
    <EditDialog title={`${set.label}: preview`} help="settings#your-fields" className="yf-dialog" saving={busy}
      saveDisabled={!count} saveLabel={count ? `Add ${count} field${count === 1 ? '' : 's'}` : 'Add'}
      saveTitle="Add the ticked fields to your list" onSave={() => onAdd([...picked])} onClose={onClose}>
      <p className="yf-muted" style={{ margin: 0 }}>{set.hint}. Untick what you do not need; you can change or delete any field later.</p>
      <div className="yf-split">
        <div>
          <h4 className="yf-subtitle">On the invoice</h4>
          <InvoiceMock fields={shown} />
        </div>
        <fieldset className="yf-picks">
          <legend className="yf-subtitle">Fields in this set</legend>
          {FIELD_PLACES.map((place) => {
            const list = fields.filter((f) => f.place === place.id);
            if (!list.length) return null;
            return (
              <div key={place.id} className="yf-pick-group">
                <div className="yf-form-title">{place.label}</div>
                {list.map((f) => {
                  const added = have.has(f.id);
                  return (
                    <label key={f.id} className="yf-pick">
                      <input type="checkbox" checked={added || picked.has(f.id)} disabled={added} onChange={() => flip(f.id)} />
                      <span className="yf-pick-name">{f.label}</span>
                      <span className="yf-muted">{typeName(f.type)}{PRINT_PLACES.includes(f.place) && !f.print ? ', not printed' : ''}</span>
                      {added && <span className="yf-badge">Added</span>}
                    </label>
                  );
                })}
              </div>
            );
          })}
        </fieldset>
      </div>
      <FormsPreview fields={shown} />
    </EditDialog>
  );
}
