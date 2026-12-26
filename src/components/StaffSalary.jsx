// v1.10.90 (#298) - Money & reports -> Staff & salary: staff, attendance for the
// month, salary advances and the salary sheet. Based on PR #270 by @00Abid
// (its attendance colours, "Mark today present", "Mark whole month present"
// and salary sheet), kept on the server: data/staff, data/attendance. Money
// given is saved as an expense (category Salary & Wages), so Profit & Loss,
// Cash & bank and the balance sheet count it (utils/staffSalary.js).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckSquare, IndianRupee, Plus, Trash2, Edit3, Users, Wallet } from 'lucide-react';
import { getProfile, getAllExpenses, saveExpense, deleteExpense, staffStore, attendanceStore } from '../store';
import { belongsToProfile, formatCurrency, localToday } from '../utils';
import {
  DAY_MARKS, SALARY_FORMULA, attendanceId, countDays, dayKey, daysInMonth, monthLabel, salaryFor,
  advancesOf, workDays, staffExpense, SALARY_SHEET_HEADERS, salarySheetRows,
} from '../utils/staffSalary';
import PageHeader from './PageHeader';
import TableExport from './TableExport';
import PayMoneyModal from './PayMoneyModal';
import HelpButton from './HelpButton';
import { confirmAction } from './ConfirmModal';
import { toast } from './Toast';

const MARK_STYLE = {
  P: { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' },
  H: { background: 'var(--warn-bg, #fef08a)', color: 'var(--warn-text, #854d0e)' },
  L: { background: 'var(--danger-light, #fee2e2)', color: 'var(--danger, #991b1b)' },
  O: { background: 'var(--info-bg, #e0f2fe)', color: 'var(--info-text, #075985)' },
};
const CYCLE = ['', 'P', 'H', 'L', 'O'];
const MARK_NAME = Object.fromEntries(DAY_MARKS);
const TABS = [['attendance', 'Attendance', <CalendarCheck key="i" size={14} />], ['salary', 'Salary sheet', <IndianRupee key="i" size={14} />], ['advances', 'Advances', <Wallet key="i" size={14} />], ['staff', 'Staff', <Users key="i" size={14} />]];
const EMPTY_STAFF = { name: '', role: '', phone: '', salary: '', joinedOn: '', active: true };
// A 423 (books closed) is explained once by App.jsx; anything else here.
const failed = (what) => (err) => { if (err?.status !== 423) toast(`${what}: ${err?.message || 'not saved'}`, 'error'); };

export default function StaffSalary() {
  const [profile, setProfile] = useState(null);
  const [staff, setStaff] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [expenses, setExpenses] = useState([]);
  const [tab, setTab] = useState('attendance');
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const [form, setForm] = useState(EMPTY_STAFF);
  const [editingId, setEditingId] = useState(null);
  const [paying, setPaying] = useState(null); // { kind: 'salary', staff, amount } | { kind: 'advance' }
  const [advance, setAdvance] = useState({ staffId: '', month: '', note: '' });

  const load = useCallback(async () => {
    try {
      const [p, people, att, exps] = await Promise.all([getProfile().catch(() => null), staffStore.all(), attendanceStore.all(), getAllExpenses()]);
      const mine = (people || []).filter((s) => belongsToProfile(s, p));
      const ids = new Set(mine.map((s) => s.id));
      setProfile(p);
      setStaff(mine.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
      setAttendance(Object.fromEntries((att || []).filter((a) => ids.has(a.staffId)).map((a) => [a.id, a])));
      setExpenses((exps || []).filter((e) => e.staffId && ids.has(e.staffId)));
    } catch {
      toast('Could not load your staff', 'error');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const active = staff.filter((s) => s.active !== false);
  const daysOf = (staffId, m = month) => attendance[attendanceId(staffId, m)]?.days || {};
  const owner = profile ? { gstin: profile.gstin, businessName: profile.businessName } : null;

  // Saves one person's month; the screen changes at once and goes back if the save fails.
  const saveDays = async (staffId, m, days) => {
    const id = attendanceId(staffId, m);
    const before = attendance[id];
    setAttendance((all) => ({ ...all, [id]: { id, staffId, month: m, days } }));
    try {
      await attendanceStore.save({ staffId, month: m, days });
    } catch (err) {
      setAttendance((all) => ({ ...all, [id]: before }));
      failed('Attendance not saved')(err);
    }
  };
  const cycleDay = (s, d) => {
    const days = daysOf(s.id);
    const next = CYCLE[(CYCLE.indexOf(days[d] || '') + 1) % CYCLE.length];
    saveDays(s.id, month, { ...days, [d]: next });
  };
  const markMonth = (s) => {
    const days = { ...daysOf(s.id) };
    for (const d of workDays(month, s.joinedOn)) if (!days[d]) days[d] = 'P';
    saveDays(s.id, month, days);
  };
  const markToday = async () => {
    const today = localToday();
    const m = today.slice(0, 7), d = today.slice(8, 10);
    await Promise.all(active.map((s) => saveDays(s.id, m, { ...daysOf(s.id, m), [d]: 'P' })));
    setMonth(m);
    toast(`${active.length} marked present today`, 'success');
  };

  const saveStaff = async (e) => {
    e.preventDefault();
    const was = staff.find((s) => s.id === editingId);
    try {
      await staffStore.save({ ...(was || {}), ...form, salary: form.salary === '' ? '' : Number(form.salary), ownerGstin: was?.ownerGstin ?? owner?.gstin ?? '', ownerName: was?.ownerName ?? owner?.businessName ?? '' });
      toast(editingId ? 'Saved' : `${form.name.trim()} added`, 'success');
      setForm(EMPTY_STAFF); setEditingId(null);
      load();
    } catch (err) { failed('Not saved')(err); }
  };
  const editStaff = (s) => { setForm({ ...EMPTY_STAFF, ...s, salary: String(s.salary ?? '') }); setEditingId(s.id); };
  const removeStaff = async (s) => {
    if (expenses.some((x) => x.staffId === s.id)) {
      toast(`${s.name} has salary or advances in Expenses. Untick Working here instead, so the records stay.`, 'warning');
      return;
    }
    if (!(await confirmAction({ title: `Delete ${s.name}?`, message: 'Their attendance is deleted too.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try {
      await Promise.all(Object.values(attendance).filter((a) => a?.staffId === s.id).map((a) => attendanceStore.remove(a.id)));
      await staffStore.remove(s.id);
      load();
    } catch (err) { failed('Not deleted')(err); }
  };

  const sheet = useMemo(() => staff
    .map((s) => ({ staff: s, s: salaryFor(s, attendance[attendanceId(s.id, month)]?.days || {}, month, expenses) }))
    .filter(({ staff: s, s: r }) => s.active !== false || r.paidDays || r.advances || r.paid), [staff, attendance, expenses, month]);

  const pay = async ({ amount, date, paymentMode, accountId }) => {
    const isAdvance = paying.kind === 'advance';
    const person = isAdvance ? staff.find((s) => s.id === advance.staffId) : paying.staff;
    if (!person) { toast('Choose who gets the advance', 'warning'); return; }
    const forMonth = isAdvance ? (advance.month || date.slice(0, 7)) : month;
    try {
      await saveExpense(staffExpense({ staff: person, kind: paying.kind, month: forMonth, amount, date, paymentMode, accountId, note: isAdvance ? advance.note : '', owner }));
      toast(isAdvance ? `Advance saved for ${person.name}` : `Salary paid to ${person.name}`, 'success');
      setPaying(null);
      load();
    } catch (err) { failed('Payment not saved')(err); }
  };
  const removeAdvance = async (x) => {
    if (!(await confirmAction({ title: 'Delete this advance?', message: 'It is deleted from Expenses too.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try { await deleteExpense(x.id); load(); } catch (err) { failed('Not deleted')(err); }
  };

  const dim = daysInMonth(month);
  const dayList = Array.from({ length: dim }, (_, i) => dayKey(i + 1));
  const allAdvances = staff.flatMap((s) => advancesOf(expenses, s.id).map((x) => ({ ...x, who: s.name })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const monthBox = (
    <label className="form-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>Month
      <input type="month" className="form-input" style={{ width: 'auto' }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
    </label>
  );

  return (
    <div className="dashboard-container">
      <PageHeader title="Staff & salary" help={{ title: 'Staff & salary', doc: 'staff-salary' }}
        subtitle="Attendance each month, salary advances and the salary sheet"
        meta={`${active.length} working`}
        primary={active.length > 0 && <button type="button" className="btn btn-primary" onClick={markToday} title="Mark everyone working here present today"><CheckSquare size={15} /> Mark today present</button>} />

      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {TABS.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(id)}>
            {icon} {label}{id === 'staff' ? ` (${staff.length})` : ''}
          </button>
        ))}
      </div>

      {tab !== 'staff' && staff.length === 0 && (
        <div className="glass-panel p-4 mb-6"><p className="text-muted">No staff yet. Add them on the <button type="button" className="btn btn-secondary" onClick={() => setTab('staff')}><Users size={14} /> Staff</button> tab.</p></div>
      )}

      {tab === 'attendance' && active.length > 0 && (
        <div className="glass-panel p-4 mb-6">
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            {monthBox}
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>Click a day to change it: {DAY_MARKS.map(([k, label]) => <span key={k} style={{ ...MARK_STYLE[k], padding: '1px 6px', borderRadius: 4, marginLeft: 4 }}>{k} {label}</span>)}</span>
          </div>
          <div className="table-scroll">
            <table className="data-table" style={{ fontSize: '0.78rem' }}>
              <thead>
                <tr>
                  <th>Name</th>
                  {dayList.map((d) => <th key={d} className="col-center" style={{ padding: '4px 2px' }}>{Number(d)}</th>)}
                  <th className="col-right">Paid days</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {active.map((s) => {
                  const days = daysOf(s.id);
                  const c = countDays(days, month);
                  return (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      {dayList.map((d) => (
                        <td key={d} className="col-center" style={{ padding: 2 }}>
                          <button type="button" onClick={() => cycleDay(s, d)} title={`${s.name}, ${Number(d)} ${monthLabel(month)}: ${MARK_NAME[days[d]] || 'not marked'}`}
                            aria-label={`${s.name} day ${Number(d)}: ${MARK_NAME[days[d]] || 'not marked'}`}
                            style={{ width: 24, height: 24, border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', fontWeight: 600, fontSize: '0.72rem', background: 'transparent', color: 'var(--text-muted)', ...MARK_STYLE[days[d]] }}>
                            {days[d] || '-'}
                          </button>
                        </td>
                      ))}
                      <td className="col-right">{c.paidDays} / {c.daysInMonth}</td>
                      <td><button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', whiteSpace: 'nowrap' }} onClick={() => markMonth(s)}
                        title="Days not marked yet, from the joining date, become Present">Mark whole month present</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'salary' && staff.length > 0 && (
        <div className="glass-panel p-4 mb-6">
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
            {monthBox}
            <TableExport title={`Salary sheet ${monthLabel(month)}`} filename={`Salary-sheet-${month}`} landscape
              subtitle={profile?.businessName || ''} headers={SALARY_SHEET_HEADERS} rows={salarySheetRows(month, sheet)} />
          </div>
          <p className="text-muted" style={{ fontSize: '0.8rem' }}>{SALARY_FORMULA}</p>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th><th className="col-right">Paid days</th><th className="col-right">Monthly salary</th><th className="col-right">Earned</th>
                  <th className="col-right">Advances</th><th className="col-right">Net</th><th className="col-right">Paid</th><th className="col-center">Salary</th>
                </tr>
              </thead>
              <tbody>
                {sheet.map(({ staff: s, s: r }) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong>{s.role ? <span className="text-muted"> · {s.role}</span> : null}</td>
                    <td className="col-right">{r.paidDays} / {r.daysInMonth}</td>
                    <td className="col-right">{formatCurrency(s.salary)}</td>
                    <td className="col-right" title={`${formatCurrency(s.salary)} x ${r.paidDays} / ${r.daysInMonth}`}>{formatCurrency(r.earned)}</td>
                    <td className="col-right">{formatCurrency(r.advances)}</td>
                    <td className="col-right"><strong>{formatCurrency(r.net)}</strong></td>
                    <td className="col-right">{formatCurrency(r.paid)}</td>
                    <td className="col-center">
                      {r.toPay > 0
                        ? <button type="button" className="btn btn-primary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }} onClick={() => setPaying({ kind: 'salary', staff: s, amount: r.toPay })}>Mark paid {formatCurrency(r.toPay)}</button>
                        : <span className="text-muted">{r.paid > 0 ? 'Paid' : r.net < 0 ? `Advance ${formatCurrency(-r.net)} more than earned` : '-'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'advances' && staff.length > 0 && (
        <div className="glass-panel p-4 mb-6">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <p className="text-muted" style={{ fontSize: '0.8rem', margin: 0 }}>An advance is taken off the salary of the month you choose. It is saved in Expenses (Salary &amp; Wages).</p>
            <button type="button" className="btn btn-primary" onClick={() => { setAdvance({ staffId: active[0]?.id || '', month: '', note: '' }); setPaying({ kind: 'advance' }); }}><Plus size={14} /> Give advance</button>
          </div>
          {allAdvances.length === 0 ? <p className="text-muted">No advances yet.</p> : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Date</th><th>Name</th><th>Taken off</th><th>Paid by</th><th>Note</th><th className="col-right">Amount</th><th></th></tr></thead>
                <tbody>
                  {allAdvances.map((x) => (
                    <tr key={x.id}>
                      <td>{new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN')}</td>
                      <td>{x.who}</td>
                      <td>{monthLabel(x.salaryMonth)}</td>
                      <td className="text-muted">{x.paymentMode}</td>
                      <td className="text-muted">{x.note || '-'}</td>
                      <td className="col-right">{formatCurrency(x.amount)}</td>
                      <td><button type="button" className="icon-btn" onClick={() => removeAdvance(x)} title="Delete" aria-label={`Delete advance of ${x.who}`}><Trash2 size={14} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'staff' && (
        <div className="glass-panel p-4 mb-6">
          <h3 className="section-title">{editingId ? 'Change staff' : 'Add staff'} <HelpButton title="Staff" doc="staff-salary#staff" size={14} /></h3>
          <form onSubmit={saveStaff} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div><label className="form-label" htmlFor="stf-name">Name *</label><input id="stf-name" className="form-input" maxLength={120} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="form-label" htmlFor="stf-role">Role</label><input id="stf-role" className="form-input" maxLength={60} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Helper, sales" /></div>
            <div><label className="form-label" htmlFor="stf-phone">Phone</label><input id="stf-phone" className="form-input" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label className="form-label" htmlFor="stf-salary">Monthly salary *</label><input id="stf-salary" type="number" min="0" step="any" required className="form-input" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
            <div><label className="form-label" htmlFor="stf-joined">Joining date</label><input id="stf-joined" type="date" className="form-input" value={form.joinedOn} onChange={(e) => setForm({ ...form, joinedOn: e.target.value })} /></div>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem' }}><input type="checkbox" checked={form.active !== false} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Working here</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="submit" className="btn btn-primary">{editingId ? 'Save' : <><Plus size={14} /> Add</>}</button>
              {editingId && <button type="button" className="btn btn-secondary" onClick={() => { setForm(EMPTY_STAFF); setEditingId(null); }}>Cancel</button>}
            </div>
          </form>
          {staff.length > 0 && (
            <div className="table-scroll" style={{ marginTop: '1rem' }}>
              <table className="data-table">
                <thead><tr><th>Name</th><th>Role</th><th>Phone</th><th className="col-right">Monthly salary</th><th>Joined</th><th>Status</th><th className="col-center">Actions</th></tr></thead>
                <tbody>
                  {staff.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td>{s.role || '-'}</td>
                      <td>{s.phone || '-'}</td>
                      <td className="col-right">{formatCurrency(s.salary)}</td>
                      <td>{s.joinedOn ? new Date(`${s.joinedOn}T00:00:00`).toLocaleDateString('en-IN') : '-'}</td>
                      <td>{s.active === false ? <span className="text-muted">Left</span> : 'Working'}</td>
                      <td className="col-center">
                        <div className="table-actions">
                          <button type="button" className="icon-btn icon-btn-blue" onClick={() => editStaff(s)} title="Edit" aria-label={`Edit ${s.name}`}><Edit3 size={14} /></button>
                          <button type="button" className="icon-btn" onClick={() => removeStaff(s)} title="Delete" aria-label={`Delete ${s.name}`}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {paying && (
        <PayMoneyModal
          title={paying.kind === 'advance' ? 'Give a salary advance' : `Pay salary: ${paying.staff.name}`}
          info={paying.kind === 'advance' ? null : `${monthLabel(month)}. Net ${formatCurrency(salaryFor(paying.staff, daysOf(paying.staff.id), month, expenses).net)}, already paid ${formatCurrency(salaryFor(paying.staff, daysOf(paying.staff.id), month, expenses).paid)}.`}
          amount={paying.kind === 'advance' ? '' : paying.amount}
          onPay={pay} onClose={() => setPaying(null)}
          extra={paying.kind === 'advance' && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="adv-staff">To *</label>
                <select id="adv-staff" className="form-input" value={advance.staffId} onChange={(e) => setAdvance({ ...advance, staffId: e.target.value })}>
                  {active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="adv-month">Take off the salary of</label>
                <input id="adv-month" type="month" className="form-input" value={advance.month} onChange={(e) => setAdvance({ ...advance, month: e.target.value })} title="Empty: the month of the date" />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label" htmlFor="adv-note">Note</label>
                <input id="adv-note" className="form-input" maxLength={300} value={advance.note} onChange={(e) => setAdvance({ ...advance, note: e.target.value })} />
              </div>
            </>
          )} />
      )}
    </div>
  );
}
