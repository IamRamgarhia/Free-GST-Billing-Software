// v1.10.90 (#275) - Reports -> Day book (like Tally): a day's (or a range's)
// invoices, credit notes, purchase bills, debit notes, expenses, receipts,
// payments, cash book entries and money moved, in time order, with the day's
// totals. The maths is utils/dayBook.js; the money lines are Cash & bank's
// (useMoneyBook), so the two always agree.
import { useEffect, useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { getAllDebitNotes } from '../store';
import { formatCurrency, parseLocalDate, localToday, belongsToProfile } from '../utils';
import { periodRange } from '../utils/cashBook';
import { baseCurrencyOf } from '../utils/fx';
import { dayBook } from '../utils/dayBook';
import { useMoneyBook } from './useMoneyBook';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const yesterday = () => { const d = parseLocalDate(localToday()); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const PERIODS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['month', 'This month'], ['custom', 'Choose dates']];
// The time it was entered, when that was on the row's own day.
const timeOf = (r) => {
  const t = r.at ? new Date(r.at) : null;
  if (!t || Number.isNaN(t.getTime())) return '';
  const day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return day === r.date ? t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
};

export default function DayBook({ businessName }) {
  const { book, lines } = useMoneyBook();
  const [debitNotes, setDebitNotes] = useState(null);
  const [period, setPeriod] = useState('today');
  const [custom, setCustom] = useState(() => ({ from: localToday(), to: localToday() }));
  useEffect(() => { getAllDebitNotes().then((d) => setDebitNotes(d || [])).catch(() => setDebitNotes([])); }, []);

  const range = period === 'custom' ? custom : period === 'today' ? { from: localToday(), to: localToday() }
    : period === 'yesterday' ? { from: yesterday(), to: yesterday() } : periodRange('month');
  const currency = baseCurrencyOf(book?.profile);
  const { from, to } = range;
  const result = useMemo(() => (book && debitNotes ? dayBook({
    ...book.records, debitNotes: debitNotes.filter((d) => belongsToProfile(d, book.profile)), lines, accounts: book.accounts,
  }, { from, to, base: currency }) : null), [book, debitNotes, lines, from, to, currency]);

  if (!result) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Loading day book…</div>;

  const money = (v) => (v ? formatCurrency(v, currency) : '');
  const many = result.days.length > 1;
  const periodLabel = range.from === range.to ? showDate(range.from) : `${showDate(range.from)} to ${showDate(range.to)}`;
  const num = { textAlign: 'right', whiteSpace: 'nowrap' };
  const headers = ['Date', 'Time', 'Type', 'No.', 'Party', 'Details', 'Amount', 'Money in', 'Money out'];
  const exportRows = [
    ...result.rows.map((r) => [r.date, timeOf(r), r.label, r.number, r.party, r.note, r.amount ?? '', r.in || '', r.out || '']),
    ['', '', 'Total', '', '', '', '', result.totals.in, result.totals.out],
    ...result.totals.kinds.map((k) => ['', '', `${k.label} (${k.count})`, '', '', '', k.amount, '', '']),
  ];

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Day book · {periodLabel}<HelpButton title="Day book" doc="reports#day-book" size={16} /></h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="filter-select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Dates" title="Choose the day or dates">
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
          <TableExport title="Day book" filename={`Day-book-${range.from}${range.to !== range.from ? `-to-${range.to}` : ''}`}
            subtitle={[businessName, periodLabel].filter(Boolean).join(', ')} headers={headers} rows={result.rows.length ? exportRows : []} landscape />
        </div>
      </div>
      {result.rows.length === 0 ? (
        <div className="empty-state"><BookOpen size={48} /><p>Nothing was entered for {periodLabel}.</p></div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 860 }} aria-label="Day book">
            <thead>
              <tr><th>Time</th><th>Type</th><th>No.</th><th>Party</th><th>Details</th><th style={num}>Amount</th><th style={num}>Money in</th><th style={num}>Money out</th></tr>
            </thead>
            <tbody>
              {result.days.map((d) => [
                many && <tr key={`h-${d.date}`} style={{ background: 'var(--bg-secondary)' }}><td colSpan={8} className="font-medium">{showDate(d.date)}</td></tr>,
                ...d.rows.map((r) => (
                  <tr key={r.key}>
                    <td className="text-muted">{timeOf(r)}</td>
                    <td>{r.label}</td>
                    <td>{r.number}</td>
                    <td>{r.party}</td>
                    <td className="text-muted">{r.note}</td>
                    <td style={num}>{r.amount === null ? '' : formatCurrency(r.amount, currency)}</td>
                    <td style={{ ...num, color: 'var(--success)' }}>{money(r.in)}</td>
                    <td style={{ ...num, color: 'var(--danger)' }}>{money(r.out)}</td>
                  </tr>
                )),
                many && (
                  <tr key={`t-${d.date}`} style={{ fontWeight: 600 }}>
                    <td colSpan={6}>Total for {showDate(d.date)}</td>
                    <td style={num}>{formatCurrency(d.in, currency)}</td><td style={num}>{formatCurrency(d.out, currency)}</td>
                  </tr>
                ),
              ])}
              <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                <td colSpan={6}>Total money in and out (net {formatCurrency(result.totals.net, currency)})</td>
                <td style={num}>{formatCurrency(result.totals.in, currency)}</td><td style={num}>{formatCurrency(result.totals.out, currency)}</td>
              </tr>
            </tbody>
          </table>
          <table className="data-table" style={{ minWidth: 0, maxWidth: 420, margin: '0.75rem 1.25rem', fontSize: '0.86rem' }} aria-label="Day book totals">
            <tbody>
              {result.totals.kinds.map((k) => (
                <tr key={k.kind}><td>{k.label} ({k.count})</td><td style={num}>{formatCurrency(k.amount, currency)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted" style={{ fontSize: '0.8rem', padding: '0 1.25rem 0.75rem', margin: 0 }}>
            Amount is the value of a document. Money in and out is what came into or left your cash and bank accounts. Money moved between your own accounts and opening balances are neither.
          </p>
        </div>
      )}
    </div>
  );
}
