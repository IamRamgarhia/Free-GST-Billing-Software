// v1.10.90 - Settings -> Your fields: the user builds the fields their
// business needs (an FSSAI no. on clients, a vehicle no. on invoices, size and
// colour on invoice lines) instead of the app adding fields for each kind of
// business. Ready-made sets add the usual ones in one click. The rules are in
// utils/customFields.js; the boxes on the forms: CustomFieldInputs.jsx.
import { useEffect, useState } from 'react';
import { Plus, Edit3, ArrowUp, ArrowDown, Check } from 'lucide-react';
import { getAllProfiles, getBusinessType } from '../store';
import { INVOICE_TYPES, businessKeyOf } from '../utils';
import { FIELD_PLACES, FIELD_TYPES, FIELD_SETS, FIELDS_EVENT, cleanField, newFieldId, setFields, addSet } from '../utils/customFields';
import { loadFields, saveFields } from '../utils/customFieldsStore';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import EditDialog from './EditDialog';

const PRINTS = ['client', 'invoice', 'line']; // the places printed on invoices
const LISTED = ['client', 'supplier', 'product']; // the places with a list
const typeName = (id) => FIELD_TYPES.find((t) => t.id === id)?.label || id;
const muted = { fontSize: '0.8rem', color: 'var(--text-muted)' };
const tick = { display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' };

// What a field does, in a few words: "Text · prints · must fill".
function fieldSummary(f, companyName) {
  return [
    typeName(f.type) + (f.type === 'choice' && f.options.length ? ` (${f.options.join(', ')})` : ''),
    PRINTS.includes(f.place) && (f.print ? 'prints' : 'not printed'),
    f.required && 'required',
    LISTED.includes(f.place) && f.inList && 'in the list',
    f.fromProduct && 'from the product',
    f.docTypes.length && `only on ${f.docTypes.map((t) => INVOICE_TYPES[t]?.label || t).join(', ')}`,
    f.companies.length && `only for ${f.companies.map(companyName).join(', ')}`,
  ].filter(Boolean).join(' · ');
}

function Ticks({ legend, items, picked, onChange }) {
  const flip = (id) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  return (
    <fieldset className="form-group ed-wide" style={{ border: 0, padding: 0, margin: 0 }}>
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

export default function YourFields() {
  const [defs, setDefs] = useState(null); // null: loading; false: could not be read
  const [profiles, setProfiles] = useState([]);
  const [editing, setEditing] = useState(null); // the field in the Edit window (options as text)
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const read = () => loadFields().then((d) => live && setDefs(d)).catch(() => live && setDefs(false));
    read();
    getAllProfiles().then((p) => live && setProfiles(p || [])).catch(() => {});
    window.addEventListener(FIELDS_EVENT, read);
    return () => { live = false; window.removeEventListener(FIELDS_EVENT, read); };
  }, []);

  const companies = profiles.map((p) => [businessKeyOf(p), p.businessName || p.gstin || 'Business']).filter(([k]) => k);
  const companyName = (key) => companies.find(([k]) => k === key)?.[1] || key.replace(/^NAME:/, '');

  // Read again before writing, so a change made in another window is kept.
  const update = async (change, done) => {
    setBusy(true);
    try {
      setDefs(await saveFields(change(await loadFields({ fresh: true }))));
      if (done) toast(done, 'success');
      return true;
    } catch {
      toast('Could not save your fields. Try again.', 'error');
      return false;
    } finally { setBusy(false); }
  };

  if (defs === null) return <p style={muted}>Loading your fields…</p>;
  if (defs === false) return <p style={muted}>Could not read your fields. Check that the app is running, then open Settings again.</p>;

  const openNew = (place) => setEditing({ ...cleanField({ place, label: 'x' }), id: '', label: '', optionsText: '' });
  const openEdit = (f) => setEditing({ ...f, optionsText: f.options.join(', ') });

  const saveEdit = async () => {
    const f = cleanField({ ...editing, id: editing.id || newFieldId(), options: editing.optionsText });
    if (!f.label) { toast('Give the field a name', 'warning'); return; }
    if (defs.some((x) => x.id !== editing.id && x.place === f.place && x.label.toLowerCase() === f.label.toLowerCase())) {
      toast(`There is already a field called ${f.label} here`, 'warning'); return;
    }
    if (f.type === 'choice' && !f.options.length) { toast('Type the choices, with a comma between them', 'warning'); return; }
    const ok = await update((list) => (editing.id && list.some((x) => x.id === editing.id)
      ? list.map((x) => (x.id === editing.id ? f : x)) : [...list, f]), editing.id ? 'Field saved' : 'Field added');
    if (ok) setEditing(null);
  };

  const remove = async () => {
    if (!await confirmAction({
      title: `Delete ${editing.label}?`,
      message: 'What was filled in stays in your records but no longer shows on the forms. Invoices already saved still print it.',
      confirmLabel: 'Delete', tone: 'danger',
    })) return;
    if (await update((list) => list.filter((x) => x.id !== editing.id), 'Field deleted')) setEditing(null);
  };

  // Up or down past the next field of the same place.
  const move = (f, step) => update((list) => {
    const same = list.filter((x) => x.place === f.place);
    const at = same.findIndex((x) => x.id === f.id);
    const [self, other] = [same[at], same[at + step]];
    if (at < 0 || !other) return list;
    return list.map((x) => (x.id === self.id ? other : x.id === other.id ? self : x));
  });

  const type = getBusinessType();
  const sets = [...FIELD_SETS].sort((a, b) => Number(b.types.includes(type)) - Number(a.types.includes(type)));
  const have = new Set(defs.map((f) => f.id));
  const e = editing;

  return (
    <div>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Your fields <HelpButton title="Your fields" doc="settings#your-fields" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="save-note">Saves as you change it.</p>
      <p style={{ ...muted, margin: '0 0 1rem' }}>
        Make the boxes your business needs on clients, suppliers, products, invoices and purchase bills: an FSSAI no., a vehicle no., a patient name, a size.
        They are filled in on the forms and printed on invoices if you want. They never change GST, totals or stock.
      </p>

      <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.92rem' }}>Ready-made sets</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {sets.map((set) => {
          const fields = setFields(set);
          const added = fields.every((f) => have.has(f.id));
          const mine = set.types.includes(type);
          return (
            <div key={set.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '0.55rem 0.7rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                {set.label}{mine && <span style={{ ...muted, fontWeight: 400 }}> · for your business type</span>}
              </div>
              <div style={{ ...muted, fontSize: '0.75rem' }}>{fields.map((f) => f.label).join(', ')}</div>
              <button type="button" className="btn btn-secondary" style={{ alignSelf: 'flex-start', fontSize: '0.78rem', padding: '0.25rem 0.6rem' }}
                disabled={busy || added} title={added ? 'These fields are in your list' : `Add ${fields.length} fields: ${fields.map((f) => f.label).join(', ')}`}
                onClick={() => update((list) => addSet(list, set.id), `${set.label} fields added`)}>
                {added ? <><Check size={14} /> Added</> : <><Plus size={14} /> Add</>}
              </button>
            </div>
          );
        })}
      </div>

      {FIELD_PLACES.map((place) => {
        const list = defs.filter((f) => f.place === place.id);
        return (
          <div key={place.id} className="settings-row" data-testid={`fields-${place.id}`} style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h4 className="settings-row-title" style={{ margin: 0 }}>{place.label}</h4>
              <span style={muted}>{place.hint}</span>
              <button type="button" className="btn btn-secondary" style={{ marginLeft: 'auto', fontSize: '0.78rem', padding: '0.25rem 0.6rem' }}
                disabled={busy} title={`Add a field to ${place.label.toLowerCase()}`} onClick={() => openNew(place.id)}><Plus size={14} /> Add a field</button>
            </div>
            {list.length === 0 ? <p style={{ ...muted, margin: '0.3rem 0 0' }}>None yet.</p> : (
              <ul style={{ listStyle: 'none', padding: 0, margin: '0.4rem 0 0' }}>
                {list.map((f, i) => (
                  <li key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0', borderTop: i ? '1px solid var(--border)' : 0 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{f.label}</div>
                      <div style={{ ...muted, fontSize: '0.75rem' }}>{fieldSummary(f, companyName)}</div>
                    </div>
                    <button type="button" className="icon-btn" disabled={busy || i === 0} title="Move up" aria-label={`Move ${f.label} up`} onClick={() => move(f, -1)}><ArrowUp size={15} /></button>
                    <button type="button" className="icon-btn" disabled={busy || i === list.length - 1} title="Move down" aria-label={`Move ${f.label} down`} onClick={() => move(f, 1)}><ArrowDown size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-blue" disabled={busy} title="Edit or delete" aria-label={`Edit ${f.label}`} onClick={() => openEdit(f)}><Edit3 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {e && (
        <EditDialog title={e.id ? `Edit ${FIELD_PLACES.find((p) => p.id === e.place)?.label.toLowerCase()} field` : `New field: ${FIELD_PLACES.find((p) => p.id === e.place)?.label.toLowerCase()}`}
          help="settings#your-fields" saving={busy} onSave={saveEdit} onClose={() => setEditing(null)} onDelete={e.id ? remove : undefined}>
          <div className="ed-grid">
            <div className="form-group ed-wide">
              <label className="form-label" htmlFor="yf-name">Name</label>
              <input id="yf-name" className="form-input" value={e.label} maxLength={40} placeholder="e.g. Vehicle no."
                onChange={(ev) => setEditing((x) => ({ ...x, label: ev.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="yf-type">Type</label>
              <select id="yf-type" className="form-input" value={e.type} onChange={(ev) => setEditing((x) => ({ ...x, type: ev.target.value }))}>
                {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            {e.type === 'choice' && (
              <div className="form-group ed-wide">
                <label className="form-label" htmlFor="yf-options">Choices</label>
                <input id="yf-options" className="form-input" value={e.optionsText} placeholder="e.g. Received, In progress, Ready"
                  onChange={(ev) => setEditing((x) => ({ ...x, optionsText: ev.target.value }))} />
                <small style={muted}>With a comma between them.</small>
              </div>
            )}
            <div className="form-group ed-wide" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {PRINTS.includes(e.place) && (
                <label style={tick}><input type="checkbox" checked={e.print} onChange={(ev) => setEditing((x) => ({ ...x, print: ev.target.checked }))} />
                  Print on invoices{e.place === 'client' ? ' (under Bill to)' : ''}</label>
              )}
              <label style={tick}><input type="checkbox" checked={e.required} onChange={(ev) => setEditing((x) => ({ ...x, required: ev.target.checked }))} />
                Required (the form is not saved without it)</label>
              {LISTED.includes(e.place) && (
                <label style={tick}><input type="checkbox" checked={e.inList} onChange={(ev) => setEditing((x) => ({ ...x, inList: ev.target.checked }))} />
                  Show in the {e.place === 'client' ? 'Clients' : e.place === 'supplier' ? 'Suppliers' : 'Products'} list</label>
              )}
              {e.place === 'line' && (
                <label style={tick}><input type="checkbox" checked={e.fromProduct} onChange={(ev) => setEditing((x) => ({ ...x, fromProduct: ev.target.checked }))} />
                  From the product (products get this box too; picking one fills the line)</label>
              )}
            </div>
            {(e.place === 'invoice' || e.place === 'line') && (
              <Ticks legend="Only on these invoice types (none ticked: all)" picked={e.docTypes}
                items={Object.entries(INVOICE_TYPES).map(([id, t]) => [id, t.label])}
                onChange={(docTypes) => setEditing((x) => ({ ...x, docTypes }))} />
            )}
            {(companies.length > 1 || e.companies.length > 0) && (
              <Ticks legend="Only for these businesses (none ticked: all)" picked={e.companies}
                items={[...companies, ...e.companies.filter((k) => !companies.some(([c]) => c === k)).map((k) => [k, companyName(k)])]}
                onChange={(list) => setEditing((x) => ({ ...x, companies: list }))} />
            )}
          </div>
        </EditDialog>
      )}
    </div>
  );
}
