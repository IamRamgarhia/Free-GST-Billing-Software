// v1.10.90 (#298) - Staff & salary: the salary maths and checks
// (src/utils/staffSalary.js), then the routes on a throw-away server: staff and
// attendance saved and checked, salary paid as an expense, export and import.
//
// Run: `node scripts/staff-salary-test.mjs`
import assert from 'node:assert/strict';
import {
  daysInMonth, countDays, salaryFor, workDays, staffExpense, validateStaff, cleanStaff,
  validateAttendance, cleanAttendance, attendanceId, salarySheetRows, SALARY_CATEGORY,
} from '../src/utils/staffSalary.js';
import { startServer } from './work-server.mjs';

let n = 0;
const ok = async (label, fn) => { await fn(); n++; console.log(`  ok ${label}`); };

console.log('Salary maths');
ok('days in month, leap February', () => {
  assert.equal(daysInMonth('2026-12'), 31);
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysInMonth('2026-13'), 0);
});
const ravi = { id: 'stf_ravi', name: 'Ravi', salary: 15500 };
const dec = { '01': 'P', '02': 'P', '03': 'H', '04': 'L', '05': 'O', '06': 'P' };
ok('paid days = present + holidays + half days / 2; leave and unmarked unpaid', () => {
  const c = countDays(dec, '2026-12');
  assert.deepEqual([c.present, c.half, c.leave, c.holiday, c.unmarked, c.paidDays], [3, 1, 1, 1, 25, 4.5]);
});
const exps = [
  { staffId: 'stf_ravi', staffPay: 'advance', salaryMonth: '2026-12', amount: 1000 },
  { staffId: 'stf_ravi', staffPay: 'advance', salaryMonth: '2027-01', amount: 700 }, // another month
  { staffId: 'stf_amit', staffPay: 'advance', salaryMonth: '2026-12', amount: 300 }, // another person
  { staffId: 'stf_ravi', staffPay: 'salary', salaryMonth: '2026-12', amount: 500 },
];
ok('earned = salary x paid days / days in month; net = earned - advances of that month', () => {
  const s = salaryFor(ravi, dec, '2026-12', exps);
  assert.equal(s.earned, 2250); // 15500 x 4.5 / 31
  assert.equal(s.advances, 1000);
  assert.equal(s.net, 1250);
  assert.equal(s.paid, 500);
  assert.equal(s.toPay, 750);
});
ok('a full month present earns the full salary, rounded to the paisa', () => {
  const all = Object.fromEntries(workDays('2026-11').map((d) => [d, 'P']));
  assert.equal(salaryFor({ id: 'x', salary: 10000 }, all, '2026-11', []).earned, 10000);
  assert.equal(salaryFor({ id: 'x', salary: 10000 }, { '01': 'P' }, '2026-11', []).earned, 333.33);
});
ok('an advance bigger than the salary: nothing to pay, net below 0', () => {
  const s = salaryFor(ravi, { '01': 'P' }, '2026-12', exps);
  assert.equal(s.toPay, 0);
  assert.ok(s.net < 0);
});
ok('whole month present starts at the joining date', () => {
  assert.equal(workDays('2026-12').length, 31);
  assert.deepEqual(workDays('2026-12', '2026-12-29'), ['29', '30', '31']);
});
ok('salary paid is an expense in Salary & Wages, linked to the person and month', () => {
  const e = staffExpense({ staff: ravi, kind: 'salary', month: '2026-12', amount: 750, date: '2027-01-01', paymentMode: 'Cash', owner: { gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes' } });
  assert.equal(e.category, SALARY_CATEGORY);
  assert.deepEqual([e.staffId, e.staffPay, e.salaryMonth, e.amount, e.paidAmount, e.paymentStatus, e.ownerGstin], ['stf_ravi', 'salary', '2026-12', 750, 750, 'paid', '29ABCDE1234F1ZW']);
  assert.match(e.description, /Ravi/);
  assert.equal(staffExpense({ staff: ravi, kind: 'advance', month: '2026-12', amount: 1, date: '2026-12-02', accountId: 'acc1' }).accountId, 'acc1');
});
ok('salary sheet CSV rows', () => {
  const row = salarySheetRows('2026-12', [{ staff: { ...ravi, role: 'Helper' }, s: salaryFor(ravi, dec, '2026-12', exps) }])[0];
  assert.deepEqual(row.slice(0, 3), ['2026-12', 'Ravi', 'Helper']);
  assert.equal(row.at(-1), 750);
});

console.log('Checks');
ok('staff needs a name and a salary of 0 or more', () => {
  assert.equal(validateStaff({ name: 'Ravi', salary: 15000 }), '');
  assert.match(validateStaff({ name: ' ', salary: 1 }), /name/);
  assert.match(validateStaff({ name: 'Ravi', salary: -1 }), /salary/);
  assert.match(validateStaff({ name: 'Ravi', salary: '' }), /salary/);
  assert.match(validateStaff({ name: 'Ravi', salary: 1, joinedOn: '2026-02-30' }), /joining/);
  assert.equal(validateStaff({ id: '../x', name: 'Ravi', salary: 1 }), 'Invalid entry');
  assert.deepEqual(Object.keys(cleanStaff({ name: ' Ravi ', salary: '100', extra: 1 })).includes('extra'), false);
  assert.equal(cleanStaff({ name: 'Ravi', salary: 1 }).active, true);
});
ok('attendance: known marks only, days inside the month, id is staff_month', () => {
  assert.equal(validateAttendance({ staffId: 'stf_1', month: '2026-11', days: { '30': 'P', '01': 'O' } }), '');
  assert.equal(validateAttendance({ staffId: 'stf_1', month: '2026-11', days: { '31': 'P' } }), 'Invalid entry');
  assert.equal(validateAttendance({ staffId: 'stf_1', month: '2026-11', days: { '01': 'X' } }), 'Invalid entry');
  assert.equal(validateAttendance({ id: 'other', staffId: 'stf_1', month: '2026-11', days: {} }), 'Invalid entry');
  assert.deepEqual(cleanAttendance({ staffId: 'stf_1', month: '2026-11', days: { '02': 'P', '01': '' } }), { id: 'stf_1_2026-11', staffId: 'stf_1', month: '2026-11', days: { '02': 'P' } });
});

console.log('Server routes (scratch books, port 47424)');
const srv = await startServer();
try {
  const { call } = srv;
  const owner = { ownerGstin: '29ABCDE1234F1ZW', ownerName: 'DiceCodes' };
  const bad = await call('POST', '/staff', { name: '', salary: 100 });
  await ok('a staff member without a name is refused, with the reason', () => assert.equal(bad.status, 400) || assert.match(bad.json.error, /name/));
  const saved = await call('POST', '/staff', { name: 'Ravi Kumar', role: 'Helper', salary: 15500, joinedOn: '2026-12-01', extra: 'dropped', ...owner });
  const id = saved.json?.id;
  await ok('staff saved with a server id; unknown fields dropped', () => {
    assert.equal(saved.status, 200);
    assert.match(id, /^stf_/);
    assert.equal(saved.json.record.extra, undefined);
  });
  const att = await call('POST', '/attendance', { staffId: id, month: '2026-12', days: dec });
  await ok('attendance saved as <staffId>_<month>', () => assert.equal(att.json?.id, attendanceId(id, '2026-12')));
  await ok('attendance with a day 32 is refused', async () => assert.equal((await call('POST', '/attendance', { staffId: id, month: '2026-12', days: { '32': 'P' } })).status, 400));
  const paid = await call('POST', '/expenses', staffExpense({ staff: { id, name: 'Ravi Kumar' }, kind: 'salary', month: '2026-12', amount: 2250, date: '2027-01-01', paymentMode: 'Cash', owner: { gstin: owner.ownerGstin, businessName: owner.ownerName } }));
  await ok('salary paid is saved in Expenses', () => assert.equal(paid.status, 200));
  const all = (await call('GET', '/export')).json;
  await ok('export carries staff, attendance and the salary expense', () => {
    assert.equal(all.staff.length, 1);
    assert.equal(all.attendance[0].days['03'], 'H');
    assert.equal(all.expenses.find((e) => e.staffId === id)?.staffPay, 'salary');
  });
  await call('DELETE', `/attendance/${encodeURIComponent(att.json.id)}`);
  await call('DELETE', `/staff/${id}`);
  await ok('deleted', async () => assert.equal((await call('GET', '/staff')).json.length, 0));
  const imp = await call('POST', '/import', { staff: [...all.staff, { id: 'stf_bad', name: '', salary: 1 }], attendance: all.attendance });
  await ok('import brings them back; a record that fails the checks is skipped', () => {
    assert.equal(imp.json.staffCount, 1);
    assert.equal(imp.json.staffSkipped, 1);
    assert.equal(imp.json.attendanceCount, 1);
  });
  await ok('after import', async () => assert.equal((await call('GET', '/staff')).json[0].name, 'Ravi Kumar'));
  // the books closed: a salary dated in the closed month is refused (it is an expense)
  await call('POST', '/period-lock', { upTo: '2026-12-31' });
  const locked = await call('POST', '/expenses', staffExpense({ staff: { id, name: 'Ravi Kumar' }, kind: 'advance', month: '2026-12', amount: 100, date: '2026-12-20', paymentMode: 'Cash' }));
  await ok('an advance dated in closed books is refused (423)', () => assert.equal(locked.status, 423));
} finally {
  await srv.stop();
}
console.log(`\n${n} passed`);
