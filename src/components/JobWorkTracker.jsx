import { useState, useEffect, useMemo } from 'react';
import { Wrench, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../utils';
import { getAllSuppliers } from '../store';
import { toast } from './Toast';
import PageHeader from './PageHeader';
import ComboInput from './ComboInput';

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

function fmtDate(d) {
  if (!d) return '-';
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : d;
}

export default function JobWorkTracker() {
  const [jobs, setJobs] = useState(loadJobs);
  const [suppliers, setSuppliers] = useState([]);
  const [viewMode, setViewMode] = useState('entries'); // 'entries' | 'ledger'
  const [expandedVendor, setExpandedVendor] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'At Vendor' | 'Returned'

  useEffect(() => {
    getAllSuppliers().then((list) => setSuppliers(Array.isArray(list) ? list : [])).catch(() => {});
  }, []);
  const [form, setForm] = useState({
    vendor: '',
    material: '',
    qty: '',
    challanNo: '',
    sentDate: new Date().toISOString().slice(0, 10),
    cost: '',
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
      status: 'At Vendor',
      returnedDate: '',
    };
    setJobs((prev) => [entry, ...prev]);
    setForm({ vendor: '', material: '', qty: '', challanNo: '', sentDate: new Date().toISOString().slice(0, 10), cost: '' });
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

  const togglePaid = (id) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, paid: !j.paid } : j)));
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
  const unpaidCost = jobs.filter((j) => !j.paid).reduce((s, j) => s + (Number(j.cost) || 0), 0);

  const vendorLedger = useMemo(() => {
    const map = new Map();
    for (const j of jobs) {
      const name = (j.vendor || '').trim() || 'Unknown';
      if (!map.has(name)) map.set(name, { vendor: name, count: 0, atVendor: 0, total: 0, paid: 0, unpaid: 0 });
      const row = map.get(name);
      const c = Number(j.cost) || 0;
      row.count += 1;
      if (j.status === 'At Vendor') row.atVendor += 1;
      row.total += c;
      if (j.paid) row.paid += c;
      else row.unpaid += c;
    }
    return [...map.values()].sort((a, b) => b.unpaid - a.unpaid || a.vendor.localeCompare(b.vendor));
  }, [jobs]);

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Job Work & Outsourcing"
        subtitle={`At Vendor: ${totalAtVendor} · Total Cost: ${formatCurrency(totalCost)} · Unpaid Cash: ${formatCurrency(unpaidCost)}`}
        primary={
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button type="button" className={`btn ${viewMode === 'entries' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setViewMode('entries')}>
              Job Work Entries
            </button>
            <button type="button" className={`btn ${viewMode === 'ledger' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setViewMode('ledger')}>
              Vendor Ledger ({vendorLedger.length})
            </button>
          </div>
        }
      />

      {viewMode === 'ledger' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {vendorLedger.length === 0 ? (
            <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem' }}>
              <p className="text-muted">No vendor job work entries yet.</p>
            </div>
          ) : (
            vendorLedger.map((v) => {
              const isOpen = expandedVendor === v.vendor;
              const vendorJobs = jobs.filter((j) => ((j.vendor || '').trim() || 'Unknown') === v.vendor);
              return (
                <div key={v.vendor} className="glass-panel" style={{ padding: '1rem 1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', cursor: 'pointer' }}
                    onClick={() => setExpandedVendor(isOpen ? null : v.vendor)}>
                    <div>
                      <strong style={{ fontSize: '1rem' }}>{v.vendor}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {v.count} job(s) · {v.atVendor} at vendor
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL</div>
                        <strong>{formatCurrency(v.total)}</strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>PAID</div>
                        <strong style={{ color: 'var(--success, #16a34a)' }}>{formatCurrency(v.paid)}</strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>UNPAID</div>
                        <strong style={{ color: 'var(--danger, #dc2626)' }}>{formatCurrency(v.unpaid)}</strong>
                      </div>
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '0.25rem 0.6rem' }}>
                        {isOpen ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="table-scroll" style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Material</th>
                            <th>Qty</th>
                            <th>Challan</th>
                            <th className="col-right">Cost</th>
                            <th className="col-center">Cash</th>
                            <th className="col-center">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vendorJobs.map((j) => (
                            <tr key={j.id}>
                              <td>{fmtDate(j.sentDate)}</td>
                              <td>{j.material}</td>
                              <td>{j.qty}</td>
                              <td>{j.challanNo || '-'}</td>
                              <td className="col-right">{formatCurrency(j.cost)}</td>
                              <td className="col-center">
                                <button type="button" className={`btn ${j.paid ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem' }} onClick={() => togglePaid(j.id)}>
                                  {j.paid ? 'Paid' : 'Unpaid'}
                                </button>
                              </td>
                              <td className="col-center">
                                <button type="button" className={`btn ${j.status === 'Returned' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem' }} onClick={() => toggleStatus(j.id)}>
                                  <CheckCircle2 size={13} /> {j.status}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <>

      <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <h3 className="section-title"><Wrench size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />Send Material for Job Work</h3>
        <form onSubmit={addJob} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
          <div>
            <label className="form-label" htmlFor="jobwork-vendor">Vendor Name *</label>
            <ComboInput
              id="jobwork-vendor"
              type="text"
              className="form-input"
              options={suppliers.map((s) => s.name).filter(Boolean)}
              listLabel="Suppliers"
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              placeholder="Select or type vendor"
            />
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

      <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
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
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sent Date</th>
                  <th>Vendor</th>
                  <th>Material</th>
                  <th>Qty</th>
                  <th>Challan</th>
                  <th className="col-right">Job Cost</th>
                  <th className="col-center">Cash</th>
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
                      <button type="button" className={`btn ${j.paid ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem' }} onClick={() => togglePaid(j.id)}>
                        {j.paid ? 'Paid' : 'Unpaid'}
                      </button>
                    </td>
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
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
