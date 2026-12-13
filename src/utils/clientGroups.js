// (#300) - client groups: an optional group on a client (a brand
// dealership, Dealer / Retail, a delivery route...), for filtering the
// Clients list and the reports. The client side of the product brand
// (#142): typed freely, the ones already used are offered back.
// Pure functions (no fetch / React), so scripts/client-groups-test.mjs
// can run them in Node.
import { clientKey } from '../utils.js';

const low = (s) => String(s ?? '').trim().toLowerCase();

// Every group in use, sorted. The same group typed in other capitals
// counts once (the first spelling is kept), like brandOptions.
export function groupOptions(clients) {
  const seen = new Map();
  for (const c of clients || []) {
    const g = String(c?.group ?? '').trim();
    if (g && !seen.has(low(g))) seen.set(low(g), g);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

// The group of the saved client with this name, '' when there is none
// (not saved, or no group on them).
export function groupOfClient(clients, name) {
  const key = clientKey(name);
  const found = (clients || []).find((c) => clientKey(c.name) === key);
  return String(found?.group ?? '').trim();
}

// Only the bills of clients in this group. '' = every bill. When a group
// is picked, a bill whose client is not saved (or has no group) is left
// out, as a brand filter leaves out lines with no product.
export function billsInGroup(bills, clients, group) {
  if (!low(group)) return bills || [];
  const names = new Set((clients || [])
    .filter((c) => low(c.group) === low(group))
    .map((c) => clientKey(c.name)));
  return (bills || []).filter((b) => names.has(clientKey(b.clientName)));
}
