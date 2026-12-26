// v1.10.90 - which daily backup copies to keep: the last 14 days, and the last
// copy of each of the 12 months before. Was the last 30 days: a year is now
// covered by at most 26 copies instead of a month by 30.
export const KEEP_DAYS = 14;
export const KEEP_MONTHS = 12;

// names: "YYYY-MM-DD" folder names. Returns the ones to delete.
export function backupsToDelete(names) {
  const sorted = [...names].sort().reverse(); // newest first
  const recent = new Set(sorted.slice(0, KEEP_DAYS));
  const monthly = new Set();
  const seen = new Set();
  for (const n of sorted) {
    if (recent.has(n)) { seen.add(n.slice(0, 7)); continue; }
    const month = n.slice(0, 7);
    if (seen.has(month)) continue;
    seen.add(month);
    if (monthly.size < KEEP_MONTHS) monthly.add(n);
  }
  return sorted.filter(n => !recent.has(n) && !monthly.has(n));
}

// v1.10.90 - files filed by year and month: "2026-12-26" -> ['2026', '12 December'].
// One-company backup files and the PDF copies in Saved Invoices use it. A date
// that is not YYYY-MM-... gives this month.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function yearMonthFolders(isoDate, now = new Date()) {
  const m = /^(\d{4})-(\d{2})/.exec(String(isoDate || ''));
  const month = m ? Number(m[2]) : 0;
  if (month >= 1 && month <= 12) return [m[1], `${m[2]} ${MONTHS[month - 1]}`];
  return [String(now.getFullYear()), `${String(now.getMonth() + 1).padStart(2, '0')} ${MONTHS[now.getMonth()]}`];
}

// The dated files "<head><YYYY-MM-DD>.json" in `dir`, both loose (as written
// before the year folders) and in its <YYYY>\<MM Month> folders:
// Map date -> [paths]. `readdir` (async, names) and `join` come from the
// caller (fs.promises.readdir, path.join), so this file stays free of imports.
export async function datedFiles(dir, head, readdir, join) {
  const out = new Map();
  const names = async (d) => { try { return await readdir(d); } catch { return []; } };
  const take = async (folder) => {
    for (const n of await names(folder)) {
      const date = n.startsWith(head) && n.endsWith('.json') ? n.slice(head.length, -5) : '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) out.set(date, [...(out.get(date) || []), join(folder, n)]);
    }
  };
  await take(dir);
  for (const y of (await names(dir)).filter((n) => /^\d{4}$/.test(n))) {
    for (const m of (await names(join(dir, y))).filter((n) => /^\d{2} [A-Za-z]+$/.test(n))) await take(join(dir, y, m));
  }
  return out;
}
