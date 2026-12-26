// v1.10.90 (#265) - agents / executives (Settings -> Features -> Agents and
// commission, off by default): an optional agent (name, phone) and
// commission % on a client and on an invoice. A new invoice takes its
// client's agent; the agent prints on the invoice only when set
// (filledOrderDetails in utils.js); the commission % is never printed.
// Reports -> By agent: invoices, sales value before GST and commission for a
// period. Pure: no React, no storage (tested in scripts/agent-commission-test.mjs).
import { salesSign, isCancelledBill } from '../utils.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const pct = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? String(Math.min(n, 100)) : ''; };

// The agent fields of a client (or invoice details), cleaned: '' when not set.
export const agentFieldsOf = (c) => ({ agentName: text(c?.agentName, 80), agentPhone: text(c?.agentPhone, 20), agentCommission: pct(c?.agentCommission) });

// One row per agent (name, any case), A-Z: { name, phone, invoices, sales
// (before GST), total (with GST), commission }, and their total. Sales
// invoices dated from..to (either blank: no limit); a credit note takes its
// value and commission off; cancelled invoices, quotes and challans count nothing.
export function agentSales(bills, { from = '', to = '' } = {}) {
  const rows = new Map();
  for (const b of bills || []) {
    const sign = salesSign(b);
    const d = b?.data?.details || {};
    const name = text(d.agentName, 80);
    if (!name || !sign || isCancelledBill(b)) continue;
    if ((from && b.invoiceDate < from) || (to && b.invoiceDate > to)) continue;
    const total = sign * (Number(b.totalAmount) || 0);
    const tax = sign * ((Number(b.totalTaxAmount) || 0) + (Number(b.data?.totals?.tcsAmount) || 0));
    const key = name.replace(/\s+/g, ' ').toLowerCase();
    const row = rows.get(key) || { name, phone: '', invoices: 0, sales: 0, total: 0, commission: 0 };
    row.phone = row.phone || text(d.agentPhone, 20);
    if (sign > 0) row.invoices += 1;
    row.sales += total - tax;
    row.total += total;
    row.commission += (total - tax) * (Number(pct(d.agentCommission)) || 0) / 100;
    rows.set(key, row);
  }
  const list = [...rows.values()].map((r) => ({ ...r, sales: r2(r.sales), total: r2(r.total), commission: r2(r.commission) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const sum = (k) => r2(list.reduce((s, r) => s + r[k], 0));
  return { rows: list, total: { invoices: list.reduce((s, r) => s + r.invoices, 0), sales: sum('sales'), total: sum('total'), commission: sum('commission') } };
}
