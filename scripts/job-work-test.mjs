// v1.10.90 (#297) - Job work: the checks, the vendor ledger and the client
// material balances (src/utils/jobWork.js), then the routes on a throw-away server.
//
// Run: `node scripts/job-work-test.mjs`
import assert from 'node:assert/strict';
import { validateJob, cleanJob, jobMoney, pendingQty, vendorLedger, jobExpense, validateMaterial, materialBalances, JOB_CATEGORY } from '../src/utils/jobWork.js';
import { startServer } from './work-server.mjs';

let n = 0;
const ok = async (label, fn) => { await fn(); n++; console.log(`  ok ${label}`); };

const job = (over) => ({ id: 'job_1', date: '2026-12-01', vendorName: 'Sharma Powder Coating', material: 'MS sheet', qty: 100, unit: 'kg', jobCost: 5000, status: 'at-vendor', ...over });

console.log('Checks');
await ok('a job needs a vendor, material, date and quantity', () => {
  assert.equal(validateJob(job()), '');
  assert.match(validateJob(job({ vendorName: '' })), /vendor/);
  assert.match(validateJob(job({ qty: 0 })), /quantity/);
  assert.match(validateJob(job({ jobCost: -1 })), /cost/);
  assert.match(validateJob(job({ status: 'returned' })), /return date/);
  assert.match(validateJob(job({ status: 'returned', returnDate: '2026-11-30', returnQty: 1 })), /before/);
  assert.equal(validateJob(job({ id: '../x' })), 'Invalid entry');
});
await ok('cleanJob keeps known fields; return fields only when returned', () => {
  const c = cleanJob(job({ extra: 1, returnDate: '2026-12-05', returnQty: 9 }));
  assert.equal(c.extra, undefined);
  assert.deepEqual([c.returnDate, c.returnQty], ['', 0]);
});
await ok('client material: client, material, in or out, quantity', () => {
  assert.equal(validateMaterial({ date: '2026-12-01', clientName: 'DiceCodes Labs', material: 'Fabric', qty: 10, direction: 'in' }), '');
  assert.match(validateMaterial({ date: '2026-12-01', clientName: 'DiceCodes Labs', material: 'Fabric', qty: 10, direction: 'x' }), /In or Out/);
});

console.log('Ledger');
const jobs = [
  job(),
  job({ id: 'job_2', status: 'returned', returnDate: '2026-12-05', returnQty: 95, jobCost: 3000 }),
  job({ id: 'job_3', vendorName: ' sharma  powder coating', material: 'Pipe', unit: 'pcs', qty: 20, jobCost: 0 }),
  job({ id: 'job_4', vendorName: 'Verma Buffing', jobCost: 1000 }),
];
const expenses = [{ jobWorkId: 'job_1', amount: 2000 }, { jobWorkId: 'job_2', amount: 3000 }, { jobWorkId: 'other', amount: 99 }];
await ok('paid and unpaid of one job come from its expenses', () => {
  assert.deepEqual(jobMoney(jobs[0], expenses), { cost: 5000, paid: 2000, unpaid: 3000 });
  assert.deepEqual(jobMoney(jobs[1], expenses), { cost: 3000, paid: 3000, unpaid: 0 });
  assert.equal(pendingQty(jobs[1]), 5);
});
await ok('vendor ledger: one row per vendor (case and spaces ignored), per material sent / returned / pending', () => {
  const l = vendorLedger(jobs, expenses);
  const sharma = l.find((v) => /sharma/i.test(v.vendor));
  assert.equal(l.length, 2);
  assert.deepEqual([sharma.jobs, sharma.atVendor, sharma.cost, sharma.paid, sharma.unpaid], [3, 2, 8000, 5000, 3000]);
  assert.deepEqual(sharma.materials.find((m) => m.material === 'MS sheet'), { material: 'MS sheet', unit: 'kg', sent: 200, returned: 95, pending: 105 });
  assert.equal(sharma.materials.find((m) => m.material === 'Pipe').pending, 20);
});
await ok('paying a job is a Job work expense linked to it', () => {
  const e = jobExpense({ job: jobs[0], amount: 3000, date: '2026-12-10', paymentMode: 'UPI', owner: { gstin: '29ABCDE1234F1ZW', businessName: 'DiceCodes' } });
  assert.deepEqual([e.category, e.jobWorkId, e.amount, e.paymentStatus, e.vendorName], [JOB_CATEGORY, 'job_1', 3000, 'paid', 'Sharma Powder Coating']);
});
await ok('client material balance = in - out, per client and material', () => {
  const b = materialBalances([
    { clientName: 'DiceCodes Labs', material: 'Fabric', unit: 'm', qty: 100, direction: 'in' },
    { clientName: 'dicecodes labs', material: 'Fabric', unit: 'm', qty: 60, direction: 'out' },
    { clientName: 'DiceCodes Labs', material: 'Thread', unit: 'kg', qty: 2, direction: 'in' },
  ]);
  assert.deepEqual(b.map((r) => [r.material, r.in, r.out, r.balance]), [['Fabric', 100, 60, 40], ['Thread', 2, 0, 2]]);
});

console.log('Server routes (scratch books, port 47424)');
const srv = await startServer();
try {
  const { call } = srv;
  const owner = { ownerGstin: '29ABCDE1234F1ZW', ownerName: 'DiceCodes' };
  const saved = await call('POST', '/job-work', { ...job({ id: undefined }), ...owner });
  await ok('job saved with a server id', () => assert.match(saved.json?.id || '', /^job_/));
  await ok('a job without material is refused', async () => assert.equal((await call('POST', '/job-work', job({ id: undefined, material: '' }))).status, 400));
  const mat = await call('POST', '/client-material', { date: '2026-12-01', clientName: 'DiceCodes Labs', material: 'Fabric', qty: 10, direction: 'in', ...owner });
  await ok('client material saved', () => assert.match(mat.json?.id || '', /^mat_/));
  const all = (await call('GET', '/export')).json;
  await ok('export carries job work and client material', () => assert.deepEqual([all.jobWork.length, all.clientMaterial.length], [1, 1]));
  await call('DELETE', `/job-work/${saved.json.id}`);
  await call('DELETE', `/client-material/${mat.json.id}`);
  const imp = await call('POST', '/import', { jobWork: all.jobWork, clientMaterial: all.clientMaterial });
  await ok('import brings them back', () => assert.deepEqual([imp.json.jobWorkCount, imp.json.clientMaterialCount], [1, 1]));
} finally {
  await srv.stop();
}
console.log(`\n${n} passed`);
