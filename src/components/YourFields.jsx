// v1.10.90 - Settings -> Your fields: the user builds the fields their
// business needs (an FSSAI no. on clients, a vehicle no. on invoices, size and
// colour on invoice lines) instead of the app adding fields for each kind of
// business. Ready-made sets (from what users asked for) are previewed on a
// sample invoice and added whole or in part. The rules are in
// utils/customFields.js; the boxes on the forms: CustomFieldInputs.jsx; the
// windows: FieldSetPreview.jsx (a set, and all my fields) and FieldEditor.jsx.
import { useEffect, useState } from 'react';
import { Plus, Edit3, ArrowUp, ArrowDown, Trash2, Eye, Check, Search } from 'lucide-react';
import { getAllProfiles, getBusinessType } from '../store';
import { businessKeyOf } from '../utils';
import { FIELD_PLACES, FIELD_TYPES, FIELD_SETS, FIELDS_EVENT, PRINT_PLACES, cleanField, setFields, addSet, sampleOf } from '../utils/customFields';
import { loadFields, saveFields } from '../utils/customFieldsStore';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import EditDialog from './EditDialog';
import FieldEditor from './FieldEditor';
import FieldSetPreview, { FormsPreview } from './FieldSetPreview';
import InvoiceMock from './InvoiceMock';

// The sets most businesses of a type look for first (the rest keep their order).
const TOP_SETS = ['repair', 'transport', 'clinic', 'school', 'hotel', 'construction', 'pharma', 'garments', 'mobile', 'ecommerce', 'hardware', 'jewellery', 'restaurant', 'freelancer'];
const MAX_MINE = 6;
// The set named after the type (Restaurant, Freelancer) first, then TOP_SETS.
const rank = (set, type) => (set.id === type ? 0 : TOP_SETS.indexOf(set.id) + 1 || 99);
const typeName = (id) => FIELD_TYPES.find((t) => t.id === id)?.label || id;

// The small badges on a field's row.
const badgesOf = (f) => [
  PRINT_PLACES.includes(f.place) && f.print && 'Prints',
  f.required && 'Required',
  ['client', 'supplier', 'product'].includes(f.place) && f.inList && 'In list',
  f.fromProduct && 'From product',
  f.docTypes.length > 0 && 'Some invoice types',
  f.companies.length > 0 && 'Some businesses',
].filter(Boolean);

// A ready-made set: name, who it is for, its fields as chips by place.
function SetCard({ set, have, onOpen }) {
  const fields = setFields(set);
  const left = fields.filter((f) => !have.has(f.id)).length;
  return (
    <div className="yf-card" onClick={onOpen}>
      <div className="yf-card-head">
        <span className="yf-card-name">{set.label}</span>
      </div>
      <div className="yf-muted">{set.hint}</div>
      {FIELD_PLACES.map((p) => {
        const list = fields.filter((f) => f.place === p.id);
        return list.length > 0 && (
          <div key={p.id} className="yf-card-place">
            <span className="yf-muted">{p.label}:</span>
            {list.map((f) => <span key={f.id} className={`yf-chip${have.has(f.id) ? ' yf-chip-on' : ''}`}>{f.label}</span>)}
          </div>
        );
      })}
      <button type="button" className="btn btn-secondary yf-small-btn" style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
        title={`See ${set.label} on a sample invoice, then add the fields you want`} onClick={(e) => { e.stopPropagation(); onOpen(); }}>
        {left ? <><Eye size={14} /> Preview and add</> : <><Check size={14} /> All added: preview</>}
      </button>
    </div>
  );
}

export default function YourFields() {
  const [defs, setDefs] = useState(null); // null: loading; false: could not be read
  const [profiles, setProfiles] = useState([]);
  const [editing, setEditing] = useState(null); // the field in the Edit window
  const [previewSet, setPreviewSet] = useState(null);
  const [previewAll, setPreviewAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState(''); // the More sets search box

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

  if (defs === null) return <p className="yf-muted">Loading your fields…</p>;
  if (defs === false) return <p className="yf-muted">Could not read your fields. Check that the app is running, then open Settings again.</p>;

  const openNew = (place = 'invoice') => setEditing({ ...cleanField({ place, label: 'x' }), id: '', label: '' });

  const saveField = async (f) => {
    const isNew = !editing.id;
    const ok = await update((list) => (!isNew && list.some((x) => x.id === f.id)
      ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f]), isNew ? `${f.label} added` : `${f.label} saved`);
    if (ok) setEditing(null);
  };

  const remove = async (f) => {
    if (!await confirmAction({
      title: `Delete ${f.label}?`,
      message: 'What was filled in stays in your records but no longer shows on the forms. Invoices already saved still print it.',
      confirmLabel: 'Delete', tone: 'danger',
    })) return;
    if (await update((list) => list.filter((x) => x.id !== f.id), `${f.label} deleted`)) setEditing(null);
  };

  const addFromSet = async (ids) => {
    const set = previewSet;
    if (await update((list) => addSet(list, set.id, ids), `${ids.length} ${set.label} field${ids.length === 1 ? '' : 's'} added. They are in your list below.`)) setPreviewSet(null);
  };

  // Up or down past the next field of the same place.
  const move = (f, step) => update((list) => {
    const same = list.filter((x) => x.place === f.place);
    const at = same.findIndex((x) => x.id === f.id);
    const [self, other] = [same[at], same[at + step]];
    if (at < 0 || !other) return list;
    return list.map((x) => (x.id === self.id ? other : x.id === other.id ? self : x));
  });

  // The sets for the business type first; the rest under More sets, with a
  // search (name, who it is for, field names). No type, or Everything: one list.
  const type = getBusinessType();
  // v1.10.90 (easy settings) - at most 6 for the business type, the most used
  // first (14 sets fit Services); the others lead More sets.
  const forType = FIELD_SETS.filter((st) => st.types.includes(type))
    .sort((x, y) => rank(x, type) - rank(y, type));
  const mine = forType.slice(0, MAX_MINE);
  const q = find.trim().toLowerCase();
  const more = [...forType, ...FIELD_SETS].filter((st, i, all) => !mine.includes(st) && all.indexOf(st) === i
    && (!q || [st.label, st.hint, ...st.fields.map((f) => f.label)].join(' ').toLowerCase().includes(q)));
  const have = new Set(defs.map((f) => f.id));
  const withSamples = defs.map((f) => ({ ...f, sample: sampleOf(f) }));

  return (
    <div>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Your fields <HelpButton title="Your fields" doc="settings#your-fields" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="save-note">Saves as you change it.</p>
      <p className="yf-muted" style={{ margin: '0 0 1rem', fontSize: '0.85rem' }}>
        Add your own boxes to clients, products, invoices and more, like an FSSAI no., a patient name or a size. You fill them in on the forms, and they can print on your invoices. They never change GST, totals or stock.
      </p>

      <h4 className="yf-subtitle">Ready-made sets</h4>
      <p className="yf-muted" style={{ margin: '0 0 0.5rem' }}>Fields other businesses like yours use. Open a set to see it on a sample invoice and pick the fields you want.</p>
      {mine.length > 0 && (
        <>
          <div className="yf-form-title" style={{ marginBottom: '0.35rem' }}>For your business</div>
          <div className="yf-gallery">
            {mine.map((set) => <SetCard key={set.id} set={set} have={have} onOpen={() => setPreviewSet(set)} />)}
          </div>
        </>
      )}
      <div className="yf-list-head">
        <div className="yf-form-title" style={{ marginRight: 'auto' }}>{mine.length ? 'More sets' : 'All sets'}</div>
        <label className="yf-find">
          <Search size={14} aria-hidden="true" />
          <input type="search" value={find} placeholder="Find a set, e.g. clinic" aria-label="Find a ready-made set"
            onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && find) { e.stopPropagation(); setFind(''); } }} />
        </label>
      </div>
      <div className="yf-gallery">
        {more.map((set) => <SetCard key={set.id} set={set} have={have} onOpen={() => setPreviewSet(set)} />)}
        {!more.length && <p className="yf-muted" style={{ margin: 0 }}>No set matches {find.trim()}. Add your own field below.</p>}
      </div>

      <div className="yf-list-head">
        <h4 className="yf-subtitle" style={{ margin: 0 }}>Your list <span className="yf-muted">({defs.length} of 60)</span></h4>
        <button type="button" className="btn btn-secondary yf-small-btn" disabled={!defs.length}
          title="See every field you have on a sample invoice" onClick={() => setPreviewAll(true)}><Eye size={14} /> Preview all my fields</button>
        <button type="button" className="btn btn-primary yf-small-btn" disabled={busy} title="Make a field of your own" onClick={() => openNew()}><Plus size={14} /> Add a field</button>
      </div>
      {defs.length === 0 && <p className="yf-empty">No fields yet. Start with a ready-made set above, or add your own.</p>}

      {FIELD_PLACES.map((place) => {
        const list = defs.filter((f) => f.place === place.id);
        if (!list.length) return null;
        return (
          <div key={place.id} className="yf-place" data-testid={`fields-${place.id}`}>
            <div className="yf-place-head">
              <span className="yf-place-name">{place.label}</span>
              <span className="yf-muted">{place.hint}</span>
              <button type="button" className="btn btn-secondary yf-small-btn" style={{ marginLeft: 'auto' }} disabled={busy}
                title={`Add a field to ${place.label.toLowerCase()}`} onClick={() => openNew(place.id)}><Plus size={14} /> Add here</button>
            </div>
            <ul className="yf-rows">
              {list.map((f, i) => (
                <li key={f.id} className="yf-row">
                  <span className="yf-row-name">{f.label}</span>
                  <span className="yf-muted">{typeName(f.type)}{f.type === 'choice' && f.options.length ? `: ${f.options.join(', ')}` : ''}</span>
                  <span className="yf-row-badges">{badgesOf(f).map((b) => <span key={b} className="yf-badge">{b}</span>)}</span>
                  <span className="yf-row-tools">
                    <button type="button" className="icon-btn" disabled={busy || i === 0} title="Move up" aria-label={`Move ${f.label} up`} onClick={() => move(f, -1)}><ArrowUp size={15} /></button>
                    <button type="button" className="icon-btn" disabled={busy || i === list.length - 1} title="Move down" aria-label={`Move ${f.label} down`} onClick={() => move(f, 1)}><ArrowDown size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-blue" disabled={busy} title="Edit" aria-label={`Edit ${f.label}`} onClick={() => setEditing(f)}><Edit3 size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-red" disabled={busy} title="Delete" aria-label={`Delete ${f.label}`} onClick={() => remove(f)}><Trash2 size={15} /></button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {editing && (
        <FieldEditor field={editing} defs={defs} companies={companies} companyName={companyName} busy={busy}
          onSave={saveField} onDelete={() => remove(editing)} onClose={() => setEditing(null)} />
      )}
      {previewSet && <FieldSetPreview set={previewSet} have={have} busy={busy} onAdd={addFromSet} onClose={() => setPreviewSet(null)} />}
      {previewAll && (
        <EditDialog title="All my fields: preview" help="settings#your-fields" className="yf-dialog" onClose={() => setPreviewAll(false)}>
          <p className="yf-muted" style={{ margin: 0 }}>Sample values, to show where each field goes. Nothing is saved.</p>
          <InvoiceMock fields={withSamples} />
          <FormsPreview fields={withSamples} />
        </EditDialog>
      )}
    </div>
  );
}
