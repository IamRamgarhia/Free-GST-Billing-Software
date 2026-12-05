import { useState, useEffect, useMemo } from 'react';
import { Users, CalendarCheck, Wallet, IndianRupee, Plus, Trash2, CheckCircle2, Download, CheckSquare } from 'lucide-react';
import { formatCurrency } from '../utils';
import { toast } from './Toast';
import PageHeader from './PageHeader';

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
  P: { label: 'Present', short: 'P', bg: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)', border: 'var(--success, #86efac)' },
  H: { label: 'Half-Day', short: 'H', bg: 'var(--warn-bg, #fef08a)', color: 'var(--warn-text, #854d0e)', border: 'var(--warn-text, #fde047)' },
  A: { label: 'Leave', short: 'L', bg: 'var(--danger-light, #fee2e2)', color: 'var(--danger, #991b1b)', border: 'var(--danger, #fca5a5)' },
  '': { label: 'Unmarked', short: '-', bg: 'var(--bg-card, transparent)', color: 'var(--text-muted)', border: 'var(--border)' },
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
  const [subTab, setSubTab] = useState('attendance');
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

  const markWholeMonthPresent = (empId) => {
    const [yr, mo] = selectedMonth.split('-').map(Number);
    const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
    setData((prev) => {
      const nextAtt = { ...prev.attendance };
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`;
        nextAtt[dateStr] = { ...(nextAtt[dateStr] || {}), [empId]: 'P' };
      }
      return { ...prev, attendance: nextAtt };
    });
    toast(`Marked all ${daysInMonth} days Present for ${selectedMonth}.`);
  };

  const markTodayAllPresent = () => {
    if (data.employees.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    setData((prev) => {
      const dayMap = { ...(prev.attendance[today] || {}) };
      for (const emp of prev.employees) dayMap[emp.id] = 'P';
      return { ...prev, attendance: { ...prev.attendance, [today]: dayMap } };
    });
    toast(`Marked all ${data.employees.length} staff Present for today (${today}).`);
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

  const exportSalaryCsv = () => {
    const header = ['Month', 'Employee', 'Role', 'Effective Days', 'Total Days', 'Earned', 'Advances Taken', 'Net Payable', 'Status'];
    const lines = [header.join(',')];
    for (const r of salaryRows) {
      lines.push([
        selectedMonth,
        `"${r.emp.name.replace(/"/g, '""')}"`,
        `"${r.emp.role.replace(/"/g, '""')}"`,
        r.effectiveDays,
        r.daysInMonth,
        r.earned,
        r.taken,
        r.toGive,
        r.paid ? 'Paid' : 'Pending',
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary-sheet-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Staff, Attendance & Salary"
        subtitle="Daily attendance, salary advances, and monthly payroll"
        primary={
          data.employees.length > 0 ? (
            <button type="button" className="btn btn-primary" onClick={markTodayAllPresent} title="Mark all staff Present for today">
              <CheckSquare size={14} /> Mark Today Present
            </button>
          ) : null
        }
      />

      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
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

      {subTab === 'attendance' && (
        <div className="glass-panel p-4 mb-6">
          {data.employees.length === 0 ? (
            <p className="text-muted">No staff added yet. Go to the <strong>Staff</strong> tab to add employees.</p>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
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
                {activeEmp && (
                  <button type="button" className="btn btn-secondary" onClick={() => markWholeMonthPresent(activeEmp.id)}>
                    <CheckSquare size={14} /> Mark Whole Month Present
                  </button>
                )}
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginLeft: 'auto', fontSize: '0.78rem' }}>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.P.bg, color: STATUS_STYLE.P.color }}>P = Present</span>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.H.bg, color: STATUS_STYLE.H.color }}>H = Half-Day</span>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: STATUS_STYLE.A.bg, color: STATUS_STYLE.A.color }}>L = Leave</span>
                </div>
              </div>

              {activeEmp && activeStats && (
                <>
                  <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                    Click any day below to cycle: Present → Half-Day → Leave → Unmarked
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))', gap: '0.45rem', marginBottom: '1rem' }}>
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

                  <div className="stats-grid" style={{ marginBottom: '1.25rem' }}>
                    <div className="stat-card">
                      <div style={{ flex: 1 }}><p className="stat-label">Present / Half / Leave</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{activeStats.present}P · {activeStats.half}H · {activeStats.leave}L</h3></div>
                    </div>
                    <div className="stat-card">
                      <div style={{ flex: 1 }}><p className="stat-label">Earned ({selectedMonth})</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeStats.earned)}</h3></div>
                    </div>
                    <div className="stat-card">
                      <div style={{ flex: 1 }}><p className="stat-label">Advances Taken</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeStats.taken)}</h3></div>
                    </div>
                    <div className="stat-card">
                      <div style={{ flex: 1 }}><p className="stat-label">To Give (Net Payable)</p><h3 className="stat-value stat-value-purple" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeStats.toGive)}</h3></div>
                    </div>
                  </div>

                  <h4 style={{ marginBottom: '0.5rem' }}>All Months Summary — {activeEmp.name}</h4>
                  <div className="table-scroll">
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
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {subTab === 'employees' && (
        <div className="glass-panel p-4 mb-6">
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
            <div className="table-scroll" style={{ marginTop: '1rem' }}>
              <table className="data-table">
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
            </div>
          )}
        </div>
      )}

      {subTab === 'advances' && (
        <div className="glass-panel p-4 mb-6">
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
            <div className="table-scroll" style={{ marginTop: '1rem' }}>
              <table className="data-table">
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
            </div>
          )}
        </div>
      )}

      {subTab === 'salary' && (
        <div className="glass-panel p-4 mb-6">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Month:</label>
              <input type="month" className="form-input" style={{ width: 'auto' }} value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
            </div>
            {salaryRows.length > 0 && (
              <button type="button" className="btn btn-secondary" onClick={exportSalaryCsv}>
                <Download size={14} /> Export CSV
              </button>
            )}
          </div>
          {salaryRows.length === 0 ? (
            <p className="text-muted">No staff added yet.</p>
          ) : (
            <div className="table-scroll">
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
