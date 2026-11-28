// v1.10.87 (#194) - Purchases -> Suppliers: suppliers saved by hand (name,
// GSTIN, address, phone, email, state), listed first in a purchase bill's
// Supplier box. Kept per business, as purchase bills are. A bill keeps its own
// copy of the supplier's details, so editing or deleting one here changes no
// saved bill.
import { useState } from 'react';
import { Users, Plus, Edit3, Trash2, Save } from 'lucide-react';
import HelpButton from './HelpButton';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import { saveSupplier, deleteSupplier } from '../store';
import { INDIAN_STATES, decodeGstin } from '../utils';

const EMPTY = { name: '', gstin: '', address: '', phone: '', email: '', state: '' };

// The state a GSTIN is registered in, or '' (short, mistyped or unknown code).
const gstinState = (gstin) => {
  const d = decodeGstin(gstin);
  return d?.checksumOk && d.state ? d.state : '';
};

export default function SuppliersTab({ suppliers, ownerProfile, onChanged }) {
  const [form, setForm] = useState(null); // null: closed; else the supplier being added / edited
  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const setGstin = (value) => setForm(prev => {
    const gstin = value.toUpperCase();
    const state = gstinState(gstin);
    return state ? { ...prev, gstin, state } : { ...prev, gstin };
  });

  const save = async () => {
    const name = form.name.trim();
    const gstin = form.gstin.trim().toUpperCase();
    const email = form.email.trim();
    if (!name) { toast('Supplier name is required', 'warning'); return; }
    if (gstin && !decodeGstin(gstin)?.checksumOk) { toast('This GSTIN does not look right (15 characters, the last one a check character). Look for a typo.', 'warning'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('This email address does not look right', 'warning'); return; }
    if (suppliers.some(s => s.id !== form.id && String(s.name || '').trim().toLowerCase() === name.toLowerCase())) {
      toast(`${name} is already saved`, 'warning');
      return;
    }
    try {
      await saveSupplier({
        ...form,
        name, gstin, email,
        address: form.address.trim(),
        phone: form.phone.trim(),
        state: gstinState(gstin) || form.state,
        // A new supplier belongs to this business; an edited one keeps its own.
        ownerGstin: form.id ? (form.ownerGstin || '') : (ownerProfile?.gstin || ''),
        ownerName: form.id ? (form.ownerName || '') : (ownerProfile?.businessName || ''),
      });
      toast(form.id ? `${name} updated` : `${name} saved`, 'success');
      setForm(null);
      onChanged();
    } catch {
      toast('Could not save the supplier', 'error');
    }
  };

  const remove = async (s) => {
    if (!await confirmAction({
      title: `Delete ${s.name}?`,
      message: 'Purchase bills already saved keep this supplier\'s name, GSTIN and address as they are.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })) return;
    try {
      await deleteSupplier(s.id);
      toast(`${s.name} deleted`, 'success');
      onChanged();
    } catch {
      toast('Could not delete the supplier', 'error');
    }
  };

  const gstinLocked = !!gstinState(form?.gstin);

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Suppliers <HelpButton title="Suppliers" doc="purchases#suppliers" size={16} /></h3>
        <button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => setForm({ ...EMPTY })} title="Save a new supplier's name, GSTIN and contact details"><Plus size={16} /> Add supplier</button>
      </div>
      {suppliers.length === 0 ? (
        <div className="empty-state">
          <Users size={48} />
          <p>No suppliers saved yet. Save the ones you buy from often: their GSTIN and address then fill in on a purchase bill when you pick the name.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: '640px' }}>
            <thead>
              <tr><th>Name</th><th>GSTIN</th><th>State</th><th>Phone</th><th>Email</th><th className="col-center">Actions</th></tr>
            </thead>
            <tbody>
              {suppliers.map(s => (
                <tr key={s.id}>
                  <td className="font-medium" style={{ whiteSpace: 'normal', minWidth: 170, overflowWrap: 'anywhere' }}>{s.name}
                    {s.address && <div className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 400 }}>{s.address}</div>}</td>
                  <td className="text-muted" style={{ fontSize: '0.78rem' }}>{s.gstin || '-'}</td>
                  <td className="text-muted">{s.state || '-'}</td>
                  <td className="text-muted">{s.phone || '-'}</td>
                  <td className="text-muted" style={{ wordBreak: 'break-all' }}>{s.email || '-'}</td>
                  <td>
                    <div className="table-actions" style={{ justifyContent: 'center' }}>
                      <button className="icon-btn icon-btn-blue" onClick={() => setForm({ ...EMPTY, ...s })} title="Edit" aria-label={`Edit supplier ${s.name}`}><Edit3 size={15} /></button>
                      <button className="icon-btn icon-btn-red" onClick={() => remove(s)} title="Delete" aria-label={`Delete supplier ${s.name}`}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="modal-overlay" onClick={() => setForm(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <h3 className="section-title">{form.id ? 'Edit supplier' : 'Add supplier'}</h3>
            {/* Two columns, one on a phone. */}
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" htmlFor="sup-name">Supplier name *</label>
                <input id="sup-name" type="text" className="form-input" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-gstin">GSTIN</label>
                <input id="sup-gstin" type="text" className="form-input" value={form.gstin} maxLength={15}
                  onChange={e => setGstin(e.target.value)} placeholder="15-digit GSTIN (optional)" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-state">State</label>
                <select id="sup-state" className="form-input" value={form.state} disabled={gstinLocked}
                  title={gstinLocked ? 'From the GSTIN' : undefined} onChange={e => set('state', e.target.value)}>
                  <option value="">-</option>
                  {INDIAN_STATES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label" htmlFor="sup-address">Address</label>
                <input id="sup-address" type="text" className="form-input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street, City" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-phone">Phone</label>
                <input id="sup-phone" type="tel" className="form-input" value={form.phone} onChange={e => set('phone', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-email">Email</label>
                <input id="sup-email" type="email" className="form-input" value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2 justify-end mt-4">
              <button className="btn btn-secondary" onClick={() => setForm(null)} title="Close without saving">Cancel</button>
              <button className="btn btn-primary" onClick={save} title={form.id ? 'Save the changes to this supplier' : 'Save this supplier'}><Save size={16} /> {form.id ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
