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
