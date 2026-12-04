import { useState, useEffect, useMemo } from 'react';
import { Users, CalendarCheck, Wallet, IndianRupee, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../utils';
import { toast } from './Toast';

const STORAGE_KEY = 'gst_employee_management_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        employees: Array.isArray(parsed.employees) ? parsed.employees : [],
        attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
        advances: Array.isArray(parsed.advances) ? parsed.advances : [],
        paidMonths: parsed.paidMonths && typeof parsed.paidMonths === 'object' ? parsed.paidMonths : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { employees: [], attendance: {}, advances: [], paidMonths: {} };
}

const STATUS_CYCLE = ['', 'P', 'H', 'A'];
const STATUS_STYLE = {
  P: { label: 'Present', short: 'P', bg: '#dcfce7', color: '#166534', border: '#86efac' },
  H: { label: 'Half-Day', short: 'H', bg: '#fef08a', color: '#854d0e', border: '#fde047' },
  A: { label: 'Leave', short: 'L', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
  '': { label: 'Unmarked', short: '-', bg: 'var(--bg-secondary, #f8fafc)', color: 'var(--text-muted)', border: 'var(--border)' },
};

function computeMonthStats(emp, month, attendance, advances, paidMonths) {
  const [yr, mo] = month.split('-').map(Number);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
  let present = 0;
  let half = 0;
  let leave = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${month}-${String(d).padStart(2, '0')}`;
    const st = attendance[dateStr]?.[emp.id] || '';
    if (st === 'P') present += 1;
    else if (st === 'H') half += 1;
    else if (st === 'A') leave += 1;
  }
  const effectiveDays = present + half * 0.5;
  const earned = Math.round((emp.salary / daysInMonth) * effectiveDays);
  const taken = advances
    .filter((a) => a.empId === emp.id && a.date?.startsWith(month))
    .reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
  const toGive = Math.max(0, earned - taken);
  const paid = !!paidMonths[`${month}_${emp.id}`];
  return { daysInMonth, present, half, leave, effectiveDays, earned, taken, toGive, paid };
}

export default function EmployeeManagement() {
  const [data, setData] = useState(loadState);
  const [subTab, setSubTab] = useState('attendance'); // 'attendance' | 'employees' | 'advances' | 'salary'
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedEmpId, setSelectedEmpId] = useState('');

  const [empForm, setEmpForm] = useState({ name: '', role: '', phone: '', salary: '' });
  const [advForm, setAdvForm] = useState({ empId: '', amount: '', date: new Date().toISOString().slice(0, 10), note: '' });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }, [data]);

  const activeEmpId = useMemo(() => {
    if (selectedEmpId && data.employees.some((e) => e.id === selectedEmpId)) return selectedEmpId;
    return data.employees[0]?.id || '';
  }, [selectedEmpId, data.employees]);

  const activeEmp = data.employees.find((e) => e.id === activeEmpId) || null;

  const addEmployee = (e) => {
    e.preventDefault();
    if (!empForm.name.trim() || !empForm.salary) {
      toast('Enter employee name and monthly salary.', 'error');
      return;
    }
    const newEmp = {
      id: `emp_${Date.now()}`,
      name: empForm.name.trim(),
      role: empForm.role.trim() || 'Staff',
      phone: empForm.phone.trim(),
      salary: Number(empForm.salary) || 0,
    };
    setData((prev) => ({ ...prev, employees: [...prev.employees, newEmp] }));
    setSelectedEmpId(newEmp.id);
    setEmpForm({ name: '', role: '', phone: '', salary: '' });
    toast(`Added ${newEmp.name}`);
  };

  const removeEmployee = (id) => {
    setData((prev) => ({ ...prev, employees: prev.employees.filter((e) => e.id !== id) }));
  };

  const cycleDayStatus = (dateStr, empId) => {
    setData((prev) => {
      const current = prev.attendance[dateStr]?.[empId] || '';
      const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(current) + 1) % STATUS_CYCLE.length];
      return {
        ...prev,
        attendance: {
          ...prev.attendance,
          [dateStr]: {
            ...(prev.attendance[dateStr] || {}),
            [empId]: next,
          },
        },
      };
    });
  };

  const addAdvance = (e) => {
    e.preventDefault();
    if (!advForm.empId || !advForm.amount) {
      toast('Select an employee and enter advance amount.', 'error');
      return;
    }
    const entry = {
      id: `adv_${Date.now()}`,
      empId: advForm.empId,
      amount: Number(advForm.amount) || 0,
      date: advForm.date || new Date().toISOString().slice(0, 10),
      note: advForm.note.trim(),
    };
    setData((prev) => ({ ...prev, advances: [entry, ...prev.advances] }));
    setAdvForm((prev) => ({ ...prev, amount: '', note: '' }));
    toast('Advance recorded.');
  };

  const toggleSalaryPaid = (empId, month = selectedMonth) => {
    const key = `${month}_${empId}`;
    setData((prev) => ({
      ...prev,
      paidMonths: { ...prev.paidMonths, [key]: !prev.paidMonths[key] },
    }));
  };

  const activeStats = useMemo(() => {
    if (!activeEmp) return null;
    return computeMonthStats(activeEmp, selectedMonth, data.attendance, data.advances, data.paidMonths);
  }, [activeEmp, selectedMonth, data.attendance, data.advances, data.paidMonths]);

  const allMonthsForActive = useMemo(() => {
    if (!activeEmp) return [];
    const months = new Set([selectedMonth]);
    for (const dateStr of Object.keys(data.attendance)) {
      if (dateStr.length >= 7) months.add(dateStr.slice(0, 7));
    }
    for (const a of data.advances) {
      if (a.empId === activeEmp.id && a.date?.length >= 7) months.add(a.date.slice(0, 7));
    }
    return [...months]
      .sort((a, b) => b.localeCompare(a))
      .map((m) => ({ month: m, ...computeMonthStats(activeEmp, m, data.attendance, data.advances, data.paidMonths) }));
  }, [activeEmp, selectedMonth, data.attendance, data.advances, data.paidMonths]);

  const salaryRows = useMemo(() => {
    return data.employees.map((emp) => ({
      emp,
      ...computeMonthStats(emp, selectedMonth, data.attendance, data.advances, data.paidMonths),
    }));
  }, [data, selectedMonth]);

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h2 className="page-title" style={{ margin: 0 }}>
          <Users size={20} style={{ verticalAlign: '-3px', marginRight: '0.4rem' }} />
          Staff, Attendance &amp; Salary
        </h2>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button type="button" className={`btn ${subTab === 'attendance' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('attendance')}>
            <CalendarCheck size={14} /> Monthly Attendance
          </button>
          <button type="button" className={`btn ${subTab === 'advances' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('advances')}>
            <Wallet size={14} /> Advances
          </button>
          <button type="button" className={`btn ${subTab === 'salary' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('salary')}>
            <IndianRupee size={14} /> Salary Sheet
          </button>
          <button type="button" className={`btn ${subTab === 'employees' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('employees')}>
            <Users size={14} /> Staff ({data.employees.length})
          </button>
        </div>
      </div>

      {subTab === 'attendance' && (
        <div className="card" style={{ marginTop: '1rem' }}>
          {data.employees.length === 0 ? (
            <p className="text-muted">No staff added yet. Go to the <strong>Staff</strong> tab to add employees.</p>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                <div>
                  <label className="form-label" style={{ marginBottom: 2 }}>Staff Member</label>
                  <select className="form-input" style={{ width: 'auto', minWidth: 180 }} value={activeEmpId} onChange={(e) => setSelectedEmpId(e.target.value)}>
                    {data.employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.role})</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ marginBottom: 2 }}>Month</label>
                  <input type="month" className="form-input" style={{ width: 'auto' }} value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginLeft: 'auto', fontSize: '0.8rem' }}>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.P.bg, color: STATUS_STYLE.P.color }}>P = Present</span>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.H.bg, color: STATUS_STYLE.H.color }}>H = Half-Day</span>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.A.bg, color: STATUS_STYLE.A.color }}>L = Leave</span>
                </div>
              </div>

              {activeEmp && activeStats && (
                <>
                  <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                    Click any day below to cycle: Present (Green) → Half-Day (Yellow) → Leave (Red) → Unmarked
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: '0.45rem', marginBottom: '1rem' }}>
                    {Array.from({ length: activeStats.daysInMonth }, (_, idx) => {
                      const day = idx + 1;
                      const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                      const st = data.attendance[dateStr]?.[activeEmp.id] || '';
                      const style = STATUS_STYLE[st];
                      return (
                        <button key={day} type="button" onClick={() => cycleDayStatus(dateStr, activeEmp.id)}
                          style={{
                            padding: '0.45rem 0.25rem',
                            borderRadius: 6,
                            border: `1px solid ${style.border}`,
                            background: style.bg,
                            color: style.color,
                            cursor: 'pointer',
                            textAlign: 'center',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                          }}>
                          <div>{day}</div>
                          <div style={{ fontSize: '0.72rem', opacity: 0.9 }}>{style.short}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', padding: '0.75rem', borderRadius: 8, background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border)' }}>
                    <div><div className="text-muted" style={{ fontSize: '0.75rem' }}>Present / Half / Leave</div><strong>{activeStats.present}P · {activeStats.half}H · {activeStats.leave}L</strong></div>
                    <div><div className="text-muted" style={{ fontSize: '0.75rem' }}>Earned ({selectedMonth})</div><strong>{formatCurrency(activeStats.earned)}</strong></div>
                    <div><div className="text-muted" style={{ fontSize: '0.75rem' }}>Advances Taken</div><strong>{formatCurrency(activeStats.taken)}</strong></div>
                    <div><div className="text-muted" style={{ fontSize: '0.75rem' }}>To Give (Net Payable)</div><strong style={{ color: 'var(--primary, #2563eb)' }}>{formatCurrency(activeStats.toGive)}</strong></div>
                  </div>

                  <h4 style={{ marginTop: '1.25rem', marginBottom: '0.5rem' }}>All Months Summary — {activeEmp.name}</h4>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th className="col-right">Present</th>
                        <th className="col-right">Half-Day</th>
                        <th className="col-right">Leave</th>
                        <th className="col-right">Earned</th>
                        <th className="col-right">Taken (Adv)</th>
                        <th className="col-right">To Give</th>
                        <th className="col-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allMonthsForActive.map((m) => (
                        <tr key={m.month}>
                          <td><strong>{m.month}</strong></td>
                          <td className="col-right">{m.present}</td>
                          <td className="col-right">{m.half}</td>
                          <td className="col-right">{m.leave}</td>
                          <td className="col-right">{formatCurrency(m.earned)}</td>
                          <td className="col-right">{formatCurrency(m.taken)}</td>
                          <td className="col-right"><strong>{formatCurrency(m.toGive)}</strong></td>
                          <td className="col-center">
                            <button type="button" className={`btn ${m.paid ? 'btn-primary' : 'btn-secondary'}`}
                              style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem' }}
                              onClick={() => toggleSalaryPaid(activeEmp.id, m.month)}>
                              <CheckCircle2 size={13} /> {m.paid ? 'Paid' : 'Mark Paid'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </>
          )}
        </div>
      )}

      {subTab === 'employees' && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <h3 className="section-title">Add Employee</h3>
          <form onSubmit={addEmployee} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Name *</label>
              <input className="form-input" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} placeholder="Full name" />
            </div>
            <div>
              <label className="form-label">Role</label>
              <input className="form-input" value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })} placeholder="e.g. Sales, Helper" />
            </div>
            <div>
              <label className="form-label">Phone</label>
              <input className="form-input" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} placeholder="Mobile" />
            </div>
            <div>
              <label className="form-label">Monthly Salary *</label>
              <input type="number" min="0" className="form-input" value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: e.target.value })} placeholder="e.g. 15000" />
            </div>
            <button type="submit" className="btn btn-primary"><Plus size={14} /> Add Staff</button>
          </form>

          {data.employees.length > 0 && (
            <table className="data-table" style={{ marginTop: '1rem' }}>
              <thead>
                <tr><th>Name</th><th>Role</th><th>Phone</th><th className="col-right">Monthly Salary</th><th className="col-center">Remove</th></tr>
              </thead>
              <tbody>
                {data.employees.map((emp) => (
                  <tr key={emp.id}>
                    <td><strong>{emp.name}</strong></td>
                    <td>{emp.role}</td>
                    <td>{emp.phone || '-'}</td>
                    <td className="col-right">{formatCurrency(emp.salary)}</td>
                    <td className="col-center">
                      <button type="button" className="icon-btn" onClick={() => removeEmployee(emp.id)} title="Remove"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {subTab === 'advances' && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <h3 className="section-title">Record Salary Advance</h3>
          <form onSubmit={addAdvance} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Employee *</label>
              <select className="form-input" value={advForm.empId} onChange={(e) => setAdvForm({ ...advForm, empId: e.target.value })}>
                <option value="">Select staff</option>
                {data.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Amount *</label>
              <input type="number" min="0" className="form-input" value={advForm.amount} onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })} placeholder="e.g. 2000" />
            </div>
            <div>
              <label className="form-label">Date</label>
              <input type="date" className="form-input" value={advForm.date} onChange={(e) => setAdvForm({ ...advForm, date: e.target.value })} />
            </div>
            <div>
              <label className="form-label">Note</label>
              <input className="form-input" value={advForm.note} onChange={(e) => setAdvForm({ ...advForm, note: e.target.value })} placeholder="Optional" />
            </div>
            <button type="submit" className="btn btn-primary"><Plus size={14} /> Add Advance</button>
          </form>

          {data.advances.length > 0 && (
            <table className="data-table" style={{ marginTop: '1rem' }}>
              <thead>
                <tr><th>Date</th><th>Employee</th><th>Note</th><th className="col-right">Amount</th></tr>
              </thead>
              <tbody>
                {data.advances.map((a) => {
                  const emp = data.employees.find((e) => e.id === a.empId);
                  return (
                    <tr key={a.id}>
                      <td>{a.date}</td>
                      <td>{emp ? emp.name : 'Removed staff'}</td>
                      <td>{a.note || '-'}</td>
                      <td className="col-right">{formatCurrency(a.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {subTab === 'salary' && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <label className="form-label" style={{ margin: 0 }}>Month:</label>
            <input type="month" className="form-input" style={{ width: 'auto' }} value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
          </div>
          {salaryRows.length === 0 ? (
            <p className="text-muted">No staff added yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="col-right">Effective Days</th>
                  <th className="col-right">Earned</th>
                  <th className="col-right">Advances Taken</th>
                  <th className="col-right">To Give</th>
                  <th className="col-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {salaryRows.map((r) => (
                  <tr key={r.emp.id}>
                    <td><strong>{r.emp.name}</strong></td>
                    <td className="col-right">{r.effectiveDays} / {r.daysInMonth}</td>
                    <td className="col-right">{formatCurrency(r.earned)}</td>
                    <td className="col-right">{formatCurrency(r.taken)}</td>
                    <td className="col-right"><strong>{formatCurrency(r.toGive)}</strong></td>
                    <td className="col-center">
                      <button type="button" className={`btn ${r.paid ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                        onClick={() => toggleSalaryPaid(r.emp.id)}>
                        <CheckCircle2 size={13} /> {r.paid ? 'Paid' : 'Mark Paid'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
