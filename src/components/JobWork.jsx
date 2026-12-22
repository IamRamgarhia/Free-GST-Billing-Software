// v1.10.90 (#297) - Stock & buying -> Job work: material sent to a vendor for
// processing (data/job-work), a ledger for each vendor, and material clients
// give you for job work (data/client-material). Based on PR #270 by @00Abid
// (its job list, vendor ledger and client material in / out), kept on the
// server. Paying a job is saved as an expense (category Job work), so Profit &
// Loss and Cash & bank count it (utils/jobWork.js).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Wrench, BookOpen, ArrowLeftRight, Plus, Trash2, Edit3, CheckCircle2, PackageCheck } from 'lucide-react';
import { getProfile, getAllExpenses, saveExpense, getAllSuppliers, getAllClients, jobWorkStore, clientMaterialStore } from '../store';
import { belongsToProfile, formatCurrency, localToday } from '../utils';
import { JOB_STATUS, jobMoney, vendorLedger, jobExpense, materialBalances } from '../utils/jobWork';
import PageHeader from './PageHeader';
import ComboInput from './ComboInput';
import PayMoneyModal from './PayMoneyModal';
import TableExport from './TableExport';
import { confirmAction } from './ConfirmModal';
import { toast } from './Toast';

const TABS = [['jobs', 'Jobs', <Wrench key="i" size={14} />], ['ledger', 'Vendor ledger', <BookOpen key="i" size={14} />], ['material', 'Client material', <ArrowLeftRight key="i" size={14} />]];
const day = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN') : '-');
const qtyText = (q, unit) => `${q}${unit ? ` ${unit}` : ''}`;
const emptyJob = () => ({ date: localToday(), challanNo: '', vendorName: '', material: '', qty: '', unit: '', jobCost: '', status: 'at-vendor', returnDate: '', returnQty: '', note: '' });
const emptyMat = () => ({ date: localToday(), clientName: '', direction: 'in', material: '', qty: '', unit: '', note: '' });
const failed = (what) => (err) => { if (err?.status !== 423) toast(`${what}: ${err?.message || 'not saved'}`, 'error'); };
const small = { fontSize: '0.75rem', padding: '0.2rem 0.5rem', whiteSpace: 'nowrap' };

export default function JobWork() {
  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [clients, setClients] = useState([]);
  const [tab, setTab] = useState('jobs');
  const [filter, setFilter] = useState('all');
  const [job, setJob] = useState(emptyJob);
  const [mat, setMat] = useState(emptyMat);
  const [paying, setPaying] = useState(null);

  const load = useCallback(async () => {
    try {
      const [p, js, ms, exps, sups, cls] = await Promise.all([getProfile().catch(() => null), jobWorkStore.all(), clientMaterialStore.all(),
        getAllExpenses(), getAllSuppliers().catch(() => []), getAllClients().catch(() => [])]);
      const mine = (rows) => (rows || []).filter((r) => belongsToProfile(r, p));
      setProfile(p);
      setJobs(mine(js));
      setMaterials(mine(ms));
      setExpenses((exps || []).filter((e) => e.jobWorkId));
      setSuppliers(mine(sups));
      setClients(cls || []);
    } catch {
      toast('Could not load job work', 'error');
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const owner = { ownerGstin: profile?.gstin || '', ownerName: profile?.businessName || '' };

  const saveJob = async (e) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.name.trim().toLowerCase() === job.vendorName.trim().toLowerCase());
    try {
      await jobWorkStore.save({ ...owner, ...job, supplierId: sup?.id || '', returnQty: job.returnQty === '' ? job.qty : job.returnQty });
      toast(job.id ? 'Saved' : 'Job added', 'success');
      setJob(emptyJob());
      load();
    } catch (err) { failed('Not saved')(err); }
  };
  const markReturned = async (j) => {
    try { await jobWorkStore.save({ ...j, status: 'returned', returnDate: localToday() < j.date ? j.date : localToday(), returnQty: j.qty }); load(); } catch (err) { failed('Not saved')(err); }
  };
  const removeJob = async (j) => {
    const paid = jobMoney(j, expenses).paid > 0;
    if (!(await confirmAction({ title: 'Delete this job?', message: paid ? 'What you paid for it stays in Expenses.' : 'It is removed from the vendor ledger.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try { await jobWorkStore.remove(j.id); load(); } catch (err) { failed('Not deleted')(err); }
  };
  const payJob = async ({ amount, date, paymentMode, accountId }) => {
    try {
      await saveExpense(jobExpense({ job: paying, amount, date, paymentMode, accountId, owner: profile }));
      toast(`Paid ${paying.vendorName}`, 'success');
      setPaying(null);
      load();
    } catch (err) { failed('Payment not saved')(err); }
  };
  const saveMat = async (e) => {
    e.preventDefault();
    const client = clients.find((c) => String(c.name || '').trim().toLowerCase() === mat.clientName.trim().toLowerCase());
    try {
      await clientMaterialStore.save({ ...owner, ...mat, clientId: client?.id || '' });
      toast('Saved', 'success');
      setMat({ ...emptyMat(), clientName: mat.clientName, material: mat.material, unit: mat.unit });
      load();
    } catch (err) { failed('Not saved')(err); }
  };
  const removeMat = async (m) => {
    if (!(await confirmAction({ title: 'Delete this entry?', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try { await clientMaterialStore.remove(m.id); load(); } catch (err) { failed('Not deleted')(err); }
  };

  const ledger = useMemo(() => vendorLedger(jobs, expenses), [jobs, expenses]);
  const balances = useMemo(() => materialBalances(materials), [materials]);
  const shown = jobs.filter((j) => filter === 'all' || (filter === 'unpaid' ? jobMoney(j, expenses).unpaid > 0 : j.status === filter));
  const totals = ledger.reduce((t, v) => ({ cost: t.cost + v.cost, unpaid: t.unpaid + v.unpaid, at: t.at + v.atVendor }), { cost: 0, unpaid: 0, at: 0 });
  const vendorNames = [...new Set([...suppliers.map((s) => s.name), ...jobs.map((j) => j.vendorName)].filter(Boolean))];
  const materialNames = [...new Set([...jobs, ...materials].map((r) => r.material).filter(Boolean))];
  const setJ = (k) => (e) => setJob({ ...job, [k]: e.target.value });
  const setM = (k) => (e) => setMat({ ...mat, [k]: e.target.value });

  return (
    <div className="dashboard-container">
      <PageHeader title="Job work" help={{ title: 'Job work', doc: 'job-work' }}
        subtitle="Material sent to vendors for processing, and material clients give you"
        meta={`${totals.at} at vendors · ${formatCurrency(totals.unpaid)} unpaid`} />

      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {TABS.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(id)}>{icon} {label}</button>
        ))}
      </div>

      {tab === 'jobs' && (
        <div className="glass-panel p-4 mb-6">
          <h3 className="section-title">{job.id ? 'Change job' : 'Send material to a vendor'}</h3>
          <form onSubmit={saveJob} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div><label className="form-label" htmlFor="jw-date">Date sent *</label><input id="jw-date" type="date" required className="form-input" value={job.date} onChange={setJ('date')} /></div>
            <div><label className="form-label" htmlFor="jw-challan">Challan no.</label><input id="jw-challan" className="form-input" maxLength={40} value={job.challanNo} onChange={setJ('challanNo')} /></div>
            <div><label className="form-label" htmlFor="jw-vendor">Vendor *</label><ComboInput id="jw-vendor" className="form-input" required maxLength={200} options={vendorNames} listLabel="Suppliers" value={job.vendorName} onChange={setJ('vendorName')} /></div>
            <div><label className="form-label" htmlFor="jw-material">Material *</label><ComboInput id="jw-material" className="form-input" required maxLength={200} options={materialNames} value={job.material} onChange={setJ('material')} placeholder="MS sheets for powder coating" /></div>
            <div><label className="form-label" htmlFor="jw-qty">Qty *</label><input id="jw-qty" type="number" min="0" step="any" required className="form-input" value={job.qty} onChange={setJ('qty')} /></div>
            <div><label className="form-label" htmlFor="jw-unit">Unit</label><input id="jw-unit" className="form-input" maxLength={20} value={job.unit} onChange={setJ('unit')} placeholder="kg, pcs" /></div>
            <div><label className="form-label" htmlFor="jw-cost">Job cost</label><input id="jw-cost" type="number" min="0" step="any" className="form-input" value={job.jobCost} onChange={setJ('jobCost')} /></div>
            {job.id && (
              <div><label className="form-label" htmlFor="jw-status">Status</label>
                <select id="jw-status" className="form-input" value={job.status} onChange={(e) => setJob({ ...job, status: e.target.value, returnDate: job.returnDate || localToday() })}>
                  {JOB_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></div>
            )}
            {job.status === 'returned' && <>
              <div><label className="form-label" htmlFor="jw-rdate">Return date *</label><input id="jw-rdate" type="date" required className="form-input" value={job.returnDate} onChange={setJ('returnDate')} /></div>
              <div><label className="form-label" htmlFor="jw-rqty">Qty returned</label><input id="jw-rqty" type="number" min="0" step="any" className="form-input" value={job.returnQty} onChange={setJ('returnQty')} /></div>
            </>}
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="submit" className="btn btn-primary">{job.id ? 'Save' : <><Plus size={14} /> Add</>}</button>
              {job.id && <button type="button" className="btn btn-secondary" onClick={() => setJob(emptyJob())}>Cancel</button>}
            </div>
          </form>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', margin: '1rem 0 0.5rem' }}>
            {[['all', 'All'], ['at-vendor', 'At vendor'], ['returned', 'Returned'], ['unpaid', 'Unpaid']].map(([v, l]) => (
              <button key={v} type="button" className={`btn ${filter === v ? 'btn-primary' : 'btn-secondary'}`} style={small} onClick={() => setFilter(v)}>{l}</button>
            ))}
          </div>
          {shown.length === 0 ? <p className="text-muted">{jobs.length ? 'No jobs match.' : 'No job work yet.'}</p> : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Date</th><th>Challan</th><th>Vendor</th><th>Material</th><th className="col-right">Qty</th><th>Status</th><th className="col-right">Cost</th><th>Payment</th><th className="col-center">Actions</th></tr></thead>
                <tbody>
                  {shown.map((j) => {
                    const m = jobMoney(j, expenses);
                    return (
                      <tr key={j.id}>
                        <td>{day(j.date)}</td>
                        <td>{j.challanNo || '-'}</td>
                        <td><strong>{j.vendorName}</strong></td>
                        <td>{j.material}</td>
                        <td className="col-right">{qtyText(j.qty, j.unit)}</td>
                        <td>{j.status === 'returned' ? `Returned ${day(j.returnDate)}, ${qtyText(j.returnQty, j.unit)}` : 'At vendor'}</td>
                        <td className="col-right">{formatCurrency(m.cost)}</td>
                        <td>{m.cost === 0 ? '-' : m.unpaid > 0 ? <span style={{ color: 'var(--warn-text)', fontWeight: 600 }}>{m.paid > 0 ? `${formatCurrency(m.unpaid)} due` : 'Unpaid'}</span> : <span className="text-muted">Paid</span>}</td>
                        <td className="col-center">
                          <div className="table-actions">
                            {j.status !== 'returned' && <button type="button" className="icon-btn icon-btn-green" onClick={() => markReturned(j)} title="Mark returned today (all of it)" aria-label="Mark returned"><PackageCheck size={15} /></button>}
                            {m.unpaid > 0 && <button type="button" className="icon-btn icon-btn-green" onClick={() => setPaying(j)} title="Mark paid" aria-label="Mark paid"><CheckCircle2 size={15} /></button>}
                            <button type="button" className="icon-btn icon-btn-blue" onClick={() => setJob({ ...emptyJob(), ...j, qty: String(j.qty), jobCost: String(j.jobCost), returnQty: String(j.returnQty || ''), returnDate: j.returnDate || '' })} title="Edit" aria-label="Edit job"><Edit3 size={15} /></button>
                            <button type="button" className="icon-btn" onClick={() => removeJob(j)} title="Delete" aria-label="Delete job"><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="glass-panel p-4 mb-6">
          {ledger.length === 0 ? <p className="text-muted">No job work yet.</p> : (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                <TableExport title="Job work: vendor ledger" filename="Job-work-vendors" subtitle={profile?.businessName || ''}
                  headers={['Vendor', 'Material', 'Unit', 'Sent', 'Returned', 'At vendor', 'Job cost', 'Paid', 'Unpaid']}
                  rows={ledger.flatMap((v) => v.materials.map((m, i) => [v.vendor, m.material, m.unit, m.sent, m.returned, m.pending, i ? '' : v.cost, i ? '' : v.paid, i ? '' : v.unpaid]))} />
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Vendor</th><th>Material</th><th className="col-right">Sent</th><th className="col-right">Returned</th><th className="col-right">At vendor</th><th className="col-right">Job cost</th><th className="col-right">Paid</th><th className="col-right">Unpaid</th></tr></thead>
                  <tbody>
                    {ledger.map((v) => v.materials.map((m, i) => (
                      <tr key={`${v.vendor}|${m.material}|${m.unit}`}>
                        <td>{i ? '' : <strong>{v.vendor}</strong>}</td>
                        <td>{m.material}</td>
                        <td className="col-right">{qtyText(m.sent, m.unit)}</td>
                        <td className="col-right">{qtyText(m.returned, m.unit)}</td>
                        <td className="col-right">{m.pending ? <strong>{qtyText(m.pending, m.unit)}</strong> : '0'}</td>
                        <td className="col-right">{i ? '' : formatCurrency(v.cost)}</td>
                        <td className="col-right">{i ? '' : formatCurrency(v.paid)}</td>
                        <td className="col-right">{i ? '' : v.unpaid > 0 ? <strong style={{ color: 'var(--warn-text)' }}>{formatCurrency(v.unpaid)}</strong> : formatCurrency(0)}</td>
                      </tr>
                    )))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'material' && (
        <div className="glass-panel p-4 mb-6">
          <h3 className="section-title">Material from clients</h3>
          <p className="text-muted" style={{ fontSize: '0.8rem' }}>Material a client gives you to work on (In) and what you give back (Out). Invoices do not change it.</p>
          <form onSubmit={saveMat} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div><label className="form-label" htmlFor="cm-date">Date *</label><input id="cm-date" type="date" required className="form-input" value={mat.date} onChange={setM('date')} /></div>
            <div><label className="form-label" htmlFor="cm-client">Client *</label><ComboInput id="cm-client" className="form-input" required maxLength={200} options={clients.map((c) => c.name).filter(Boolean)} listLabel="Clients" value={mat.clientName} onChange={setM('clientName')} /></div>
            <div><label className="form-label" htmlFor="cm-dir">In or out</label>
              <select id="cm-dir" className="form-input" value={mat.direction} onChange={setM('direction')}><option value="in">In (received)</option><option value="out">Out (returned)</option></select></div>
            <div><label className="form-label" htmlFor="cm-material">Material *</label><ComboInput id="cm-material" className="form-input" required maxLength={200} options={materialNames} value={mat.material} onChange={setM('material')} /></div>
            <div><label className="form-label" htmlFor="cm-qty">Qty *</label><input id="cm-qty" type="number" min="0" step="any" required className="form-input" value={mat.qty} onChange={setM('qty')} /></div>
            <div><label className="form-label" htmlFor="cm-unit">Unit</label><input id="cm-unit" className="form-input" maxLength={20} value={mat.unit} onChange={setM('unit')} /></div>
            <div><label className="form-label" htmlFor="cm-note">Note</label><input id="cm-note" className="form-input" maxLength={300} value={mat.note} onChange={setM('note')} /></div>
            <button type="submit" className="btn btn-primary"><Plus size={14} /> Add</button>
          </form>
          {balances.length > 0 && (
            <>
              <h4 style={{ margin: '1rem 0 0.5rem' }}>Balance with you</h4>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Client</th><th>Material</th><th className="col-right">In</th><th className="col-right">Out</th><th className="col-right">Balance</th></tr></thead>
                  <tbody>
                    {balances.map((b) => (
                      <tr key={`${b.clientName}|${b.material}|${b.unit}`}>
                        <td><strong>{b.clientName}</strong></td><td>{b.material}</td>
                        <td className="col-right">{qtyText(b.in, b.unit)}</td><td className="col-right">{qtyText(b.out, b.unit)}</td>
                        <td className="col-right"><strong style={b.balance < 0 ? { color: 'var(--danger)' } : undefined}>{qtyText(b.balance, b.unit)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h4 style={{ margin: '1rem 0 0.5rem' }}>Entries</h4>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Date</th><th>Client</th><th>In or out</th><th>Material</th><th className="col-right">Qty</th><th>Note</th><th></th></tr></thead>
                  <tbody>
                    {materials.map((m) => (
                      <tr key={m.id}>
                        <td>{day(m.date)}</td><td>{m.clientName}</td><td>{m.direction === 'in' ? 'In' : 'Out'}</td><td>{m.material}</td>
                        <td className="col-right">{qtyText(m.qty, m.unit)}</td><td className="text-muted">{m.note || '-'}</td>
                        <td><button type="button" className="icon-btn" onClick={() => removeMat(m)} title="Delete" aria-label="Delete entry"><Trash2 size={14} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {paying && (
        <PayMoneyModal title={`Pay ${paying.vendorName}`}
          info={`Job work: ${paying.material}${paying.challanNo ? `, challan ${paying.challanNo}` : ''}. Cost ${formatCurrency(paying.jobCost)}, already paid ${formatCurrency(jobMoney(paying, expenses).paid)}.`}
          amount={jobMoney(paying, expenses).unpaid} onPay={payJob} onClose={() => setPaying(null)} />
      )}
    </div>
  );
}
