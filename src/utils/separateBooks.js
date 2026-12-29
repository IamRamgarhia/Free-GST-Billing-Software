// Make every business in one install fully separate: clients, products (with
// their stock), suppliers and stock adjustments were one shared list. This is
// the PLAN only (pure: no fs, no fetch) - server.js reads the books, writes
// `writes` in order and saves `report`. Tested in scripts/separate-books-test.mjs.
//
// The rule, per shared (no owner) product / client / supplier:
//   - its home is the business that uses it most; home keeps the original id,
//     every OTHER business that uses it gets a copy (id copyId(id, business)).
//   - only the other businesses' records are rewritten to point at their copy.
//   - stock: home keeps today's stock less what the other businesses moved,
//     each copy holds what its own business moved; the copies must add up to
//     today's stock or nothing is written (report.ok false).
//   - an opening balance stays on the home copy only.
// Records that already name an owner are left as they are, so running the plan
// again on its own result writes nothing.
import { businessKeyOf, clientKey, isServiceProduct } from '../utils.js';
import { closingStock } from './products.js';
import { ownedBy } from './companyBackup.js';

const BEFORE_ALL = '0000-00-00'; // every dated move is after it
const round3 = (n) => Math.round(n * 1000) / 1000;
const nameKey = (v) => String(v || '').trim().toLowerCase();
// A copy starts with none of these: the opening balance, and a supplier's
// payments made before (they are the home business's, audit).
const OPENING = ['openingBalance', 'openingBalanceDate', 'openingBalanceType', 'openingBalanceBusiness', 'openingPayments'];
// folder name on disk -> key in `all`
const OWNED_FOLDERS = {
  bills: 'bills', purchases: 'purchases', 'purchase-orders': 'purchaseOrders', recurring: 'recurring',
  'debit-notes': 'debitNotes', productions: 'productions', 'client-material': 'clientMaterial', 'job-work': 'jobWork',
  'stock-adjustments': 'stockAdjustments',
};

// FNV-1a, 6 base-36 characters.
const hash6 = (text) => {
  let h = 0x811c9dc5;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(6, '0').slice(-6);
};
// v1.10.90 (#326) - while the books are being separated (at start and after a
// business is added, books imported or a backup restored), a change and the
// lists it touches wait for it.
// v1.10.91 (#332) - "stuck at starting screen some time": HEAD reads like GET.
// Waiting on it held the start screen's check (HEAD /api/profile) for as long
// as the separation took, so a big set of books timed it out again and again.
export const SEPARATED_LISTS = /^\/api\/(clients|products|suppliers|stock-adjustments|bills|purchases|purchase-orders|recurring|debit-notes|productions|client-material|job-work|export|meta)/i;
export const waitsForSeparation = (method, path) => (method !== 'GET' && method !== 'HEAD') || SEPARATED_LISTS.test(path);

export const copyId = (id, businessKey) => `${id}-${hash6(businessKey)}`;

const hasOwner = (r) => !!(String(r?.ownerGstin || '').trim() || String(r?.ownerName || '').trim());
const ownerFields = (c) => ({ ownerGstin: c.gstin || '', ownerName: c.businessName || '' });
const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
const list = (all, k) => (Array.isArray(all?.[k]) ? all[k] : []);

// The business (key) a record belongs to, or '' when it names none of them.
const sellerKeyOf = (record, companies) => {
  const c = companies.find((co) => ownedBy(record, co));
  return c ? businessKeyOf(c) : '';
};

// Business with the most uses; ties -> most bills, then the first in the list
// of businesses (not the one open: a run after a restart with another business
// open must pick the same one, review).
function pickHome(counts, billCount, activeKey, order = []) {
  const keys = [...counts.keys()];
  // Used by no business: the one with the most invoices (then the first), never
  // simply the one open - a new, empty business must not take the catalogue (audit).
  if (!keys.length) return [...order].sort((a, b) => (billCount.get(b) || 0) - (billCount.get(a) || 0))[0] ?? activeKey;
  const score = (k) => [counts.get(k) || 0, billCount.get(k) || 0, -(order.includes(k) ? order.indexOf(k) : order.length)];
  return keys.reduce((best, k) => {
    const [a, b] = [score(k), score(best)];
    return a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))) ? k : best;
  });
}
const bump = (map, id, key) => {
  if (!map.has(id)) map.set(id, new Map());
  map.get(id).set(key, (map.get(id).get(key) || 0) + 1);
};

// ---- products: which ids a record uses ----
const itemsOf = (folder, r) => (folder === 'bills' ? r?.data?.items : r?.items) || [];
const appliedOf = (folder, r) => (folder === 'bills' ? r?.data?.stockApplied : r?.stockApplied) || {};
function productIdsIn(folder, r, byName) {
  const ids = new Set(Object.keys(appliedOf(folder, r)));
  for (const it of itemsOf(folder, r)) {
    const id = it?.productId || (folder === 'purchases' ? byName.get(nameKey(it?.name)) : '');
    if (id) ids.add(id);
    for (const k of it?.kitItems || []) if (k?.productId) ids.add(k.productId);
  }
  if (r?.productId) ids.add(r.productId);
  for (const m of r?.materials || []) if (m?.productId) ids.add(m.productId);
  return ids;
}
// The ids plus every part of a kit / bill of materials among them (all levels).
function withParts(ids, productMap) {
  const out = new Set();
  const add = (id) => {
    if (out.has(id)) return;
    out.add(id);
    for (const l of productMap.get(id)?.bom || []) if (l?.productId) add(l.productId);
  };
  ids.forEach(add);
  return out;
}

// ---- rewriting a record's product ids for one business ----
// Values are kept as saved (rounded only where two ids become one), so a
// record with nothing to change compares equal and is not written.
const remapApplied = (applied, mapId) => {
  const out = {};
  for (const [id, q] of Object.entries(applied)) {
    const k = mapId(id);
    out[k] = k in out ? round3((Number(out[k]) || 0) + (Number(q) || 0)) : q;
  }
  return out;
};
const remapItem = (it, mapId, nameId) => {
  if (!it || typeof it !== 'object') return it;
  const next = { ...it };
  const id = it.productId || nameId(it);
  if (id && (it.productId || mapId(id) !== id)) next.productId = mapId(id);
  if (Array.isArray(it.kitItems)) next.kitItems = it.kitItems.map((k) => (k?.productId ? { ...k, productId: mapId(k.productId) } : k));
  return next;
};
function remapProducts(folder, r, mapId, byName) {
  // A purchase line found by name gets its product id only where it changes.
  const nameId = (it) => (folder === 'purchases' ? byName.get(nameKey(it?.name)) || '' : '');
  const items = (xs) => (Array.isArray(xs) ? xs.map((it) => remapItem(it, mapId, nameId)) : xs);
  if (folder === 'bills') {
    if (!r.data) return r;
    const { data } = r;
    return { ...r, data: { ...data, items: items(data.items), ...(data.stockApplied ? { stockApplied: remapApplied(data.stockApplied, mapId) } : {}) } };
  }
  const out = { ...r, ...(r.items ? { items: items(r.items) } : {}) };
  if (r.stockApplied) out.stockApplied = remapApplied(r.stockApplied, mapId);
  if (r.productId) out.productId = mapId(r.productId);
  if (Array.isArray(r.materials)) out.materials = r.materials.map((m) => (m?.productId ? { ...m, productId: mapId(m.productId) } : m));
  return out;
}

// ---- stock ----
const tracksStock = (p) => !isServiceProduct(p) && !p.kit && p.stock !== '' && p.stock !== null && p.stock !== undefined;
const emptyGroup = () => ({ bills: [], purchases: [], productions: [], debitNotes: [], adjustments: [] });
const STOCK_LISTS = { bills: 'bills', purchases: 'purchases', productions: 'productions', 'debit-notes': 'debitNotes', 'stock-adjustments': 'adjustments' };
// What a group's records moved, per id: closingStock from zero back past every date.
function movesOf(group, zeroed) {
  const closing = closingStock(zeroed, group.bills, group.purchases, BEFORE_ALL, group.productions, group.debitNotes, group.adjustments);
  return (id) => -(closing.get(id) || 0);
}

function buildContext(all, companies, active) {
  const keys = companies.map(businessKeyOf);
  const activeKey = keys.includes(businessKeyOf(active)) ? businessKeyOf(active) : keys[0];
  const products = list(all, 'products');
  const productMap = new Map(products.map((p) => [p.id, p]));
  const byName = new Map(products.map((p) => [nameKey(p.name), p.id]));
  const owned = []; // [{ folder, record, key }] of records that name a business
  const noSeller = {};
  const groups = new Map([...keys.map((k) => [k, emptyGroup()]), ['', emptyGroup()]]);
  const billCount = new Map();
  for (const [folder, k] of Object.entries(OWNED_FOLDERS)) {
    for (const record of list(all, k)) {
      if (!record?.id) continue;
      const key = folder === 'stock-adjustments' && !hasOwner(record) ? '' : sellerKeyOf(record, companies);
      if (key) owned.push({ folder, record, key });
      else if (folder !== 'stock-adjustments') (noSeller[folder] ||= []).push(record.id);
      if (STOCK_LISTS[folder]) groups.get(key)[STOCK_LISTS[folder]].push(record);
      if (key && folder === 'bills') billCount.set(key, (billCount.get(key) || 0) + 1);
    }
  }
  return { all, companies, keys, activeKey, products, productMap, byName, owned, noSeller, groups, billCount };
}

// productId -> { home, users: Set of business keys } for every product with no owner.
function planProducts(ctx) {
  const shared = ctx.products.filter((p) => p?.id && !hasOwner(p));
  const sharedIds = new Set(shared.map((p) => p.id));
  const origOf = new Map(shared.flatMap((p) => ctx.keys.map((k) => [copyId(p.id, k), p.id])));
  const counts = new Map();
  for (const { folder, record, key } of ctx.owned) {
    const ids = [...productIdsIn(folder, record, ctx.byName)].map((id) => origOf.get(id) || id);
    for (const id of withParts(ids, ctx.productMap)) if (sharedIds.has(id)) bump(counts, id, key);
  }
  return new Map(shared.map((p) => {
    const c = counts.get(p.id) || new Map();
    const home = pickHome(c, ctx.billCount, ctx.activeKey, ctx.keys);
    return [p.id, { product: p, home, users: new Set([home, ...c.keys()]) }];
  }));
}
// The id a business uses for a product (unchanged for owned / unknown ones).
const idFor = (plan) => (id, key) => {
  const p = plan.get(id);
  return !p || p.home === key ? id : copyId(id, key);
};

// Stock of each version of each product, or { error }.
function splitStock(ctx, plan) {
  const copies = [...plan.values()].flatMap(({ product }) => ctx.keys.map((k) => ({ id: copyId(product.id, k), name: `\u0000${product.id}`, stock: 0 })));
  const zeroed = [...copies, ...ctx.products.map((p) => ({ ...p, stock: 0 }))];
  const mv = new Map([...ctx.groups].map(([k, g]) => [k, movesOf(g, zeroed)]));
  const total = movesOf(Object.fromEntries(Object.keys(emptyGroup()).map((f) => [f, [...ctx.groups.values()].flatMap((g) => g[f])])), zeroed);
  const own = (fn, id, k) => fn(id) + fn(copyId(id, k));
  const every = (fn, id) => ctx.keys.reduce((s, k) => s + fn(copyId(id, k)), fn(id));
  const stock = new Map(); // `${id}|${key}` -> quantity
  const bad = [];
  for (const { product: p, home, users } of plan.values()) {
    if (!tracksStock(p)) continue;
    const today = Number(p.stock);
    const opening = today - every(total, p.id);
    let sum = 0;
    for (const k of users) {
      const q = round3((k === home ? opening + every(mv.get(''), p.id) : 0) + own(mv.get(k), p.id, k));
      stock.set(`${p.id}|${k}`, q);
      sum += q;
    }
    if (!(Math.abs(sum - today) <= 0.001)) bad.push(p.id);
  }
  return bad.length ? { error: `stock of ${bad.length} product(s) would not add up to today's stock`, bad } : { stock };
}

const versionOf = (base, company, extra) => ({ ...base, ...extra, ...ownerFields(company) });
const companyOf = (ctx, key) => ctx.companies[ctx.keys.indexOf(key)];

function productWrites(ctx, plan, stock) {
  const copies = [];
  const originals = [];
  const negative = [];
  const mapId = idFor(plan);
  for (const { product: p, home, users } of plan.values()) {
    for (const k of [home, ...[...users].filter((u) => u !== home)]) {
      const bom = Array.isArray(p.bom) ? { bom: p.bom.map((l) => (l?.productId ? { ...l, productId: mapId(l.productId, k) } : l)) } : {};
      const qty = tracksStock(p) ? { stock: stock.get(`${p.id}|${k}`) } : {};
      if (qty.stock < 0) negative.push({ productId: p.id, name: p.name || '', business: k, stock: qty.stock });
      // A copy of a service or kit holds no stock at all.
      const base = k !== home && (isServiceProduct(p) || p.kit) ? Object.fromEntries(Object.entries(p).filter(([f]) => f !== 'stock')) : p;
      const id = k === home ? p.id : copyId(p.id, k);
      const record = versionOf(base, companyOf(ctx, k), { ...bom, ...qty, id, ...(k === home ? {} : { copiedFrom: p.id }) });
      (k === home ? originals : copies).push({ folder: 'products', id, record });
    }
  }
  return { copies, originals, negative };
}

// Clients or suppliers: home by the counts given, copies without the opening balance.
function partyWrites(ctx, folder, parties, countsFor, homeHint) {
  const plan = new Map();
  const copies = [];
  const originals = [];
  for (const party of parties.filter((x) => x?.id && !hasOwner(x))) {
    const counts = countsFor(party);
    const hint = homeHint(party);
    const home = ctx.keys.includes(hint) ? hint : pickHome(counts, ctx.billCount, ctx.activeKey, ctx.keys);
    const others = [...counts.keys()].filter((k) => k !== home);
    plan.set(party.id, { party, home, others });
    originals.push({ folder, id: party.id, record: versionOf(party, companyOf(ctx, home), {}) });
    for (const k of others) {
      const id = copyId(party.id, k);
      const blank = Object.fromEntries(OPENING.filter((f) => f in party).map((f) => [f, Array.isArray(party[f]) ? [] : '']));
      copies.push({ folder, id, record: versionOf(party, companyOf(ctx, k), { ...blank, id, copiedFrom: party.id }) });
    }
  }
  return { plan, copies, originals };
}

// How many records of each business use a client or supplier. One pass builds
// an index (by id and by name) and each party looks itself up, so big books
// stay quick (review: comparing every party with every record took 34 s for
// 3,000 clients and 30,000 bills). A record found by both id and name counts once.
const idKey = (id) => (id ? `i:${id}` : '');
const nameLookup = (name) => (clientKey(name) ? `n:${clientKey(name)}` : '');
function countUses(ctx, folders, recordKeys, partyKeys) {
  const index = new Map(); // lookup -> Map(business key -> Set of records)
  for (const { folder, record, key } of ctx.owned) {
    if (!folders.includes(folder)) continue;
    for (const lk of recordKeys(record)) {
      if (!lk) continue;
      if (!index.has(lk)) index.set(lk, new Map());
      const byKey = index.get(lk);
      if (!byKey.has(key)) byKey.set(key, new Set());
      byKey.get(key).add(`${folder}/${record.id}`);
    }
  }
  return (party) => {
    const found = new Map();
    for (const lk of partyKeys(party)) {
      for (const [key, recs] of (lk && index.get(lk)) || []) {
        if (!found.has(key)) found.set(key, new Set());
        recs.forEach((r) => found.get(key).add(r));
      }
    }
    return new Map([...found].map(([key, recs]) => [key, recs.size]));
  };
}

function clientPlan(ctx) {
  const billed = countUses(ctx, ['bills'], (r) => [nameLookup(r.clientName)], (c) => [nameLookup(c.name)]);
  const other = countUses(ctx, ['recurring', 'client-material'], (r) => [idKey(r.clientId), nameLookup(r.clientName)], (c) => [idKey(c.id), nameLookup(c.name)]);
  const counts = (c) => {
    const out = billed(c);
    for (const k of other(c).keys()) if (!out.has(k)) out.set(k, 0);
    return out;
  };
  return partyWrites(ctx, 'clients', list(ctx.all, 'clients'), counts, (c) => c.openingBalanceBusiness || '');
}

function supplierPlan(ctx) {
  const counts = countUses(ctx, ['purchases', 'purchase-orders', 'debit-notes', 'job-work'],
    (r) => [idKey(r.supplierId), nameLookup(r.supplierName || r.vendorName)], (s) => [idKey(s.id), nameLookup(s.name)]);
  return partyWrites(ctx, 'suppliers', list(ctx.all, 'suppliers'), counts, () => '');
}

// The owned records of other businesses, pointed at their own copies.
function rewrites(ctx, productPlan, clients, suppliers) {
  const mapId = idFor(productPlan);
  const partyId = (plan, id, key) => (plan.get(id)?.others.includes(key) ? copyId(id, key) : id);
  const out = [];
  for (const { folder, record, key } of ctx.owned) {
    let next = remapProducts(folder, record, (id) => mapId(id, key), ctx.byName);
    if (folder === 'client-material' && record.clientId) next = { ...next, clientId: partyId(clients.plan, record.clientId, key) };
    if (folder === 'job-work' && record.supplierId) next = { ...next, supplierId: partyId(suppliers.plan, record.supplierId, key) };
    if (changed(record, next)) out.push({ folder, id: record.id, record: next });
  }
  return out;
}

// Invoices in the Trash: pointed at their own business's copy, where it has
// one, so one brought back moves that copy's stock (audit). Not counted.
function trashWrites(ctx, productPlan) {
  const mapId = (id, key) => {
    const p = productPlan.get(id);
    return p && p.home !== key && p.users.has(key) ? copyId(id, key) : id;
  };
  return list(ctx.all, 'trash').flatMap((r) => {
    const key = r?.id && r.data ? sellerKeyOf(r, ctx.companies) : '';
    if (!key) return [];
    const to = (id) => mapId(id, key);
    const moved = remapProducts('bills', r, to, ctx.byName);
    const back = r.data.stockReturnedOnDelete;
    const next = back ? { ...moved, data: { ...moved.data, stockReturnedOnDelete: remapApplied(back, to) } } : moved;
    return changed(r, next) ? [{ folder: 'trash', id: r.id, record: next }] : [];
  });
}

// A receipt from before businesses were kept apart (no owner) shows under
// every business, so one payment lowered the client's dues in both (audit).
// It goes to the business of the invoice it settles; failing that, to the one
// business that billed that client. Billed by both: left for the user to
// assign (Receipts, Assign to a business).
function receiptWrites(ctx) {
  const bills = new Map(list(ctx.all, 'bills').map((b) => [b.id, b]));
  const billedBy = new Map(); // client name -> Set of business keys
  for (const { folder, record, key } of ctx.owned) {
    if (folder !== 'bills' || !clientKey(record.clientName)) continue;
    const k = clientKey(record.clientName);
    if (!billedBy.has(k)) billedBy.set(k, new Set());
    billedBy.get(k).add(key);
  }
  return list(ctx.all, 'receipts').flatMap((r) => {
    if (!r?.id || hasOwner(r)) return [];
    const linked = [r.billId, ...(Array.isArray(r.allocations) ? r.allocations.map((a) => a?.billId) : []), r.againstInvoice]
      .map((id) => id && bills.get(id)).find(Boolean);
    const byBill = linked ? sellerKeyOf(linked, ctx.companies) : '';
    const by = billedBy.get(clientKey(r.clientName));
    const key = byBill || (by?.size === 1 ? [...by][0] : '');
    return key ? [{ folder: 'receipts', id: r.id, record: versionOf(r, companyOf(ctx, key), {}) }] : [];
  });
}

// A saved invoice template with no business: the business whose products its
// items are (all the same one); its items' products are then that business's.
// A template with no products, or another business's too, is left for all.
function templateWrites(ctx, productPlan) {
  const homeOf = (id) => {
    const p = ctx.productMap.get(id);
    if (!p) return '';
    return productPlan.get(id)?.home || (hasOwner(p) ? sellerKeyOf(p, ctx.companies) : '');
  };
  return list(ctx.all, 'templates').flatMap((t) => {
    if (!t?.id || hasOwner(t)) return [];
    const items = [...(t.items || []), ...(t.data?.items || [])];
    const homes = new Set(items.map((it) => it?.productId).filter(Boolean).map(homeOf));
    const key = homes.size === 1 ? [...homes][0] : '';
    return key ? [{ folder: 'templates', id: t.id, record: versionOf(t, companyOf(ctx, key), {}) }] : [];
  });
}

// A stock adjustment with no owner goes to its product's home (else the active business).
function adjustmentWrites(ctx, productPlan) {
  return list(ctx.all, 'stockAdjustments').filter((a) => a?.id && !hasOwner(a)).map((a) => {
    const prod = ctx.productMap.get(a.productId);
    const ownerKey = prod && hasOwner(prod) ? sellerKeyOf(prod, ctx.companies) : '';
    const key = productPlan.get(a.productId)?.home || ownerKey || ctx.activeKey;
    return { folder: 'stock-adjustments', id: a.id, record: versionOf(a, companyOf(ctx, key), {}) };
  });
}

function buildReport(ctx, writes, extra) {
  const businesses = Object.fromEntries(ctx.keys.map((k, i) => [k, { name: ctx.companies[i].businessName || '', products: 0, clients: 0, suppliers: 0, 'stock-adjustments': 0, rewritten: 0 }]));
  for (const w of writes) {
    const k = sellerKeyOf(w.record, ctx.companies);
    if (!businesses[k]) continue;
    if (w.folder in businesses[k]) businesses[k][w.folder] += 1;
    else businesses[k].rewritten += 1;
  }
  return { ok: true, writes: writes.length, businesses, ...extra, noSeller: ctx.noSeller };
}

// all: the books ({ clients, products, suppliers, stockAdjustments, bills, ... }),
// companies: the business profiles, active: the one open now.
// -> { writes: [{ folder, id, record }] in order, report }.
export function planSeparation(all, companies, active) {
  const seen = new Set();
  const cos = (companies || []).filter((c) => {
    const k = businessKeyOf(c);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (cos.length < 2) return { writes: [], report: { ok: true, skipped: 'one business' } };
  const ctx = buildContext(all, cos, active);
  const productPlan = planProducts(ctx);
  const split = splitStock(ctx, productPlan);
  if (split.error) return { writes: [], report: { ok: false, reason: split.error, products: split.bad } };
  const prods = productWrites(ctx, productPlan, split.stock);
  const clients = clientPlan(ctx);
  const suppliers = supplierPlan(ctx);
  const writes = [
    ...prods.copies, ...clients.copies, ...suppliers.copies,
    ...rewrites(ctx, productPlan, clients, suppliers), ...trashWrites(ctx, productPlan),
    ...prods.originals, ...clients.originals, ...suppliers.originals, ...adjustmentWrites(ctx, productPlan),
    ...receiptWrites(ctx), ...templateWrites(ctx, productPlan),
  ];
  const openingHomeOnly = [...clients.plan.values()]
    .filter(({ party, others }) => others.length && Number(party.openingBalance) > 0 && !party.openingBalanceBusiness)
    .map(({ party, home }) => ({ clientId: party.id, name: party.name || '', home }));
  return { writes, report: buildReport(ctx, writes, { negativeStock: prods.negative, openingBalanceHomeOnly: openingHomeOnly }) };
}
