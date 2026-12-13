// (#300) - client groups: an optional group on a client (a brand
// dealership, Dealer / Retail, a delivery route...), for filtering the
// Clients list and the reports. The client side of the product brand
// (#142): typed freely, the ones already used are offered back.
// Pure functions (no fetch / React), so scripts/client-groups-test.mjs
// can run them in Node.
import { clientKey } from '../utils.js';

// One key for a group, as clientKey is for a name: case and extra spaces
// do not split a group ("North  Dealer" from a spreadsheet paste is the
// same group as "North Dealer").
export const groupKey = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

// Every group in use, sorted. The same group typed in other capitals
// counts once (the first spelling is kept), like brandOptions.
export function groupOptions(clients) {
  const seen = new Map();
  for (const c of clients || []) {
    const g = String(c?.group ?? '').trim().replace(/\s+/g, ' ');
    if (g && !seen.has(groupKey(g))) seen.set(groupKey(g), g);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

// Each saved client's group by name key, for looking a bill's or a row's
// group up without scanning the clients again. Two saved clients with
// the same name key: the first one's group counts, everywhere.
export function groupByClientKey(clients) {
  const map = new Map();
  for (const c of clients || []) {
    const key = clientKey(c.name);
    if (key && !map.has(key)) map.set(key, String(c.group ?? '').trim().replace(/\s+/g, ' '));
  }
  return map;
}

// Only the bills of clients in this group. '' = every bill. When a group
// is picked, a bill whose client is not saved (or has no group) is left
// out, as a brand filter leaves out lines with no product.
export function billsInGroup(bills, clients, group) {
  const want = groupKey(group);
  if (!want) return bills || [];
  const byKey = groupByClientKey(clients);
  return (bills || []).filter((b) => groupKey(byKey.get(clientKey(b.clientName))) === want);
}
