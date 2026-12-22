// v1.10.90 (#288) - Settings -> Privacy & Security -> Staff logins. Each staff
// member opens the app with their own PIN and may do only what the owner ticks
// here (utils/staffAccess.js says what each tick allows). The owner keeps
// everything with the main PIN (AppLockSettings.jsx, the card above). Every
// change needs the owner's PIN, checked by the server, which stores each staff
// PIN only as a hash and never sends one back. Off until a staff member is added.
import { useEffect, useState } from 'react';
import { Users, Pencil, Trash2, Plus } from 'lucide-react';
import { getStaffLogins, saveStaffLogin, removeStaffLogin } from '../store';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import { promptAction } from './ConfirmModal';
import { currentStaff, LOCK_CHANGED_EVENT } from '../utils/appLock';
import { TICKS, PRESETS, cleanTicks } from '../utils/staffAccess';

const digits = (v, n) => String(v || '').replace(/\D/g, '').slice(0, n);
const muted = { fontSize: '0.85rem', color: 'var(--text-muted)' };
const NEW = { id: '', name: '', length: 6, pin: '', pin2: '', can: ['sell'], ownerPin: '' };

const tickNames = (list) => {
  const on = TICKS.filter((t) => cleanTicks(list).includes(t.id)).map((t) => t.label);
  return on.length ? on.join(', ') : 'Nothing ticked: only the Dashboard';
};

// The server's reasons, in words.
const problem = (err) => {
  if (err?.status === 401) return 'Your PIN is wrong.';
  if (err?.status === 429) return `Too many wrong tries. Wait ${err.body?.wait || 30} seconds.`;
  if (err?.body?.code === 'pc-only') return 'Add, change or remove staff logins on the PC itself.';
  if (err?.body?.error && err.status < 500) return err.body.error;
  return 'Could not save. Is the app still running?';
};

// "Set your PIN" opens the App lock card just above, ready to type.
const openPinCard = () => {
  const card = document.getElementById('section-lock');
  card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  card?.querySelector('button.btn')?.click();
};

export default function StaffLogins() {
  const [data, setData] = useState(null); // { pinSet, staff: [{ id, name, length, can }] }
  const [form, setForm] = useState(null); // NEW-shaped while adding or editing
  const [busy, setBusy] = useState(false);

  const load = () => getStaffLogins().then(setData).catch(() => setData(null));
  useEffect(() => {
    if (currentStaff()) return undefined; // the owner's card only
    load();
    window.addEventListener(LOCK_CHANGED_EVENT, load);
    return () => window.removeEventListener(LOCK_CHANGED_EVENT, load);
  }, []);

  if (currentStaff() || !data) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (id) => set({ can: form.can.includes(id) ? form.can.filter((t) => t !== id) : [...form.can, id] });
  const editing = !!form?.id;

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast('Type the staff member\'s name', 'warning'); return; }
    if (!editing || form.pin) {
      if (form.pin.length !== form.length) { toast(`The PIN must be ${form.length} digits`, 'warning'); return; }
      if (form.pin !== form.pin2) { toast('The two PINs do not match', 'warning'); return; }
    }
    if (!form.ownerPin) { toast('Type your own PIN to save', 'warning'); return; }
    setBusy(true);
    try {
      await saveStaffLogin({ id: form.id || undefined, name: form.name, pin: form.pin || undefined, can: cleanTicks(form.can) }, form.ownerPin);
      toast(editing ? `${form.name.trim()} saved` : `${form.name.trim()} can now open the app with their own PIN`, 'success');
      setForm(null);
      load();
    } catch (err) {
      toast(problem(err), 'error');
    } finally { setBusy(false); }
  };

  const remove = async (s) => {
    const pin = await promptAction({
      title: `Remove ${s.name}?`,
      message: `${s.name} can no longer open the app, and phones paired with their PIN are unpaired. Their invoices stay as they are. Type your own PIN to remove them.`,
      inputType: 'password', placeholder: 'Your PIN', confirmLabel: 'Remove',
    });
    if (!pin) return;
    try { await removeStaffLogin(s.id, digits(pin, 8)); toast(`${s.name} removed`, 'success'); load(); } catch (err) { toast(problem(err), 'error'); }
  };

  const pinInput = (label, value, key, n) => (
    <div className="form-group" style={{ margin: 0 }}>
      <label className="form-label">{label}</label>
      <input className="form-input" type="password" inputMode="numeric" autoComplete="new-password" style={{ width: 160 }}
        value={value} maxLength={n} onChange={(e) => set({ [key]: digits(e.target.value, n) })} />
    </div>
  );

  return (
    <div>
      <h3 className="section-title" style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Users size={18} /> Staff logins <HelpButton title="Staff logins" doc="settings#staff-logins" size={16} /></h3>
      <p className="save-note">Saved with its own Save button; each change asks for your PIN.</p>
      <p style={{ ...muted, marginTop: 0 }}>
        Give each staff member their own PIN and tick what they may do. They type their PIN on the lock screen; you keep everything with yours. To switch user, lock the app and type another PIN.
        {' '}On this PC it keeps staff to their work, but it does not stop someone who opens the books folder directly. On a paired phone the app&apos;s server checks every change, but it can still see all the books; and a phone stays whoever last typed a PIN on it.
      </p>
      {!data.pinSet ? (
        <div className="notice notice-warn" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.85rem' }}>
          <span>Set your own PIN first (App lock, above): staff logins work only while the app asks for a PIN.</span>
          <button title="Go to the app lock to set your PIN" type="button" className="btn btn-secondary btn-sm" onClick={openPinCard}>Set your PIN</button>
        </div>
      ) : (
        <>
          {data.staff.length > 0 && (
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 0.75rem', display: 'grid', gap: '0.4rem' }}>
              {data.staff.map((s) => (
                <li key={s.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', padding: '0.5rem 0.7rem', borderRadius: 8, background: 'var(--bg-secondary)', fontSize: '0.85rem' }}>
                  <span style={{ flex: '1 1 240px' }}><b>{s.name}</b><br /><span style={muted}>{tickNames(s.can)}</span></span>
                  <button title={`Change ${s.name}'s name, PIN or ticks`} type="button" className="btn btn-secondary btn-sm" disabled={busy}
                    onClick={() => setForm({ ...NEW, id: s.id, name: s.name, length: s.length === 8 ? 8 : 6, can: cleanTicks(s.can) })}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Pencil size={14} /> Edit</button>
                  <button title={`Stop ${s.name} opening the app`} type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => remove(s)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Trash2 size={14} /> Remove</button>
                </li>
              ))}
            </ul>
          )}
          {!form && (
            <button title="Give a staff member their own PIN" type="button" className="btn btn-secondary" onClick={() => setForm({ ...NEW })}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Plus size={16} /> Add staff</button>
          )}
        </>
      )}
      {form && data.pinSet && (
        <form onSubmit={save} className="settings-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h4 className="settings-row-title">{editing ? `Edit ${form.name || 'staff login'}` : 'Add staff'}</h4>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="staff-name">Name</label>
              <input id="staff-name" className="form-input" maxLength={40} style={{ width: 200 }} value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Digits</label>
              <select className="form-input" value={form.length} onChange={(e) => set({ length: Number(e.target.value), pin: '', pin2: '' })}>
                <option value={6}>6 digits</option>
                <option value={8}>8 digits</option>
              </select>
            </div>
            {pinInput(editing ? 'New PIN (empty: keep it)' : 'Their PIN', form.pin, 'pin', form.length)}
            {pinInput(editing ? 'New PIN again' : 'Their PIN again', form.pin2, 'pin2', form.length)}
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="form-label" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              What they may do
              {PRESETS.map((p) => (
                <button key={p.id} type="button" className="btn btn-secondary btn-sm" onClick={() => set({ can: [...p.ticks] })}
                  title={`Tick only: ${tickNames(p.ticks)}`}>{p.label}</button>
              ))}
            </legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.35rem 1rem', marginTop: '0.4rem' }}>
              {TICKS.map((t) => (
                <label key={t.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.can.includes(t.id)} onChange={() => toggle(t.id)} style={{ width: 16, height: 16 }} />
                  {t.label}
                </label>
              ))}
            </div>
            <p style={{ ...muted, margin: '0.4rem 0 0' }}>Everyone can see the Dashboard. Only you can change the PINs, staff logins, phone access and closing the books.</p>
          </fieldset>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {pinInput('Your own PIN', form.ownerPin, 'ownerPin', 8)}
            <button title="Save this staff login" type="submit" className="btn btn-primary" disabled={busy}>{editing ? 'Save' : 'Add staff'}</button>
            <button title="Close without saving" type="button" className="btn btn-secondary" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
