import { useState, useEffect, useMemo } from 'react';
import { Wrench, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../utils';
import { toast } from './Toast';

const STORAGE_KEY = 'gst_job_work_v1';

function loadJobs() {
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

export default function JobWorkTracker() {
  const [jobs, setJobs] = useState(loadJobs);
  const [filter, setFilter] = useState('all'); // 'all' | 'At Vendor' | 'Returned'
  const [form, setForm] = useState({
    vendor: '',
    material: '',
    qty: '',
    challanNo: '',
    sentDate: new Date().toISOString().slice(0, 10),
    cost: '',
    notes: '',
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
    } catch {
      // ignore
    }
  }, [jobs]);

  const addJob = (e) => {
    e.preventDefault();
    if (!form.vendor.trim() || !form.material.trim()) {
      toast('Enter vendor name and material sent.', 'error');
      return;
    }
    const entry = {
      id: `jw_${Date.now()}`,
      vendor: form.vendor.trim(),
      material: form.material.trim(),
      qty: form.qty.trim() || '1',
      challanNo: form.challanNo.trim(),
      sentDate: form.sentDate || new Date().toISOString().slice(0, 10),
      cost: Number(form.cost) || 0,
      notes: form.notes.trim(),
      status: 'At Vendor',
      returnedDate: '',
    };
    setJobs((prev) => [entry, ...prev]);
    setForm({ vendor: '', material: '', qty: '', challanNo: '', sentDate: new Date().toISOString().slice(0, 10), cost: '', notes: '' });
    toast('Job work entry added.');
  };

  const toggleStatus = (id) => {
    const today = new Date().toISOString().slice(0, 10);
    setJobs((prev) => prev.map((j) => (
      j.id === id
        ? { ...j, status: j.status === 'At Vendor' ? 'Returned' : 'At Vendor', returnedDate: j.status === 'At Vendor' ? today : '' }
        : j
    )));
  };

  const removeJob = (id) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const filtered = useMemo(
    () => (filter === 'all' ? jobs : jobs.filter((j) => j.status === filter)),
    [jobs, filter],
  );

  const totalAtVendor = jobs.filter((j) => j.status === 'At Vendor').length;
  const totalCost = jobs.reduce((s, j) => s + (Number(j.cost) || 0), 0);

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h2 className="page-title" style={{ margin: 0 }}>
          <Wrench size={20} style={{ verticalAlign: '-3px', marginRight: '0.4rem' }} />
          Job Work &amp; Outsourcing Tracker
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span className="badge">At Vendor: {totalAtVendor}</span>
          <span className="badge">Total Job Cost: {formatCurrency(totalCost)}</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3 className="section-title">Send Material for Job Work (e.g. Powder Coating)</h3>
        <form onSubmit={addJob} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
          <div>
            <label className="form-label">Vendor Name *</label>
            <input className="form-input" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} placeholder="e.g. ABC Powder Coaters" />
          </div>
          <div>
            <label className="form-label">Material / Item *</label>
            <input className="form-input" value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} placeholder="e.g. MS Frames" />
          </div>
          <div>
            <label className="form-label">Qty / Weight</label>
            <input className="form-input" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} placeholder="e.g. 50 Pcs" />
          </div>
          <div>
            <label className="form-label">Challan No.</label>
            <input className="form-input" value={form.challanNo} onChange={(e) => setForm({ ...form, challanNo: e.target.value })} placeholder="e.g. DC-012" />
          </div>
          <div>
            <label className="form-label">Sent Date</label>
            <input type="date" className="form-input" value={form.sentDate} onChange={(e) => setForm({ ...form, sentDate: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Job Cost</label>
            <input type="number" min="0" className="form-input" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="e.g. 2500" />
          </div>
          <button type="submit" className="btn btn-primary"><Plus size={14} /> Add Entry</button>
        </form>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.75rem' }}>
          {['all', 'At Vendor', 'Returned'].map((f) => (
            <button key={f} type="button" className={`btn ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.7rem' }} onClick={() => setFilter(f)}>
              {f === 'all' ? `All (${jobs.length})` : f}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-muted">No job work entries yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Sent Date</th>
                <th>Vendor</th>
                <th>Material</th>
                <th>Qty</th>
                <th>Challan</th>
                <th className="col-right">Job Cost</th>
                <th className="col-center">Status</th>
                <th className="col-center">Remove</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j) => (
                <tr key={j.id}>
                  <td>{j.sentDate}</td>
                  <td><strong>{j.vendor}</strong></td>
                  <td>{j.material}</td>
                  <td>{j.qty}</td>
                  <td>{j.challanNo || '-'}</td>
                  <td className="col-right">{formatCurrency(j.cost)}</td>
                  <td className="col-center">
                    <button type="button" className={`btn ${j.status === 'Returned' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem' }} onClick={() => toggleStatus(j.id)}>
                      <CheckCircle2 size={13} /> {j.status}
                    </button>
                  </td>
                  <td className="col-center">
                    <button type="button" className="icon-btn" onClick={() => removeJob(j.id)} title="Remove"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
