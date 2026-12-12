import { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, Download } from 'lucide-react';
import { toast } from './Toast';

const STORAGE_KEY = 'gst_job_work_v1';

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore
  }
  return [];
}

function fmtDate(d) {
  if (!d) return '-';
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : d;
}

export default function ClientMaterialLedger({ clientName }) {
  const [allJobs, setAllJobs] = useState(loadAll);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ material: '', unit: 'Kgs', inQty: '', outQty: '', date: new Date().toISOString().slice(0, 10), notes: '' });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allJobs));
    } catch {
      // ignore
    }
  }, [allJobs]);

  const key = (clientName || '').trim().toLowerCase();
  const rows = useMemo(
    () => allJobs.filter((j) => (j.vendor || '').trim().toLowerCase() === key),
    [allJobs, key],
  );

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const r of rows) {
      totalIn += Number(r.inQty) || 0;
      totalOut += Number(r.outQty) || 0;
    }
    return { totalIn, totalOut, balance: totalIn - totalOut };
  }, [rows]);

  const addEntry = (e) => {
    e.preventDefault();
    if (!form.material.trim()) {
      toast('Enter material name.', 'error');
      return;
    }
    const entry = {
      id: `jw_${Date.now()}`,
      vendor: clientName.trim(),
      material: form.material.trim(),
      unit: form.unit.trim() || 'Kgs',
      inQty: Number(form.inQty) || 0,
      outQty: Number(form.outQty) || 0,
      sentDate: form.date || new Date().toISOString().slice(0, 10),
      notes: form.notes.trim(),
      cost: 0,
    };
    setAllJobs((prev) => [entry, ...prev]);
    setForm({ material: '', unit: form.unit, inQty: '', outQty: '', date: new Date().toISOString().slice(0, 10), notes: '' });
    toast('Material entry added.');
  };

  const setOutQty = (id, val) => {
    const num = Math.max(0, Number(val) || 0);
    setAllJobs((prev) => prev.map((j) => (j.id === id ? { ...j, outQty: num } : j)));
  };

  const removeEntry = (id) => {
    setAllJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const exportCsv = () => {
    const header = ['Date', 'Client', 'Material', 'Unit', 'In', 'Out', 'Balance', 'Notes', 'Out Log'];
    const lines = [header.join(',')];
    for (const r of rows) {
      const inQ = Number(r.inQty) || 0;
      const outQ = Number(r.outQty) || 0;
      lines.push([
        fmtDate(r.sentDate),
        `"${(clientName || '').replace(/"/g, '""')}"`,
        `"${(r.material || '').replace(/"/g, '""')}"`,
        `"${(r.unit || 'Kgs').replace(/"/g, '""')}"`,
        inQ,
        outQ,
        inQ - outQ,
        `"${(r.notes || '').replace(/"/g, '""')}"`,
        `"${(r.outLog || '').replace(/"/g, '""')}"`,
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(clientName || 'client').replace(/[^a-z0-9]/gi, '_')}-material-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (rows.length === 0 && !open) {
    return (
      <div style={{ marginTop: '0.75rem', padding: '0.65rem 1.25rem', borderTop: '1px solid var(--border)' }}>
        <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }} onClick={() => setOpen(true)}>
          <Plus size={13} /> Material In / Out (Job Work)
        </button>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '0.75rem', padding: '0.85rem 1.25rem', borderTop: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <strong style={{ fontSize: '0.88rem' }}>Material In / Out (Job Work)</strong>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span>In: <strong>{totals.totalIn}</strong> · Out: <strong>{totals.totalOut}</strong> · Balance: <strong>{totals.balance}</strong></span>
          {rows.length > 0 && (
            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }} onClick={exportCsv}>
              <Download size={12} /> CSV
            </button>
          )}
        </span>
      </div>

      <form onSubmit={addEntry} style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.6rem', alignItems: 'center' }}>
        <input className="form-input" style={{ flex: '1 1 120px', fontSize: '0.8rem' }} value={form.material}
          onChange={(e) => setForm({ ...form, material: e.target.value })} placeholder="Material (e.g. Buffing)" />
        <input className="form-input" style={{ width: 65, fontSize: '0.8rem' }} value={form.unit}
          onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="Kgs" />
        <input type="number" min="0" step="any" className="form-input" style={{ width: 75, fontSize: '0.8rem' }} value={form.inQty}
          onChange={(e) => setForm({ ...form, inQty: e.target.value })} placeholder="In" />
        <input type="number" min="0" step="any" className="form-input" style={{ width: 75, fontSize: '0.8rem' }} value={form.outQty}
          onChange={(e) => setForm({ ...form, outQty: e.target.value })} placeholder="Out" />
        <input type="date" className="form-input" style={{ width: 'auto', fontSize: '0.8rem' }} value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <input className="form-input" style={{ flex: '1 1 110px', fontSize: '0.8rem' }} value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes / Ref" />
        <button type="submit" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.35rem 0.65rem' }}>
          <Plus size={13} /> Add
        </button>
      </form>

      {rows.length > 0 && (
        <div className="table-scroll">
          <table className="data-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Material</th>
                <th>Notes</th>
                <th className="col-right">In</th>
                <th className="col-right">Out</th>
                <th className="col-right">Balance</th>
                <th className="col-center">Remove</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const inQ = Number(r.inQty) || 0;
                const outQ = Number(r.outQty) || 0;
                const unit = r.unit || 'Kgs';
                const exportCsv = () => {
    const header = ['Date', 'Client', 'Material', 'Unit', 'In', 'Out', 'Balance', 'Notes', 'Out Log'];
    const lines = [header.join(',')];
    for (const r of rows) {
      const inQ = Number(r.inQty) || 0;
      const outQ = Number(r.outQty) || 0;
      lines.push([
        fmtDate(r.sentDate),
        `"${(clientName || '').replace(/"/g, '""')}"`,
        `"${(r.material || '').replace(/"/g, '""')}"`,
        `"${(r.unit || 'Kgs').replace(/"/g, '""')}"`,
        inQ,
        outQ,
        inQ - outQ,
        `"${(r.notes || '').replace(/"/g, '""')}"`,
        `"${(r.outLog || '').replace(/"/g, '""')}"`,
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(clientName || 'client').replace(/[^a-z0-9]/gi, '_')}-material-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (rows.length === 0 && !open) {
    return (
      <div style={{ marginTop: '0.75rem', padding: '0.65rem 1.25rem', borderTop: '1px solid var(--border)' }}>
        <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }} onClick={() => setOpen(true)}>
          <Plus size={13} /> Material In / Out (Job Work)
        </button>
      </div>
    );
  }

  return (
                  <tr key={r.id}>
                    <td>{fmtDate(r.sentDate)}</td>
                    <td>{r.material}</td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.notes || '-'}</td>
                    <td className="col-right">{inQ} {unit}</td>
                    <td className="col-right">
                      {outQ} {unit}
                      {r.outLog && r.outLog.split(', ').map((entry, idx) => (
                        <div key={idx} style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {entry.replace(/^(\d{4})-(\d{2})-(\d{2})/, (_, y, m, d) => `${Number(d)}/${Number(m)}/${y}`)}
                        </div>
                      ))}
                    </td>
                    <td className="col-right"><strong>{inQ - outQ} {unit}</strong></td>
                    <td className="col-center">
                      <button type="button" className="icon-btn" onClick={() => removeEntry(r.id)} title="Remove"><Trash2 size={13} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
