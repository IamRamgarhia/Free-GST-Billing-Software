// v1.10.90 (#265) - Reports > By agent: invoices, sales value before GST and
// commission for each agent in the period chosen above. The maths is
// agentSales() in utils/agents.js. Shown with Settings -> Features -> Agents
// and commission on.
import { formatCurrency } from '../utils';
import { agentSales } from '../utils/agents';
import { billCurrency } from '../utils/partyOutstanding';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const HEADERS = ['Agent', 'Phone', 'Invoices', 'Sales (before GST)', 'Sales total', 'Commission'];

// bills come from ReportsView, already narrowed to this business with cancelled invoices left out.
export default function AgentReport({ bills, from, to, currency, subtitle, periodLabel }) {
  const { rows, total } = agentSales(bills.filter((b) => billCurrency(b) === currency), { from, to });
  const money = (n) => formatCurrency(n, currency);
  const cells = (r) => [r.invoices, money(r.sales), money(r.total), money(r.commission)];
  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Sales by agent<HelpButton title="Sales by agent" doc="clients#agents" size={16} /></h3>
        <TableExport title="Sales by agent" filename={`Sales-by-agent-${periodLabel}`} subtitle={subtitle} headers={HEADERS}
          rows={[...rows.map((r) => [r.name, r.phone, r.invoices, r.sales, r.total, r.commission]), ['Total', '', total.invoices, total.sales, total.total, total.commission]]} />
      </div>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 1.25rem 0.75rem' }}>
        Commission = sales before GST × the commission % on each invoice. Credit notes are subtracted; invoices with no agent are left out.
      </p>
      {rows.length === 0 ? (
        <div className="empty-state"><p>No invoices with an agent in this period. Set the agent on a client, or under More invoice details on an invoice.</p></div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: '640px' }}>
            <thead><tr>{HEADERS.map((h, i) => <th key={h} style={i > 1 ? { textAlign: 'right' } : undefined}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className="font-medium">{r.name}</td>
                  <td className="text-muted">{r.phone || '-'}</td>
                  {cells(r).map((v, i) => <td key={i} style={{ textAlign: 'right', ...(i === 3 ? { fontWeight: 700 } : {}) }}>{v}</td>)}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 'bold', borderTop: '2px solid var(--border)' }}>
                <td>Total</td><td />
                {cells(total).map((v, i) => <td key={i} style={{ textAlign: 'right' }}>{v}</td>)}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
