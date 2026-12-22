// v1.10.90 (#265) - agents: the client's agent on a new invoice, printing
// only when set, and the Sales by agent report with commission.
// Run: `node scripts/agent-commission-test.mjs`
import assert from 'node:assert/strict';
import { agentFieldsOf, agentSales } from '../src/utils/agents.js';
import { filledOrderDetails } from '../src/utils.js';

let n = 0;
const ok = (fn, label) => { fn(); n++; console.log(`  ✓ ${label}`); };
const bill = (no, date, total, tax, details, extra = {}) => ({ id: no, invoiceNumber: no, invoiceType: 'tax-invoice', invoiceDate: date, totalAmount: total, totalTaxAmount: tax, status: 'unpaid', data: { details, totals: {} }, ...extra });
const ravi = { agentName: 'Ravi Kumar', agentPhone: '9876543210', agentCommission: '2' };
const bills = [
  bill('INV-1', '2026-12-01', 11800, 1800, ravi),
  bill('INV-2', '2026-12-05', 5900, 900, { ...ravi, agentName: 'ravi kumar ', agentCommission: '' }),
  bill('INV-3', '2026-12-07', 2360, 360, { agentName: 'Sana', agentCommission: '5' }),
  bill('INV-4', '2026-12-08', 1000, 0, {}),
  bill('INV-5', '2026-12-09', 1180, 180, ravi, { status: 'cancelled' }),
  bill('CN-1', '2026-12-10', 1180, 180, ravi, { invoiceType: 'credit-note' }),
  bill('INV-6', '2027-01-02', 1180, 180, ravi),
];

console.log('\n[#265] Agent on clients and invoices');
ok(() => assert.deepEqual(agentFieldsOf({ agentName: ' Ravi Kumar ', agentPhone: '9876543210', agentCommission: 2 }), { agentName: 'Ravi Kumar', agentPhone: '9876543210', agentCommission: '2' }), 'A client\'s agent, cleaned, for a new invoice');
ok(() => assert.deepEqual(agentFieldsOf({}), { agentName: '', agentPhone: '', agentCommission: '' }), 'A client with no agent clears it');
ok(() => assert.equal(agentFieldsOf({ agentCommission: -3 }).agentCommission, ''), 'A negative commission is no commission');
ok(() => assert.deepEqual(filledOrderDetails(ravi).map((f) => [f.label, f.value]), [['Agent', 'Ravi Kumar, 9876543210']]), 'Printed as Agent: name, phone (the commission is never printed)');
ok(() => assert.deepEqual(filledOrderDetails({}), []), 'Not set: nothing printed');

console.log('\n[#265] Sales by agent');
const dec = agentSales(bills, { from: '2026-12-01', to: '2026-12-31' });
ok(() => assert.deepEqual(dec.rows.map((r) => [r.name, r.invoices, r.sales, r.commission]), [['Ravi Kumar', 2, 14000, 180], ['Sana', 1, 2000, 100]]),
  'December: Ravi 2 invoices, 10000 + 5000 - 1000 credit note = 14000, commission 2% of 10000 less 2% of 1000 = 180; Sana 5% of 2000 = 100');
ok(() => assert.equal(dec.rows[0].phone, '9876543210'), 'With the agent\'s phone');
ok(() => assert.deepEqual(dec.total, { invoices: 3, sales: 16000, total: 18880, commission: 280 }), 'Totals; invoices with no agent and cancelled ones left out');
ok(() => assert.equal(agentSales(bills).rows[0].invoices, 3), 'No period: January counts too');

console.log(`\nagent-commission-test: ${n} passed`);
