/*
 * v1.10.90 (#298) - Staff & salary (Money & reports -> Staff & salary).
 * Based on PR #270 by @00Abid, kept on the server instead of the browser:
 *   data/staff       one file per person (name, role, phone, monthly salary,
 *                    joining date, active), per business (ownerGstin / ownerName);
 *   data/attendance  one file per person per month, id `<staffId>_<YYYY-MM>`,
 *                    days: { '01': 'P', '02': 'H', ... }.
 * Money given to staff is an ordinary expense (category Salary & Wages) that
 * carries staffId, so Profit & Loss, Cash & bank and the balance sheet count it
 * with no code of their own:
 *   staffPay 'advance'  salary given early, taken off the month in salaryMonth;
 *   staffPay 'salary'   the month's salary paid (salaryMonth).
 *
 * Standalone (imports nothing), so the server checks records with the same rules.
 */
export const SALARY_CATEGORY = 'Salary & Wages';
export const DAY_MARKS = [['P', 'Present'], ['H', 'Half day'], ['L', 'Leave'], ['O', 'Holiday']];
// A holiday is paid (monthly salary); leave and unmarked days are not.
const PAID_SHARE = { P: 1, H: 0.5, L: 0, O: 1 };
export const SALARY_FORMULA = 'Salary x paid days / days in month - advances. Paid days = present + holidays + half days / 2.';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const isIsoDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if (!m) return false;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.getMonth() === Number(m[2]) - 1 && dt.getDate() === Number(m[3]);
};

export const daysInMonth = (month) => {
  const m = MONTH.exec(String(month || ''));
  return m ? new Date(Number(m[1]), Number(m[2]), 0).getDate() : 0;
};
export const dayKey = (d) => String(d).padStart(2, '0');
export const attendanceId = (staffId, month) => `${staffId}_${month}`;
export const monthLabel = (month) => {
  const m = MONTH.exec(String(month || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }) : String(month || '');
};

// ---- checks (the server runs these on every save) ----
const textProblem = (rec, limits) => {
  for (const [k, max] of Object.entries(limits)) {
    if (rec[k] !== undefined && rec[k] !== null && typeof rec[k] !== 'string') return 'Invalid entry';
    if (str(rec[k]).length > max) return `${k} is too long (${max} letters at most)`;
  }
  return '';
};
const STAFF_TEXT = { name: 120, role: 60, phone: 20, note: 300, ownerGstin: 30, ownerName: 200, createdAt: 40 };

export function validateStaff(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return 'Invalid entry';
  if (s.id !== undefined && (typeof s.id !== 'string' || !ID.test(s.id))) return 'Invalid entry';
  const text = textProblem(s, STAFF_TEXT);
  if (text) return text;
  if (!str(s.name)) return 'Enter a name';
  const salary = Number(s.salary);
  if (s.salary === '' || s.salary === null || !Number.isFinite(salary) || salary < 0 || salary > 1e9) return 'Enter the monthly salary';
  if (s.joinedOn && !isIsoDate(s.joinedOn)) return 'Enter the joining date as a date';
  return '';
}

export const cleanStaff = (s) => ({
  ...(s.id ? { id: s.id } : {}),
  name: str(s.name), role: str(s.role), phone: str(s.phone), note: str(s.note),
  salary: r2(s.salary), joinedOn: isIsoDate(s.joinedOn) ? s.joinedOn : '', active: s.active !== false,
  ownerGstin: str(s.ownerGstin), ownerName: str(s.ownerName),
  createdAt: str(s.createdAt) || new Date().toISOString(),
});

export function validateAttendance(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return 'Invalid entry';
  if (typeof a.staffId !== 'string' || !ID.test(a.staffId) || !MONTH.test(String(a.month || ''))) return 'Invalid entry';
  if (a.id !== undefined && a.id !== attendanceId(a.staffId, a.month)) return 'Invalid entry';
  const days = a.days;
  if (!days || typeof days !== 'object' || Array.isArray(days)) return 'Invalid entry';
  const last = daysInMonth(a.month);
  for (const [k, v] of Object.entries(days)) {
    if (!/^\d{2}$/.test(k) || Number(k) < 1 || Number(k) > last) return 'Invalid entry';
    if (v !== '' && !(v in PAID_SHARE)) return 'Invalid entry';
  }
  return '';
}

// Unmarked days are dropped, so a file holds only what was marked.
export const cleanAttendance = (a) => ({
  id: attendanceId(a.staffId, a.month), staffId: a.staffId, month: a.month,
  days: Object.fromEntries(Object.entries(a.days).filter(([, v]) => v).sort()),
});

// ---- maths ----
export function countDays(days = {}, month) {
  const last = daysInMonth(month);
  const c = { present: 0, half: 0, leave: 0, holiday: 0, unmarked: 0, paidDays: 0, daysInMonth: last };
  for (let d = 1; d <= last; d++) {
    const v = days[dayKey(d)];
    if (v === 'P') c.present++;
    else if (v === 'H') c.half++;
    else if (v === 'L') c.leave++;
    else if (v === 'O') c.holiday++;
    else c.unmarked++;
    c.paidDays += PAID_SHARE[v] || 0;
  }
  return c;
}

// The money records of one person (expenses with their staffId).
const ofStaff = (expenses, staffId, kind, month) => (expenses || [])
  .filter((e) => e && e.staffId === staffId && e.staffPay === kind && (!month || e.salaryMonth === month));
const sum = (list) => r2(list.reduce((s, e) => s + (Number(e.amount) || 0), 0));

// One line of the salary sheet: earned = salary x paid days / days in month,
// net = earned - advances for the month, toPay = net - salary already paid.
export function salaryFor(staff, days, month, expenses) {
  const c = countDays(days, month);
  const earned = c.daysInMonth ? r2((Number(staff?.salary) || 0) * c.paidDays / c.daysInMonth) : 0;
  const advances = sum(ofStaff(expenses, staff?.id, 'advance', month));
  const paid = sum(ofStaff(expenses, staff?.id, 'salary', month));
  const net = r2(earned - advances);
  return { ...c, earned, advances, net, paid, toPay: Math.max(0, r2(net - paid)) };
}

// Every advance of one person, newest first.
export const advancesOf = (expenses, staffId) => ofStaff(expenses, staffId, 'advance')
  .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

// Days of the month from the joining date on ('01'..'31'), for "Mark whole month present".
export function workDays(month, joinedOn = '') {
  const last = daysInMonth(month);
  const out = [];
  for (let d = 1; d <= last; d++) {
    const iso = `${month}-${dayKey(d)}`;
    if (!joinedOn || iso >= joinedOn) out.push(dayKey(d));
  }
  return out;
}

// The expense recorded when money is given: an advance or the month's salary.
export function staffExpense({ staff, kind, month, amount, date, paymentMode, accountId, note, owner }) {
  const isAdvance = kind === 'advance';
  return {
    date,
    description: isAdvance ? `Salary advance: ${staff.name}` : `Salary ${monthLabel(month)}: ${staff.name}`,
    category: SALARY_CATEGORY,
    amount: r2(amount), gstAmount: 0, gstPercent: 0,
    vendorName: staff.name, vendorGstin: '', invoiceNo: '',
    paymentMode: paymentMode || 'Cash',
    ...(accountId ? { accountId } : {}),
    paymentStatus: 'paid', paidAmount: r2(amount), interstate: false,
    note: str(note),
    ownerGstin: owner?.gstin || '', ownerName: owner?.businessName || '',
    staffId: staff.id, staffPay: isAdvance ? 'advance' : 'salary', salaryMonth: month,
  };
}

export const SALARY_SHEET_HEADERS = ['Month', 'Name', 'Role', 'Present', 'Half days', 'Leave', 'Holidays', 'Paid days', 'Days in month', 'Monthly salary', 'Earned', 'Advances', 'Net', 'Paid', 'To pay'];
export const salarySheetRows = (month, rows) => rows.map(({ staff, s }) => [
  month, staff.name, staff.role || '', s.present, s.half, s.leave, s.holiday, s.paidDays, s.daysInMonth,
  Number(staff.salary) || 0, s.earned, s.advances, s.net, s.paid, s.toPay,
]);
