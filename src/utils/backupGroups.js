// v1.10.90 (easy settings) - the daily backups list in Settings, grouped as
// year -> month -> day (asked for: "like years, months and days"), dates the
// Indian way. Only the screen: the folders stay data/backups/YYYY-MM-DD.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT = MONTHS.map((m) => m.slice(0, 3));

const parts = (date) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
};

// "2026-12-22" -> "Tue 22 Dec".
export const dayLabel = (date) => {
  const p = parts(date);
  if (!p) return String(date || '');
  return `${DAYS[new Date(p.y, p.mo - 1, p.d).getDay()]} ${p.d} ${SHORT[p.mo - 1]}`;
};

// [{ date, ... }] -> [{ year, count, months: [{ key, name, count, days: [...] }] }],
// newest first. Rows whose date does not parse go in an "Other" year at the end.
export function groupBackups(list) {
  const years = new Map();
  for (const b of list || []) {
    const p = parts(b?.date);
    const year = p ? String(p.y) : 'Other';
    const key = p ? `${p.y}-${String(p.mo).padStart(2, '0')}` : 'Other';
    if (!years.has(year)) years.set(year, new Map());
    const months = years.get(year);
    if (!months.has(key)) months.set(key, { key, name: p ? MONTHS[p.mo - 1] : 'Other', days: [] });
    months.get(key).days.push(b);
  }
  const desc = (a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : b.localeCompare(a));
  return [...years.keys()].sort(desc).map((year) => {
    const months = [...years.get(year).values()].sort((a, b) => desc(a.key, b.key))
      .map((m) => ({ ...m, count: m.days.length, days: [...m.days].sort((a, b) => String(b.date).localeCompare(String(a.date))) }));
    return { year, count: months.reduce((n, m) => n + m.count, 0), months };
  });
}
