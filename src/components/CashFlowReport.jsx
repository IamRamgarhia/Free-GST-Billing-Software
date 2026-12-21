// v1.10.88 (#245, #148) - Reports -> Cash flow: for a period, the money that
// came in and went out of cash in hand and each bank account, by what it was
// (received from clients, paid to suppliers, expenses, the owner's money,
// moves between accounts), with each account's opening and closing balance.
// The maths is utils/accounts.js cashFlow.
import { useState } from 'react';
import { formatCurrency, parseLocalDate } from '../utils';
import { cashFlow } from '../utils/accounts';
import { periodRange } from '../utils/cashBook';
import { useMoneyBook } from './useMoneyBook';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const PERIODS = [['month', 'This month'], ['lastMonth', 'Last month'], ['fy', 'This financial year'], ['all', 'All dates'], ['custom', 'Choose dates']];
const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

export default function CashFlowReport({ businessName }) {
  const { book, lines } = useMoneyBook();
  const [period, setPeriod] = useState('fy');
  const [custom, setCustom] = useState(() => periodRange('month'));
  if (!book) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Loading cash flow…</div>;

  const range = period === 'custom' ? custom : periodRange(period);
  const flow = cashFlow(lines, book.accounts, range);
  const periodLabel = period === 'custom'
    ? [range.from && `from ${showDate(range.from)}`, range.to && `to ${showDate(range.to)}`].filter(Boolean).join(' ') || 'All dates'
    : PERIODS.find(([k]) => k === period)[1];
  const cols = flow.accounts;
  const many = cols.length > 1;
  const money = (v) => (Math.abs(v) < 0.005 ? '-' : formatCurrency(v));
  const row = (label, part, style) => ({ label, amounts: part.amounts, total: part.total, style });
  const table = [
    row('Opening balance', flow.opening, { fontWeight: 600 }),
    ...flow.rows.map((r) => row(r.type === 'out' ? `Less: ${r.label}` : r.label, r, { color: r.type === 'out' ? 'var(--danger)' : 'var(--success)' })),
    row('Total money in', flow.in, { fontWeight: 600 }),
    row('Total money out', flow.out, { fontWeight: 600 }),
    row('Closing balance', flow.closing, { fontWeight: 700, borderTop: '2px solid var(--border)' }),
  ];
  const headers = ['', ...cols.map((a) => a.name), ...(many ? ['Total'] : [])];
  const exportRows = table.map((r) => [r.label, ...r.amounts, ...(many ? [r.total] : [])]);
  const num = { textAlign: 'right', whiteSpace: 'nowrap' };

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Cash flow · {periodLabel}<HelpButton title="Cash flow" doc="reports#cash-flow" size={16} /></h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="filter-select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Dates" title="Choose the dates of the cash flow">
            {PERIODS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          {period === 'custom' && (
            <>
              <input type="date" className="form-input" style={{ width: 'auto' }} value={custom.from} aria-label="From" title="From"
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
              <input type="date" className="form-input" style={{ width: 'auto' }} value={custom.to} aria-label="To" title="To"
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
            </>
          )}
          <TableExport title="Cash flow" filename={`Cash-flow-${periodLabel}`} subtitle={[businessName, periodLabel].filter(Boolean).join(', ')}
            headers={headers} rows={exportRows} landscape={cols.length > 3} />
        </div>
      </div>
      <div className="table-scroll">
        <table className="data-table" style={{ minWidth: `${320 + 140 * (cols.length + (many ? 1 : 0))}px` }}>
          <thead>
            <tr>
              <th />
              {cols.map((a) => <th key={a.id} style={num}>{a.name}</th>)}
              {many && <th style={num}>Total</th>}
            </tr>
          </thead>
          <tbody>
            {table.map((r) => (
              <tr key={r.label} style={r.style?.borderTop ? { borderTop: r.style.borderTop } : undefined}>
                <td style={{ fontWeight: r.style?.fontWeight }}>{r.label}</td>
                {r.amounts.map((v, i) => <td key={cols[i].id} style={{ ...num, fontWeight: r.style?.fontWeight, color: r.style?.color }}>{money(v)}</td>)}
                {many && <td style={{ ...num, fontWeight: 700, color: r.style?.color }}>{money(r.total)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted" style={{ fontSize: '0.8rem', padding: '0.75rem 1.25rem', margin: 0 }}>
        Money moved between your own accounts shows in both, and adds nothing to the total. Change opening balances and money moved on Cash &amp; bank, Accounts.
      </p>
    </div>
  );
}
