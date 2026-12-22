/*
 * v1.10.90 (#297) - Job work (Stock & buying -> Job work).
 * Based on PR #270 by @00Abid, kept on the server instead of the browser:
 *   data/job-work         material you send to a vendor (supplier) for
 *                         processing: date, challan no., material, qty, unit,
 *                         job cost, At vendor / Returned (return date and qty);
 *   data/client-material  material a client gives you for job work, in or out.
 * Both per business (ownerGstin / ownerName). Paying a job is an ordinary
 * expense (category Job work) that carries jobWorkId, so Profit & Loss and
 * Cash & bank count it with no code of their own; the job is paid when those
 * expenses cover its cost.
 *
 * Standalone (imports nothing), so the server checks records with the same rules.
 */
export const JOB_CATEGORY = 'Job work';
export const JOB_STATUS = [['at-vendor', 'At vendor'], ['returned', 'Returned']];

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const str = (v) => (typeof v === 'string' ? v.trim() : '');
// v1.10.90 (speed) - one collator, as localeCompare(a, b, undefined, { sensitivity: 'base' }) without making one per call.
const byName = new Intl.Collator(undefined, { sensitivity: 'base' }).compare;
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const MAX = 1e9;
const isIsoDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if (!m) return false;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.getMonth() === Number(m[2]) - 1 && dt.getDate() === Number(m[3]);
};
const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
const textProblem = (rec, limits) => {
  for (const [k, max] of Object.entries(limits)) {
    if (rec[k] !== undefined && rec[k] !== null && typeof rec[k] !== 'string') return 'Invalid entry';
    if (str(rec[k]).length > max) return `${k} is too long (${max} letters at most)`;
  }
  return '';
};
const baseProblem = (r) => {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return 'Invalid entry';
  if (r.id !== undefined && (typeof r.id !== 'string' || !ID.test(r.id))) return 'Invalid entry';
  return '';
};

// ---- job work sent to a vendor ----
const JOB_TEXT = { vendorName: 200, supplierId: 80, challanNo: 40, material: 200, unit: 20, note: 300, ownerGstin: 30, ownerName: 200, createdAt: 40 };

export function validateJob(j) {
  const base = baseProblem(j) || textProblem(j || {}, JOB_TEXT);
  if (base) return base;
  if (!str(j.vendorName)) return 'Enter the vendor';
  if (!str(j.material)) return 'Enter the material sent';
  if (!isIsoDate(j.date)) return 'Enter the date sent';
  const qty = num(j.qty);
  if (!(qty > 0 && qty <= MAX)) return 'Enter the quantity sent';
  const cost = j.jobCost === '' || j.jobCost === undefined ? 0 : num(j.jobCost);
  if (!(cost >= 0 && cost <= MAX)) return 'Enter the job cost (0 or more)';
  if (!JOB_STATUS.some(([v]) => v === j.status)) return 'Choose At vendor or Returned';
  if (j.status === 'returned') {
    if (!isIsoDate(j.returnDate)) return 'Enter the return date';
    if (j.returnDate < j.date) return 'The return date is before the date sent';
    const back = num(j.returnQty);
    if (!(back >= 0 && back <= MAX)) return 'Enter the quantity returned';
  }
  return '';
}

export const cleanJob = (j) => ({
  ...(j.id ? { id: j.id } : {}),
  date: j.date, challanNo: str(j.challanNo),
  vendorName: str(j.vendorName), supplierId: str(j.supplierId),
  material: str(j.material), qty: r3(j.qty), unit: str(j.unit),
  jobCost: r2(j.jobCost), status: j.status,
  returnDate: j.status === 'returned' ? j.returnDate : '',
  returnQty: j.status === 'returned' ? r3(j.returnQty) : 0,
  note: str(j.note),
  ownerGstin: str(j.ownerGstin), ownerName: str(j.ownerName),
  createdAt: str(j.createdAt) || new Date().toISOString(),
});

// What has been paid for a job (its expenses) and what is still to pay.
export function jobMoney(job, expenses) {
  const paid = r2((expenses || []).filter((e) => e && e.jobWorkId === job.id).reduce((s, e) => s + (Number(e.amount) || 0), 0));
  return { cost: r2(job.jobCost), paid, unpaid: Math.max(0, r2((Number(job.jobCost) || 0) - paid)) };
}
export const pendingQty = (job) => (job.status === 'returned' ? Math.max(0, r3(job.qty - job.returnQty)) : r3(job.qty));

// Vendor-wise ledger: per vendor, each material (and unit) sent, returned and
// still at the vendor, and the job cost, paid and unpaid. Names compared
// without case or extra spaces.
const keyOf = (s) => str(s).replace(/\s+/g, ' ').toLowerCase();
export function vendorLedger(jobs, expenses) {
  const vendors = new Map();
  for (const j of jobs || []) {
    const vk = keyOf(j.vendorName);
    if (!vendors.has(vk)) vendors.set(vk, { vendor: str(j.vendorName), jobs: 0, atVendor: 0, cost: 0, paid: 0, unpaid: 0, materials: new Map() });
    const v = vendors.get(vk);
    const m = jobMoney(j, expenses);
    v.jobs++;
    if (j.status !== 'returned') v.atVendor++;
    v.cost = r2(v.cost + m.cost); v.paid = r2(v.paid + m.paid); v.unpaid = r2(v.unpaid + m.unpaid);
    const mk = `${keyOf(j.material)}|${keyOf(j.unit)}`;
    if (!v.materials.has(mk)) v.materials.set(mk, { material: str(j.material), unit: str(j.unit), sent: 0, returned: 0, pending: 0 });
    const row = v.materials.get(mk);
    row.sent = r3(row.sent + (Number(j.qty) || 0));
    row.returned = r3(row.returned + (j.status === 'returned' ? Number(j.returnQty) || 0 : 0));
    row.pending = r3(row.pending + pendingQty(j));
  }
  return [...vendors.values()]
    .map((v) => ({ ...v, materials: [...v.materials.values()] }))
    .sort((a, b) => b.unpaid - a.unpaid || byName(a.vendor, b.vendor));
}

// The expense recorded when a job is paid.
export function jobExpense({ job, amount, date, paymentMode, accountId, owner }) {
  return {
    date,
    description: `Job work: ${job.material}${job.challanNo ? ` (challan ${job.challanNo})` : ''}`,
    category: JOB_CATEGORY,
    amount: r2(amount), gstAmount: 0, gstPercent: 0,
    vendorName: job.vendorName, vendorGstin: '', invoiceNo: job.challanNo || '',
    paymentMode: paymentMode || 'Cash',
    ...(accountId ? { accountId } : {}),
    paymentStatus: 'paid', paidAmount: r2(amount), interstate: false, note: '',
    ownerGstin: owner?.gstin || '', ownerName: owner?.businessName || '',
    jobWorkId: job.id,
  };
}

// ---- client material in / out ----
const MAT_TEXT = { clientName: 200, clientId: 80, material: 200, unit: 20, note: 300, ownerGstin: 30, ownerName: 200, createdAt: 40 };

export function validateMaterial(m) {
  const base = baseProblem(m) || textProblem(m || {}, MAT_TEXT);
  if (base) return base;
  if (!str(m.clientName)) return 'Enter the client';
  if (!str(m.material)) return 'Enter the material';
  if (m.direction !== 'in' && m.direction !== 'out') return 'Choose In or Out';
  if (!isIsoDate(m.date)) return 'Enter the date';
  const qty = num(m.qty);
  if (!(qty > 0 && qty <= MAX)) return 'Enter the quantity';
  return '';
}

export const cleanMaterial = (m) => ({
  ...(m.id ? { id: m.id } : {}),
  date: m.date, direction: m.direction,
  clientName: str(m.clientName), clientId: str(m.clientId),
  material: str(m.material), qty: r3(m.qty), unit: str(m.unit), note: str(m.note),
  ownerGstin: str(m.ownerGstin), ownerName: str(m.ownerName),
  createdAt: str(m.createdAt) || new Date().toISOString(),
});

// Per client and material (and unit): received, returned, still with you.
export function materialBalances(entries) {
  const rows = new Map();
  for (const e of entries || []) {
    const k = `${keyOf(e.clientName)}|${keyOf(e.material)}|${keyOf(e.unit)}`;
    if (!rows.has(k)) rows.set(k, { clientName: str(e.clientName), material: str(e.material), unit: str(e.unit), in: 0, out: 0, balance: 0 });
    const row = rows.get(k);
    if (e.direction === 'in') row.in = r3(row.in + (Number(e.qty) || 0));
    else row.out = r3(row.out + (Number(e.qty) || 0));
    row.balance = r3(row.in - row.out);
  }
  return [...rows.values()].sort((a, b) => byName(a.clientName, b.clientName) || a.material.localeCompare(b.material));
}
