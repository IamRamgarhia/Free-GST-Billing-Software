import { useState, useEffect, useCallback } from 'react';
import { LogOut, KeyRound, UserPlus, Trash2, Database, Download } from 'lucide-react';
import { authFetch, getWebUser, notifyAuthRequired } from '../utils/authSession';
import { TICKS, PRESETS } from '../utils/staffAccess';
import { toast } from './Toast';

export default function WebUsersSettings() {
  const me = getWebUser();
  const [users, setUsers] = useState([]);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', can: ['sell'] });
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!me?.isOwner) return;
    const res = await authFetch('/api/auth/users');
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }, [me?.isOwner]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const signOut = async () => {
    await authFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    notifyAuthRequired();
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/auth/change-password', { method: 'POST', body: JSON.stringify(pwForm) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast(data.error || 'Could not change password', 'error'); return; }
      setPwForm({ currentPassword: '', newPassword: '' });
      toast('Password updated. Other sessions were signed out.', 'success');
    } finally { setBusy(false); }
  };

  const addUser = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/auth/users', { method: 'POST', body: JSON.stringify(newUser) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast(data.error || 'Could not create user', 'error'); return; }
      setNewUser({ name: '', email: '', password: '', can: ['sell'] });
      toast('Staff account created.', 'success');
      loadUsers();
    } finally { setBusy(false); }
  };

  const removeUser = async (id) => {
    const res = await authFetch(`/api/auth/users/${id}`, { method: 'DELETE' });
    if (res.ok) { toast('User removed.', 'success'); loadUsers(); }
    else { const d = await res.json().catch(() => ({})); toast(d.error || 'Could not remove user', 'error'); }
  };

  const toggleTick = (tickId) => {
    setNewUser((u) => ({
      ...u,
      can: u.can.includes(tickId) ? u.can.filter((t) => t !== tickId) : [...u.can, tickId],
    }));
  };

  const downloadSqlFile = async (url, fallbackName) => {
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast(d.error || 'Could not download SQL file', 'error');
        return;
      }
      const disp = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(disp);
      const fileName = match ? match[1] : fallbackName;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      toast(`Downloaded ${fileName}`, 'success');
    } catch {
      toast('Failed to download SQL file', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 600 }}>{me?.name} ({me?.role})</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{me?.email}</div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={signOut}><LogOut size={15} /> Sign out</button>
      </div>

      <form className="card" onSubmit={changePassword} style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><KeyRound size={16} /> Change password</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.65rem' }}>
          <input type="password" required placeholder="Current password" value={pwForm.currentPassword} onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))} />
          <input type="password" required minLength={8} placeholder="New password (8+ chars)" value={pwForm.newPassword} onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))} />
        </div>
        <div><button type="submit" className="btn btn-primary" disabled={busy}>Update password</button></div>
      </form>

      {me?.isOwner && (
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><UserPlus size={16} /> Staff accounts</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {users.map((u) => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{u.name} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>({u.role})</span></div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{u.email}</div>
                </div>
                {u.role !== 'owner' && (
                  <button type="button" className="btn btn-secondary" onClick={() => removeUser(u.id)} title="Remove user"><Trash2 size={14} /></button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={addUser} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid var(--border)', paddingTop: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
              <input type="text" required placeholder="Staff name" value={newUser.name} onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))} />
              <input type="email" required placeholder="Staff email" value={newUser.email} onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))} />
              <input type="password" required minLength={8} placeholder="Password (8+ chars)" value={newUser.password} onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <button key={p.id} type="button" className="btn btn-secondary" onClick={() => setNewUser((u) => ({ ...u, can: [...p.ticks] }))}>
                  Preset: {p.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.4rem', fontSize: '0.85rem' }}>
              {TICKS.map((t) => (
                <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <input type="checkbox" checked={newUser.can.includes(t.id)} onChange={() => toggleTick(t.id)} />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>
            <div><button type="submit" className="btn btn-primary" disabled={busy}>Add staff account</button></div>
          </form>
        </div>
      )}

      {(me?.isOwner || me?.can?.includes('backups')) && (
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Database size={16} /> MySQL Database &amp; SQL Export</h4>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Download the empty schema to set up MySQL / phpMyAdmin manually, or export a full <code>.sql</code> backup (structure + your workspace data).
          </p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => downloadSqlFile('/api/schema/sql', 'gst_billing_schema.sql')}>
              <Download size={15} /> Download Empty Schema (.sql)
            </button>
            {me?.isOwner && (
              <button type="button" className="btn btn-primary" onClick={() => downloadSqlFile('/api/export/sql', 'gst_billing_backup.sql')}>
                <Download size={15} /> Export Full Backup (.sql)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
